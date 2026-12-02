const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let diagnostic;
(async()=>{
 const {Expedition,NODES,KEY}=await import('../src/rules.mjs'),{nextAction,move}=await import('./agent.mjs');
 const browser=await chromium.launch({executablePath:process.env.BERRIES_CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-gpu']});
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=diagnostic=await context.newPage();
 const errors=[],missing=[],watch=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)missing.push(r.status()+' '+r.url());});};watch(page);
 const dir=process.env.EXPRESS_SCREENSHOTS||'express-screenshots';fs.mkdirSync(dir,{recursive:true});
 const shot=async n=>{await page.waitForTimeout(100);await page.screenshot({path:path.join(dir,n+'.png'),fullPage:true});};
 const url=process.env.EXPRESS_TEST_URL||'http://127.0.0.1:8899/moon-express/';
 const ready=p=>p.waitForFunction(()=>window.Express?.ready,null,{timeout:15000});
 const settled=p=>p.waitForFunction(()=>window.Express?.ready&&!window.Express.busy,null,{timeout:20000});
 const state=()=>page.evaluate(()=>window.Express.game.export());
 const checkHUD=async()=>{const s=await state();assert.equal(Number(await page.locator('#scene').getAttribute('data-position')),s.pos);assert.equal(Number(await page.locator('#remaining').innerText()),s.deadline-s.turn);for(const [k,v] of Object.entries(s.stock))assert.equal(Number(await page.locator('#stock-'+k+' b').innerText()),v,'HUD '+k);assert((await page.locator('#train').getAttribute('transform')).includes(`${NODES[s.pos].x} ${NODES[s.pos].y}`),'train reaches actual route position');};
 await page.goto(url);await ready(page);await shot('01-intro');await page.getByRole('button',{name:'Поехали',exact:true}).click();
 assert.equal(await page.locator('[data-cell]').count(),49);await shot('02-departure');
 await page.locator('[data-route="short"]').click();let s=await state();assert.equal(s.route,'short');assert.equal(s.turn,0);
 const pair=move(Expedition.restore(s));
 await page.evaluate(()=>{window.__images=new Map([...document.querySelectorAll('#board img[data-uid]')].map(im=>[im.dataset.uid,im]));window.__train=document.querySelector('#train');});
 await page.locator(`[data-cell="${pair[0]}"]`).click();await page.locator(`[data-cell="${pair[1]}"]`).click();await settled(page);await checkHUD();
 assert.equal((await state()).pos,1);assert(await page.evaluate(()=>window.__train===document.querySelector('#train')),'the real train moves, the scene is not replaced');
 assert(await page.evaluate(()=>[...document.querySelectorAll('#board img[data-uid]')].every(im=>!window.__images.has(im.dataset.uid)||window.__images.get(im.dataset.uid)===im)),'pieces preserve image identity');
 const beforeBrake=await state();await page.locator('#brake').click();assert.equal((await state()).turn,beforeBrake.turn);assert.equal(await page.locator('#brake').getAttribute('aria-pressed'),'true');
 const next=move(Expedition.restore(await state()));await page.locator(`[data-cell="${next[0]}"]`).click();await page.locator(`[data-cell="${next[1]}"]`).click();await settled(page);assert.equal((await state()).pos,1,'brake holds one match');assert.equal((await state()).hold,false);await checkHUD();
 const beforeIdle=JSON.stringify(await state());await page.waitForTimeout(650);assert.equal(JSON.stringify(await state()),beforeIdle,'idle time does not advance train, weather or pieces');
 await page.locator('#hint').click();assert.equal(await page.locator('.tile.hint').count(),2);const beforeShuffle=await state();await page.locator('#shuffle').click();await settled(page);assert.equal((await state()).turn,beforeShuffle.turn);assert.equal((await state()).pos,beforeShuffle.pos);assert.equal(await page.locator('#shuffle').isEnabled(),false);
 const saved=await state();await page.reload();await ready(page);assert.deepEqual(await state(),saved,'resume restores route, resources, RNG and exact field');await checkHUD();
 await page.emulateMedia({reducedMotion:'reduce'});
 const drive=async(route,bonus)=>{
  let captures=new Set();
  for(let tries=0;tries<6;tries++){
   for(let n=0;n<45;n++){
    const model=Expedition.restore(await state());
    if(model.status==='won'&&(!bonus||(route==='short'?model.parcel:model.snail)))return model;
    if(model.status!=='playing')break;
    const a=nextAction(model,route,true,false);
    if(a.kind==='route')await page.locator(`[data-route="${a.route}"]`).click();
    else if(a.kind==='command'){assert(await page.locator('#command-'+a.action).isEnabled(),a.action+' available in real UI');await page.locator('#command-'+a.action).click();}
    else{await page.locator(`[data-cell="${a.pair[0]}"]`).click();await page.locator(`[data-cell="${a.pair[1]}"]`).click();}
    await settled(page);await checkHUD();const after=await state();
    if(after.bridge&&!captures.has('bridge')){assert.equal(await page.locator('#bridge-deck').getAttribute('opacity'),'1');assert(await page.locator('#toast').evaluate(el=>!el.classList.contains('show')||!el.textContent.includes('Мост разобран')),'repair clears the old blocked message');await shot('03-bridge-repaired');captures.add('bridge');}
    if(after.snail&&!captures.has('snail')){assert.equal(await page.locator('#snail-passenger').getAttribute('display'),'inline');assert.equal(await page.locator('#snail-on-ground').getAttribute('display'),'none');await shot('05-semyon-on-board');captures.add('snail');}
   }
   assert(await page.getByRole('dialog').isVisible());await page.getByRole('button',{name:'Новая раскладка',exact:true}).click();await settled(page);
  }throw Error('Could not complete '+route+' route with bonus');
 };
 const short=await drive('short',true);assert(short.parcel&&short.bridge&&short.signal);assert.equal(await page.locator('#parcel-on-ground').getAttribute('display'),'none');assert.equal(await page.locator('#sunrise').getAttribute('opacity'),'1');assert((await page.getByRole('dialog').innerText()).includes('Рассвет доставлен'));await shot('04-short-arrival');
 await page.getByRole('button',{name:'Новая раскладка',exact:true}).click();await settled(page);const long=await drive('long',true);assert(long.snail&&long.signal&&long.deadline===14);await shot('06-long-arrival');
 assert(await page.evaluate(()=>window.Express.save.state.awards.parcel&&window.Express.save.state.awards.snail));
 await page.getByRole('button',{name:'Осмотреть маршрут',exact:true}).click();await page.locator('#new-run').click();await settled(page);
 for(const [name,width,height] of [['desktop',1440,900],['laptop',1366,768],['portrait',390,844],['landscape',844,390],['small-landscape',667,375]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(100);
  const layout=await page.evaluate(()=>({body:document.documentElement.scrollWidth,width:innerWidth,board:document.querySelector('#board').getBoundingClientRect().toJSON()}));
  assert(layout.body<=width+1,name+' no sideways overflow');assert(layout.board.x>=0&&layout.board.right<=width+1&&layout.board.width>=200,name+' usable field');if(height<500||height===844||height===768)assert(layout.board.bottom<=height+1,name+' all rows visible');if(height===844)assert(await page.locator('.board-controls').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight+1),'portrait controls stay with the board');await shot('07-'+name);
 }
 await page.setViewportSize({width:390,height:844});await page.locator('#help').click();assert((await page.getByRole('dialog').innerText()).includes('Команды тоже тратят ход'));await page.getByRole('button',{name:'Понятно',exact:true}).click();
 // A valid final-turn profile tests actual failure and same-seed retry, in a separate context.
 const fail=new Expedition(71411);fail.route='short';fail.turn=11;fail.stock.tools=2;
 const lossContext=await browser.newContext(),loss=await lossContext.newPage();watch(loss);await loss.addInitScript(({key,active})=>localStorage.setItem(key,JSON.stringify({version:1,intro:true,sequence:1,active})),{key:KEY,active:fail.export()});
 await loss.goto(url);await ready(loss);await loss.locator('#command-bridge').click();await settled(loss);assert((await loss.getByRole('dialog').innerText()).includes('Шторм догнал поезд'));await loss.screenshot({path:path.join(dir,'08-storm-and-retry.png'),fullPage:true});await loss.getByRole('button',{name:'Повторить этот рейс',exact:true}).click();await settled(loss);assert.equal(await loss.evaluate(()=>window.Express.game.turn),0);assert.equal(await loss.evaluate(()=>window.Express.game.seed),71411);await lossContext.close();
 const stalledContext=await browser.newContext(),stalled=await stalledContext.newPage();await stalled.route('**/assets/lantern.webp',()=>{});await stalled.goto(url,{waitUntil:'domcontentloaded'});await ready(stalled);assert.equal(await stalled.locator('[data-cell]').count(),49);await stalledContext.close();
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
 console.log('PASS Express browser: actual supplies → train travel, one-match brake, both routes and bonuses, bridge assembly, signal, fog, passenger, sunrise, storm/retry, exact resume, idle invariance, five screens and bounded loading.');await browser.close();
})().catch(async error=>{console.error(error);if(diagnostic)await diagnostic.screenshot({path:(process.env.EXPRESS_SCREENSHOTS||'express-screenshots')+'/failure.png',fullPage:true}).catch(()=>{});process.exit(1);});
