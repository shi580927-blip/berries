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
// Hand-positioned anchors measured on each 960×540 diagnostic background.
// Convert into the common normalized route schema: the same centers are used for desktop and touch.
const point=(x,y)=>[x/960,y/540];
const route=points=>points.map(([x,y])=>point(x,y));
const chestAnchors=points=>Object.fromEntries(Object.entries(points).map(([n,[x,y]])=>[n,point(x,y)]));
const BASE_SHEETS={
 border:{mode:'calm',index:0,title:'Пограничная тропа',file:'map-border.webp',
   route:route([[130,439],[202,421],[291,417],[378,418],[451,392],[523,383],[591,401],[668,433],[742,443],[812,433],[848,382],[789,348],[665,330],[550,292],[610,243],[688,236],[792,252],[889,221],[822,177],[760,163]]),
   start:point(50,420),end:point(674,138),
   modePortal:point(203,329),
   chestAnchors:chestAnchors({"5":[451,312],"10":[900,301],"15":[498,214],"20":[900,140]})},
 ice:{mode:'calm',index:1,title:'Ледяное ущелье',file:'map-ice.webp',
   route:route([[88,375],[158,359],[242,333],[337,293],[421,285],[485,266],[581,254],[675,233],[782,211],[868,211]]),
   start:point(70,280),end:point(716,137),
   chestAnchors:chestAnchors({"25":[377,203],"30":[895,344]})},
 valley:{mode:'calm',index:2,title:'Ягодная долина',file:'map-valley.webp',
   route:route([[592,439],[451,421],[308,417],[163,410],[78,367],[160,330],[316,326],[454,326],[562,316],[730,326],[787,294],[667,264],[525,264],[386,249],[455,218],[598,219],[746,218],[818,197],[686,166],[807,139]]),
   start:point(151,250),end:point(902,141),
   chestAnchors:chestAnchors({"45":[55,275],"50":[890,343],"55":[245,221],"60":[900,238]})},
 magic:{mode:'wild',index:0,title:'Вихрь чудес',file:'map-magic.webp',
   route:route([[294,439],[263,386],[330,348],[395,332],[467,323],[530,352],[602,363],[666,344],[731,317],[806,315],[875,294],[878,231],[802,222],[727,227],[651,230],[574,236],[520,235],[438,219],[490,183],[557,159]]),
   start:point(50,420),end:point(749,143),
   modePortal:point(173,403),
   chestAnchors:chestAnchors({"3":[185,256],"5":[380,425],"8":[315,264],"10":[900,373],"13":[908,145],"15":[280,179],"18":[386,150],"20":[645,144]})},
 wildwood:{mode:'wild',index:1,title:'Волшебный лес',file:'map-wildwood.webp',
   route:route([[864,439],[810,415],[692,376],[575,345],[451,382],[333,392],[203,378],[96,343],[180,299],[338,278]]),
   start:point(902,335),end:point(570,232),
   chestAnchors:chestAnchors({"23":[805,310],"25":[438,303],"28":[100,250],"30":[352,185]})}
};
// Owner export of her own map editor placements (all sizes are visual widths,
// world pixels at 1920×1080). Raw original is preserved verbatim at
// data/maps/owner-layout-20261226.json. The small explicit corrections below
// only resolve actual map/HUD/hit-area collisions, never alter IDs or prices.
// In production no uploaded JSON is read from player storage.
const OWNER_LAYOUT={
 "border":{"level:1":{"x":716.55,"y":410.39,"size":116},"level:2":{"x":645.58,"y":521.02,"size":88},"level:3":{"x":440.58,"y":568.81,"size":108},"level:4":{"x":516.12,"y":665.35,"size":98},"level:5":{"x":306.09,"y":914.47,"size":126},"level:6":{"x":465.7,"y":822.65,"size":98},"level:7":{"x":758.83,"y":830.57,"size":108},"level:8":{"x":1042.13,"y":755.6,"size":108},"level:9":{"x":1165.47,"y":770.81,"size":108},"level:10":{"x":1435.31,"y":919.59,"size":99},"level:11":{"x":1600.95,"y":881.84,"size":99},"level:12":{"x":1698.79,"y":777.2,"size":102},"level:13":{"x":1584.1,"y":713.36,"size":108},"level:14":{"x":1321.95,"y":660.78,"size":108},"level:15":{"x":1108.3,"y":564.16,"size":93},"level:16":{"x":1259.81,"y":474.54,"size":93},"level:17":{"x":1668.96,"y":507.1,"size":108},"level:18":{"x":1785.33,"y":427.84,"size":84},"level:19":{"x":1397.1,"y":296.63,"size":78},"level:20":{"x":1483.25,"y":224.61,"size":78},"chest:5":{"x":638.97,"y":891.16,"size":150},"chest:10":{"x":1240.75,"y":988.61,"size":130},"chest:15":{"x":1100.2,"y":468.24,"size":120},"chest:20":{"x":1851.59,"y":114.84,"size":120},"portal:1":{"x":1828,"y":287.08,"size":184},"hud:header":{"x":960,"y":77,"size":500},"hud:subtitle":{"x":960,"y":173,"size":460},"hud:mode":{"x":234.87,"y":201.58,"size":400}},
 "ice":{"level:21":{"x":144,"y":766.8,"size":116},"level:22":{"x":304.33,"y":736.22,"size":108},"level:23":{"x":479.24,"y":654.36,"size":108},"level:24":{"x":634.76,"y":621.27,"size":108},"level:25":{"x":784.98,"y":572.78,"size":116},"level:26":{"x":1122.56,"y":497.75,"size":108},"level:27":{"x":1246.36,"y":517.94,"size":108},"level:28":{"x":1392,"y":442.8,"size":108},"level:29":{"x":1546.51,"y":415.44,"size":108},"level:30":{"x":1746.46,"y":399.24,"size":116},"chest:25":{"x":802.98,"y":808.78,"size":140},"chest:30":{"x":1797.89,"y":204.11,"size":130},"portal:1":{"x":1794,"y":553,"size":184},"portal:-1":{"x":114,"y":617,"size":184},"hud:header":{"x":960,"y":77,"size":500},"hud:subtitle":{"x":960,"y":173,"size":460},"hud:mode":{"x":250,"y":173,"size":400}},
 "valley":{"level:41":{"x":278.89,"y":957.16,"size":96},"level:42":{"x":444.42,"y":936.99,"size":108},"level:43":{"x":712.25,"y":948.76,"size":108},"level:44":{"x":965.82,"y":951.88,"size":108},"level:45":{"x":1193.43,"y":899.56,"size":116},"level:46":{"x":869.68,"y":838.33,"size":108},"level:47":{"x":586.02,"y":823.71,"size":96},"level:48":{"x":308.01,"y":787.49,"size":108},"level:49":{"x":183.02,"y":700.83,"size":118},"level:50":{"x":486.15,"y":646.32,"size":116},"level:51":{"x":760.8,"y":659.31,"size":108},"level:52":{"x":1361.08,"y":638.88,"size":93},"level:53":{"x":1535.56,"y":582.74,"size":102},"level:54":{"x":1266.49,"y":535.93,"size":93},"level:55":{"x":782.43,"y":486.97,"size":106},"level:56":{"x":906.8,"y":401.74,"size":88},"level:57":{"x":1191.34,"y":432,"size":92},"level:58":{"x":1617.78,"y":416.47,"size":98},"level:59":{"x":1379.37,"y":322.83,"size":89},"level:60":{"x":1551.74,"y":286.1,"size":79},"chest:45":{"x":1146.41,"y":746.68,"size":130},"chest:50":{"x":344.87,"y":552.08,"size":130},"chest:55":{"x":689.3,"y":418.67,"size":130},"chest:60":{"x":1683.74,"y":276.46,"size":90},"portal:1":{"x":1794,"y":409,"size":184},"portal:-1":{"x":130.81,"y":456.36,"size":184},"hud:header":{"x":960,"y":77,"size":500},"hud:subtitle":{"x":960,"y":173,"size":460},"hud:mode":{"x":250,"y":173,"size":400}},
 "magic":{"level:1":{"x":296.91,"y":1029.5,"size":101},"level:2":{"x":517.42,"y":980.42,"size":101},"level:3":{"x":674.59,"y":901.58,"size":109},"level:4":{"x":544.01,"y":789.43,"size":91},"level:5":{"x":724.51,"y":655.44,"size":106},"level:6":{"x":947.53,"y":633.13,"size":99},"level:7":{"x":1034.14,"y":701.02,"size":89},"level:8":{"x":1162.31,"y":734.03,"size":97},"level:9":{"x":1295.26,"y":717.35,"size":98},"level:10":{"x":1454.64,"y":624.45,"size":114},"level:11":{"x":1714.16,"y":606.84,"size":108},"level:12":{"x":1804.1,"y":514.52,"size":93},"level:13":{"x":1712.87,"y":443.51,"size":93},"level:14":{"x":1577.27,"y":422.62,"size":98},"level:15":{"x":1337.69,"y":451.92,"size":106},"level:16":{"x":1143.98,"y":476.62,"size":98},"level:17":{"x":958.44,"y":465.57,"size":98},"level:18":{"x":666.97,"y":435.82,"size":88},"level:19":{"x":539.74,"y":393.74,"size":88},"level:20":{"x":1020.42,"y":367.71,"size":86},"chest:3":{"x":828.23,"y":824.19,"size":130},"chest:5":{"x":490.15,"y":567.71,"size":130},"chest:8":{"x":1234,"y":863.7,"size":130},"chest:10":{"x":1573.14,"y":739.2,"size":130},"chest:13":{"x":1780.49,"y":360.94,"size":120},"chest:15":{"x":1457.89,"y":371.84,"size":110},"chest:18":{"x":866.81,"y":541.99,"size":120},"chest:20":{"x":902.82,"y":347.55,"size":110},"portal:1":{"x":1838,"y":697.14,"size":164},"hud:header":{"x":960,"y":77,"size":500},"hud:subtitle":{"x":960,"y":173,"size":460},"hud:mode":{"x":250,"y":173,"size":400}},
 "wildwood":{"level:21":{"x":1479.66,"y":1011.91,"size":116},"level:22":{"x":1700.75,"y":882.65,"size":108},"level:23":{"x":1398.76,"y":759.36,"size":108},"level:24":{"x":519.85,"y":795.79,"size":108},"level:25":{"x":268.56,"y":754.32,"size":116},"level:26":{"x":356.42,"y":583.41,"size":108},"level:27":{"x":628.49,"y":548.48,"size":108},"level:28":{"x":975.42,"y":537.97,"size":108},"level:29":{"x":937.08,"y":403.66,"size":108},"level:30":{"x":710.42,"y":385.31,"size":106},"chest:23":{"x":1169.52,"y":647.26,"size":130},"chest:25":{"x":128.8,"y":682.57,"size":140},"chest:28":{"x":1121.24,"y":479.02,"size":120},"chest:30":{"x":486.79,"y":355.31,"size":120},"portal:1":{"x":256.77,"y":325.58,"size":184},"portal:-1":{"x":1804.8,"y":745.2,"size":184},"hud:header":{"x":960,"y":77,"size":500},"hud:subtitle":{"x":960,"y":173,"size":460},"hud:mode":{"x":250,"y":173,"size":400}}
};
const OWNER_ADJUSTMENTS={
 "border":{"level:4":{"y":676},"level:10":{"y":882.5},"level:20":{"x":1497.25},"chest:5":{"x":625.7,"y":864},"chest:15":{"y":451.9},"chest:20":{"x":1661,"y":216},"portal:1":{"x":1818}},
 "ice":{"chest:30":{"y":221}},
 "valley":{"chest:55":{"x":660.3},"chest:60":{"y":267.5}},
 "magic":{"level:1":{"y":1027.5},"level:3":{"y":893.5},"level:7":{"x":1049.2},"level:12":{"x":1813.2,"y":500.4},"level:20":{"y":364.4},"chest:10":{"x":1581},"chest:13":{"y":331.4},"chest:18":{"x":833.5,"y":537.8},"portal:1":{"x":1828,"y":734}},
 "wildwood":{}
};
const OWNER_MODE_PORTALS={"border":{"x":482,"y":421,"size":184},"magic":{"x":394,"y":749,"size":184}};

const normalized=o=>[o.x/W,o.y/H];
function ownerSheet(id,base){
 const raw=OWNER_LAYOUT[id];if(!raw)return base;
 const adjusted=Object.fromEntries(Object.entries(raw).map(([key,o])=>[key,{...o,...OWNER_ADJUSTMENTS[id]?.[key]}]));
 const keyed=prefix=>Object.fromEntries(Object.entries(adjusted).filter(([key])=>key.startsWith(prefix+':')).map(([key,o])=>[key.slice(prefix.length+1),o]));
 const levelLayout=keyed('level'),chestLayout=keyed('chest'),portalLayout=keyed('portal'),hud=keyed('hud');
 const levelPoints=Object.entries(levelLayout).sort(([a],[b])=>Number(a)-Number(b)).map(([,o])=>normalized(o));
 const modeLayout=OWNER_MODE_PORTALS[id]||null;
 return {...base,route:levelPoints,levelLayout,chestLayout,portalLayout,hud,
  start:portalLayout['-1']?normalized(portalLayout['-1']):base.start,
  end:portalLayout['1']?normalized(portalLayout['1']):base.end,
  chestAnchors:Object.fromEntries(Object.entries(chestLayout).map(([n,o])=>[n,normalized(o)])),
  modePortal:modeLayout?normalized(modeLayout):null,modeLayout
 };
}
const SHEETS=Object.fromEntries(Object.entries(BASE_SHEETS).map(([id,base])=>[id,ownerSheet(id,base)]));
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
// Largest actual HUD hit areas, plus the owner's exact movable HUD pieces.
// Keep touch rectangles independently readable without inflating visual art.
const MAP_BOTTOM_SAFE=1078,MAP_EDGE_SAFE=10,MAP_HIT_GAP=4;
function footerLayout(map){
 const f={royal:{x:250,y:1006,w:420,h:140},lives:{x:710,y:1006,w:396,h:126},timer:{x:1100,y:1006,w:390,h:140},shop:{x:1640,y:1006,w:520,h:140}};
 // Preserve the owner's low-path nodes instead of lifting them off the art.
 // Move only the affected panels on the specific maps with low path objects.
 if(map?.id==='border'){f.royal={x:210,y:775,w:396,h:132};f.timer.x=1080;f.timer.y=290;}
 if(map?.id==='magic'){f.royal.y=900;f.lives.x=770;f.lives.y=1015;f.timer.x=1170;}
 if(map?.id==='wildwood')f.shop.y=230;
 return f;
}
function hudHitBoxes(map){
 const boxes=[hitBox(250,72,400,108),hitBox(560,72,152,152),hitBox(1560,76,470,150),hitBox(1848,68,122,122)];
 for(const [key,h] of Object.entries(map.hud||{})){
  const height=h.size*(key==='header'?.264:key==='subtitle'?.12:.22);
  boxes.push(hitBox(h.x,h.y,h.size,height));
 }
 // Valley is a closed map-only demo; it has no real bottom gameplay panels.
 // Actual and preview HUD alternatives are reserved as a union on other
 // maps so their authored element centers never change by preview mode.
 if(!map.demo)for(const h of Object.values(footerLayout(map)))boxes.push(hitBox(h.x,h.y,h.w,h.h));
 if(['border','valley','magic','wildwood'].includes(map.id)){
  boxes.push(hitBox(1370,78,250,84),hitBox(1650,78,250,84));
 }else{
  boxes.push(hitBox(576,1006,430,92),hitBox(1360,1006,430,92),hitBox(960,957,410,40));
 }
 return boxes;
}
function geometry(map,mobile,Campaign){
 const fallbackPositions=routePoints(map.route,map.levels.length);
 const positions=map.levels.map((n,i)=>{
  const o=map.levelLayout?.[n];return o?[o.x,o.y]:fallbackPositions[i];
 });
 const sizeTargets=positions.map(([x,y],i)=>{
  const n=map.levels[i],owner=map.levelLayout?.[n];
  if(owner)return {size:owner.size,maxTouch:Math.max(96,owner.size)};
  const major=n%5===0||i===0||i===positions.length-1;
  const nearest=positions.reduce((least,[a,b],j)=>j===i?least:Math.min(least,Math.max(Math.abs(a-x),Math.abs(b-y))),Infinity);
  const maxTouch=Math.round(Math.max(54,Math.min(major?116:108,nearest*.86)));
  return {size:mobile?maxTouch:Math.min(maxTouch,major?104:96),maxTouch};
 });
 const level=positions.map(([x,y],i)=>{
  const size=sizeTargets[i].size,n=map.levels[i],touch=sizeTargets[i].maxTouch;
  return {n,x,y,size,hit:hitBox(x,y,touch,touch)};
 });
 // Same centers and the same independent touch geometry on every screen.
 const obstacles=level.map(p=>p.hit).concat(hudHitBoxes(map));
 const worldPoint=xy=>xy.map((v,i)=>v*(i===0?W:H));
 const authoredAt=(xy,w,h)=>{
  if(!xy)return null;
  const [x,y]=worldPoint(xy),hit=hitBox(x,y,w,h);
  if(x-hit.hw<MAP_EDGE_SAFE-1e-6||x+hit.hw>W-MAP_EDGE_SAFE+1e-6||y-hit.hh<MAP_EDGE_SAFE-1e-6||y+hit.hh>MAP_BOTTOM_SAFE+1e-6||obstacles.some(o=>overlaps(o,hit,MAP_HIT_GAP)))return null;
  return {x,y,hit};
 };
 const reserve=(xy,w,h,fallback,size)=>{
  const explicit=authoredAt(xy,w,h);
  if(explicit){obstacles.push(explicit.hit);return {...explicit,size}}
  // Only unavailable/unknown future content can need fallback placement.
  const at=fallback&&placement(fallback,w,h,obstacles,MAP_BOTTOM_SAFE);
  if(!at)return null;
  const [x,y]=at,hit=hitBox(x,y,w,h);obstacles.push(hit);return {x,y,hit,size};
 };
 const portalDims=visual=>[Math.max(150,visual),Math.max(132,visual*154/184)];
 const portals={};
 for(const [dir,xy] of [[-1,map.start],[1,map.end]]){
  if(dir<0&&map.index===0)continue;
  const visual=map.portalLayout?.[dir]?.size??184,[w,h]=portalDims(visual);
  const p=reserve(xy,w,h,worldPoint(xy),visual);if(p)portals[dir]=p;
 }
 const modeVisual=map.modeLayout?.size??184,[mw,mh]=portalDims(modeVisual);
 const modePortal=map.modePortal?reserve(map.modePortal,mw,mh,worldPoint(map.modePortal),modeVisual):null;
 const chests=[];
 for(const n of chestLevels(map,Campaign)){
  const i=map.levels.indexOf(n);if(i<0)continue;
  const q=level[i],neighbor=level[i+1]??level[i-1];
  let dx=neighbor?.x-q.x||100,dy=neighbor?.y-q.y||0;
  let s=Math.hypot(dx,dy)||1;
  const a=[q.x-dy/s*145,q.y+dx/s*145],b=[q.x+dy/s*145,q.y-dx/s*145];
  const anchor=map.chestAnchors?.[n],visual=map.chestLayout?.[n]?.size??160,touch=Math.max(120,visual);
  const p=reserve(anchor,touch,touch,anchor?worldPoint(anchor):i%2===0?a:b,visual);
  if(p)chests.push({...p,n,kind:kindFor(n,map)});
 }
 return {level,portals,chests,modePortal};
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
 tap(scene,x,y,p.hit.hw*2,p.hit.hh*2,'level',n,open,8);
}
// Existing foliage-carved wood artwork keeps map navigation in the same visual language as the game.
function woodPlaque(scene,x,y,w,h,depth=14,art='wood_flat',data={}){
 const bg=scene.add.image(x,y,art).setDisplaySize(w,h).setDepth(depth).setData(data);
 return bg;
}
function fitMapText(t,maxW,maxH=Infinity){
 // The text and artwork are vertically centered at the same origin; no optical y-shift per locale.
 t.setScale(Math.min(1,maxW/Math.max(1,t.width),maxH/Math.max(1,t.height)));
 return t;
}
function motionReduced(){
 return !!globalThis.window?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
function portalArtwork(scene,p,color,unlocked,data={}){
 const {x,y,hit}=p;
 const w=Math.min(hit.hw*2,Number.isFinite(p.size)&&p.size>0?p.size:hit.hw*2);
 const h=Math.min(hit.hh*2,w*.84),py=y-h*.12;
 const aura=scene.add.graphics().setPosition(x,py).setDepth(4.5);
 if(unlocked){
  aura.fillStyle(color,.10).fillEllipse(0,0,w*.87,h*.82);
  aura.lineStyle(12,color,.14).strokeEllipse(0,0,w*.83,h*.77);
  aura.lineStyle(3,color,.72).strokeEllipse(0,0,w*.80,h*.73);
  if(!motionReduced())scene.tweens.add({targets:aura,alpha:{from:.66,to:1},scale:{from:.97,to:1.04},duration:1000,yoyo:true,repeat:-1,ease:'Sine.inOut'});
 }
 // This is the original illustrated magic cloud, not another procedural flat oval.
 const cloud=fit(scene.add.image(x,py,'chaos_cloud'),w*.84,h*.78).setDepth(5).setData(data);
 if(!unlocked)cloud.setTint(0x9b9586).setAlpha(.68);
 return {x,y,w,h,py,cloud};
}
function portalPlaque(scene,p,layout,copy,kind,id,unlocked=true){
 const {x,y,w,h}=layout,cy=y+h*.29,ph=h*.40,pw=w*.99;
 const plaque=woodPlaque(scene,x,cy,pw,ph,6,'wood_flat',{routeArt:'portalPlaque',routeKind:kind,routeId:id});
 if(!unlocked)plaque.setTint(0xaaa090);
 const words=copy.trim().split(/\s+/);
 const wrapped=words.length>1&&copy.length>9?words.slice(0,Math.ceil(words.length/2)).join(' ')+'\n'+words.slice(Math.ceil(words.length/2)).join(' '):copy;
 const text=label(scene,x,cy,wrapped,Math.max(23,Math.min(31,w*.168)),unlocked?'#fff5cf':'#f1e7cf',{stroke:'#542719',strokeThickness:4,lineSpacing:-4}).setDepth(6.2)
  .setData({routeText:kind,routeId:id});
 fitMapText(text,pw*.88,ph*.88);
 return plaque;
}
function drawPortal(scene,point,dir,labelText,mode,unlocked,callback){
 const {x,y,hit}=point,wild=mode==='wild';
 const layout=portalArtwork(scene,point,wild?0xf0b5ff:0xffe6a3,unlocked,{routeArt:'portal',direction:dir,unlocked});
 if(unlocked){
  const arrow=fit(scene.add.image(x,layout.py,'ui_back'),layout.w*.32,layout.h*.42).setFlipX(dir>0).setDepth(5.8)
   .setData({routeArt:'portalArrow',direction:dir});
 }else{
  fit(scene.add.image(x,layout.py,texture(scene,btnKey('locked'),FALLBACK.locked)),layout.w*.43,layout.h*.46).setDepth(5.8);
 }
 portalPlaque(scene,point,layout,labelText,'portal',dir,unlocked);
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
 const {x,y,n,kind,hit}=stop,visual=stop.size??hit.hw*2,hw=visual/2,hh=visual/2;
 const active=status==='ready',claimed=status==='claimed';
 const tex=texture(scene,chestKey(kind,claimed?'open':'closed'),'chaos_chest');
 // A dark plum shadow and warm edge separate the real art from snow, grass
 // or purple water. Locked chests no longer disappear under low opacity.
 const backing=scene.add.graphics().setDepth(3.2);
 const glowColor=active?0xffdc67:claimed?0xa9d88b:0xe9bc68;
 backing.fillStyle(0x30202c,.56).fillEllipse(x,y-6,hw*1.88,hh*1.77);
 backing.lineStyle(active?5:3,glowColor,active?.97:.68).strokeEllipse(x,y-6,hw*1.84,hh*1.73);
 backing.lineStyle(2,0xffefb8,.75).strokeEllipse(x,y-6,hw*1.70,hh*1.61);
 if(active){
  const glow=scene.add.circle(x,y-6,hw*.92,0xffdb70,.16).setStrokeStyle(5,0xffd75a,.88).setDepth(3.4);
  scene.tweens.add({targets:glow,scale:{from:.93,to:1.10},alpha:{from:.60,to:1},repeat:-1,yoyo:true,duration:760});
 }
 const icon=fit(scene.add.image(x,y-8,tex),hw*1.96,hh*1.96).setDepth(5).setData({routeArt:'chest',level:n,kind,status});
 if(claimed)icon.setAlpha(.90);else if(!active)icon.setAlpha(.98);
 const tag=badge(scene,x,y+hh*.72,claimed?'✓':active?'Забрать':'🔒 '+n,active?26:24,active?'#522b11f5':'#392027f0').setDepth(6);
 tag.setScale(Math.min(1,hit.hw*1.88/tag.width));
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
function modeCopy(mode){
 const wild=mode==='wild',lang=globalThis.window?.BerriesI18n?.language||'ru';
 if(lang==='en')return wild?{cta:'To Calm Forest',portal:'Calm Forest'}:{cta:'To Wild Forest',portal:'Wild Forest'};
 if(lang==='tr')return wild?{cta:'Sakin Ormana',portal:'Sakin Orman'}:{cta:'Çılgın Ormana',portal:'Çılgın Orman'};
 return wild?{cta:'В Обычный лес',portal:'Обычный лес'}:{cta:'В Безумный лес',portal:'Безумный лес'};
}
function locationRibbon(scene,text,hud=null){
 const x=hud?.x??W/2,y=hud?.y??174,w=hud?.size??640,h=hud?.size?Math.max(48,hud.size*.12):54;
 woodPlaque(scene,x,y,w,h,14,'wood_flat',{routeArt:'locationRibbon'});
 const trim=scene.add.graphics().setDepth(14.2);
 trim.lineStyle(2,0xf2cc82,.82); // carved-gold highlights on the painted wood, not a second plate
 trim.strokeRoundedRect(x-w*.47,y-h*.39,w*.94,h*.78,12);
 const t=label(scene,x,y,text,35,'#fff5d5',{stroke:'#5b2b1d',strokeThickness:4}).setDepth(15).setData({routeText:'locationRibbon'});
 fitMapText(t,w*.91,h*.80);
}
function themedCTA(scene,x,y,w,h,copy,{art,id,icon,iconSide=-1,flip=false,glow=null,depth=43,action,actionId,callback,plaqueKey='plevel'}){
 if(glow!==null){
  const aura=scene.add.graphics().setPosition(x,y).setDepth(depth-.2);
  aura.fillStyle(glow,.14).fillEllipse(0,0,w+8,h+8);
  aura.lineStyle(5,glow,.48).strokeEllipse(0,0,w+4,h+4);
  if(!motionReduced())scene.tweens.add({targets:aura,alpha:{from:.60,to:1},duration:1000,yoyo:true,repeat:-1,ease:'Sine.inOut'});
 }
 woodPlaque(scene,x,y,w,h,depth,plaqueKey,{routeArt:art,routeId:id});
 if(icon){
  const iconX=x+iconSide*w*.40;
  const im=fit(scene.add.image(iconX,y,icon),h*.59,h*.62).setDepth(depth+1).setData({routeArt:'navigationIcon',routeId:id});
  if(flip)im.setFlipX(true);
 }
 const tx=x-(icon?iconSide*w*.025:0);
 const t=label(scene,tx,y,copy,Math.min(42,h*.46),'#fff3c2',{stroke:'#663115',strokeThickness:5}).setDepth(depth+2)
  .setData({routeText:art,routeId:id});
 fitMapText(t,w*(icon?.65:.75),h*.60);
 const hit=tap(scene,x,y,w,h,action,actionId,callback,depth+3);
 return hit;
}
function drawModeCTA(scene,mode,act,hud=null){
 const x=hud?.x??250,y=hud?.y??176,w=hud?.size??400,h=w*.21,copy=modeCopy(mode),targetWild=mode!=='wild';
 themedCTA(scene,x,y,w,h,copy.cta,{
  art:'modeCTA',id:'button',icon:targetWild?'chaos_gate':'b_strawberry',
  glow:targetWild?0xe9a4ff:0xb8ed8c,depth:43,action:'mode',actionId:'button',callback:act
 });
}
function drawModePortal(scene,p,mode,act){
 const {x,y,hit}=p,copy=modeCopy(mode),targetWild=mode!=='wild';
 const layout=portalArtwork(scene,p,targetWild?0xf1adff:0xd9ff9d,true,{routeArt:'modePortal'});
 // A real berry motif distinguishes the forest-switch portal from level navigation arrows.
 fit(scene.add.image(x,layout.py,targetWild?'b_blackberry':'b_strawberry'),layout.w*.32,layout.h*.42).setDepth(5.8).setData({routeArt:'modePortalIcon'});
 portalPlaque(scene,p,layout,copy.portal,'modePortal','near-level2');
 tap(scene,x,y,hit.hw*2,hit.hh*2,'mode','near-level2',act,9);
}
function switchPreviewMode(scene,view){
 previewIndex=PREVIEW_ORDER.indexOf(view.map.mode==='wild'?'border':'magic');scene.scene.restart();
}
function mount(scene,view,{Campaign,mobile=false,switchMap=null}){
 const map=view.map,state=Campaign.read(),g=geometry(map,mobile,Campaign);
 scene._routeView={...view,geometry:g};
 const unlocked=Campaign.unlocked(state),done=new Set(state.done);
 const released=map.levels.length>0;
 const mockCount=Math.min(5,Math.max(1,Math.floor(map.levels.length/3)));
 const range=view.demo?'макет 41–60':released?map.first+'–'+map.last:'Скоро';
 const topPreview=view.preview&&['border','valley','magic','wildwood'].includes(map.id);
 const text=topPreview?'Обзор '+(view.previewIndex+1)+'/5  ·  '+(view.demo?range:map.title):map.title+'  ·  '+range;
 locationRibbon(scene,text,map.hud?.subtitle);
 const changeMode=view.preview?()=>switchPreviewMode(scene,view):typeof switchMap==='function'?()=>switchMap():null;
 drawModeCTA(scene,map.mode,changeMode,map.hud?.mode);
 if(g.modePortal)drawModePortal(scene,g.modePortal,map.mode,changeMode);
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
  const changer=(x,y,w,h,d,copy)=>{
   themedCTA(scene,x,y,w,h,copy,{art:'previewCTA',id:d,icon:'ui_back',iconSide:d,flip:d>0,depth:55,action:'preview',actionId:d,callback:()=>move(scene,view,d,Campaign),plaqueKey:w<300?'btn':'plevel'});
  };
  if(topPreview){
   // These owner maps place levels at the lower edge. Use only the free top-right preview area.
   changer(1370,78,250,84,-1,'Назад');changer(1650,78,250,84,1,'Далее');
  }else{
   const noteText=(view.demo?'Макет: уровни не игровые':'Обзор '+(view.previewIndex+1)+'/5 · без сохранения');
   woodPlaque(scene,W/2,957,330,38,53,'wood_flat',{routeArt:'previewNote'});
   fitMapText(label(scene,W/2,957,noteText,23,'#fff2c8',{stroke:'#61331d',strokeThickness:3}).setDepth(55),312,32);
   changer(576,1006,430,92,-1,'Предыдущий фон');changer(1360,1006,430,92,1,'Следующий фон');
  }
  if(!released)badge(scene,W/2,475,'Уровни этой локации ещё не добавлены',35).setDepth(15);
 }
 arrival(scene,g,view);
 return g;
}
return {SHEETS,BY_MODE,PREVIEW_ORDER,OWNER_LAYOUT,OWNER_ADJUSTMENTS,OWNER_MODE_PORTALS,MAP_BOTTOM_SAFE,MAP_EDGE_SAFE,footerLayout,hudHitBoxes,configuredPage,activePages,clampPage,previewRequested,prepare,preload,geometry,mapBackground,mount};
});
