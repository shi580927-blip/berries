import assert from 'node:assert/strict';
import {Expedition,RESOURCES,PATHS,KEY} from '../src/rules.mjs';
import {Save} from '../src/save.mjs';
import {solve,nextAction,move} from './agent.mjs';
import {runs,legalMoves} from '../../moon-mail/src/core.mjs?v=3';
const fresh=()=>new Expedition(71411),json=g=>JSON.stringify(g.export());
let g=fresh(),old=json(g);assert(!g.swap(0,48).ok);assert.equal(json(g),old);assert(!g.choose('unknown').ok);assert.equal(json(g),old);assert(!g.command('bridge').ok);assert.equal(json(g),old);
assert(g.choose('short').ok);assert.equal(g.turn,0);assert(!g.bridge);assert.equal(g.credit(0,5),1);assert.equal(g.carry.fuel,2);assert.equal(g.credit(0,1),1);assert.equal(g.carry.fuel,0);g.stock.fuel=6;assert.equal(g.credit(0,6),0);assert.equal(g.stock.fuel,6);
g=fresh();g.choose('short');g.brake();let result=g.swap(...move(g));assert(result.events.some(e=>e.kind==='held'));assert.equal(g.pos,0);assert.equal(g.hold,false);assert.equal(g.turn,1);result=g.swap(...move(g));assert.equal(g.pos,1);assert(result.events.some(e=>e.kind==='travel'));
g=fresh();g.pos=2;old=json(g);assert.equal(g.swap(...legalMoves(g.board.board)[0]).reason,'choose-route');assert.equal(json(g),old);g.choose('short');g.stock.tools=2;const fuel=g.stock.fuel;assert(g.command('bridge').ok);assert.equal(g.turn,1);assert(g.bridge);assert.equal(g.stock.tools,0);assert.equal(g.stock.fuel,fuel);assert.equal(g.pos,2);result=g.swap(...move(g));assert.equal(g.pos,3);assert.equal(g.choose('long').ok,false);
g=fresh();g.choose('short');g.pos=2;result=g.swap(...move(g));assert.equal(g.pos,2);assert(result.events.some(e=>e.kind==='blocked'&&e.reason==='bridge'));assert.equal(g.stock.fuel,result.before.stock.fuel+(result.gains.fuel||0));
g=fresh();g.route='long';g.pos=6;g.stock.food=1;g.turn=11;assert(g.command('snail').ok);assert(g.snail);assert.equal(g.deadline,14);assert.equal(g.turn,12);assert.equal(g.status,'playing');old=json(g);assert(!g.command('snail').ok);assert.equal(json(g),old);
g=fresh();g.route='long';g.pos=6;g.stock.light=1;g.stock.fuel=2;const events=[];g.advance(events);assert.equal(g.pos,7);assert.equal(g.stock.light,0);assert.equal(g.stock.fuel,1);assert(events.some(e=>e.kind==='travel'));assert.equal(g.blocking(),'signal');
g=fresh();g.route='short';g.bridge=true;g.pos=4;g.stock.mail=0;g.stock.fuel=0;assert(g.command('parcel').ok);assert.equal(g.stock.mail,1);assert.equal(g.stock.fuel,1);old=json(g);assert(!g.command('parcel').ok);assert.equal(json(g),old);
g=fresh();g.route='short';g.bridge=true;g.signal=true;g.pos=8;g.stock.mail=2;g.stock.fuel=3;g.turn=11;result=g.swap(...move(g));assert.equal(g.status,'won','arrival on the deadline wins');assert.equal(g.pos,9);old=json(g);assert(!g.swap(0,1).ok);assert(!g.command('tea').ok);assert.equal(json(g),old);
g=fresh();g.turn=11;g.stock.light=2;assert(g.command('signal').ok);assert.equal(g.status,'lost');assert.equal(g.pos,0);
g=fresh();old=g.turn;const shuffled=g.shuffle();assert(shuffled.ok);assert.equal(g.turn,old);assert.equal(g.pos,0);assert(!g.shuffle().ok);
let actions=0,arrivals={short:0,long:0},bonuses={short:0,long:0};
for(const route of ['short','long'])for(let n=0;n<75;n++){
 const run=new Expedition(71411+n*137);let safety=0;
 while(run.status==='playing'&&safety++<40){
  const snapshot=json(run),first=move(run);assert.equal(json(run),snapshot,'advice cannot alter the board or route');assert(first);
  const a=nextAction(run,route,true,false),before=run.state();const r=a.kind==='route'?run.choose(a.route):a.kind==='command'?run.command(a.action):run.swap(...a.pair);assert(r.ok);if(!r.free)actions++;
  if(a.kind==='swap'){
   assert.equal(run.turn,before.turn+1);assert.equal(r.match.ok,true);
   const travel=r.events.find(e=>e.kind==='travel');if(travel){const path=PATHS[route];assert.equal(path[path.indexOf(travel.from)+1],travel.to);assert.equal(run.stock.fuel,before.stock.fuel+(r.gains.fuel||0)-1);}
   for(const resource of RESOURCES)assert(run.stock[resource.key]>=0&&run.stock[resource.key]<=resource.cap);
   const uidTypes=new Map();for(const phase of r.match.phases)phase.board.filter(Boolean).forEach(t=>{if(uidTypes.has(t.uid))assert.equal(t.type,uidTypes.get(t.uid));else uidTypes.set(t.uid,t.type);});
  }
  assert.equal(runs(run.board.board).length,0);assert(legalMoves(run.board.board).length);
  const restored=Expedition.restore(run.export());assert.deepEqual(restored.export(),run.export());
 }
 assert.notEqual(run.status,'playing');arrivals[route]+=Number(run.status==='won');bonuses[route]+=Number(route==='short'?run.parcel:run.snail);
}
assert(arrivals.short>=45&&arrivals.long>=45);assert(bonuses.short>0&&bonuses.long>0);
const memory={},storage={getItem:k=>memory[k]||null,setItem:(k,v)=>memory[k]=v};const store=new Save(storage);g=store.start();g.choose('long');g.swap(...move(g));store.checkpoint(g);const resumed=new Save(storage).resume();assert.deepEqual(resumed.export(),g.export());
for(const route of ['short','long']){const winner=Array.from({length:15},(_,i)=>solve(71411+i*137,route)).find(x=>x.status==='won');assert(winner);store.checkpoint(winner);const best=store.state.best[route];store.checkpoint(winner);assert.equal(store.state.best[route],best);}
assert(store.state.awards.short&&store.state.awards.long&&store.state.awards.parcel&&store.state.awards.snail);
const broken=new Save({getItem:()=>'{broken',setItem:()=>{}});assert.equal(broken.resume(),null);const bad=fresh().export();bad.stock.fuel=-1;assert.throws(()=>Expedition.restore(bad));
const blocked=new Save({getItem:()=>null,setItem:()=>{throw Error('quota')}});blocked.start();assert.equal(blocked.available,false);
console.log('PASS Express rules:',actions,'actions, both routes, route locks, supplies, repairs, signals, fog, brakes, optional deliveries, deadline edges, exact saves and field identity',arrivals);
