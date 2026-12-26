const assert=require('node:assert/strict'),fs=require('node:fs');
const {EventEmitter}=require('node:events');
const C=require('../src/campaign.js'),G=require('../src/onboarding.js');
function memory(seed){const data={...seed},storage={getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v};return {data,storage,c:C.create(storage,()=>1000000)};}
let sceneStarts=0,sceneStops=0;
function env(c){globalThis.BerriesCampaign=c;globalThis.location={search:''};globalThis.BerriesPlatform={gameplayStart(){sceneStarts++},gameplayStop(){sceneStops++},flushProgress(){}};globalThis.BerriesLifecycle={paused:false};}
function entity(name=''){
 const o={name,active:true,width:240,height:320,items:[],events:{},data:{},setName(n){this.name=n;return this},setData(v){Object.assign(this.data,v);return this},setInteractive(){return this},setScale(){return this},setDepth(){return this},setOrigin(){return this},setStrokeStyle(){return this},fillStyle(){return this},fillRoundedRect(){return this},lineStyle(){return this},strokeRoundedRect(){return this},fillCircle(){return this},strokeCircle(){return this},fillTriangle(){return this},add(v){this.items.push(...(Array.isArray(v)?v:[v]));return this},on(k,cb){this.events[k]=cb;return this},destroy(){this.active=false;this.items.forEach(x=>x.destroy?.())}};return o;
}
function scene(extra={}){
 const s={_routeMap:{preview:false},events:new EventEmitter(),restartCalls:0,fx:{click(){}},cameras:{main:{flash(){}}},add:{container:()=>entity(),graphics:()=>entity(),rectangle:()=>entity(),text:(_x,_y,value)=>Object.assign(entity(),{text:value}),image:()=>entity(),circle:()=>entity(),zone:()=>entity()},hideHint(){this.hintsHidden=true},scheduleHint(){this.hintsScheduled=true},...extra};
 s.scene={isActive:()=>true,restart(){s.restartCalls++}};return s;
}
function click(s,id){const box=s._berriesGuide;assert(box?.active);const hit=box.items.find(x=>x.data.guideAction===id);assert(hit?.events.pointerdown,`missing ${id} in ${box.name}`);hit.events.pointerdown(null,null,null,{stopPropagation(){}});}
function win(c,n){const token=c.begin(n);assert(token);assert(c.win(token));return token;}
function startPlay(c,n,cfg,jumpLevel){const attemptId=c.begin(n);assert(attemptId);return scene({attemptId,no:n,cfg,jumpLevel,board:[[{}]],moves:cfg.m,busy:false});}
{
 const m=memory(),c=m.c;env(c);assert.deepEqual(c.read().guide,{seen:[],skipped:false});
 let map=scene();assert.equal(G.mapStep(c.read()),'modes');assert(G.onMap(map));click(map,'calm');assert.equal(map.restartCalls,0);assert(c.read().guide.seen.includes('modes'));
 assert.equal(c.read().mode,'calm');assert.equal(c.read().coins,0);assert.equal(c.read().lives,5);assert(!c.chooseGuideMode('wild','bad'));
 let play=startPlay(c,1,C.LEVELS[1],false);const before=JSON.stringify(c.read().active);assert(G.onPlay(play));assert.equal(play.busy,true);assert.equal(rootFlag(),false);assert.equal(play._berriesGuide.name,'royal-guide-basic');
 click(play,'next');assert.equal(play.busy,false);assert.equal(rootFlag(),true);assert.equal(JSON.stringify(c.read().active),before);assert.equal(play.moves,18);assert.equal(play.hintsScheduled,true);assert(c.win(play.attemptId));
 play=startPlay(c,2,C.LEVELS[2],true);assert(G.onPlay(play));assert.equal(play._berriesGuide.name,'royal-guide-calmJump');click(play,'next');assert(c.win(play.attemptId));
 assert.equal(G.shouldReturnToMap(c.read(),2),true);assert.equal(G.shouldReturnToMap(c.read(),1),false);
 // The guide survives a reload before the encounter and never creates an active game or consumes coins/lives.
 const reload=C.create(m.storage,()=>1000000);env(reload);const pre=reload.read();assert.equal(G.mapStep(pre),'portal');map=scene();assert(G.onMap(map));assert.equal(map._berriesGuide.name,'royal-guide-portal');click(map,'wild');
 const after=reload.read();assert.equal(map.restartCalls,1);assert.equal(after.mode,'wild');assert.deepEqual(after.modeProgress.calm,[1,2]);assert.deepEqual(after.done,[]);assert.equal(reload.unlocked(),1);assert.equal(after.coins,pre.coins);assert.equal(after.lives,pre.lives);assert.equal(after.active,null);
 map=scene();assert.equal(G.mapStep(reload.read()),'wildIntro');assert(G.onMap(map));click(map,'next');assert(reload.read().wildIntroSeen);assert(!G.onMap(map));
 win(reload,1);play=startPlay(reload,2,C.wildLevel(2),true);assert(G.onPlay(play));assert.equal(play._berriesGuide.name,'royal-guide-wildJump');click(play,'next');assert.equal(reload.read().active.wildTurn,0);assert.equal(play.moves,C.wildLevel(2).m);assert(reload.win(play.attemptId));
 play=startPlay(reload,3,C.wildLevel(3),true);assert(G.onPlay(play));assert.equal(play._berriesGuide.name,'royal-guide-ice');assert.deepEqual(play.cfg.g,[['ice',null,8]]);click(play,'next');assert.equal(reload.read().active.freezeLeft,0);assert.equal(play.busy,false);assert(reload.win(play.attemptId));
 assert(G.shouldReturnToMap(reload.read(),3));map=scene();assert(G.onMap(map));assert.equal(map._berriesGuide.name,'royal-guide-chest');const gold=reload.read().coins;click(map,'next');assert.equal(reload.read().coins,gold);assert.equal(reload.read().trailChests.length,0);
 play=startPlay(reload,4,C.wildLevel(4),true);assert(G.onPlay(play));assert.equal(play._berriesGuide.name,'royal-guide-freeze');click(play,'next');assert.equal(reload.read().active.freezeLeft,0);assert.equal(reload.freezeWild(play.attemptId).free,true);reload.abandon();
 assert(reload.setMode('calm'));assert.equal(reload.unlocked(),3);assert(!G.portalPending(reload.read()));assert.deepEqual(reload.read().modeProgress.wild,[1,2,3]);
}
function rootFlag(){return globalThis.__berriesGameplayShouldRun;}
{
 // A user may stay after the portal encounter; active attempts cannot be displaced.
 const {c}=memory();env(c);let map=scene();G.onMap(map);click(map,'calm');win(c,1);win(c,2);map=scene();G.onMap(map);click(map,'calm');assert.equal(c.read().mode,'calm');assert.equal(c.unlocked(),3);assert(!G.portalPending(c.read()));
 const token=c.begin(3);assert(!c.chooseGuideMode('wild','portal'));assert(!c.setMode('wild'));assert.equal(c.read().active.id,token);assert(!G.portalPending(c.read()));assert.equal(G.mapStep(c.read()),null);c.abandon();
}
{
 // Skip all does not force any mode, mark an achievement or change progress. Replay never writes history.
 const {c}=memory();env(c);let map=scene();G.onMap(map);click(map,'skip');assert(c.read().guide.skipped);const pre=JSON.stringify(c.read());assert(!G.onMap(map));
 assert(G.openHelp(map));assert.equal(map._berriesGuide.name,'royal-guide-modes');for(const id of G.HELP_ORDER){assert.equal(map._berriesGuide.name,'royal-guide-'+id);click(map,'next');}
 assert.equal(map._berriesGuide,null);assert.equal(JSON.stringify(c.read()),pre);assert(G.openHelp(map));click(map,'replay-close');assert.equal(JSON.stringify(c.read()),pre);
 playSkip(c);win(c,2);assert(!G.shouldReturnToMap(c.read(),2));
}
function playSkip(c){const play=startPlay(c,1,C.LEVELS[1],false);assert(!G.onPlay(play));assert(c.win(play.attemptId));}
{
 // An older advanced save doesn't get teleported or forced through onboarding; map overview and editor never write guide flags.
 const old={version:1,lifePolicy:2,done:[1,2,3,4,5,6,7],coins:321,inventory:{},lives:5,guide:{seen:['bogus','basic','basic'],skipped:false}};
 const {c}=memory({[C.KEY]:JSON.stringify(old)});env(c);assert.equal(G.mapStep(c.read()),null);assert.deepEqual(c.read().guide.seen,['basic']);assert.equal(c.read().coins,321);
 const fresh=memory().c;env(fresh);const pre=JSON.stringify(fresh.read());assert(!G.onMap(scene({_routeMap:{preview:true}})));globalThis.location.search='?mapEditor=1';assert(!G.onMap(scene()));assert.equal(JSON.stringify(fresh.read()),pre);globalThis.location.search='';
 // Scene shutdown while modal visible is not acknowledgment.
 const m=scene();assert(G.onMap(m));m.events.emit('shutdown');assert.equal(m._berriesGuide,null);assert.equal(G.mapStep(fresh.read()),'modes');
}
{
 // Exact production wrapper contract: installs once after both existing runtime patches.
 const {c}=memory();env(c);function Map(){}Map.prototype.__berriesMapV11=true;Map.prototype.create=function(){this.originalMap=true;return 'map-result'};
 function Play(){}Play.prototype.__berriesWildModes=true;Play.prototype.create=function(){this.originalPlay=true;return false};
 const map=Object.assign(new Map(),scene()),play=Object.assign(new Play(),scene());globalThis.__berriesGame={scene:{keys:{Map:map,Play:play}}};assert(G.install());const wrapped=Map.prototype.create;assert(G.install());assert.equal(Map.prototype.create,wrapped);
 assert.equal(map.create(),'map-result');assert.equal(map.originalMap,true);assert.equal(map._berriesGuide.name,'royal-guide-modes');click(map,'close');assert.equal(play.create(),false);assert.equal(play.originalPlay,true);assert(!play._berriesGuide);
}
assert(sceneStarts>0&&sceneStops>0);
const index=fs.readFileSync('index.html','utf8'),pack=fs.readFileSync('scripts/build_release.py','utf8'),runtime=fs.readFileSync('src/runtime_stable_v10.js','utf8'),wild=fs.readFileSync('src/wild_berries_runtime.js','utf8');
assert(index.includes('src/onboarding.js')&&pack.includes('"src/onboarding.js"'));assert(runtime.includes('BerriesOnboarding?.shouldReturnToMap'));assert(wild.includes('Заморозка ягод'));assert(!wild.includes("frozen?'Лёд"));
console.log('PASS Royal guide: exact map/Play wrappers, fresh mode choice, one-time calm2 portal, reload before choice, optional stay, wild intro/basic/ice/jump/optional freeze/chest lessons, shared economy untouched, no active attempt loss, skip/replay, old progress and demo/editor isolation.');
