const assert=require('node:assert/strict'),fs=require('node:fs');
const code=fs.readFileSync('src/runtime_stable_v10.js','utf8');
assert.ok(!code.includes('victoryCoinBurst'));
assert.match(code,/fxAllow\('combo-vfx',220\)/);
assert.ok(!code.includes('comboMixProgress'));
function compile(reduced,bx,cell,button){
  const a=code.indexOf('p.comboCelebration=')+'p.comboCelebration='.length;
  const b=code.indexOf('\n  const baseClearCells',a);
  return new Function('window','Phaser','W','H','FONT','BX','C','CELL','return '+code.slice(a,b).trim().replace(/;$/,''))(
    {matchMedia:()=>({matches:reduced}),BerriesI18n:{t:k=>k},document:button?{getElementById:()=>({getBoundingClientRect:()=>button})}:undefined}, {Math:{Clamp:(v,min,max)=>Math.min(max,Math.max(min,v))}},
    1920,1080,'Arial',bx,8,cell
  );
}
function mock(){
  const nodes=[],tweens=[],killed=[];
  const node=(kind,x,y)=>{
    const n={kind,x,y,active:true,width:240,setOrigin(){return this},setDepth(){return this},setAngle(a){this.angle=a;return this},
      setScale(){return this},fillStyle(){return this},fillRoundedRect(){return this},lineStyle(){return this},strokeRoundedRect(){return this},lineBetween(){return this},
      add(list){this.list=list;return this},destroy(){this.active=false}
    };nodes.push(n);return n;
  };
  const scene={add:{container:(...args)=>node('badge',...args),graphics:()=>node('frame'),
    text:(x,y,text)=>Object.assign(node('text',x,y),{text}),star:(x,y)=>node('star',x,y),rectangle:(x,y)=>node('confetti',x,y)},
    tweens:{killTweensOf:n=>killed.push(n)},fxTween:(n,c)=>tweens.push({n,c})};
  return {nodes,tweens,killed,scene};
}
for(const [bx,cell] of [[576,96],[520,110]]){
  const {nodes,tweens,killed,scene}=mock(),fn=compile(false,bx,cell);
  fn.call(scene,2);const first=scene._comboBadge;
  assert.equal(first.list[2].text,'×2');
  fn.call(scene,4);
  assert.deepEqual(killed,[first]);assert.equal(first.active,false);
  assert.equal(nodes.filter(n=>n.kind==='badge'&&n.active).length,1);
  assert.equal(scene._comboBadge.list[2].text,'×4');
  const bits=tweens.filter(({n})=>['star','confetti'].includes(n.kind));
  assert.equal(bits.length,32+44);assert.ok(bits.some(({n})=>n.kind==='star'));
  for(const {n,c} of bits){assert.ok(n.x<bx&&c.x<bx||n.x>bx+8*cell&&c.x>bx+8*cell)}
  assert.ok(scene._comboBadge.x+239<bx,'badge outside playable board');
  for(const {c} of tweens){
    assert.ok(c.duration<=2550);
    if(c.alpha?.duration)assert.ok((c.alpha.delay||0)+c.alpha.duration<=2550);
  }
}
const reduced=mock();
compile(true,576,96).call(reduced.scene,3);
assert.equal(reduced.tweens.length,1);
assert.equal(reduced.scene._comboBadge.list[2].text,'×3');
assert.equal(reduced.tweens[0].c.duration,2550);
console.log('PASS: one updated combo badge, visible stars and confetti off-board, 2550 ms cap and reduced-motion mode');

// Real fullscreen control is 42 CSS px, bottom-left with 8 px insets.
for(const [width,bx] of [[682,576],[568,520],[480,520]]){
  const game=mock(),height=width*1080/1920;
  const canvas={left:0,top:0,width,height};
  const button={left:8,right:50,top:height-50,bottom:height-8,width:42,height:42};
  game.scene.sys={game:{canvas:{getBoundingClientRect:()=>canvas}}};
  compile(false,bx,(1920-2*bx)/8,button).call(game.scene,4);
  const badge=game.scene._comboBadge,t=game.tweens[0].c;
  assert.ok(t.scale.value>=.64);
  const left=(badge.x-239*t.scale.value)*width/1920;
  const bottom=(badge.y+76*t.scale.value)*height/1080;
  assert.ok(left>=button.right+5||bottom<button.top,'badge clears the fullscreen button at '+width+' CSS px');
}
console.log('PASS: combo badge avoids the HTML fullscreen button at three landscape widths');
