import assert from 'node:assert/strict';
import {Game,Random,CHARGE,adjacent,runs,legalMoves} from '../src/core.mjs';
import {LEVELS,freeLevel} from '../src/story.mjs';
import {Record,KEY} from '../src/record.mjs';
import {bestAction,solve} from './solver.mjs';
assert.equal(LEVELS.length,12);assert(LEVELS.every(l=>l.before&&l.after&&l.goals.length));
assert(!adjacent(6,7));assert(adjacent(6,13));assert(!adjacent(-1,0));
let actions=0,won=0;
for(const level of LEVELS)for(let seed=1;seed<=15;seed++){
 const game=new Game(level,level.seed+seed*79);assert.equal(runs(game.board).length,0);assert(legalMoves(game.board).length);
 const before=JSON.stringify(game.export());assert(!game.swap(0,48).ok);assert.equal(JSON.stringify(game.export()),before,'invalid non-neighbour swap is inert');
 for(let n=0;n<120&&!game.finished;n++){
   const action=bestAction(game);assert(action,'settled board always has an action');
   const moves=game.moves;const previous=game.board.map(t=>({...t}));const result=action.kind==='lantern'?game.lantern(action.at):game.swap(action.a,action.b);assert(result.ok);actions++;
   const bonus=result.phases.reduce((n,p)=>n+(p.bonus||0),0);assert.equal(game.moves,moves-(action.kind==='swap'?1:0)+bonus);
   assert.equal(game.board.length,49);assert(game.board.every(Boolean));assert.equal(new Set(game.board.map(t=>t.uid)).size,49);
   assert.equal(runs(game.board).length,0,'all cascades end on a settled board');if(!game.finished)assert(legalMoves(game.board).length,'no dead boards');
   let prior=previous;
   for(const phase of result.phases){
     const beforeByUid=new Map(prior.filter(Boolean).map((tile,i)=>[tile.uid,{tile,at:prior.indexOf(tile)}]));
     phase.board.forEach((tile,at)=>{if(!tile)return;const old=beforeByUid.get(tile.uid);if(!old)return;assert.equal(tile.type,old.tile.type,'an existing piece never changes its fruit');if(phase.kind==='fall'){assert.equal(at%7,old.at%7,'gravity cannot move a piece sideways');assert(at>=old.at,'gravity cannot move an existing piece upward');}if(['clear','express'].includes(phase.kind))assert.equal(at,old.at,'clearing and mail counters cannot reposition survivors');});
     if(phase.kind==='shuffle')assert(['manual','no-moves','cascade-limit'].includes(phase.reason),'every reshuffle has an explicit reason');
     prior=phase.board;
   }
   assert(game.energy>=0&&game.energy<=9);assert(game.moves>=0);
   assert.equal(game.sealsCleared+game.seals.size,level.seals.length);
   if(n%5===0){const restored=Game.restore(game.export());assert.deepEqual(restored.export(),game.export());}
 }
 if(game.won())won++;assert(game.finished,'attempt must terminate');
 assert.equal(game.swap(0,1).ok,false,'completed attempts do not keep accepting moves');
}
// A winning cascade must finish falling, without replacing the whole winning field.
const victory=new Game({...LEVELS[0],goals:[{kind:'goods',type:0,need:1}]},9);
const winning= victory.swap(7,14);assert(victory.won());assert(winning.phases.some(p=>p.kind==='clear'&&p.chain===2));assert(!winning.phases.some(p=>p.kind==='shuffle'),'victory is not a reason to reshuffle');
// Explicit special creation and propagation, independent of lucky refills.
const g=new Game({...LEVELS[0],moves:100,goals:[{kind:'goods',type:0,need:999}]},43);
const simple=()=>Array.from({length:49},(_,i)=>({uid:i+1,type:(i%7+Math.floor(i/7)*2)%6,special:null}));
g.board=simple();for(let c=0;c<4;c++)g.board[14+c].type=0;
g.resolve();assert(g.board.some(t=>t.special==='row'),'a horizontal four creates a row special');
g.board=simple();for(let r=0;r<5;r++)g.board[r*7+3].type=1;
g.resolve();assert(g.board.some(t=>t.special==='rainbow'),'a straight five creates a rainbow');
g.board=simple();for(const i of [16,17,18,10,24])g.board[i].type=2;
g.resolve();assert(g.board.some(t=>t.special==='bomb'),'a crossing creates a bomb');
g.board=simple();g.board[0].special='row';g.board[3].special='column';g.board[24].special='bomb';
const expanded=g.expand(new Set([0]));assert(expanded.has(3)&&expanded.has(24)&&expanded.has(25),'specials chain through row, column and bomb');
g.energy=CHARGE;g.light=0;g.finished=false;const count=g.moves;assert(g.lantern(24).ok);assert.equal(g.moves,count);assert.equal(g.light,1);assert.equal(g.energy,0,'lantern cannot charge itself');
g.finished=false;g.usedShuffle=false;const shMoves=g.moves;assert(g.shuffle().ok);assert(!g.shuffle().ok);assert.equal(g.moves,shMoves);
// Express mail is predictable, survives reload, and cannot be farmed every move.
const courier=new Game({...LEVELS[2],moves:40,goals:[{kind:'express',need:99}]},93821);
const deadline=courier.express.left,untouched=JSON.stringify(courier.export());assert(!courier.swap(0,48).ok);assert.equal(JSON.stringify(courier.export()),untouched);
const firstExpress=bestAction(courier);const firstResult=firstExpress.kind==='swap'?courier.swap(firstExpress.a,firstExpress.b):courier.lantern(firstExpress.at);assert(firstResult.ok);
assert.equal(courier.expressDelivered,1,'a reachable urgent letter can be delivered intentionally');assert.equal(courier.express,null);assert.equal(courier.expressWait,2);
assert.deepEqual(Game.restore(courier.export()).export(),courier.export(),'mail cooldown survives restoration');
const uidSet=new Set(courier.board.map(t=>t.uid));courier.express={uid:courier.board[0].uid,left:3};courier.expressWait=0;
for(let n=0;n<3;n++){const phases=[];courier.advanceExpress(phases);if(n<2)assert.equal(courier.express.left,2-n);else assert(phases.some(p=>p.event==='departed'),'unclaimed letter departs after exactly three player moves');}
const oldSave=new Game(LEVELS[2],118).export();delete oldSave.express;delete oldSave.expressWait;delete oldSave.expressDelivered;const upgraded=Game.restore(oldSave);assert.deepEqual(upgraded.board,oldSave.board);assert(upgraded.express,'v1 save gains mail without losing its board');
const memory={},storage={getItem:k=>memory[k]??null,setItem:(k,v)=>memory[k]=v};
const record=new Record(storage);assert.equal(record.unlocked(),1);assert.equal(record.begin(LEVELS[1]),null,'locked stations stay locked');
for(const level of LEVELS){let success=null;for(let n=1;n<=12;n++){const test=new Game(level,level.seed+n*79);if(solve(test)){success=test;break;}}assert(success,'all twelve stations are achievable');assert(record.complete(success));}
assert.equal(record.unlocked(),13);assert.equal(Object.keys(record.state.stars).length,12);assert(record.totalStars()<=36);
let free=record.begin(freeLevel(1));assert(free);assert(solve(free));assert(record.complete(free));assert.equal(record.state.freeDone,1);assert(record.complete(free));assert.equal(record.state.freeDone,1,'repeated completion cannot advance free route twice');
const restored=new Record(storage);assert.equal(restored.unlocked(),13);assert.equal(restored.state.freeDone,1);
const live=restored.begin(LEVELS[0]);restored.checkpoint(live);assert.deepEqual(Game.restore(new Record(storage).state.active).export(),live.export());
const broken=new Record({getItem:()=>'{broken',setItem:()=>{}});assert.equal(broken.unlocked(),1);
const blocked=new Record({getItem:()=>null,setItem:()=>{throw Error('quota')}});blocked.begin(LEVELS[0]);assert.equal(blocked.available,false);
assert.throws(()=>Game.restore({version:1,board:[]}));
console.log(`PASS Moon Mail: ${actions} real actions across 180 seeded attempts; ${won} wins; all stations, specials, cascades, lantern, shuffles, saves and complete route`);
