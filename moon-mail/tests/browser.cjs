const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
let diagnostic;
(async()=>{
 const {Game,legalMoves}=await import('../src/core.mjs'),{LEVELS}=await import('../src/story.mjs'),{bestAction}=await import('./solver.mjs');
 const browser=await chromium.launch({headless:true,executablePath:process.env.BERRIES_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu']});
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=diagnostic=await context.newPage();
 const errors=[],missing=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))missing.push(r.status()+' '+r.url());});
 const shots=process.env.MOON_SCREENSHOTS||'moon-screenshots';fs.mkdirSync(shots,{recursive:true});
 const shot=async n=>{await page.waitForTimeout(220);return page.screenshot({path:path.join(shots,n+'.png'),fullPage:true});};
 const ready=()=>page.waitForFunction(()=>window.MoonMail?.ready,null,{timeout:30000});
 const settled=()=>page.waitForFunction(()=>window.MoonMail?.view==='play'&&!window.MoonMail.busy,null,{timeout:20000});
 await page.goto(process.env.MOON_TEST_URL||'http://127.0.0.1:8877/');await ready();
 await shot('01-home-desktop');assert(await page.getByRole('button',{name:'Начать ночной рейс',exact:true}).isVisible());
 await page.getByRole('button',{name:'Начать ночной рейс',exact:true}).click();assert(await page.getByRole('dialog').isVisible());
 assert((await page.getByRole('dialog').innerText()).includes('Перрон сонных сов'));
 await page.getByRole('button',{name:'На станцию',exact:true}).click();await settled();
 assert.equal(await page.locator('[data-cell]').count(),49);await shot('02-first-station');
 let original=await page.evaluate(()=>window.MoonMail.game.export());
 await page.locator('[data-cell="0"]').click();await page.locator('[data-cell="48"]').click();
 assert.equal(await page.evaluate(()=>window.MoonMail.game.moves),original.moves,'non-adjacent selection does not spend a move');
 await page.locator('[data-cell="48"]').click();
 await page.locator('[data-cell="0"]').press('ArrowDown');
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.cell),'7','keyboard navigates the board');
 await page.locator('[data-cell="7"]').press('Escape');
 await page.locator('[data-cell="7"]').press('Enter');
 assert.equal(await page.evaluate(()=>window.MoonMail.selected),7,'Enter selects a parcel');
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.cell),'7','selection keeps keyboard focus');
 await page.keyboard.press('Escape');
 const candidates=legalMoves(Game.restore(original).board),valid=new Set(candidates.map(([a,b])=>a+','+b));
 const swipePair=Array.from({length:48},(_,i)=>[i,i+1]).find(([a,b])=>a%7<6&&!valid.has(a+','+b));
 const boxes=await Promise.all(swipePair.map(i=>page.locator(`[data-cell="${i}"]`).boundingBox()));
 await page.mouse.move(boxes[0].x+boxes[0].width/2,boxes[0].y+boxes[0].height/2);await page.mouse.down();
 await page.mouse.move(boxes[1].x+boxes[1].width/2,boxes[1].y+boxes[1].height/2,{steps:6});await page.mouse.up();await page.waitForTimeout(60);
 assert.equal(await page.evaluate(()=>window.MoonMail.game.moves),original.moves,'invalid swipe spends no move');
 await page.locator('[data-cell="0"]').click();assert.equal(await page.evaluate(()=>window.MoonMail.selected),0,'next tap is not swallowed after a swipe');await page.locator('[data-cell="0"]').click();
 await page.locator('#hint').click();assert.equal(await page.locator('.tile.hint').count(),2);assert(await page.locator('.tile.hint').evaluateAll(tiles=>tiles.every(tile=>getComputedStyle(tile).transform==='none')),'hints highlight cells without moving them');
 await page.locator('#shuffle').click();await settled();assert.equal(await page.evaluate(()=>window.MoonMail.game.moves),original.moves);assert.equal(await page.locator('#shuffle').isEnabled(),false);
 const snapshot=Game.restore(await page.evaluate(()=>window.MoonMail.game.export())),pair=legalMoves(snapshot.board)[0];
 await page.evaluate(()=>{
   const board=document.querySelector('#board');window.__motionAudit={phases:[],motions:[],typeChanges:[],nodes:new Map([...board.querySelectorAll('img[data-uid]')].map(im=>[im.dataset.uid,im])),types:new Map()};
   const collect=()=>{const audit=window.__motionAudit,phase=board.dataset.phase;if(audit.phases.at(-1)!==phase)audit.phases.push(phase);
     for(const im of board.querySelectorAll('img[data-uid]')){const old=audit.types.get(im.dataset.uid);if(old!==undefined&&old!==im.dataset.type)audit.typeChanges.push(im.dataset.uid);audit.types.set(im.dataset.uid,im.dataset.type);
       for(const animation of (im.closest('.piece-shell')||im).getAnimations()){if(animation.playState!=='running')continue;const first=animation.effect.getKeyframes()[0],matrix=new DOMMatrix(first.transform||'none');audit.motions.push({phase,dx:matrix.m41,dy:matrix.m42,duration:animation.effect.getTiming().duration});}}
   };window.__motionObserver=new MutationObserver(collect);window.__motionObserver.observe(board,{subtree:true,childList:true,attributes:true,attributeFilter:['data-phase']});collect();
 });
 await page.locator(`[data-cell="${pair[0]}"]`).click();await page.locator(`[data-cell="${pair[1]}"]`).click();await settled();
 const motion=await page.evaluate(()=>{const a=window.__motionAudit;window.__motionObserver.disconnect();return {phases:a.phases,motions:a.motions,typeChanges:a.typeChanges,reused:[...document.querySelectorAll('#board img[data-uid]')].every(im=>!a.nodes.has(im.dataset.uid)||a.nodes.get(im.dataset.uid)===im)};});
 assert.deepEqual(motion.typeChanges,[],'a surviving image keeps its fruit');assert(motion.reused,'surviving pieces reuse the same image nodes');
 assert(motion.phases.indexOf('swap')<motion.phases.indexOf('clear')&&motion.phases.indexOf('clear')<motion.phases.indexOf('fall'),'swap finishes before clear and fall');
 assert(motion.motions.some(m=>m.phase==='swap'&&m.duration>=200),'visible swap animation');
 const falling=motion.motions.filter(m=>m.phase==='fall');assert(falling.length);assert(falling.every(m=>Math.abs(m.dx)<1&&m.dy<=0&&m.duration>=240),'pieces fall vertically from their prior position or above the board');
 const idleBoard=await page.evaluate(()=>JSON.stringify(window.MoonMail.game.board));await page.waitForTimeout(600);assert.equal(await page.evaluate(()=>JSON.stringify(window.MoonMail.game.board)),idleBoard,'idle time never changes pieces');
 const after=await page.evaluate(()=>window.MoonMail.game.export());assert.equal(after.moves,original.moves-1);
 await page.locator('#home').click();assert.equal(await page.evaluate(()=>window.MoonMail.view),'home');await page.reload();await ready();
 await page.getByRole('button',{name:'Продолжить доставку',exact:true}).click();await settled();
 assert.equal(await page.evaluate(()=>window.MoonMail.game.moves),after.moves);assert.deepEqual(await page.evaluate(()=>window.MoonMail.game.board),after.board,'reload resumes the exact board');
 await page.emulateMedia({reducedMotion:'reduce'});
 const solveUI=async(max=120)=>{
   for(let i=0;i<max;i++){
     if(await page.getByRole('dialog').isVisible())return;
     const exported=await page.evaluate(()=>window.MoonMail.game.export()),model=Game.restore(exported),action=bestAction(model);assert(action);
     if(action.kind==='lantern'){await page.locator('#lamp').click();await page.locator(`[data-cell="${action.at}"]`).click();}
     else{await page.locator(`[data-cell="${action.a}"]`).click();await page.locator(`[data-cell="${action.b}"]`).click();}
     await settled();
   }throw Error('UI solver exceeded turn limit');
 };
 await solveUI();assert((await page.getByRole('dialog').innerText()).includes('Посылка доставлена'));await page.keyboard.press('Escape');assert(await page.getByRole('dialog').isVisible(),'delivery navigation survives Escape');await shot('03-first-delivery');
 // Follow the real story buttons into stations two and three (no profile shortcuts).
 for(const station of [2,3]){
   await page.getByRole('button',{name:'Следующая станция',exact:true}).click();
   assert((await page.getByRole('dialog').innerText()).includes(LEVELS[station-1].name));
   await page.getByRole('button',{name:'На станцию',exact:true}).click();await settled();
   assert.equal(await page.evaluate(()=>window.MoonMail.game.level.id),station);
   assert.equal(await page.locator('[data-cell]').count(),49);assert.equal(await page.locator('.tile.urgent').count(),1);if(station===3)assert(await page.locator('.conductor img').evaluate(im=>im.complete&&im.naturalWidth>0));await shot('station-'+station+'-loaded');
   for(let retry=0;retry<5;retry++){await solveUI();if((await page.getByRole('dialog').innerText()).includes('Посылка доставлена'))break;assert(retry<4);await page.getByRole('button',{name:'Попробовать снова',exact:true}).click();await settled();}
 }
 await page.getByRole('button',{name:'К маршруту',exact:true}).click();
 assert.equal(await page.locator('.stop').count(),12);assert.equal(await page.locator('[data-level="12"]').isEnabled(),false);await shot('04-route');
 // A saved last-move situation verifies the actual failure and retry interface.
 const fail=new Game(LEVELS[0],18819);fail.moves=1;fail.level.goals=[{kind:'goods',type:0,need:999}];
 await page.evaluate(active=>{const key='mintyberries_moon_mail_v1',s=JSON.parse(localStorage.getItem(key));s.active=active;localStorage.setItem(key,JSON.stringify(s));},fail.export());
 await page.reload();await ready();await page.getByRole('button',{name:'Продолжить доставку',exact:true}).click();await settled();
 const failPair=legalMoves(fail.board)[0];await page.locator(`[data-cell="${failPair[0]}"]`).click();await page.locator(`[data-cell="${failPair[1]}"]`).click();await settled();
 assert((await page.getByRole('dialog').innerText()).includes('Поезд немного задержится'));await shot('05-retry');
 await page.getByRole('button',{name:'Попробовать снова',exact:true}).click();await settled();assert.equal(await page.evaluate(()=>window.MoonMail.game.moves),LEVELS[0].moves);
 // Unlock the final station in the test profile; rules and inputs remain the real game.
 await page.locator('#home').click();
 await page.evaluate(()=>{const k='mintyberries_moon_mail_v1',s=JSON.parse(localStorage.getItem(k));s.active=null;s.stars=Object.fromEntries(Array.from({length:11},(_,i)=>[i+1,2]));localStorage.setItem(k,JSON.stringify(s));});
 await page.reload();await ready();await page.getByRole('button',{name:'Начать ночной рейс',exact:true}).click();await page.getByRole('button',{name:'На станцию',exact:true}).click();await settled();
 assert.equal(await page.evaluate(()=>window.MoonMail.game.level.id),12);await shot('06-last-station');
 for(let retry=0;retry<4;retry++){
   await solveUI();const text=await page.getByRole('dialog').innerText();if(text.includes('Посылка доставлена'))break;
   if(retry===3)throw Error('Final station could not be completed');await page.getByRole('button',{name:'Попробовать снова',exact:true}).click();await settled();
 }
 await page.getByRole('button',{name:'Встретить рассвет',exact:true}).click();assert.equal(await page.evaluate(()=>window.MoonMail.view),'ending');await shot('07-ending');
 await page.getByRole('button',{name:'Открытки этой ночи',exact:true}).click();assert.equal(await page.locator('.postcard').count(),3);await shot('08-postcards');await page.getByRole('button',{name:'Бережно убрать',exact:true}).click();
 await page.getByRole('button',{name:'Отправиться в свободный рейс',exact:true}).click();await page.getByRole('button',{name:'На станцию',exact:true}).click();await settled();assert.equal(await page.evaluate(()=>window.MoonMail.game.level.free),1);await shot('09-free-route');
 for(const [name,width,height] of [['laptop',1366,768],['mobile-portrait',390,844],['mobile-landscape',844,390],['mobile-small-landscape',667,375]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(100);
   const layout=await page.evaluate(()=>({width:innerWidth,body:document.documentElement.scrollWidth,board:document.querySelector('#board').getBoundingClientRect().toJSON()}));
   assert(layout.body<=width+1,name+' has no sideways overflow');assert(layout.board.x>=0&&layout.board.right<=width+1&&layout.board.width>=245,name+' board remains usable');if(height<=500)assert(layout.board.bottom<=height+1,name+' entire board fits vertically');
   await shot('10-'+name);
 }
 await page.setViewportSize({width:390,height:844});await page.locator('#home').click();await shot('11-home-portrait');
 await page.locator('#help').click();assert((await page.getByRole('dialog').innerText()).includes('Памятка ночного почтальона'));await page.getByRole('button',{name:'Включить плавную анимацию',exact:true}).click();assert(await page.getByRole('button',{name:'Сократить анимацию',exact:true}).isVisible());await page.getByRole('button',{name:'Всё понятно',exact:true}).click();
 // A hung illustration must not keep the whole game behind a loading screen.
 const stalled=await browser.newContext(),stalledPage=await stalled.newPage();
 await stalledPage.route('**/assets/snail.webp',()=>{});
 await stalledPage.goto(process.env.MOON_TEST_URL||'http://127.0.0.1:8877/',{waitUntil:'domcontentloaded'});
 await stalledPage.waitForFunction(()=>window.MoonMail?.ready,null,{timeout:12000});
 assert(await stalledPage.getByRole('button',{name:'Начать ночной рейс',exact:true}).isVisible());await stalled.close();
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
 console.log('PASS Moon Mail browser: real stations 1-2-3, snail illustration, bounded image loading, menu, actual swaps, keyboard, hint, shuffle, resume, win, loss/retry, route, final delivery, ending, postcards, endless, 5 viewports, all illustrations, no errors');
 await browser.close();
})().catch(async error=>{console.error(error);if(diagnostic)await diagnostic.screenshot({path:(process.env.MOON_SCREENSHOTS||'moon-screenshots')+'/failure.png',fullPage:true}).catch(()=>{});process.exit(1);});
