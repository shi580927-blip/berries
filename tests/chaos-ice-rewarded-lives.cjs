const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../src/campaign.js');
const original=JSON.stringify(C.LEVELS),wildOrder=[1,2,11,4,16,5,12,7,21,9,13,6,17,8,22,10,14,18,3,23,15,19,24,20,25,27,26,29,28,30],calmOrder=[1,2,11,4,16,6,3,21,9,10,5,12,13,14,15,7,17,18,19,20,8,22,23,24,25,26,27,28,29,30],berries=['strawberry','raspberry','blueberry','gooseberry','blackberry','cloudberry'];
// Verify the actual runtime's init override, not just an unused configuration.
const cushions={3:4,7:8,17:12,21:12,25:4,28:12,30:8};
let mode='wild',installTick;const Play=function(){};
Play.prototype.__berriesStableV10=true;Play.prototype.init=function(data){this.no=data.n;this.cfg=C.LEVELS[this.no]};
const instance=new Play(),context={navigator:{maxTouchPoints:0},window:{BerriesCampaign:{...C,read:()=>({mode})},BerriesGameplay3:{},BerriesWildCore:{},__berriesGame:{scene:{keys:{Play:instance}}}},setInterval(fn){installTick=fn;return 1},clearInterval(){}};
vm.runInNewContext(fs.readFileSync('src/wild_berries_runtime.js','utf8'),context);installTick();
for(let n=1;n<=30;n++){
 const base=C.LEVELS[wildOrder[n-1]],w=C.wildLevel(n);
 assert.deepEqual(w.ice,base.ice);assert.deepEqual(w.g,base.g);assert(w.ice!==base.ice&&w.g!==base.g);
 for(const goal of w.g.filter(g=>g[0]==='ice'))assert(goal[2]<=w.ice.length);
 assert(w.ice.every(([r,c,h])=>r>=0&&r<8&&c>=0&&c<8&&(h===1||h===2)));
 if(w.ice.length)assert(w.m>=19&&w.m<=36);else assert(!cushions[n]);
 assert.deepEqual(w.ac,base.ac);assert.deepEqual(w.root,base.root);assert.equal(w.m,base.m+(cushions[n]||0));assert.equal(w.n,base.n);
 for(const goal of base.g.filter(g=>g[0]!=='ice'))assert(w.g.some(g=>JSON.stringify(g)===JSON.stringify(goal)));
 for(const [type,id,amount] of w.g){assert(amount>0);if(type==='berry')assert(berries.slice(0,w.n).includes(id))}
 mode='wild';instance.init({n});assert.deepEqual(instance.cfg,w);assert.equal(instance.jumpLevel,n>=2);
 mode='calm';instance.init({n});assert.equal(instance.cfg,C.LEVELS[calmOrder[n-1]]);assert.equal(instance.jumpLevel,[2,9,19,27].includes(n));
}
assert.equal(JSON.stringify(C.LEVELS),original);assert(C.LEVELS[11].ice.length>0);assert.equal(C.wildLevel(3).ice.length,8);assert.deepEqual(C.wildLevel(3).g,[['ice',null,8]]);
const iced=Array.from({length:30},(_,i)=>C.wildLevel(i+1)).filter(l=>l.ice.length);assert.equal(iced.length,13);assert.equal(Math.max(...iced.map(l=>l.ice.length)),12);assert.equal(Math.max(...iced.map(l=>l.ice.reduce((a,x)=>a+x[2],0))),16);
let now=1000000;const local={},storage={getItem:k=>local[k]??null,setItem:(k,v)=>local[k]=v},c=C.create(storage,()=>now);
function lose(c){const id=c.begin(1);assert(id);assert(c.lose(id));c.abandon(id)}
lose(c);const clock=c.read().nextLifeAt;lose(c);assert.equal(c.read().lives,3);
assert(c.grantRewardedLife('confirmed-A'));assert.equal(c.read().lives,4);assert.equal(c.read().nextLifeAt,clock);
assert(!c.grantRewardedLife('confirmed-A'));assert.equal(c.read().lives,4);
const reloaded=C.create(storage,()=>now);assert(!reloaded.grantRewardedLife('confirmed-A'));
assert(c.grantRewardedLife('confirmed-B'));assert.equal(c.read().lives,5);assert.equal(c.read().nextLifeAt,null);
assert(!c.grantRewardedLife('full'));lose(c);assert(!c.grantRewardedLife('full'),'valid receipt at full must not pay later');
now+=C.REGEN_MS;assert.equal(c.read().lives,5);
const platformSource=fs.readFileSync('src/platform/platform.js','utf8'),localSource=fs.readFileSync('src/platform/local.js','utf8'),campaignSource=fs.readFileSync('src/campaign.js','utf8');
function env({mock=false,preview=false,provider='local',seed}={}){
 const data=seed||{},storage={getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v},paused=new Set();let active=true,confirmResult=false,confirms=0;
 const window={navigator:{language:'ru'},localStorage:storage,BERRIES_PREVIEW:preview,BERRIES_REWARDED_MOCK:mock,BerriesPlatformConfig:{platform:provider},__berriesGame:{scene:{keys:{Map:{scene:{isActive:()=>active}},Play:{scene:{isActive:()=>!active}}}}},BerriesLifecycle:{set:(reason,yes)=>yes?paused.add(reason):paused.delete(reason)},addEventListener(){},confirm(message){assert.match(message,/ТЕСТОВАЯ ИМИТАЦИЯ/);confirms++;return confirmResult}};
 const context={window,localStorage:storage,document:{documentElement:{},addEventListener(){}},Date,Math,Promise,Map};
 vm.runInNewContext(platformSource,context);vm.runInNewContext(localSource,context);vm.runInNewContext(campaignSource,context);
 return {api:window.BerriesPlatform,c:window.BerriesCampaign,window,data,paused,confirm:v=>confirmResult=v,confirms:()=>confirms,active:v=>active=v};
}
(async()=>{
 // Ordinary local has no simulated rewards even if only one flag is present.
 for(const opts of [{},{mock:true},{preview:true}]){
  const e=env(opts);await e.api.init();lose(e.c);const before=e.c.read().lives;assert.equal(e.api.canRewardedLife,false);assert.equal(await e.api.showRewardedLife(),false);assert.equal(e.c.read().lives,before);assert.equal(e.confirms(),0);
 }
 // Authorised test-only mock save and cooldown are isolated from both ordinary save keys.
 const base=C.create(storage,()=>now).read();const seeded={berries_campaign_v1:JSON.stringify(base),berries_campaign_v1_wild_preview:JSON.stringify(base)};
 const e=env({mock:true,preview:true,seed:seeded});await e.api.init();assert.equal(e.api.rewardedMock,true);assert.equal(e.api.capabilities.rewarded,false);assert.equal(e.api.canRewardedLife,true);assert.equal(e.c.KEY,'berries_campaign_v1_wild_preview_rewarded_mock');
 lose(e.c);lose(e.c);const before=e.c.read().lives,regular=seeded.berries_campaign_v1,previewSave=seeded.berries_campaign_v1_wild_preview;
 assert.equal(await e.api.showRewardedVideo(),false);assert.equal(e.confirms(),0);
 assert.equal(await e.api.showRewardedLife(),false);assert.equal(e.c.read().lives,before);assert.equal(e.confirms(),1);
 e.confirm(true);assert.equal(await e.api.showRewardedLife(),true);assert.equal(e.c.read().lives,before+1);assert.equal(e.confirms(),2);assert.equal(seeded.berries_campaign_v1,regular);assert.equal(seeded.berries_campaign_v1_wild_preview,previewSave);assert(!seeded.berries_rewarded_last_at);assert(seeded.berries_rewarded_last_at_preview_mock);
 assert.equal(await e.api.showRewardedLife(),false);assert.equal(e.confirms(),2);
 // A clean reward callback grants once inside the provider promise, not once per awaiter.
 for(const outcome of ['cancel','error','reward']){
  const t=env({provider:'test'});let pending,calls=0;t.api.register('test',()=>({capabilities:{rewarded:true},showRewardedVideo(purpose){assert.equal(purpose,'map_life');calls++;return new Promise((resolve,reject)=>pending={resolve,reject})}}));
  await t.api.init();lose(t.c);lose(t.c);const lives=t.c.read().lives,clock=t.c.read().nextLifeAt;
  const p=t.api.showRewardedLife(),duplicate=t.api.showRewardedLife();assert.equal(p,duplicate);assert.equal(await t.api.showRewardedVideo(),false,'cannot share life promise with double/continue');
  await new Promise(r=>setImmediate(r));assert.equal(calls,1);assert(t.paused.has('advertisement'));
  if(outcome==='error')pending.reject(Error('sdk unavailable'));else pending.resolve(outcome==='reward');
  assert.equal(await p,outcome==='reward');assert.equal(await duplicate,outcome==='reward');assert.equal(t.c.read().lives,lives+(outcome==='reward'?1:0));assert.equal(t.c.read().nextLifeAt,clock);assert.equal(t.paused.size,0);
  assert.equal(t.api.rewardedCooldownRemaining()>0,outcome==='reward');
  if(outcome==='reward'){assert.equal(await t.api.showRewardedLife(),false);assert.equal(calls,1)}
 }
 const full=env({provider:'test'});let calls=0;full.api.register('test',()=>({capabilities:{rewarded:true},showRewardedVideo(){calls++;return true}}));await full.api.init();
 assert.equal(await full.api.showRewardedLife(),false);assert.equal(calls,0);
 lose(full.c);full.active(false);assert.equal(await full.api.showRewardedLife(),false);assert.equal(calls,0);
 console.log('PASS Chaos original physical ice restored (all 30 actual runtime layouts), normal ice intact, +1 confirmed life under cap, shared 30min timer, receipts/reload/cancel/error/duplicate, explicit isolated mock and no cross-reward.');
})().catch(err=>{console.error(err);process.exitCode=1});
