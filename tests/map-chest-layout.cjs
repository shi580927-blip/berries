const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync(process.argv[2]||'src/runtime_stable_v10.js','utf8');
const read=e=>{const m=src.match(e);assert.ok(m);return new Function('return '+m[1])()};
const defaults=read(/const defaults=(\[[\s\S]*?\]);/);
const sites=read(/const sites=(\{3:\[[^;]+\});/);
const a=src.indexOf('function trailChestPosition'),b=src.indexOf('function outsideClose',a);
const place=new Function('W','H',src.slice(a,b)+'return trailChestPosition')(1920,1080);
const overlap=(x,y,w,h,o)=>Math.abs(x-o.x)<=w/2+o.hw&&Math.abs(y-o.y)<=h/2+o.hh;
for(const mobile of [false,true]){
 const levels=defaults.map(([x,y,scale],i)=>{
   const n=i+1,size=(n%5===0||n===1)?88:70;
   const nearest=Math.min(...defaults.filter((_,j)=>j!==i).map(([a,b])=>Math.hypot(x-a,y-b)));
   const diameter=size*scale*(mobile?Math.max(1,Math.min(1.35,(nearest-8)/(size*scale))):1);
   return {x,y,hw:diameter/2+8,hh:diameter/2+8,diameter};
 });
 for(const portals of [[2,5,8,12,16,20,24,28],[2,7,12,17,22,27]]){
   const obstacles=levels.concat(portals.map(n=>{const p=levels[n-1];return {...p,hw:p.diameter*.86,hh:p.diameter*.71}}));
   for(const [n,at] of Object.entries(sites))for(const caption of [178,420]){
     const [x,y]=place(at,caption,obstacles),cw=Math.max(caption,164)+12;
     assert.ok(!obstacles.some(o=>overlap(x,y+18,cw,160,o)), 'chest '+n+' (mobile '+mobile+') has room');
     assert.ok(x-cw/2>0&&x+cw/2<1920&&y-62>0&&y+98<945);
   }
 }
}
assert.match(src,/const hit=this\.add\.zone\(x,y\+10,164,136\)\.setDepth\(4\.4\)/);
assert.match(src,/captionHit\.on\('pointerdown',claim\)/);
console.log('PASS: all chest positions leave space for level and portal hit areas, in desktop and touch layouts');
