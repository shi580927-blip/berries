const assert=require('node:assert/strict');
const {create,KEY,FREEZE_PRICE,FREEZE_TURNS}=require('../src/campaign.js');
const G=require('../src/gameplay_cycle_3_core.js');
const Wild=require('../src/wild_berries_core.js');
const old={version:1,lifePolicy:2,done:[1,2,3,4,5],coins:999,inventory:{hammer:2,shuffle:1,fan:3},lives:5,serial:0,purchaseTokens:[]};
const memory={[KEY]:JSON.stringify(old)},storage={getItem:k=>memory[k]??null,setItem:(k,v)=>memory[k]=v};
let c=create(storage);
assert.deepEqual(c.read().done,old.done);assert(memory[KEY+'_before_wild_modes']);
assert(c.setMode('wild'));assert.deepEqual(c.read().done,[]);assert.equal(c.unlocked(),1);
let token=c.begin(1);assert(token);assert.equal(c.setMode('calm'),false,'cannot change rules mid-level');
assert(c.win(token));assert.equal(c.win(token),false,'victory cannot pay twice');
assert(c.setMode('calm'));assert.deepEqual(c.read().done,old.done);assert.equal(c.read().coins,1079);
assert(c.claimTrailChest(5).ok);assert(!c.claimTrailChest(5).ok);assert(!c.claimTrailChest(10).ok);
assert(c.setMode('wild'));assert.deepEqual(c.read().done,[1]);
token=c.begin(2);assert(token);assert(!c.advanceWildTurn(token).jump);assert(!c.advanceWildTurn(token).jump);assert(c.advanceWildTurn(token).jump);
const before=c.read().coins;assert(c.freezeWild(token).ok);assert.equal(c.read().coins,before-FREEZE_PRICE);
assert(!c.freezeWild(token).ok,'double click must not spend twice');assert(!c.freezeWild(token+1).ok);
for(let i=0;i<FREEZE_TURNS;i++)assert(!c.advanceWildTurn(token).jump);
assert.equal(c.read().active.freezeLeft,0);
assert(!c.advanceWildTurn(token).jump);assert(!c.advanceWildTurn(token).jump);assert(c.advanceWildTurn(token).jump);
c.abandon(token);assert(!c.freezeWild(token).ok);
// Reload using the persisted save, including mode progress and chest receipts.
c=create(storage);assert.equal(c.read().mode,'wild');assert.deepEqual(c.read().done,[1]);
assert(c.setMode('calm'));assert.deepEqual(c.read().done,old.done);assert(!c.claimTrailChest(5).ok);
const s=c.read();s.modeProgress.wild=[1,2,3];memory[KEY]=JSON.stringify(s);assert(c.setMode('wild'));token=c.begin(4);
const freeBefore=c.read().coins;assert(c.freezeWild(token).free);assert.equal(c.read().coins,freeBefore);
c.abandon();token=c.begin(4);assert.equal(c.freezeWild(token).free,false,'free tutorial only once across retries');c.abandon();
const poor=c.read();poor.coins=0;memory[KEY]=JSON.stringify(poor);token=c.begin(4);assert.equal(c.freezeWild(token).reason,'coins');
const freshMem={},fresh=create({getItem:k=>freshMem[k]??null,setItem:(k,v)=>freshMem[k]=v});assert(fresh.setMode('wild'),'fresh saves can immediately pick wild');
assert.equal(Wild.count(1),0);assert.equal(Wild.count(2),1);assert.equal(Wild.count(4),2);assert.equal(Wild.count(30),5);
// Seeded random boards, holes, ice/rocks represented by blocked coordinates.
let seed=12345;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
let selected=0;
for(let trial=0;trial<180;trial++){
 const board=Array.from({length:6},()=>Array.from({length:6},()=>({id:'abcde'[Math.floor(random()*5)],wild:random()<.5})));
 if(G.tileMatches(board).size)continue;
 board[0][0].sp='line_h';
 const blocked=new Set(['1,1','4,4']),before=JSON.stringify(board),plan=Wild.chooseJump(board,blocked);
 assert.equal(JSON.stringify(board),before,'chooser never changes live board');
 if(!plan)continue;selected++;
 const {a,b}=plan;assert(!blocked.has(G.key(a.r,a.c))&&!blocked.has(G.key(b.r,b.c)));
 assert(board[a.r][a.c].wild||board[b.r][b.c].wild);assert(!board[a.r][a.c].sp&&!board[b.r][b.c].sp);
 const copy=board.map(row=>row.slice());[copy[a.r][a.c],copy[b.r][b.c]]=[copy[b.r][b.c],copy[a.r][a.c]];
 assert(G.tileMatches(copy).size>=3,'every selected jump creates a match');
}
assert(selected>0,'exercise actual beneficial plans');
// Public previews share the GitHub Pages origin: copy, never rewrite the live save.
const vm=require('node:vm'),fs=require('node:fs');
const isolated={[KEY]:JSON.stringify(old)},original=isolated[KEY];
const previewWindow={BERRIES_PREVIEW:true,localStorage:{getItem:k=>isolated[k]??null,setItem:(k,v)=>isolated[k]=v}};
vm.runInNewContext(fs.readFileSync(require.resolve('../src/campaign.js'),'utf8'),{window:previewWindow,Date,console});
const preview=previewWindow.BerriesCampaign;
assert.equal(preview.KEY,KEY+'_wild_preview');assert.equal(preview.read().coins,old.coins);
assert(preview.setMode('wild'));const attempt=preview.begin(1);assert(preview.win(attempt));
assert.equal(isolated[KEY],original,'playing preview leaves production save byte-for-byte intact');
console.log('PASS wild modes: migration, isolated progress, shared economy, chest dedup, paid/free freeze, six turns, restart, safe non-mutating plans');
