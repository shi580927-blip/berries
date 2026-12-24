(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.BerriesRouteMap=api;
})(typeof window!=='undefined'?window:this,()=> {
'use strict';
const W=1920,H=1080,ASSET='assets/web/map/route-v1/',REV='route-v1';
const FONT='Arial Rounded MT Bold, Trebuchet MS, Arial, sans-serif';
const BUTTONS={locked:'map-node-locked.webp',available:'map-node-available.webp',completed:'map-node-completed.webp'};
const FALLBACK={locked:'level_locked_new',available:'level_current_new',completed:'level_done_new'};
// Route centerlines in normalized source-image coordinates. Number positions have no bearing on the level data.
const SHEETS={
 border:{mode:'calm',index:0,title:'Пограничная тропа',file:'map-border.webp',
   route:[[.10,.833],[.183,.80],[.268,.81],[.352,.82],[.43,.758],[.507,.701],[.594,.713],[.675,.751],[.755,.804],[.836,.811],[.896,.72],[.834,.62],[.755,.564],[.671,.534],[.593,.471],[.622,.36],[.702,.345],[.781,.351],[.852,.284],[.741,.25]],
   start:[.048,.815],end:[.91,.37]},
 ice:{mode:'calm',index:1,title:'Ледяное ущелье',file:'map-ice.webp',
   route:[[.075,.71],[.155,.663],[.275,.609],[.356,.541],[.45,.507],[.526,.478],[.622,.45],[.725,.41],[.837,.38],[.921,.365]],
   start:[.055,.61],end:[.94,.37]},
 valley:{mode:'calm',index:2,title:'Ягодная долина',file:'map-valley.webp',
   route:[[0.14,0.84],[0.27,0.84],[0.42,0.84],[0.63,0.83],[0.52,0.78],[0.34,0.77],[0.18,0.73],[0.1,0.67],[0.33,0.61],[0.48,0.6],[0.56,0.57],[0.68,0.59],[0.77,0.51],[0.65,0.49],[0.39,0.44],[0.58,0.4],[0.8,0.4],[0.72,0.3],[0.82,0.26],[0.88,0.24]],
   start:[.06,.78],end:[.943,.29]},
 magic:{mode:'wild',index:0,title:'Вихрь чудес',file:'map-magic.webp',
   route:[[.300,.833],[.280,.735],[.220,.662],[.335,.650],[.415,.610],[.490,.580],[.550,.674],[.615,.689],[.686,.672],[.755,.614],[.835,.565],[.923,.520],[.900,.420],[.825,.410],[.744,.420],[.665,.460],[.585,.470],[.505,.430],[.465,.335],[.570,.300]],
   start:[.073,.85],end:[.83,.31]},
 wildwood:{mode:'wild',index:1,title:'Волшебный лес',file:'map-wildwood.webp',
   route:[[0.895,0.825],[0.807,0.755],[0.704,0.7],[0.6,0.645],[0.47,0.7],[0.338,0.727],[0.21,0.704],[0.135,0.632],[0.235,0.545],[0.356,0.514]],
   start:[.94,.69],end:[.27,.25]}
};
const BY_MODE={calm:['border','ice','valley'],wild:['magic','wildwood']};
const PREVIEW_ORDER=['border','ice','valley','magic','wildwood'];
let previewIndex=0;
const pageMemory={},entries={};
function configuredPage(id,Campaign){
 const sheet=SHEETS[id],first=sheet.index*Campaign.LEVELS_PER_LOCATION+1,last=first+Campaign.LEVELS_PER_LOCATION-1;
 const levels=Object.keys(Campaign.LEVELS).map(Number).filter(n=>n>=first&&n<=last).sort((a,b)=>a-b);
 return {id,...sheet,first,last:levels.at(-1)??last,levels};
}
function activePages(mode,Campaign){
 const lastIndex=Math.max(0,Campaign.locationForLevel(Campaign.MAX_LEVEL).index);
 return Array.from({length:lastIndex+1},(_,i)=>configuredPageFor(mode,i,Campaign));
}
function configuredPageFor(mode,index,Campaign){
 const ids=BY_MODE[mode],id=ids[index]??ids.at(-1);
 const page=configuredPage(id,Campaign);
 if(page.index===index)return page;
 // Real future levels can reuse the last backdrop, but we never create a placeholder level.
 const first=index*Campaign.LEVELS_PER_LOCATION+1,last=first+Campaign.LEVELS_PER_LOCATION-1;
 const levels=Object.keys(Campaign.LEVELS).map(Number).filter(n=>n>=first&&n<=last).sort((a,b)=>a-b);
 return {...page,index,first,last:levels.at(-1)??last,levels,reused:true};
}
function clampPage(index,highest,Campaign){
 const current=Campaign.locationForLevel(highest).index;
 return Number.isInteger(index)?Math.max(0,Math.min(index,current)):current;
}
const previewRequested=search=>new URLSearchParams(search).get('mapPreview')==='1';
function prepare(Campaign,search,previewEnabled=false){
 const save=Campaign.read(),preview=previewEnabled&&previewRequested(search);
 if(preview){
  const map=configuredPage(PREVIEW_ORDER[previewIndex],Campaign);
  const demo=map.id==='valley'&&map.levels.length===0;
  if(demo){map.levels=Array.from({length:Campaign.LEVELS_PER_LOCATION},(_,i)=>map.first+i);map.demo=true;}
  return {map,preview,previewIndex,demo};
 }
 const highest=Campaign.unlocked(save);
 const index=clampPage(pageMemory[save.mode],highest,Campaign);
 const entering=entries[save.mode]??0;delete entries[save.mode];
 return {map:configuredPageFor(save.mode,index,Campaign),preview:false,index,entering};
}
function move(scene,view,d,Campaign){
 if(view.preview){
  previewIndex=(view.previewIndex+d+PREVIEW_ORDER.length)%PREVIEW_ORDER.length;
 }else{
  const save=Campaign.read(),pages=activePages(save.mode,Campaign);
  const target=view.index+d;
  if(!pages[target]||target>clampPage(undefined,Campaign.unlocked(save),Campaign))return false;
  pageMemory[save.mode]=target;entries[save.mode]=d;
 }
 scene.scene.restart();
 return true;
}
const chestLevels=(map,Campaign)=>map.demo?map.levels.filter(n=>n%5===0):(Campaign.CHESTS[map.mode]||[]);
const kindFor=(level,map)=>level===map.last||level%20===0?'gold':level%5===0?'royal':'wooden';
const routeKey=id=>'route_map_'+id;
const btnKey=id=>'route_node_'+id;
const chestKey=(id,state)=>'route_chest_'+id+'_'+state;
function preload(scene,view,Campaign){
 const img=(k,file)=>{if(!scene.textures.exists(k))scene.load.image(k,ASSET+file+'?v='+REV);};
 const strip=(k,file)=>{
  if(!scene.textures.exists(k))scene.load.spritesheet(k,ASSET+file+'-atlas.webp?v='+REV,{frameWidth:640,frameHeight:640,endFrame:7});
  if(!scene.cache.json.exists(k+'_timing'))scene.load.json(k+'_timing',ASSET+file+'.json?v='+REV);
 };
 const p=view.map;
 img(routeKey(p.id),p.file);
 for(const [k,file] of Object.entries(BUTTONS))img(btnKey(k),file);
 const needed=new Set(chestLevels(p,Campaign).filter(n=>p.levels.includes(n)).map(n=>kindFor(n,p)));
 if(!needed.size)return;
 for(const k of needed){
  img(chestKey(k,'closed'),'chest-'+k+'-closed.webp');
  img(chestKey(k,'open'),'chest-'+k+'-open.webp');
  strip(chestKey(k,'anim'),'chest-'+k);
 }
 img('route_reward_frame','reward-frame.webp');
}
function routePoints(route,count){
 if(count===0)return [];
 const p=route.map(([x,y])=>[x*W,Math.min(900,Math.max(235,y*H))]);
 if(count===1)return [p[0]];
 const length=[0];
 for(let i=1;i<p.length;i++)length.push(length[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
 // Keep exact handcrafted points when the map author supplied a complete route.
 if(p.length===count)return p;
 return Array.from({length:count},(_,i)=>{
  const d=length.at(-1)*i/(count-1),k=length.findIndex((v,j)=>j>0&&v>=d);
  if(k<1)return p.at(-1);
  const m=(d-length[k-1])/(length[k]-length[k-1]);
  return p[k].map((v,j)=>p[k-1][j]+(v-p[k-1][j])*m);
 });
}
const hitBox=(x,y,w,h)=>({x,y,hw:w/2,hh:h/2});
const overlaps=(a,b,pad=0)=>Math.abs(a.x-b.x)<a.hw+b.hw+pad&&Math.abs(a.y-b.y)<a.hh+b.hh+pad;
function placement(point,w,h,obstacles,maxY=911){
 const zones=(x,y)=>x-w/2>=22&&x+w/2<=W-22&&y-h/2>=217&&y+h/2<=maxY&&!obstacles.some(o=>overlaps(o,hitBox(x,y,w,h),10));
 if(zones(...point))return point;
 let best=null,dd=Infinity;
 for(let y=220+h/2;y<=maxY-h/2;y+=16)for(let x=22+w/2;x<=W-22-w/2;x+=16){
  const d=(x-point[0])**2+(y-point[1])**2;
  if(d<dd&&zones(x,y)){best=[x,y];dd=d;}
 }
 return best;
}
function geometry(map,mobile,Campaign){
 const positions=routePoints(map.route,map.levels.length);
 const sizeTargets=positions.map(([x,y],i)=>{
  const n=map.levels[i],major=n%5===0||i===0||i===positions.length-1;
  const nearest=positions.reduce((least,[a,b],j)=>j===i?least:Math.min(least,Math.max(Math.abs(a-x),Math.abs(b-y))),Infinity);
  return Math.round(Math.max(54,Math.min(mobile?(major?116:108):(major?104:96),nearest*.86)));
 });
 const level=positions.map(([x,y],i)=>{
  const size=sizeTargets[i],n=map.levels[i];return {n,x,y,size,hit:hitBox(x,y,size,size)};
 });
 const obstacles=level.map(p=>p.hit);
 const portals={};
 for(const [dir,xy] of [[-1,map.start],[1,map.end]]){
  if(dir<0&&map.index===0)continue;
  const at=placement(xy.map((v,i)=>v*(i===0?W:H)),mobile?184:174,154,obstacles);
  if(!at)continue;
  const [x,y]=at;const hit=hitBox(x,y,mobile?184:174,154);portals[dir]={x,y,hit};obstacles.push(hit);
 }
 const chests=[];
 for(const n of chestLevels(map,Campaign)){
  const i=map.levels.indexOf(n);if(i<0)continue;
  const q=level[i],neighbor=level[i+1]??level[i-1];
  let dx=neighbor?.x-q.x||100,dy=neighbor?.y-q.y||0;
  let s=Math.hypot(dx,dy)||1;
  const a=[q.x-dy/s*112,q.y+dx/s*112],b=[q.x+dy/s*112,q.y-dx/s*112];
  const target=i%2===0?a:b;
  const at=placement(target,mobile?120:110,mobile?122:114,obstacles);
  if(!at)continue;
  const [x,y]=at;const hit=hitBox(x,y,mobile?120:110,mobile?122:114);
  chests.push({n,x,y,hit,kind:kindFor(n,map)});obstacles.push(hit);
 }
 return {level,portals,chests};
}
const fit=(im,w,h)=>im.setScale(Math.min(w/im.width,h/im.height));
const texture=(scene,key,safe)=>scene.textures.exists(key)?key:safe;
function number(scene,x,y,value,size,color,stroke='#361e22'){
 return scene.add.text(x,y,String(value),{
  fontFamily:'BerriesDigits',fontSize:size+'px',fontStyle:'bold',color,stroke,strokeThickness:3,align:'center',
  shadow:{offsetX:0,offsetY:2,blur:2,color:'#311a20',fill:true}
 }).setOrigin(.5);
}
function label(scene,x,y,value,size=26,color='#fff2ca',opts={}){
 return scene.add.text(x,y,value,{fontFamily:FONT,fontSize:size+'px',fontStyle:'bold',color,stroke:'#37281d',strokeThickness:4,
  align:'center',...opts}).setOrigin(.5);
}
function badge(scene,x,y,value,size=26,background='#38241ce8'){
 return label(scene,x,y,value,size,'#fff2ca',{backgroundColor:background,padding:{x:12,y:6}});
}
function tap(scene,x,y,w,h,name,id,action,depth=7){
 const zone=scene.add.zone(x,y,w,h).setDepth(depth).setData({routeAction:name,routeId:id});
 if(action)zone.setInteractive({useHandCursor:true}).on('pointerdown',(_p,_x,_y,event)=>{event?.stopPropagation();action(zone)});
 return zone;
}
function notice(scene,text){
 scene._routeHint?.destroy();
 const hint=badge(scene,W/2,929,text,27,'#342019ec').setDepth(65);
 scene._routeHint=hint;
 scene.time.delayedCall(1900,()=>{if(scene._routeHint===hint)scene._routeHint=null;hint.destroy()});
}
function mapBackground(scene,view){
 return scene.add.image(W/2,H/2,texture(scene,routeKey(view.map.id),view.map.mode==='wild'?'map_wild':'mapbg')).setDisplaySize(W,H);
}
function drawLinks(scene,points){
 const path=scene.add.graphics().setDepth(2);
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dist=Math.hypot(b.x-a.x,b.y-a.y);
  const offsetA=a.size/2+6,offsetB=b.size/2+6;
  for(let d=offsetA;d<dist-offsetB;d+=16){
   const x=a.x+(b.x-a.x)*d/dist,y=a.y+(b.y-a.y)*d/dist;
   path.fillStyle(0x362b21,.59).fillCircle(x,y,5.4);
   path.fillStyle(0xffe6a3,.88).fillCircle(x,y,3.8);
  }
 }
}
function drawLevel(scene,p,status,open){
 const actual=texture(scene,btnKey(status),FALLBACK[status]);
 const done=status==='completed',ready=status==='available';
 const n=p.n,x=p.x,y=p.y;
 if(ready){
  const glow=scene.add.circle(x,y+5,p.size*.43,0xc0ff80,.055).setDepth(3).setStrokeStyle(3,0xe3ffac,.60);
  scene.tweens.add({targets:glow,scale:{from:.93,to:1.10},alpha:{from:.62,to:.96},repeat:-1,yoyo:true,duration:950});
 }
 const im=fit(scene.add.image(x,y,actual),p.size,p.size).setDepth(5).setData({routeArt:'level',level:n,status});
 const locked=status==='locked',newArt=actual===btnKey(status);
 const centerY=newArt?im.displayHeight*(locked?.336:.070):im.displayHeight*.005;
 const digits=Math.max(39,Math.round(p.size*.42));
 if(locked&&newArt){
  const plaque=scene.add.graphics().setDepth(5.5),w=p.size*.66,h=p.size*.40;
  plaque.fillStyle(0x282325,.91).fillRoundedRect(x-w/2,y+centerY-h/2,w,h,h*.35);
  plaque.lineStyle(2,0xecdbc4,.83).strokeRoundedRect(x-w/2,y+centerY-h/2,w,h,h*.35);
 }
 number(scene,x,y+centerY,n,digits,done?'#532b1b':'#fff8dd',done?'#fff1c1':'#261a1d')
  .setStroke(done?'#fff1c1':'#20151b',4).setDepth(6).setData({routeText:'level',level:n});
 tap(scene,x,y,p.size,p.size,'level',n,open,8);
}
function drawPortal(scene,point,dir,labelText,mode,unlocked,callback){
 const {x,y,hit}=point,py=y-14;
 const wild=mode==='wild',gold=0xffd782,violet=0xe7a6ff;
 const main=unlocked?(wild?violet:gold):0xb8a08c;
 const ring=scene.add.graphics().setDepth(5).setData({routeArt:'portal',direction:dir,unlocked});
 ring.fillStyle(0x221b29,.48).fillEllipse(x,py+16,134,95);
 ring.fillStyle(unlocked?(wild?0x662db2:0xb0632d):0x4b424b,.92).fillEllipse(x,py,117,91);
 ring.fillStyle(unlocked?(wild?0x4b297a:0x603620):0x342d39,.94).fillEllipse(x,py,96,72);
 ring.lineStyle(7,0x342128,.92).strokeEllipse(x,py,116,91);
 ring.lineStyle(4,main,unlocked?.99:.74).strokeEllipse(x,py,119,94);
 ring.lineStyle(2,main,unlocked?.75:.34).strokeEllipse(x,py,97,73);
 if(unlocked){
  const aura=scene.add.graphics().setPosition(x,py).setDepth(4.5);
  aura.lineStyle(15,main,.12).strokeEllipse(0,0,126,101);
  aura.lineStyle(5,main,.29).strokeEllipse(0,0,129,105);
  const orbit=scene.add.graphics().setPosition(x,py).setDepth(5.5);
  for(let i=0;i<8;i++){
   const angle=i*Math.PI/4;
   orbit.fillStyle(main,i%2===0?.97:.42).fillCircle(Math.cos(angle)*61,Math.sin(angle)*49,i%2===0?4.7:2.9);
  }
  scene.tweens.add({targets:orbit,angle:360,duration:2800,repeat:-1,ease:'Linear'});
  scene.tweens.add({targets:aura,alpha:{from:.66,to:1},scale:{from:.95,to:1.13},duration:920,yoyo:true,repeat:-1,ease:'Sine.inOut'});
 }
 label(scene,x,py,unlocked?(dir<0?'‹':'›'):'🔒',unlocked?59:30,unlocked?'#fff5d5':'#e0cbbc')
  .setDepth(6);
 const text=badge(scene,x,y+47,(dir<0?'‹ ':'')+labelText+(dir>0?' ›':''),23).setDepth(6);
 // All click rects were collision-checked in layout; labels can be slightly wider, never clickable.
 text.setScale(Math.min(1,hit.hw*1.95/text.width));
 tap(scene,x,y,hit.hw*2,hit.hh*2,'portal',dir,callback,9);
}
function arrival(scene,geometry,view){
 if(!view.entering)return;
 const color=view.map.mode==='wild'?0xe381ff:0xffdd9b;
 const p=geometry.portals[-view.entering]??{x:W/2,y:H/2};
 const flash=scene.add.rectangle(W/2,H/2,W,H,color,.20).setDepth(105);
 const halo=scene.add.circle(p.x,p.y-15,52,color,.15).setStrokeStyle(8,color,.95).setDepth(14);
 scene.tweens.add({targets:flash,alpha:0,duration:200,ease:'Quad.out',onComplete:()=>flash.destroy()});
 scene.tweens.add({targets:halo,scale:2.2,alpha:0,duration:390,ease:'Quad.out',onComplete:()=>halo.destroy()});
}
function drawChest(scene,stop,status,act){
 const {x,y,n,kind,hit}=stop;
 const active=status==='ready',claimed=status==='claimed';
 const tex=texture(scene,chestKey(kind,claimed?'open':'closed'),'chaos_chest');
 if(active){
  const glow=scene.add.circle(x,y-4,hit.hw*.88,0xffdb70,.14).setStrokeStyle(3,0xffd75a,.76).setDepth(3);
  scene.tweens.add({targets:glow,scale:{from:.93,to:1.1},alpha:{from:.45,to:.95},repeat:-1,yoyo:true,duration:760});
 }
 const icon=fit(scene.add.image(x,y-8,tex),hit.hw*1.95,hit.hh*1.80).setDepth(5).setData({routeArt:'chest',level:n,kind,status});
 if(claimed)icon.setAlpha(.56);else if(!active)icon.setAlpha(.73);
 const tag=badge(scene,x,y+hit.hh*.67,claimed?'✓':active?'Забрать':'🔒 '+n,23,active?'#522b11f0':'#433022dd').setDepth(6);
 tag.setScale(Math.min(1,hit.hw*1.85/tag.width));
 tap(scene,x,y,hit.hw*2,hit.hh*2,'chest',n,act,9);
}
function showReward(scene,coins,kind,close,demo=false){
 const WBOX=950,HBOX=900;
 const box=scene.add.container(W/2,H/2).setDepth(110).setData({routeReward:true,coins,kind,demo});
 const shade=scene.add.rectangle(0,0,W,H,0x211423,.79).setInteractive();
 shade.on('pointerdown',(_p,_x,_y,event)=>event?.stopPropagation());
 box.add(shade);
 let fields={title:[.5,.15],chest:[.5,.47],amount:[.5,.74],button:[.50,.895],close:[.94,.075]};
 let width=WBOX,height=HBOX;
 const hasFrame=scene.textures.exists('route_reward_frame');
 if(hasFrame){
  const frame=fit(scene.add.image(0,0,'route_reward_frame'),WBOX,HBOX);
  width=frame.displayWidth;height=frame.displayHeight;box.add(frame);
  fields={title:[.494,.137],chest:[.494,.567],amount:[.494,.75],button:[.494,.928],close:[.94,.19]};
 }else{
  const frame=scene.add.graphics();
  frame.fillStyle(0x57283a,1).fillRoundedRect(-WBOX/2,-HBOX/2,WBOX,HBOX,45);
  frame.lineStyle(7,0xf5c668,1).strokeRoundedRect(-WBOX/2,-HBOX/2,WBOX,HBOX,45);
  frame.lineStyle(3,0xe99287,.92).strokeRoundedRect(-WBOX/2+14,-HBOX/2+14,WBOX-28,HBOX-28,32);
  box.add(frame);
 }
 const pos=k=>[(fields[k][0]-.5)*width,(fields[k][1]-.5)*height];
 const [titleX,titleY]=pos('title'),[chestX,chestY]=pos('chest'),[amountX,amountY]=pos('amount'),[btnX,btnY]=pos('button'),[closeX,closeY]=pos('close');
 const group=scene.add.container(chestX,chestY);
 const title=label(scene,titleX,titleY,demo?'Тестовая награда':'Сундук открыт!',hasFrame?36:51,'#fff1c1');
 if(hasFrame)title.setScale(Math.min(1,width*.40/title.width));
 box.add([title,group]);
 const framesKey=chestKey(kind,'anim'),hasAtlas=scene.textures.exists(framesKey);
 const timing=scene.cache.json.get(framesKey+'_timing');
 const frames=hasAtlas?timing?.frames??[]:[];
 const ready=texture(scene,chestKey(kind,'open'),'daily_chest_base');
 const sprite=fit(scene.add.sprite(0,0,frames.length>1?framesKey:ready,frames.length>1?frames[0].index:undefined),410,hasFrame?height*.41:310);
 if(hasFrame)sprite.setOrigin(.5,frames.length>1?.890625:.94);
 group.add(sprite);
 if(frames.length>1){
  let at=0;
  sprite.setData('routeRewardFrame',0);
  for(const [i,frame] of frames.entries()){
   if(i)scene.time.delayedCall(at,()=>{if(sprite.active)sprite.setFrame(frame.index).setData('routeRewardFrame',i)});
   at+=frame.durationMs;
  }
 }else{
  if(!scene.textures.exists(chestKey(kind,'open'))){
   const lid=fit(scene.add.image(0,-14,'daily_chest_lid'),260,245);
   group.add(lid);scene.tweens.add({targets:lid,y:-101,angle:-10,duration:415,ease:'Back.out'});
  }
  scene.tweens.add({targets:group,angle:{from:-6,to:0},scale:{from:.82,to:1},duration:430,ease:'Back.out'});
 }
 const spark=scene.add.container(chestX,chestY-(hasFrame?84:12));
 box.addAt(spark,2);
 window.BerriesChestEffects?.sparkles?.(scene,spark,true,true);
 scene._trailChestSfx??=window.BerriesChestEffects?.sound?.(scene);
 scene._trailChestSfx?.chestOpen();
 const amount=number(scene,0,amountY,'+'+coins,hasFrame?90:100,'#ffe07d','#552715').setAlpha(0)
  .setData({routeRewardAmount:coins});
 const coin=fit(scene.add.image(0,amountY,'ui_coin'),hasFrame?76:81,hasFrame?76:81).setAlpha(0);
 const gap=20,total=amount.width+gap+coin.displayWidth;
 amount.x=amountX-total/2+amount.width/2;coin.x=amountX+total/2-coin.displayWidth/2;
 box.add([amount,coin]);
 scene.tweens.add({targets:[amount,coin],alpha:1,duration:320,delay:frames.length>1?timing.rewardRevealMs:260});
 const closeModal=(_p,_x,_y,event)=>{event?.stopPropagation();close()};
 if(!hasFrame){
  box.add(scene.add.rectangle(btnX,btnY,345,88,0x945028).setStrokeStyle(4,0xffd470));
  box.add(label(scene,closeX,closeY,'×',42));
 }
 const button=scene.add.zone(btnX,btnY,hasFrame?width*.32:345,hasFrame?height*.11:88)
  .setInteractive({useHandCursor:true}).setData({routeAction:'rewardClose'});
 button.once('pointerdown',closeModal);
 const exit=scene.add.zone(closeX,closeY,78,78).setInteractive({useHandCursor:true}).setData({routeAction:'rewardDismiss'});
 exit.once('pointerdown',closeModal);
 box.add([button,label(scene,btnX,btnY,'К карте',hasFrame?48:46),exit]);
 box.setAlpha(.15).setScale(.94);scene.tweens.add({targets:box,alpha:1,scale:1,duration:230,ease:'Quad.out'});
 return box;
}
function mount(scene,view,{Campaign,mobile=false}){
 const map=view.map,state=Campaign.read(),g=geometry(map,mobile,Campaign);
 scene._routeView={...view,geometry:g};
 const unlocked=Campaign.unlocked(state),done=new Set(state.done);
 const released=map.levels.length>0;
 const mockCount=Math.min(5,Math.max(1,Math.floor(map.levels.length/3)));
 const range=view.demo?'макет 41–60':released?map.first+'–'+map.last:'Скоро';
 const text=(view.preview?'Обзор '+(view.previewIndex+1)+'/5  ·  ':'')+map.title+'  ·  '+range;
 badge(scene,W/2,185,text,34).setDepth(15);
 drawLinks(scene,g.level);
 g.level.forEach((p,i)=>{
  const status=view.preview?(i<mockCount?'completed':i===mockCount?'available':'locked'):(done.has(p.n)?'completed':p.n<=unlocked?'available':'locked');
  drawLevel(scene,p,status,!view.preview&&status!=='locked'?()=>scene.openLevel(p.n):null);
 });
 const availablePages=activePages(map.mode,Campaign);
 for(const [dirString,p] of Object.entries(g.portals)){
  const dir=Number(dirString),next=availablePages[map.index+dir];
  if(view.preview){
   const targetId=PREVIEW_ORDER[(view.previewIndex+dir+PREVIEW_ORDER.length)%PREVIEW_ORDER.length];
   drawPortal(scene,p,dir,SHEETS[targetId].title,map.mode,true,()=>move(scene,view,dir,Campaign));
   continue;
  }
  if(dir>0&&map.index===availablePages.length-1&&!(BY_MODE[map.mode][map.index+1]))continue;
  const nextArt=next|| (BY_MODE[map.mode][map.index+dir]?configuredPage(BY_MODE[map.mode][map.index+dir],Campaign):null);
  const unlockedNav=!!next&&next.index<=clampPage(undefined,unlocked,Campaign);
  drawPortal(scene,p,dir,nextArt?.title||(dir>0?'Скоро':'Назад'),map.mode,unlockedNav,()=>{
   if(unlockedNav)move(scene,view,dir,Campaign);
   else notice(scene,next?'Завершите уровень '+map.last:'Следующая локация готовится');
  });
 }
 let rewardOpen=false;
 for(const s of g.chests){
  const claimed=!view.preview&&state.trailChests.includes(state.mode+':'+s.n);
  const ready=view.preview?s===g.chests[0]:done.has(s.n);
  drawChest(scene,s,claimed?'claimed':ready?'ready':'locked',claimed||view.preview&&!ready?null:zone=>{
   if(rewardOpen)return;
   if(view.preview){
    rewardOpen=true;zone.disableInteractive();
    showReward(scene,map.mode==='wild'?60:100,s.kind,()=>scene.scene.restart(),true);
    return;
   }
   if(!ready){notice(scene,'Сундук откроется после уровня '+s.n);return}
   const reward=Campaign.claimTrailChest(s.n);
   if(!reward.ok)return;
   rewardOpen=true;zone.disableInteractive();scene.updateHud?.();
   window.BerriesPlatform?.flushProgress?.();
   showReward(scene,reward.coins,s.kind,()=>scene.scene.restart());
  });
 }
 if(view.preview){
  badge(scene,W/2,957,view.demo?'Макет: уровни не игровые':'Обзор: прогресс не меняется',22).setDepth(55);
  const changer=(x,d,labelText)=>{
   badge(scene,x,1006,labelText,34,'#442962ef').setDepth(55);
   tap(scene,x,1006,430,92,'preview',d,()=>move(scene,view,d,Campaign),56);
  };
  changer(576,-1,'‹  Предыдущий фон');changer(1360,1,'Следующий фон  ›');
  if(!released)badge(scene,W/2,475,'Уровни этой локации ещё не добавлены',35).setDepth(15);
 }
 arrival(scene,g,view);
 return g;
}
return {SHEETS,BY_MODE,PREVIEW_ORDER,configuredPage,activePages,clampPage,previewRequested,prepare,preload,geometry,mapBackground,mount};
});
