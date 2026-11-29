// Moon Mail: deterministic rules, no DOM, timers, network or platform SDK.
export const SIZE=7,CHARGE=9;
export const GOODS=[
 {id:0,name:'Клубника',file:'strawberry.webp',color:'#f57983'},
 {id:1,name:'Черника',file:'blueberry.webp',color:'#94a9ff'},
 {id:2,name:'Морошка',file:'cloudberry.webp',color:'#ffb964'},
 {id:3,name:'Чайные листья',file:'tea.webp',color:'#8eddb1'},
 {id:4,name:'Лунное печенье',file:'cookie.webp',color:'#ffe18e'},
 {id:5,name:'Письма',file:'letter.webp',color:'#d5a3f5'}
];
export class Random{
 constructor(seed=1){this.state=seed>>>0;}
 next(){this.state=(Math.imul(this.state,1664525)+1013904223)>>>0;return this.state/4294967296;}
 int(n){return Math.floor(this.next()*n);}
}
const xy=i=>[Math.floor(i/SIZE),i%SIZE];
export const adjacent=(a,b)=>Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<49&&b<49&&Math.abs(xy(a)[0]-xy(b)[0])+Math.abs(xy(a)[1]-xy(b)[1])===1;
export const copyBoard=b=>b.map(t=>t?{...t}:null);
export function runs(board){
 const out=[];
 for(const vertical of [false,true])for(let line=0;line<SIZE;line++){
   for(let j=0;j<SIZE;){
     const at=k=>vertical?k*SIZE+line:line*SIZE+k;
     const type=board[at(j)]?.type;let end=j+1;
     if(type===undefined){j++;continue;}
     while(end<SIZE&&board[at(end)]?.type===type)end++;
     if(end-j>=3)out.push({cells:Array.from({length:end-j},(_,k)=>at(j+k)),vertical});
     j=end;
   }
 }
 return out;
}
export function legalMoves(board){
 const result=[];
 for(let i=0;i<49;i++)for(const j of [i+1,i+SIZE]){
   if(!adjacent(i,j)||!board[i]||!board[j])continue;
   if(board[i].special||board[j].special){result.push([i,j]);continue;}
   if(board[i].type===board[j].type)continue;
   const copy=board.slice();[copy[i],copy[j]]=[copy[j],copy[i]];
   if(runs(copy).some(g=>g.cells.includes(i)||g.cells.includes(j)))result.push([i,j]);
 }
 return result;
}
function createSpecial(groups,board,prefer){
 const straight=groups.find(g=>g.cells.length>=5);
 const crossing=groups.find(g=>groups.some(h=>g!==h&&g.vertical!==h.vertical&&g.cells.some(i=>h.cells.includes(i))));
 const four=groups.find(g=>g.cells.length===4);
 const g=straight||crossing||four;if(!g)return null;
 let cells=g.cells;
 if(crossing&&!straight)cells=[...new Set(groups.filter(h=>h.cells.some(i=>g.cells.includes(i))).flatMap(h=>h.cells))];
 const candidates=cells.filter(i=>board[i]&&!board[i].special);
 if(!candidates.length)return null;
 const at=candidates.includes(prefer)?prefer:candidates[Math.floor(candidates.length/2)];
 return {at,special:straight?'rainbow':crossing?'bomb':g.vertical?'column':'row'};
}
export class Game{
 constructor(level,seed=level.seed||123){
   this.level=JSON.parse(JSON.stringify(level));this.rng=new Random(seed);this.uid=0;
   this.moves=level.moves;this.score=0;this.energy=0;this.light=0;this.sealsCleared=0;
   this.collected=Array(6).fill(0);this.usedShuffle=false;this.turn=0;this.maxChain=0;
   this.board=[];this.seals=new Set(level.seals||[]);this.finished=false;
   this.deal();this.express=null;this.expressDelivered=0;this.expressWait=0;this.spawnExpress();
 }
 tile(type=this.rng.int(this.level.colors||6)){return {uid:++this.uid,type,special:null};}
 deal(){
   this.board=[];
   for(let i=0;i<49;i++){
     let type=this.rng.int(this.level.colors||6);
     while((i%7>1&&this.board[i-1]?.type===type&&this.board[i-2]?.type===type)||(i>=14&&this.board[i-7]?.type===type&&this.board[i-14]?.type===type))type=this.rng.int(this.level.colors||6);
     this.board.push(this.tile(type));
   }
   if(!legalMoves(this.board).length)this.shuffleBoard();
 }
 spawnExpress(){
   if(this.level.id===1&&!this.level.free){this.express=null;return;}
   const candidates=[];
   for(const [a,b] of legalMoves(this.board)){
     const next=this.board.slice();[next[a],next[b]]=[next[b],next[a]];
     for(const g of runs(next))for(const i of g.cells)if(next[i]&&!next[i].special)candidates.push(next[i].uid);
   }
   const pool=[...new Set(candidates.length?candidates:this.board.filter(Boolean).map(t=>t.uid))];
   this.express={uid:pool[this.rng.int(pool.length)],left:3};
 }
 advanceExpress(phases,tick=true){
   if(this.level.id===1&&!this.level.free)return;
   let event=null,bonus=0;
   if(this.expressCaught){
     this.expressDelivered++;bonus=Math.min(2,this.level.moves-this.moves);this.moves+=bonus;this.score+=120;
     if(tick)this.energy=Math.min(CHARGE,this.energy+3);
     event='delivered';this.expressCaught=false;this.express=null;this.expressWait=2;
   }else if(!this.express){if(tick&&this.expressWait>0)this.expressWait--;if(!this.expressWait)this.spawnExpress();}
   else if(!this.board.some(t=>t?.uid===this.express.uid)){this.spawnExpress();}
   else if(tick&&--this.express.left<=0){event='departed';this.spawnExpress();}
   this.finished=this.won()||this.lost();phases.push(this.snapshot({kind:'express',event,bonus}));
 }
 snapshot(extra={}){return {express:this.express?{...this.express}:null,expressDelivered:this.expressDelivered||0,expressWait:this.expressWait||0,board:copyBoard(this.board),seals:[...this.seals],moves:this.moves,score:this.score,energy:this.energy,collected:this.collected.slice(),light:this.light,sealsCleared:this.sealsCleared,...extra};}
 goals(){return this.level.goals.map(g=>({...g,done:g.kind==='express'?(this.expressDelivered||0):g.kind==='seal'?this.sealsCleared:g.kind==='light'?this.light:this.collected[g.type]}));}
 won(){return this.goals().every(g=>g.done>=g.need);}
 lost(){return this.moves<=0&&!this.won();}
 stars(){return this.moves>=Math.ceil(this.level.moves*.35)?3:this.moves>=Math.ceil(this.level.moves*.12)?2:1;}
 shuffleBoard(){
   const original=this.board.slice();
   for(let trial=0;trial<120;trial++){
     const b=original.slice();for(let i=48;i>0;i--){const j=this.rng.int(i+1);[b[i],b[j]]=[b[j],b[i]];}
     if(!runs(b).length&&legalMoves(b).length){this.board=b;return true;}
   }
   // A dead board has no specials. Re-deal only in this case, never erase an earned special.
   if(!original.some(t=>t.special)){this.deal();return true;}
   this.board=original;return false;
 }
 expand(initial){
   const set=new Set(initial),queue=[...set],fired=new Set();
   for(let n=0;n<queue.length;n++){
     const i=queue[n],tile=this.board[i];if(!tile?.special||fired.has(i))continue;fired.add(i);
     const [r,c]=xy(i),more=[];
     if(tile.special==='row')for(let x=0;x<7;x++)more.push(r*7+x);
     if(tile.special==='column')for(let y=0;y<7;y++)more.push(y*7+c);
     if(tile.special==='bomb')for(let y=Math.max(0,r-1);y<=Math.min(6,r+1);y++)for(let x=Math.max(0,c-1);x<=Math.min(6,c+1);x++)more.push(y*7+x);
     if(tile.special==='rainbow')for(let k=0;k<49;k++)if(this.board[k]?.type===tile.type)more.push(k);
     for(const k of more)if(!set.has(k)){set.add(k);queue.push(k);}
   }
   return set;
 }
 fill(){
   for(let c=0;c<7;c++){
     const items=[];for(let r=6;r>=0;r--)if(this.board[r*7+c])items.push(this.board[r*7+c]);
     for(let r=6;r>=0;r--)this.board[r*7+c]=items[6-r]||this.tile();
   }
 }
 resolve(initial=null,prefer=null,charge=true){
   const phases=[];let chain=0;
   while(chain<24){
     const groups=runs(this.board);
     if(!initial&&!groups.length)break;
     chain++;
     const creation=!initial?createSpecial(groups,this.board,prefer):null;
     let clear=this.expand(initial||new Set(groups.flatMap(g=>g.cells)));
     if(creation)clear.delete(creation.at);
     const removed=[];
     for(const i of clear){
       const tile=this.board[i];if(!tile)continue;
       if(tile.uid===this.express?.uid)this.expressCaught=true;
       removed.push({at:i,type:tile.type,special:tile.special});this.collected[tile.type]++;
       if(this.seals.delete(i))this.sealsCleared++;
       this.board[i]=null;
     }
     this.score+=removed.length*10*Math.min(6,chain);
     if(charge)this.energy=Math.min(CHARGE,this.energy+Math.max(1,Math.floor(removed.length/3))+(chain>1?1:0));
     if(creation&&this.board[creation.at])this.board[creation.at].special=creation.special;
     phases.push(this.snapshot({kind:'clear',removed,creation,chain}));
     this.fill();phases.push(this.snapshot({kind:'fall',chain}));
     initial=null;prefer=null;
   }
   this.maxChain=Math.max(this.maxChain,chain);
   // Extremely lucky cascades get a bounded, match-free reshuffle without consuming a move.
   if(runs(this.board).length){this.shuffleBoard();phases.push(this.snapshot({kind:'shuffle',reason:'cascade-limit'}));}
   else if(!this.won()&&!this.lost()&&!legalMoves(this.board).length){this.shuffleBoard();phases.push(this.snapshot({kind:'shuffle',reason:'no-moves'}));}
   this.finished=this.won()||this.lost();
   return phases;
 }
 swap(a,b){
   if(this.finished||!adjacent(a,b))return {ok:false,phases:[]};
   const A=this.board[a],B=this.board[b];if(!A||!B)return {ok:false,phases:[]};
   [this.board[a],this.board[b]]=[B,A];
   let initial=null;
   if(A.special||B.special){
     initial=new Set([a,b]);
     if(A.special==='rainbow'||B.special==='rainbow'){
       const both=A.special==='rainbow'&&B.special==='rainbow',type=A.special==='rainbow'?B.type:A.type;
       for(let i=0;i<49;i++)if(both||this.board[i]?.type===type)initial.add(i);
     }
   }else if(!runs(this.board).some(g=>g.cells.includes(a)||g.cells.includes(b))){
     [this.board[a],this.board[b]]=[A,B];return {ok:false,phases:[]};
   }
   this.moves--;this.turn++;
   const phases=[this.snapshot({kind:'swap',a,b}),...this.resolve(initial,b)];this.advanceExpress(phases);
   return {ok:true,phases,won:this.won(),lost:this.lost()};
 }
 lantern(at){
   if(this.finished||this.energy<CHARGE||!Number.isInteger(at)||at<0||at>=49)return {ok:false,phases:[]};
   this.energy=0;this.light++;const [r,c]=xy(at),set=new Set();
   for(let i=0;i<7;i++){set.add(r*7+i);set.add(i*7+c);}
   const phases=this.resolve(set,at,false);this.advanceExpress(phases,false);
   return {ok:true,phases,won:this.won(),lost:this.lost()};
 }
 shuffle(){
   if(this.finished||this.usedShuffle)return {ok:false,phases:[]};
   if(!this.shuffleBoard())return {ok:false,phases:[]};
   if(this.express&&!this.board.some(t=>t.uid===this.express.uid))this.spawnExpress();this.usedShuffle=true;return {ok:true,phases:[this.snapshot({kind:'shuffle',reason:'manual'})]};
 }
 export(){return {version:1,express:this.express?{...this.express}:null,expressDelivered:this.expressDelivered||0,expressWait:this.expressWait||0,level:this.level,rng:this.rng.state,uid:this.uid,moves:this.moves,score:this.score,energy:this.energy,light:this.light,sealsCleared:this.sealsCleared,collected:this.collected.slice(),usedShuffle:this.usedShuffle,turn:this.turn,maxChain:this.maxChain,board:copyBoard(this.board),seals:[...this.seals],finished:this.finished};}
 static restore(data){
   if(!data||data.version!==1||!Array.isArray(data.board)||data.board.length!==49||!Array.isArray(data.collected)||data.collected.length!==6||!data.level?.goals?.length)throw Error('Invalid save');
   if(!Number.isInteger(data.level.moves)||data.level.moves<1||data.level.moves>120||!Number.isInteger(data.level.act)||data.level.act<0||data.level.act>2||!Number.isInteger(data.level.colors)||data.level.colors<3||data.level.colors>6)throw Error('Invalid level');
   if(data.level.goals.length>4||data.level.goals.some(g=>!['goods','seal','light','express'].includes(g.kind)||!Number.isInteger(g.need)||g.need<1||g.need>999||(g.kind==='goods'&&(!Number.isInteger(g.type)||g.type<0||g.type>5))))throw Error('Invalid goals');
   if(['score','energy','light','sealsCleared','turn','maxChain','uid','rng'].some(k=>!Number.isSafeInteger(data[k])||data[k]<0))throw Error('Invalid counters');
   if(!data.board.every(t=>t&&Number.isInteger(t.type)&&t.type>=0&&t.type<6&&Number.isSafeInteger(t.uid)&&[null,'row','column','bomb','rainbow'].includes(t.special)))throw Error('Invalid tiles');
   if(new Set(data.board.map(t=>t.uid)).size!==49||!Number.isInteger(data.moves)||data.moves<0||data.moves>data.level.moves||!Number.isInteger(data.energy)||data.energy<0||data.energy>CHARGE)throw Error('Invalid state');
   if(!Array.isArray(data.seals)||data.seals.some(i=>!Number.isInteger(i)||i<0||i>=49)||data.collected.some(n=>!Number.isInteger(n)||n<0))throw Error('Invalid counters');
   const game=Object.create(Game.prototype);Object.assign(game,JSON.parse(JSON.stringify(data)));game.rng=new Random(data.rng);game.seals=new Set(data.seals);game.board=copyBoard(data.board);game.expressDelivered=Number.isSafeInteger(data.expressDelivered)&&data.expressDelivered>=0?data.expressDelivered:0;game.expressCaught=false;game.expressWait=Number.isInteger(data.expressWait)&&data.expressWait>=0&&data.expressWait<=2?data.expressWait:0;if((!game.express&&!game.expressWait)||(game.express&&(!game.express||!Number.isInteger(game.express.left)||game.express.left<1||game.express.left>3||!game.board.some(t=>t.uid===game.express.uid))))game.spawnExpress();game.finished=game.won()||game.lost();return game;
 }
}
