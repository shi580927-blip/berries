const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
let diagnosticPage;
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BERRIES_CHROMIUM_PATH?{executablePath:process.env.BERRIES_CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-gpu']});
 const page=diagnosticPage=await browser.newPage({viewport:{width:1440,height:810}}),errors=[],missing=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))missing.push(r.status()+' '+r.url());});
 const shots=process.env.BERRIES_SCREENSHOTS||'wild-screenshots';fs.mkdirSync(shots,{recursive:true});
 const shot=n=>page.screenshot({path:path.join(shots,n+'.png')});
 await page.goto(process.env.BERRIES_TEST_URL||'http://127.0.0.1:8765/');
 await page.waitForFunction(()=>window.__berriesStartupReady&&window.__berriesGame?.scene.keys.Play.__berriesWildModes,null,{timeout:60000});
 await page.evaluate(()=>{const wait=window.BerriesLifecycle.wait;window.BerriesLifecycle.wait=ms=>wait(ms/4);});
 await shot('title');
 assert(await page.evaluate(()=>['mode-wild','mode-calm'].every(n=>window.__berriesGame.scene.keys.Title.children.list.some(c=>c.list?.some(o=>o.name===n&&o.input?.enabled)))));
 await page.evaluate(()=>{const c=window.BerriesCampaign,s=c.read();s.coins=1000;s.wildIntroSeen=true;s.modeProgress={calm:[1,2,3,4,5],wild:Array.from({length:30},(_,i)=>i+1)};s.done=s.modeProgress[s.mode];s.daily.lastClaimDay='2099-01-01';localStorage.setItem(c.KEY,JSON.stringify(s));c.setMode('wild');window.__berriesGame.scene.start('Map',{page:0});});
 await page.waitForFunction(()=>window.__berriesGame.scene.keys.Map.mapMode==='wild');
 assert.equal(await page.evaluate(()=>window.__berriesGame.scene.keys.Map.children.list.filter(o=>o.name?.startsWith('mode-level-')).length),5);
 assert.equal(await page.evaluate(()=>window.__berriesGame.scene.keys.Map.children.list.filter(o=>o.name?.startsWith('trail-chest-')).length),2);
 await shot('wild-map-1-5');
 await page.evaluate(()=>window.__berriesGame.scene.keys.Map.scene.restart({page:5}));await page.waitForTimeout(120);
 assert(await page.evaluate(()=>!!window.__berriesGame.scene.keys.Map.children.getByName('mode-level-30')));
 await shot('wild-map-26-30');
 const launch=async n=>{
   await page.evaluate(n=>{const game=window.__berriesGame;game.scene.stop('Map');game.scene.stop('Play');game.scene.start('Play',{n});},n);
   await page.waitForFunction(n=>{const s=window.__berriesGame.scene.keys.Play;return s.scene.isActive()&&s.no===n&&s._cycle3&&s.board?.length===8;},n);
   await page.waitForTimeout(650);
   // Stress goals intentionally suppress early victory; accelerate visuals, keep rules real.
   await page.evaluate(()=>{const s=window.__berriesGame.scene.keys.Play;s.tweens.timeScale=4;s.time.timeScale=4;});
 };
 await launch(2);
 assert.equal(await page.evaluate(()=>window.__berriesGame.scene.keys.Play.board.flat().filter(b=>b?.wild).length),1);
 assert.equal(await page.evaluate(()=>window.__berriesGame.scene.keys.Play.cfg.madnessStage),0);
 assert(await page.evaluate(()=>window.__berriesGame.scene.keys.Play.wildRings.commandBuffer.length>10),'wild marker must render, not just exist in data');
 await shot('wild-level-2');
 const step=()=>page.evaluate(async()=>{
   const s=window.__berriesGame.scene.keys.Play;
   s.goals.forEach(g=>g.need=9999); // Test harness keeps the level open through repeated swaps.
   const pair=s.findHintMove();if(!pair)throw Error('no legal swap');
   const moves=s.moves;
   await Promise.race([
     s.swap(...pair),
     new Promise((_,reject)=>{setTimeout(()=>{
       reject(new Error('Swap timeout '+JSON.stringify({no:s.no,busy:s.busy,paused:window.BerriesLifecycle.paused,moves:s.moves,turn:window.BerriesCampaign.read().active,scene:s.scene.isActive()})));
     },60000);})
   ]);
   return {spent:moves-s.moves,state:window.BerriesCampaign.read().active,ok:s.assertBoard('wild browser'),jumps:s._wildJumpCount};
 });
 console.log('Ready: title, paired maps, first wild berry');
 let result=await step();assert.equal(result.spent,1);assert.equal(result.state.wildTurn,1);assert.equal(result.jumps,0);
 console.log('First swap complete');
 result=await step();assert.equal(result.state.wildTurn,2);assert.equal(result.jumps,0);
 result=await step();assert.equal(result.state.wildTurn,0);assert(result.ok);
 console.log('Three successful turns completed');
 const before=await page.evaluate(()=>window.BerriesCampaign.read().coins);
 await page.evaluate(()=>window.__berriesGame.scene.keys.Play.openWildFreeze());
 assert(await page.evaluate(()=>!!window.__berriesGame.scene.keys.Play._wildModal));
 // Activate through the actual confirmation button's Phaser pointer handler.
 await page.evaluate(()=>{
   const s=window.__berriesGame.scene.keys.Play;
   const confirm=s._wildModal.list.find(o=>o.type==='Image'&&o.x===1180);confirm.emit('pointerdown');
 });
 assert.equal(await page.evaluate(()=>window.BerriesCampaign.read().coins),before-80);
 const count=await page.evaluate(()=>window.__berriesGame.scene.keys.Play._wildJumpCount);
 for(let i=0;i<6;i++){console.log('Frozen turn',i+1);result=await step();assert.equal(result.jumps,count);assert.equal(result.state.freezeLeft,5-i);}
 await shot('wild-after-freeze');
 await page.evaluate(()=>{const game=window.__berriesGame;game.scene.stop('Play');window.BerriesCampaign.setMode('calm');game.scene.start('Map',{page:0});});
 await page.waitForTimeout(150);await shot('calm-map');await launch(2);
 assert.equal(await page.evaluate(()=>window.__berriesGame.scene.keys.Play.board.flat().filter(b=>b?.wild).length),0);
 assert.equal(await page.evaluate(()=>!!window.__berriesGame.scene.keys.Play.children.getByName('wild-freeze')),false);
 await step();await shot('calm-level-2');
 for(const [width,height] of [[1920,1080],[1366,768],[844,390],[667,375]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(120);
   const box=await page.locator('canvas').boundingBox();assert(box&&box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
 console.log('PASS real Phaser: mode selection, six map sections, level2 wild berry, three-turn cycle, confirmed paid freeze, six frozen turns, calm mode, desktop/mobile, zero missing files');
 await browser.close();
})().catch(async e=>{console.error(e);if(diagnosticPage){console.error(await diagnosticPage.evaluate(()=>({paused:window.BerriesLifecycle?.paused,scenes:window.__berriesGame?.scene.getScenes(true).map(s=>s.sys.settings.key)})).catch(()=>null));await diagnosticPage.screenshot({path:(process.env.BERRIES_SCREENSHOTS||'wild-screenshots')+'/failure.png'}).catch(()=>{});}process.exit(1)});
