const assert=require('node:assert/strict'),fs=require('node:fs');
const code=fs.readFileSync('src/runtime_stable_v10.js','utf8');
assert.ok(!code.includes('victoryCoinBurst'));
assert.match(code,/fxAllow\('combo-vfx',220\)/);
assert.ok(!code.includes('comboMixProgress'));
function compile(reduced,bx,cell,button){
  const a=code.indexOf('p.juicyComboBurst='),b=code.indexOf('\n  const baseClearCells',a);
  return new Function('window','Phaser','W','H','FONT','BX','BY','R','C','CELL','TYPES','fit','Math',
    'const p={};'+code.slice(a,b)+';return p')(
    {matchMedia:()=>({matches:reduced}),BerriesI18n:{t:k=>k},document:button?{getElementById:()=>({getBoundingClientRect:()=>button})}:undefined},
    {Math:{Clamp:(v,min,max)=>Math.min(max,Math.max(min,v))}},1920,1080,'Arial',bx,cell===110?130:150,8,8,cell,['strawberry','raspberry','blueberry'],
    (n,w,h)=>n.setScale(Math.min(w/n.width,h/n.height)),Object.assign(Object.create(Math),{random:(()=>{let seed=2026;return()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)})()})
  );
}
function mock(){
  const nodes=[],tweens=[],killed=[],counters=[],paint=[];
  const node=(kind,x,y)=>{
    const n={kind,x,y,active:true,width:240,height:240,scaleX:1,alpha:1,
      setOrigin(){return this},setDepth(){return this},setAngle(a){this.angle=a;return this},
      setScale(s){this.scaleX=s;return this},setAlpha(a){this.alpha=a;return this},setPosition(x,y){this.x=x;this.y=y;return this},clear(){paint.length=0;return this},
      fillStyle(){return this},fillRoundedRect(){return this},lineStyle(w,color,alpha){this.lineWidth=w;this.tint=color;this.lineAlpha=alpha;return this},strokeRoundedRect(){paint.push(['rect']);return this},lineBetween(){return this},
      strokeCircle(){paint.push(['circle']);return this},fillEllipse(x,y,w,h){paint.push(['ellipse',x,y,w,h]);return this},beginPath(){return this},moveTo(){return this},lineTo(){return this},closePath(){return this},strokePath(){paint.push(['trail',this.lineWidth,this.tint]);return this},fillPath(){paint.push(['star']);return this},
      add(list){this.list=list;return this},destroy(){this.active=false}
    };nodes.push(n);return n;
  };
  const scene={add:{container:(...args)=>node('badge',...args),graphics:()=>node('paint'),
    text:(x,y,text)=>Object.assign(node('text',x,y),{text}),image:(x,y,key)=>Object.assign(node('fruit',x,y),{key})},
    textures:{exists:()=>true},tweens:{killTweensOf:n=>killed.push(n),addCounter:config=>{
      const tween={config,stopped:false,stop(){this.stopped=true},at(ms){if(!this.stopped)config.onUpdate({getValue:()=>ms})},end(){if(!this.stopped)config.onComplete()}};counters.push(tween);return tween;
    }},fxTween:(n,c)=>tweens.push({n,c})};
  return {nodes,tweens,killed,scene,counters,paint};
}
const origin={x:780,y:420,types:['blueberry','strawberry']};
for(const [bx,cell] of [[576,96],[520,110]]){
 const h=mock();Object.assign(h.scene,compile(false,bx,cell));const call=chain=>h.scene.comboCelebration(chain,origin);
 call(2);const first=h.scene._comboBadge;assert.equal(first.list[1].text,'×2');
 assert.equal(h.nodes.filter(n=>n.kind==='fruit').length,10);
 h.counters[0].at(410);assert.ok(h.paint.filter(p=>p[0]==='trail').length>=8);assert.ok(h.paint.some(p=>p[0]==='ellipse'));
 assert.ok(h.nodes.filter(n=>n.kind==='fruit').every(n=>['b_blueberry','b_strawberry'].includes(n.key)));
 call(3);assert.deepEqual(h.killed,[first]);assert.equal(first.active,false);
 assert.equal(h.nodes.filter(n=>n.kind==='badge'&&n.active).length,1);assert.equal(h.scene._comboBadge.list[1].text,'×3');
 call(4);assert.equal(h.scene._juicyVolleys.length,2,'bounded to two overlapping volleys');assert.ok(h.counters[0].stopped);
 assert.equal(h.nodes.filter(n=>n.kind==='fruit'&&n.active).length,35);
 h.counters[2].at(360);assert.ok(h.paint.filter(p=>p[0]==='trail').length>=20,'x4 broad six-color comet trails');
 const boardRight=bx+8*cell,boardBottom=(cell===110?130:150)+8*cell;
 h.counters[2].at(720);
 for(const n of h.nodes.filter(n=>n.kind==='fruit'&&n.active&&n.alpha>0))assert.ok(n.x<=bx||n.x>=boardRight||n.y<=130||n.y>=boardBottom,'full playable board visible after .58s');
 assert.ok(h.scene._comboBadge.x+239<bx,'annotation remains outside board');
 for(const {c} of h.tweens){assert.ok(c.duration<=2550);if(c.alpha?.duration)assert.ok((c.alpha.delay||0)+c.alpha.duration<=2550)}
 h.counters[1].end();h.counters[2].end();assert.equal(h.scene._juicyVolleys.length,0);assert.equal(h.nodes.filter(n=>n.kind==='fruit'&&n.active).length,0);
}
const reduced=mock();Object.assign(reduced.scene,compile(true,576,96));reduced.scene.comboCelebration(3,origin);
assert.equal(reduced.nodes.filter(n=>n.kind==='fruit').length,0);
assert.deepEqual(reduced.paint.map(x=>x[0]),['rect',...Array(8).fill('star')]);
assert.equal(reduced.scene._comboBadge.list[1].text,'×3');assert.equal(reduced.tweens[0].c.duration,2550);assert.equal(reduced.counters[0].config.duration,650);
assert.equal(reduced.scene._juicyVolleys.length,1);reduced.scene._juicyVolleys[0].dispose(true);assert.equal(reduced.scene._juicyVolleys.length,0);assert.ok(reduced.counters[0].stopped);
console.log('PASS premium combo: authored berry sprites, six luminous trails, actual source types, bounded volleys, clear board by 580ms, 2550 ms ordinal annotation, reduced-motion and cleanup');
for(const [width,bx] of [[682,576],[568,520],[480,520]]){
 const game=mock(),height=width*1080/1920,canvas={left:0,top:0,width,height},button={left:8,right:50,top:height-50,bottom:height-8,width:42,height:42};
 game.scene.sys={game:{canvas:{getBoundingClientRect:()=>canvas}}};
 Object.assign(game.scene,compile(false,bx,(1920-2*bx)/8,button));game.scene.comboCelebration(4,origin);
 const badge=game.scene._comboBadge,t=game.tweens[0].c;assert.ok(t.scale.value>=.64);
 const left=(badge.x-239*t.scale.value)*width/1920,bottom=(badge.y+76*t.scale.value)*height/1080;
 assert.ok(left>=button.right+5||bottom<button.top,'annotation clears fullscreen at '+width+' CSS px');
}
console.log('PASS combo annotation avoids HTML fullscreen at three landscape widths');
