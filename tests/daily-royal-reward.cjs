const assert=require('node:assert/strict'),fs=require('node:fs'),{EventEmitter}=require('node:events');
const {create,DAY_MS}=require('../src/campaign.js');
const code=fs.readFileSync('src/vertical_slice.js','utf8');
const timing=require('../assets/web/map/route-v1/chest-royal.json');
const a=code.indexOf('const DAILY_ROYAL_ART='),b=code.indexOf('function ensureDailyAssets(',a);
const loader=new Function('window','setTimeout','clearTimeout',code.slice(a,b)+';return {dailyRoyalTiming,ensureRoyalDailyAssets}');
function loadScene(){
 const load=new EventEmitter(),events=new EventEmitter(),textures=new Set(),cache=new Map(),queued=[];let starts=0;
 for(const type of ['spritesheet','image','json'])load[type]=(key,url,config)=>queued.push({key,type,url,config});
 load.isLoading=()=>false;load.start=()=>starts++;
 return {scene:{load,events,textures:{exists:k=>textures.has(k)},cache:{json:{exists:k=>cache.has(k),get:k=>cache.get(k)}}},textures,cache,queued,starts:()=>starts};
}
async function testLoader(){
 const world={},h=loadScene(),api=loader(world,setTimeout,clearTimeout);
 const p=api.ensureRoyalDailyAssets(h.scene),same=api.ensureRoyalDailyAssets(h.scene);assert.equal(p,same);assert.equal(h.starts(),1);
 assert.deepEqual(h.queued.map(x=>x.key),['route_chest_royal_anim','route_chest_royal_anim_timing','route_reward_frame']);
 assert.deepEqual(h.queued[0].config,{frameWidth:640,frameHeight:640,endFrame:7});
 h.textures.add('route_chest_royal_anim');h.load;
 h.scene.load.emit('filecomplete');
 h.textures.add('route_reward_frame');h.scene.load.emit('filecomplete');assert.equal(api.dailyRoyalTiming(h.scene),null);
 h.cache.set('route_chest_royal_anim_timing',timing);h.scene.load.emit('filecomplete');assert.equal(await p,true);
 assert.equal(h.scene.load.listenerCount('filecomplete'),0);assert.equal(h.scene.events.listenerCount('shutdown'),0);
 assert.equal(await api.ensureRoyalDailyAssets(h.scene),true);assert.equal(h.starts(),1);
 const failure=loadScene(),fallback=loader({},setTimeout,clearTimeout);
 const bad=fallback.ensureRoyalDailyAssets(failure.scene);failure.scene.load.emit('loaderror',{key:'route_reward_frame'});assert.equal(await bad,false);
 assert.equal(await fallback.ensureRoyalDailyAssets(failure.scene),false,'same Title does not block again');assert.equal(failure.starts(),1);
 const cancelled=loadScene(),api2=loader({},setTimeout,clearTimeout),promise=api2.ensureRoyalDailyAssets(cancelled.scene);cancelled.scene.events.emit('shutdown');assert.equal(await promise,false);
 console.log('PASS premium daily optional preload: shared asset keys, exact 640x640 frames, readiness waits for JSON, failure/cancel falls back, no retry stall');
}
function compile(campaign,reduced,flush,choiceOrder){
 const start=code.indexOf('  showDailyReward(mapReady){'),end=code.indexOf('\n  makeButton(',start);
 const source='const DAILY_ROYAL_SHEET="route_chest_royal_anim"; const W=1920,H=1080,FONT="Arial"; return ({'+code.slice(start,end).replace(/\n  showRoyalDailyReward\(/,'\n  ,showRoyalDailyReward(')+'});';
 return new Function('window','Campaign','Phaser','fit','dailyRoyalTiming',source)(
   {matchMedia:()=>({matches:reduced}),BerriesI18n:{t:k=>k},BerriesPlatform:{flushProgress:flush}},campaign,
   {Utils:{Array:{Shuffle:()=>choiceOrder.slice()}}},(n,w,h)=>n.setScale(Math.min(w/n.width,h/n.height)),()=>timing);
}
function ui(campaign,reduced,order=['coins_100','booster_1','royal_bonus']){
 let now=0,tasks=[],starts=0,sounds=0,flushes=0,active=true;
 const nodes=[];
 const schedule=(delay,fn)=>{const entry={at:now+delay,fn,stopped:false,stop(){this.stopped=true}};tasks.push(entry);return entry};
 const dims={daily_popup:[1672,941],route_reward_frame:[968,1024],route_chest_royal_anim:[640,640],ui_coin:[256,256],hammer:[128,128],fan:[128,128],shuffle:[128,128]};
 function node(kind,x,y,key,extra={}){
  const [width,height]=dims[key]||[100,100];
  const n={kind,key,x,y,width,height,scaleX:1,scaleY:1,displayWidth:width,displayHeight:height,alpha:1,active:true,interactive:false,children:[],data:{},events:{},...extra,
    setDepth(){return this},setData(k,v){if(typeof k==='object')Object.assign(this.data,k);else this.data[k]=v;return this},
    setScale(s){this.scaleX=s;this.scaleY=s;this.displayWidth=this.width*s;this.displayHeight=this.height*s;return this},
    setOrigin(x=.5,y=x){this.originX=x;this.originY=y;return this},setAlpha(a){this.alpha=a;return this},
    setInteractive(){this.interactive=true;return this},disableInteractive(){this.interactive=false;return this},
    setFrame(f){this.frame=f;return this},on(k,f){this.events[k]=f;return this},once(k,f){this.events[k]=f;return this},
    add(a){this.children.push(...(Array.isArray(a)?a:[a]));return this},destroy(){this.active=false;this.interactive=false;this.children.forEach(c=>c.destroy())}
  };nodes.push(n);return n;
 }
 const context={...compile(campaign,reduced,()=>flushes++,order),add:{
   container:(x,y)=>node('container',x,y),rectangle:(x,y)=>node('rect',x,y),image:(x,y,k)=>node('image',x,y,k),
   sprite:(x,y,k,f)=>node('sprite',x,y,k,{frame:f}),zone:(x,y,w,h)=>node('zone',x,y,'zone',{width:w,height:h}),
   text:(x,y,txt,style)=>node('text',x,y,'text',{text:txt,width:parseInt(style.fontSize)*txt.length*.56,height:parseInt(style.fontSize)})
 },tweens:{add:config=>schedule(config.duration,()=>{for(const t of Array.isArray(config.targets)?config.targets:[config.targets]){if(typeof config.alpha==='number')t.setAlpha(config.alpha);if(typeof config.scale==='number')t.setScale(config.scale);if(typeof config.x==='number')t.x=config.x;if(typeof config.y==='number')t.y=config.y}config.onComplete?.()})},time:{delayedCall:schedule},
 scene:{isActive:()=>active,start:k=>{assert.equal(k,'Map');starts++}},fx:{click(){},chestOpen(){sounds++}}};
 const advance=(ms,paused=false)=>{if(paused)return;const end=now+ms;while(true){const next=tasks.filter(f=>!f.stopped&&f.at<=end).sort((a,b)=>a.at-b.at)[0];if(!next)break;tasks=tasks.filter(f=>f!==next);now=next.at;next.fn()}now=end};
 return {context,nodes,advance,starts:()=>starts,sounds:()=>sounds,flushes:()=>flushes,shutdown:()=>{active=false;context._dailyRewardModal.destroy()},find:data=>nodes.filter(n=>n.active&&Object.entries(data).every(([k,v])=>n.data[k]===v))};
}
(async()=>{
 await testLoader();
 for(const reduced of [false,true])for(const index of [0,1,2]){
  let now=Date.UTC(2026,11,26,12),mem={};
  const storage={getItem:k=>mem[k]??null,setItem:(k,v)=>mem[k]=v};
  const campaign=create(storage,()=>now),before=campaign.read(),h=ui(campaign,reduced);
  h.context.showDailyReward(Promise.resolve(true));
  const options=h.find({dailyAction:'choose'});assert.equal(options.length,3);assert.ok(options.every(n=>n.interactive));
  const closed=h.nodes.filter(n=>n.kind==='sprite');assert.equal(closed.length,3);assert.ok(closed.every(n=>n.key==='route_chest_royal_anim'&&n.frame===0),'all choices indistinguishable');
  const stale=options[(index+1)%3].events.pointerdown;
  options[index].events.pointerdown();
  stale();assert.equal(h.flushes(),1,'one claim and flush');
  assert.equal(campaign.dailyRewardAvailable(),false);assert.equal(campaign.claimDailyReward('royal_bonus').reason,'already_claimed');
  const saved=campaign.read(),receipt=saved.daily.lastReward;
  assert.equal(saved.coins-before.coins,receipt.coins);
  if(receipt.booster)assert.equal(saved.inventory[receipt.booster]-before.inventory[receipt.booster],1);
  // A reload mid-opening cannot issue another daily reward.
  assert(!create(storage,()=>now).dailyRewardAvailable());
  if(!reduced){assert.equal(h.find({dailyAmount:true}).length,0);h.advance(200)}
  const sprite=h.nodes.find(n=>n.active&&n.data.dailyRewardFrame!==undefined);
  assert.equal(sprite.frame,reduced?7:0);
  assert.equal(h.find({dailyAction:'choose'}).length,0);
  const amount=h.find({dailyAmount:true})[0],button=h.find({dailyAction:'continue'})[0];
  const nextText=h.nodes.find(n=>n.active&&n.kind==='text'&&n.text==='common.next');
  assert.equal(nextText.y,button.y);assert.equal(nextText.x,button.x);assert.equal(nextText.originY,.5,'CTA label centered vertically on hit area');
  if(!reduced){assert.equal(amount.alpha,0);assert(!button.interactive);h.advance(900,true);assert.equal(sprite.frame,0);assert.equal(amount.alpha,0);h.advance(819);assert.equal(amount.alpha,0);h.advance(281);assert.equal(amount.alpha,1);h.advance(700);assert.equal(sprite.frame,7)}
  assert.equal(amount.alpha,1);assert(button.interactive);assert.equal(h.sounds(),1);
  const values=amount.children.filter(n=>n.kind==='text').map(n=>n.text);
  assert.deepEqual(values,[...(receipt.coins?['+'+receipt.coins]:[]),...(receipt.boosterCount?['+'+receipt.boosterCount]:[])]);
  const icons=amount.children.filter(n=>n.kind==='image').map(n=>n.key);
  assert.deepEqual(icons,[...(receipt.coins?['ui_coin']:[]),...(receipt.boosterCount?[receipt.booster]:[])]);
  assert(amount.scaleX>0.67,'amount still legible at 480 CSS px');
  button.events.pointerdown();await Promise.resolve();await Promise.resolve();assert.equal(h.starts(),1);
  h.find({dailyAction:'dismiss'})[0].events.pointerdown();await Promise.resolve();assert.equal(h.starts(),1,'transition also once');
  now+=DAY_MS;assert(create(storage,()=>now).dailyRewardAvailable());
 }
 const mem={},storage={getItem:k=>mem[k]??null,setItem:(k,v)=>mem[k]=v},campaign=create(storage,()=>Date.UTC(2026,11,26));
 const h=ui(campaign,false);h.context.showDailyReward(Promise.resolve(true));h.find({dailyAction:'choose'})[0].events.pointerdown();h.advance(200);h.shutdown();h.advance(2500);assert.equal(h.starts(),0);assert.equal(campaign.dailyRewardAvailable(),false);
 console.log('PASS actual Title premium daily UI + real Campaign: all three rewards, exact frame/reveal timing, centered CTA, clean reduced motion, reload/rapid tap/pause/scene shutdown, one reward and one transition.');
})().catch(err=>{console.error(err);process.exitCode=1});
