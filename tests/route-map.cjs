'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const campaign=require('../src/campaign.js');
const ASSET=path.join(__dirname,'../assets/web/map/route-v1');
const routeSrc=fs.readFileSync(path.join(__dirname,'../src/route-map.js'),'utf8');
const sandbox={module:{exports:{}},URLSearchParams,window:{BerriesChestEffects:{sound:()=>({chestOpen(){}}),sparkles(){}}}};
vm.runInNewContext(routeSrc,sandbox);
const R=sandbox.module.exports;
const store=()=>{
 const mem=new Map();
 return {mem,getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
};
const storage=store();
const C={...campaign,...campaign.create(storage,()=>1000)};
const area=({x,y,hw,hh})=>({x,y,hw,hh});
const touches=(a,b)=>Math.abs(a.x-b.x)<a.hw+b.hw-.01&&Math.abs(a.y-b.y)<a.hh+b.hh-.01;
const grep=(scene,k,x)=>scene.all.filter(o=>o.data[k]===x);
function fakeScene(){
 const scene={all:[],time:{pending:[],delayedCall(t,fn){this.pending.push([t,fn]);}},
  scene:{restarts:0,restart(){this.restarts++;}},
  tweens:{moves:[],add(cfg){this.moves.push(cfg);}},
  textures:{exists:()=>true},
  cache:{json:{exists:()=>true,get:k=>JSON.parse(fs.readFileSync(path.join(ASSET,'chest-'+k.split('_')[2]+'.json'),'utf8'))}},
  openLevel(n){scene.opened=n},updateHud(){scene.hud=(scene.hud||0)+1;},add:{}
 };
 function obj(type,x=0,y=0,...args){
  const item={type,x,y,width:640,height:640,displayWidth:640,displayHeight:640,scale:1,depth:0,
   active:true,text:args[0],input:{enabled:false},data:{},list:[],events:{}};
  for(const [k,f] of Object.entries({
   setScale(n){this.scale=n;this.displayWidth=this.width*n;this.displayHeight=this.height*n;},
   setDisplaySize(w,h){this.displayWidth=w;this.displayHeight=h;},setPosition(x,y){this.x=x;this.y=y;},
   setDepth(n){this.depth=n;},setData(a,b){if(typeof a==='string')this.data[a]=b;else Object.assign(this.data,a);},
   getData(k){return this.data[k]},setInteractive(){this.input.enabled=true;},disableInteractive(){this.input.enabled=false;},
   on(k,f){this.events[k]=f;},once(k,f){this.events[k]=f;},setAlpha(n){this.alpha=n;},setFrame(n){this.frame=n;},
   destroy(){this.active=false;},add(...aa){this.list.push(...aa.flat());},addAt(a,i){this.list.splice(i,0,a);}
  }))item[k]=function(...args0){const result=f.apply(item,args0);return result===undefined?item:result;};
  for(const k of ['setStrokeStyle','setTint','setFlipX','setOrigin','setResolution','setStroke','fillStyle','lineStyle','fillRoundedRect','strokeRoundedRect','fillCircle','fillEllipse','strokeEllipse'])item[k]=()=>item;
  if(type==='text')item.width=args[0]?.length*15||30;
  if(type==='zone'||type==='rectangle'){item.width=args[0];item.height=args[1];}
  if(type==='sprite'){item.key=args[0];item.frame=args[1];}
  scene.all.push(item);
  return item;
 }
 for(const x of ['image','sprite','text','zone','circle','rectangle','container','graphics'])scene.add[x]=(...args)=>obj(x,...args);
 return scene;
}
function tap(s,type,id,enabled=true){
 const o=s.all.find(q=>q.data.routeAction===type&&(id===undefined||q.data.routeId===id));
 assert.ok(o,type+':'+id);
 assert.equal(o.input.enabled,enabled,type+':'+id+' input');
 if(enabled)o.events.pointerdown?.(null,0,0,{stopPropagation(){}});
 return o;
}
const state=(patch={})=>{
 const s=C.read();
 Object.assign(s,patch);
 storage.setItem(campaign.KEY,JSON.stringify(s));return C.read();
};
for(const mode of ['calm','wild']){
 const maps=R.activePages(mode,C);
 assert.deepEqual(Array.from(maps,p=>[p.first,p.last]),[[1,20],[21,30]]);
 assert.deepEqual(Array.from(maps.flatMap(m=>m.levels)),Array.from({length:30},(_,i)=>i+1));
}
function pointNear(q,anchor,label){
 assert.ok(Math.abs(q.x-anchor[0]*1920)<1e-5&&Math.abs(q.y-anchor[1]*1080)<1e-5,label+' stays at its authored terrain anchor');
}
const ownerFile=path.join(__dirname,'../data/maps/owner-layout-20261226.json');
const ownerRaw=JSON.parse(fs.readFileSync(ownerFile,'utf8'));
assert.equal(fs.statSync(ownerFile).size,11554,'verbatim owner export bytes');
assert.equal(ownerRaw.base,'69296705d0f20606b80231796ae6ac73fa3a476a');
assert.equal(JSON.stringify(R.OWNER_LAYOUT),JSON.stringify(ownerRaw.mapLayouts),'exact source exported coordinates retained');
const samePoint=(q,o,message)=>{assert.ok(Math.abs(q.x-o.x)<1e-5&&Math.abs(q.y-o.y)<1e-5,message);assert.equal(q.size,o.size,message+' visual size untouched')};
const collides=(a,b)=>Math.abs(a.x-b.x)<a.hw+b.hw+4-1e-7&&Math.abs(a.y-b.y)<a.hh+b.hh+4-1e-7;
for(const map of Object.keys(R.SHEETS)){
 const p=R.configuredPage(map,C);
 if(map==='valley'){p.demo=true;p.levels=Array.from({length:20},(_,i)=>41+i);p.last=60;}
 const desktop=R.geometry(p,false,C),touch=R.geometry(p,true,C);
 const flatten=g=>[...g.level,...g.chests,...Object.values(g.portals),...(g.modePortal?[g.modePortal]:[])];
 const coordinates=g=>flatten(g).map(q=>[q.x,q.y,q.size,q.hit.hw,q.hit.hh]);
 const expected=key=>({...ownerRaw.mapLayouts[map][key],...R.OWNER_ADJUSTMENTS[map]?.[key]});
 assert.deepEqual(coordinates(desktop),coordinates(touch),map+' same terrain anchors, touch areas and visual sizes on both devices');
 for(const k of ['header','subtitle','mode'])assert.equal(JSON.stringify(p.hud[k]),JSON.stringify(ownerRaw.mapLayouts[map]['hud:'+k]),map+' exact HUD placement');
 for(const g of [desktop,touch]){
  const hits=flatten(g).map(o=>area(o.hit));
  assert.equal(g.level.length,p.levels.length);
  assert.equal(g.chests.length,p.demo?4:C.CHESTS[p.mode].filter(n=>p.levels.includes(n)).length);
  hits.forEach((a,i)=>{
   assert.ok(a.x-a.hw>=R.MAP_EDGE_SAFE-1e-6&&a.x+a.hw<=1920-R.MAP_EDGE_SAFE+1e-6&&a.y-a.hh>=R.MAP_EDGE_SAFE-1e-6&&a.y+a.hh<=R.MAP_BOTTOM_SAFE+1e-6,map+' safe canvas');
   for(let j=0;j<i;j++)assert.ok(!collides(a,hits[j]),JSON.stringify({map,i,j}));
   for(const hud of R.hudHitBoxes(p))assert.ok(!collides(a,hud),JSON.stringify({map,i,hud}));
  });
  for(const [i,l] of g.level.entries()){
   assert.ok(l.hit.hw*2>=96,map+' independent minimum level touch size');pointNear(l,p.route[i],map+' level '+l.n);samePoint(l,expected('level:'+l.n),map+' level '+l.n);
  }
  for(const c of g.chests){assert.ok(c.hit.hw*2>=120);pointNear(c,p.chestAnchors[c.n],map+' chest '+c.n);samePoint(c,expected('chest:'+c.n),map+' chest '+c.n);}
  for(const [d,portal] of Object.entries(g.portals)){assert.ok(portal.hit.hw*2>=150);pointNear(portal,d==='-1'?p.start:p.end,map+' portal '+d);samePoint(portal,expected('portal:'+d),map+' portal '+d);}
  if(p.modePortal){assert.ok(g.modePortal);pointNear(g.modePortal,p.modePortal,map+' mode portal');samePoint(g.modePortal,R.OWNER_MODE_PORTALS[map],map+' added mode portal');assert.ok(Math.hypot(g.modePortal.x-g.level[1].x,g.modePortal.y-g.level[1].y)<280,map+' mode portal near level 2');}
 }
}
assert.equal(R.footerLayout({id:'border'}).royal.y,775);assert.equal(R.footerLayout({id:'border'}).timer.y,290);
assert.equal(R.footerLayout({id:'magic'}).royal.y,900);assert.equal(R.footerLayout({id:'magic'}).lives.x,770);assert.equal(R.footerLayout({id:'magic'}).timer.x,1170);
assert.equal(R.footerLayout({id:'wildwood'}).shop.y,230);
assert.equal(R.prepare(C,'?mapPreview=1').preview,false,'query alone cannot enter preview');
assert.equal(R.clampPage(1,20,C),0,'map 2 locked until level 20 cleared');
assert.equal(R.clampPage(1,21,C),1,'map 2 available after level 20 cleared');
function render(search='',preview=false){
 const v=R.prepare(C,search,preview),scene=fakeScene();
 R.mount(scene,v,{Campaign:C,mobile:true,switchMap:()=>{const mode=C.read().mode;if(C.setMode(mode==='wild'?'calm':'wild'))scene.scene.restart();}});return {scene,v};
}
let {scene,v}=render();
assert.equal(v.map.id,'border');tap(scene,'level',1);assert.equal(scene.opened,1);
assert.ok(grep(scene,'routeArt','locationRibbon').length===1);assert.ok(grep(scene,'routeArt','modeCTA').length===1);
const oldCoins=C.read().coins,oldProgress=JSON.stringify(C.read().modeProgress);
tap(scene,'mode','near-level2');assert.equal(C.read().mode,'wild');assert.equal(scene.scene.restarts,1);
({scene,v}=render());assert.equal(v.map.id,'magic');tap(scene,'mode','near-level2');assert.equal(C.read().mode,'calm');assert.equal(scene.scene.restarts,1);
assert.equal(C.read().coins,oldCoins);assert.equal(JSON.stringify(C.read().modeProgress),oldProgress);
({scene,v}=render());const lockedChest=scene.all.find(q=>q.data.routeArt==='chest'&&q.data.level===5);assert.ok(lockedChest.displayWidth>=145&&lockedChest.alpha>=.95,'larger high-contrast locked chest');
tap(scene,'level',2,false);tap(scene,'portal',1);assert.equal(scene.scene.restarts,0);
tap(scene,'chest',5);assert.equal(C.read().coins,0);assert.equal(grep(scene,'routeReward',true).length,0);
const firstTwenty=Array.from({length:20},(_,i)=>i+1);
state({modeProgress:{calm:firstTwenty,wild:[1,2,3]},done:firstTwenty,coins:900});
({scene,v}=render());
assert.equal(v.map.id,'ice');
tap(scene,'portal',-1);assert.equal(scene.scene.restarts,1);
({scene,v}=render());assert.equal(v.map.id,'border');
const normal=tap(scene,'chest',5);
assert.equal(C.read().coins,1000);assert.deepEqual(C.read().trailChests,['calm:5']);
const reward=grep(scene,'routeReward',true)[0];
assert.ok(reward);assert.equal(reward.data.coins,100);assert.ok(scene.tweens.moves.some(a=>a.delay===820));
assert.deepEqual(scene.time.pending.map(p=>p[0]),[150,310,420,600,820,1080,1380]);
scene.time.pending.forEach(x=>x[1]());
assert.equal(grep(scene,'routeRewardFrame',7).length,1);
normal.events.pointerdown();assert.equal(C.read().coins,1000);
tap(scene,'rewardClose');assert.equal(scene.scene.restarts,1);
({scene,v}=render());tap(scene,'chest',5,false);tap(scene,'portal',1);assert.equal(scene.scene.restarts,1);
({scene,v}=render());assert.equal(v.map.id,'ice');tap(scene,'level',21);assert.equal(scene.opened,21);
tap(scene,'level',22,false);assert.equal(grep(scene,'level',31).length,0);
assert.ok(C.setMode('wild'));({scene,v}=render());
assert.equal(v.map.id,'magic');tap(scene,'level',4);assert.equal(scene.opened,4);
tap(scene,'chest',3);assert.equal(C.read().coins,1060);assert.deepEqual(C.read().trailChests,['calm:5','wild:3']);
assert.deepEqual(C.read().modeProgress,{calm:firstTwenty,wild:[1,2,3]});
const saveSnapshot=storage.getItem(campaign.KEY);
let displayed=[];
for(let i=0;i<5;i++){
 ({scene,v}=render('?mapPreview=1',true));displayed.push(v.map.id);
 if(v.demo){assert.equal(v.map.levels.length,20);tap(scene,'level',41,false);tap(scene,'level',60,false);tap(scene,'chest',45);assert.ok(grep(scene,'routeReward',true)[0].data.demo);tap(scene,'rewardDismiss');}
 else{
  const c=v.map.levels.find(n=>C.CHESTS[v.map.mode].includes(n));
  tap(scene,'chest',c);
  const demo=grep(scene,'routeReward',true)[0];assert.ok(demo.data.demo);
  assert.equal(demo.data.coins,v.map.mode==='wild'?60:100);
  tap(scene,'rewardDismiss');
  assert.equal(scene.scene.restarts,1);
 }
 tap(scene,'preview',1);
}
assert.deepEqual(displayed,['border','ice','valley','magic','wildwood']);
// Preview mode buttons change only the displayed map, never the active campaign.
({scene,v}=render('?mapPreview=1',true));assert.equal(v.map.id,'border');tap(scene,'mode','button');
({scene,v}=render('?mapPreview=1',true));assert.equal(v.map.id,'magic');tap(scene,'mode','near-level2');
({scene,v}=render('?mapPreview=1',true));assert.equal(v.map.id,'border');
assert.equal(storage.getItem(campaign.KEY),saveSnapshot,'preview never modifies save');
for(const [id,p] of Object.entries(R.SHEETS))assert.ok(fs.statSync(path.join(ASSET,p.file)).size>50000,id+' backdrop');
for(const type of ['wooden','gold','royal']){
 const prefix=path.join(ASSET,'chest-'+type);
 const m=JSON.parse(fs.readFileSync(prefix+'.json','utf8'));
 assert.equal(m.frames.length,8);assert.equal(m.totalDurationMs,1800);
 for(const tail of ['-atlas.webp','-open.webp','-closed.webp'])assert.ok(fs.statSync(prefix+tail).size>5000);
}
console.log('PASS route map: levels 1–30 only, five private visual previews, precise non-overlapping hit targets, 8 animation frames, reward coins/ledger & preview save isolation');
