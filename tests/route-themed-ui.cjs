'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const campaign=require('../src/campaign.js');
const code=fs.readFileSync('src/route-map.js','utf8');
const sandbox={module:{exports:{}},URLSearchParams,window:{matchMedia:()=>({matches:false})}};
vm.runInNewContext(code,sandbox);
const R=sandbox.module.exports;
const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
const C={...campaign,...campaign.create(storage,()=>1000)};
const dims={btn:[1771,512],plevel:[1600,386],chaos_gate:[180,176],wood_flat:[1200,375],chaos_cloud:[180,166],ui_back:[512,512],b_strawberry:[512,512],b_blackberry:[512,512]};
function scene(){
 const s={all:[],tweens:{moves:[],add(cfg){this.moves.push(cfg)}},time:{delayedCall(){}},textures:{exists:()=>true},
  scene:{restarts:0,restart(){this.restarts++}},openLevel(){},add:{}};
 const obj=(type,x=0,y=0,...a)=>{
  let w=640,h=640,key=type==='image'||type==='sprite'?a[0]:null,font=0;
  if(key&&dims[key])[w,h]=dims[key];
  if(type==='text'){font=parseFloat(a[1].fontSize);const lines=a[0].split('\n');w=Math.max(...lines.map(line=>line.length))*font*.57;h=font*lines.length+Math.max(0,lines.length-1)*(a[1].lineSpacing||0)}
  if(type==='zone'||type==='rectangle'){w=a[0];h=a[1]}
  const n={type,key,x,y,width:w,height:h,displayWidth:w,displayHeight:h,scale:1,depth:0,font,text:type==='text'?a[0]:undefined,
   active:true,input:{enabled:false},data:{},events:{},list:[]};
  const fns={setPosition(x,y){this.x=x;this.y=y},setDisplaySize(w,h){this.displayWidth=w;this.displayHeight=h},setScale(k){this.scale=k;this.displayWidth=this.width*k;this.displayHeight=this.height*k},setDepth(k){this.depth=k},
   setData(k,v){if(typeof k==='string')this.data[k]=v;else Object.assign(this.data,k)},setInteractive(){this.input.enabled=true},disableInteractive(){this.input.enabled=false},setOrigin(x,y=x){this.originX=x;this.originY=y},on(k,f){this.events[k]=f},once(k,f){this.events[k]=f},
   setTint(c){this.tint=c},setAlpha(a){this.alpha=a},setFlipX(v){this.flipX=v},destroy(){this.active=false},add(...a){this.list.push(...a.flat())}};
  for(const [k,f] of Object.entries(fns))n[k]=function(...args){const result=f.apply(n,args);return result??n};
  for(const k of ['setStrokeStyle','setStroke','fillStyle','lineStyle','fillRoundedRect','strokeRoundedRect','fillCircle','fillEllipse','strokeEllipse'])n[k]=()=>n;
  s.all.push(n);return n;
 };
 for(const name of ['image','sprite','text','zone','circle','rectangle','container','graphics'])s.add[name]=(...a)=>obj(name,...a);
 return s;
}
const find=(s,key,val,id=null)=>s.all.find(o=>o.data[key]===val&&(id===null||o.data.routeId===id));
function verifyCTA(s,key,id,icon){
 const bg=find(s,'routeArt',key,id),tx=find(s,'routeText',key,id),hit=find(s,'routeAction',key==='modeCTA'?'mode':'preview',id);
 const ornament=s.all.find(o=>o.data.routeArt==='navigationIcon'&&o.data.routeId===id);
 assert(bg&&tx&&hit&&ornament);
 assert.equal(bg.key,hit.width<300?'btn':'plevel');assert.equal(ornament.key,icon);assert.equal(bg.x,hit.x);assert.equal(bg.y,hit.y);
 assert.equal(bg.displayWidth,hit.width);assert.equal(bg.displayHeight,hit.height);
 assert.equal(tx.y,bg.y,'label vertically centered');assert.equal(tx.originY,.5);
 assert.equal(hit.input.enabled,true);assert.equal(bg.input.enabled,false);assert.equal(ornament.input.enabled,false);assert.equal(tx.input.enabled,false);
 const inside=(o)=>o.x-o.displayWidth/2>=bg.x-bg.displayWidth/2&&o.x+o.displayWidth/2<=bg.x+bg.displayWidth/2;
 assert(inside(tx)&&inside(ornament));
 assert(Math.abs(tx.x-ornament.x)>=(tx.displayWidth+ornament.displayWidth)/2,'no label/icon collision');
 // 1920×1080 at 480×270: retain 8+ CSS px text and ≥20 CSS px height of the actual button.
 assert(tx.font*tx.scale*.25>=8);assert(bg.displayHeight*.25>=20);
}
const hud={header:{x:960,y:77,size:500},subtitle:{x:965,y:173,size:460},mode:{x:234.87,y:201.58,size:400}};
for(const mapId of ['border','magic']){
 const map={...R.configuredPage(mapId,C),hud};
 const s=scene();let switched=0;
 const g=R.mount(s,{map,preview:false,index:0},{Campaign:C,mobile:true,switchMap:()=>switched++});
 verifyCTA(s,'modeCTA','button',map.mode==='wild'?'b_strawberry':'chaos_gate');
 const mode=find(s,'routeAction','mode','button');assert.equal(mode.x,hud.mode.x);assert.equal(mode.y,hud.mode.y);assert.equal(mode.width,hud.mode.size);
 mode.events.pointerdown(null,0,0,{stopPropagation(){}});assert.equal(switched,1);
 const subtitle=find(s,'routeArt','locationRibbon'),subtitleText=find(s,'routeText','locationRibbon');
 assert.equal(subtitle.key,'wood_flat');assert.equal(subtitle.displayWidth,hud.subtitle.size);assert.equal(subtitle.x,hud.subtitle.x);assert.equal(subtitle.y,hud.subtitle.y);assert.equal(subtitleText.y,subtitle.y);
 assert.equal(subtitle.input.enabled,false);assert.equal(subtitleText.input.enabled,false);
 assert(subtitleText.font*subtitleText.scale*.25>=7);
 assert(g.modePortal);
 const portal=find(s,'routeArt','modePortal'),portalHit=find(s,'routeAction','mode','near-level2'),plaque=find(s,'routeArt','portalPlaque','near-level2');
 assert.equal(portal.key,'chaos_cloud');assert.equal(plaque.key,'wood_flat');
 assert.equal(portalHit.x,g.modePortal.x);assert.equal(portalHit.y,g.modePortal.y);assert.equal(portalHit.width,g.modePortal.hit.hw*2);assert.equal(portalHit.height,g.modePortal.hit.hh*2);
 assert(portal.displayWidth<=portalHit.width);assert.equal(portal.input.enabled,false);
 assert(plaque.x-plaque.displayWidth/2>=portalHit.x-portalHit.width/2);
 assert(plaque.y+plaque.displayHeight/2<=portalHit.y+portalHit.height/2+1);
 assert.equal(find(s,'routeArt','modePortalIcon').key,map.mode==='wild'?'b_strawberry':'b_blackberry');
 const footer=scene(),view={map,preview:true,previewIndex:mapId==='border'?0:3,demo:false};
 R.mount(footer,view,{Campaign:C,mobile:true,switchMap(){}});
 verifyCTA(footer,'previewCTA',-1,'ui_back');verifyCTA(footer,'previewCTA',1,'ui_back');
 assert.equal(find(footer,'routeAction','preview',-1).x,1370);assert.equal(find(footer,'routeAction','preview',1).x,1650);
 const portalArt=footer.all.find(o=>o.data.routeArt==='portal');
 assert(portalArt);assert.equal(portalArt.key,'chaos_cloud');assert.equal(portalArt.input.enabled,false);
 const arrow=footer.all.find(o=>o.data.routeArt==='portalArrow');assert(arrow&&arrow.key==='ui_back');
 assert.equal(arrow.flipX,arrow.data.direction>0);
 const note=find(footer,'routeArt','previewNote');assert.equal(note,undefined);
}
const valley={...R.configuredPage('valley',C),hud,demo:true,levels:Array.from({length:20},(_,i)=>41+i),last:60};
const valleyScene=scene();R.mount(valleyScene,{map:valley,preview:true,previewIndex:2,demo:true},{Campaign:C,mobile:true});
for(const [id,x] of [[-1,1370],[1,1650]]){
 verifyCTA(valleyScene,'previewCTA',id,'ui_back');
 const hit=find(valleyScene,'routeAction','preview',id);
 assert.equal(hit.x,x);assert.equal(hit.y,78);assert.equal(hit.width,250);assert.equal(hit.height,84);
}
assert.equal(find(valleyScene,'routeArt','previewNote'),undefined,'no footer note over owner valley paths');
assert.match(find(valleyScene,'routeText','locationRibbon').text,/Обзор 3\/5.*макет 41–60/);
const wildwood={...R.configuredPage('wildwood',C),hud};const forestScene=scene();R.mount(forestScene,{map:wildwood,preview:true,previewIndex:4,demo:false},{Campaign:C,mobile:true});
verifyCTA(forestScene,'previewCTA',-1,'ui_back');verifyCTA(forestScene,'previewCTA',1,'ui_back');
assert.equal(find(forestScene,'routeAction','preview',-1).x,1370);assert.equal(find(forestScene,'routeAction','preview',1).x,1650);assert(!find(forestScene,'routeArt','previewNote'));
const stable=fs.readFileSync('src/runtime_stable_v10.js','utf8');
assert.match(stable,/this\._routeMap\?\.map\.hud\?\.header/);
assert.match(stable,/header\?\.x\?\?W\/2,header\?\.y/);
assert.match(stable,/headerWidth=header\?\.size/);
console.log('PASS actual route UI: painted game wood, magical cloud and berry motifs, aligned click areas and text; authored HUD centre/size; overview and mode semantics; no overlaps at 480 CSS px.');
