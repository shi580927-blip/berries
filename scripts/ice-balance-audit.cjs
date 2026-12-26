/* Headless diagnostic using the actual Play rule methods and wild swap wrapper.
 * Visual effects and waits are stubbed; deterministic greedy policy is not a human playtest.
 * Usage: node scripts/ice-balance-audit.cjs [trials=8] [extraMoves=0]
 */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const Campaign=require('../src/campaign.js'),G=require('../src/gameplay_cycle_3_core.js'),Wild=require('../src/wild_berries_core.js');
const trials=Number(process.argv[2]||8),extra=Number(process.argv[3]||0),types=['strawberry','raspberry','blueberry','gooseberry','blackberry','cloudberry'];
const wildOrder=[1,2,11,4,16,5,12,7,21,9,13,6,17,8,22,10,14,18,3,23,15,19,24,20,25,27,26,29,28,30];
let rng=0,current;
const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
const M=Object.create(Math);M.random=random;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const noop=()=>{},FX=new Proxy({},{get:()=>noop});
function sprite(){const obj={active:true,x:0,y:0,angle:0,scaleX:1,scaleY:1,alpha:1,d:{}};return Object.assign(obj,{setData(k,v){if(typeof k==='object')Object.assign(this.d,k);else this.d[k]=v;return this},getData(k){return this.d[k]},setInteractive(){return this},removeAllListeners(){return this},on(){return this},setScale(x,y=x){this.scaleX=x;this.scaleY=y;return this},setPosition(x,y){this.x=x;this.y=y;return this}})}
const timers=[];
const Phaser={Scene:class{},Utils:{Array:{GetRandom:a=>a[Math.floor(random()*a.length)],Shuffle:shuffle}},Math:{Between:(a,b)=>a+Math.floor(random()*(b-a+1))}};
const c={Phaser,Math:M,console,setTimeout:noop,clearTimeout:noop,setInterval:fn=>{timers.push(fn);return timers.length},clearInterval:noop,Date,navigator:{maxTouchPoints:0}};c.window=c;
const campaign={...Campaign,read:()=>({mode:'wild',active:{id:1,freezeLeft:0}}),advanceWildTurn:()=>({jump:++current.turns%3===0})};
Object.assign(c,{BerriesCampaign:campaign,BerriesGameplay3:G,BerriesWildCore:{...Wild,chooseJump:(grid,blocked)=>Wild.chooseJump(grid,blocked,random)},BerriesLifecycle:{paused:false,wait:async()=>{}},BerriesI18n:{t:x=>x},__berriesGame:{scene:{keys:{}}}});
vm.createContext(c);const src=fs.readFileSync('src/vertical_slice.js','utf8'),klass=src.slice(src.indexOf('class Play extends Phaser.Scene'),src.indexOf('const game=new Phaser.Game'));
vm.runInContext(`const W=1920,H=1080,R=8,C=8,CELL=96,BX=(W-C*CELL)/2,BY=150,TYPES=${JSON.stringify(types)},Campaign=window.BerriesCampaign,LV=Campaign.LEVELS,pause=ms=>window.BerriesLifecycle.wait(ms),inBounds=(r,c)=>r>=0&&r<8&&c>=0&&c<8;${klass};window.TestPlay=Play`,c);
const p=new c.TestPlay();c.__berriesGame.scene.keys.Play=p;
vm.runInContext(fs.readFileSync('src/runtime_stable_v10.js','utf8'),c);timers.shift()();
vm.runInContext(fs.readFileSync('src/wild_berries_runtime.js','utf8'),c);timers.shift()();
assert(p.__berriesWildModes&&p.__berriesStableV10);
function newPlay(n,seed){
 rng=seed;const s=new c.TestPlay();current=s;s.init({n});s.cfg=process.env.BERRIES_USE_CANDIDATE==='1'?Campaign.wildLevel(n):Campaign.LEVELS[wildOrder[n-1]]; // original restored layout, or final candidate
 s.moves=s.cfg.m+extra;s.goals=s.cfg.g.map(([type,id,need])=>({type,id,need,done:0}));s.score=0;s.busy=false;s.turns=0;s._wildJumpCount=0;s.attemptId=1;s._wildModal=null;s._wildTurnInProgress=false;s._wildJumpCount=0;
 s.board=Array.from({length:8},()=>Array(8).fill(null));s.cell=Array.from({length:8},()=>Array.from({length:8},()=>({ice:0,block:null})));s.spr=Array.from({length:8},()=>Array(8).fill(null));
 s.cfg.ice.forEach(([r,c,h])=>s.cell[r][c].ice=h);s.cfg.ac.forEach(([r,c])=>s.cell[r][c].block='acorn');s.cfg.root.forEach(([r,c])=>s.cell[r][c].block='roots');
 Object.assign(s,{scene:{isActive:()=>true},fx:FX,tweens:{add:o=>{o.onComplete?.();return{}},killTweensOf:noop},music:FX,drawAll(){for(let r=0;r<8;r++)for(let c=0;c<8;c++)this.render(r,c)},render(r,c){this.spr[r][c]=this.board[r][c]?sprite():null},hideHint:noop,scheduleHint:noop,updateHud:noop,kingReact:noop,iceShards:noop,burst:noop,lineFx:noop,bombFx:noop,rainbowFx:noop,specialCreateFx:noop,showSpecialInfo:noop,fxAllow:()=>false,comboCelebration:noop,move:async()=>{},hopWildBerry:async()=>{},win(){this.finished='win';this.busy=true},lose(){this.finished='lose';this.busy=true}});
 s.seed();s.drawAll();s.syncWildBerries();return s;
}
function candidates(s){return G.legalMoves(s.board,G.blockedCells(s.cell))}
function rate(s,a,b){
 const beforeA=s.board[a.r][a.c],beforeB=s.board[b.r][b.c];s.swapData(a,b);
 let hits=G.tileMatches(s.board),sp=Number(!!beforeA.sp)+Number(!!beforeB.sp);
 if(beforeA.sp==='rainbow'||beforeB.sp==='rainbow'){const id=beforeA.sp==='rainbow'?beforeB.id:beforeA.id;hits=new Set();s.board.forEach((row,r)=>row.forEach((it,c)=>{if(it?.id===id)hits.add(G.key(r,c))}));hits.add(G.key(a.r,a.c));hits.add(G.key(b.r,b.c))}
 else if(sp){if(beforeA.sp)hits.add(G.key(b.r,b.c));if(beforeB.sp)hits.add(G.key(a.r,a.c));hits=s.expandSpecials(hits)}
 const unmet=t=>s.goals.some(g=>g.type===t&&g.done<g.need),remaining=s.goals.filter(x=>x.type==='berry'&&x.done<x.need).map(x=>x.id);
 let score=0,neighbors=new Set();for(const hit of hits){const [r,c]=hit.split(',').map(Number),cell=s.cell[r][c],item=s.board[r][c];score+=1;if(cell.ice)score+=unmet('ice')?17:4;if(remaining.includes(item?.id))score+=5;for(const [dr,dc] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const q=s.cell[r+dr]?.[c+dc];if(q?.block)neighbors.add(G.key(r+dr,c+dc))}}
 for(const h of neighbors){const [r,c]=h.split(',').map(Number),q=s.cell[r][c];if(q.block==='roots')score+=unmet('roots')?12:3;if(q.block==='acorn')score+=unmet('acorn')?12:3;}
 if(!sp&&hits.size>=4)score+=5+(hits.size>=5?3:0);s.swapData(a,b);return score+random()*.01;
}
async function trial(n,seed){const s=newPlay(n,seed);let turns=0;while(!s.finished&&s.moves>0&&turns++<s.cfg.m+extra+4){let list=candidates(s);if(!list.length){s.shuffleBoard();s.drawAll();list=candidates(s);if(!list.length)break;}list.forEach(m=>m.value=rate(s,m.a,m.b));list.sort((a,b)=>b.value-a.value);const best=list[0];await s.swap(best.a,best.b)}return {win:s.finished==='win'||s.allDone(),moves:s.moves,turns:s.turns,jumps:s._wildJumpCount,left:s.goals.map(g=>Math.max(0,g.need-(g.type==='score'?s.score:g.done)))};}
(async()=>{for(const n of wildOrder.map((id,i)=>Campaign.LEVELS[id].ice.length?i+1:null).filter(Boolean)){const results=[];for(let i=0;i<trials;i++)results.push(await trial(n,1234567+n*10000+i));const wins=results.filter(r=>r.win);console.log(JSON.stringify({n,ice:Campaign.LEVELS[wildOrder[n-1]].ice.length,moves:(process.env.BERRIES_USE_CANDIDATE==='1'?Campaign.wildLevel(n):Campaign.LEVELS[wildOrder[n-1]]).m+extra,wins:wins.length,trials,meanMovesLeftOnWin:wins.length?+(wins.reduce((a,r)=>a+r.moves,0)/wins.length).toFixed(1):null,totalJumps:results.reduce((a,r)=>a+r.jumps,0)}));}})().catch(e=>{console.error(e);process.exitCode=1});
