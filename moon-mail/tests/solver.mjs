import {Game,CHARGE,legalMoves,runs} from '../src/core.mjs';
export function bestAction(game){
 const value=cells=>{
   let score=0;
   for(const i of cells){const t=game.board[i];if(!t)continue;score+=.2;if(t.uid===game.express?.uid)score+=12;
     if(game.seals.has(i)&&game.level.goals.some(g=>g.kind==='seal'&&game.sealsCleared<g.need))score+=4;
     if(game.level.goals.some(g=>g.kind==='goods'&&g.type===t.type&&game.collected[t.type]<g.need))score+=3;
   }return score;
 };
 if(game.energy>=CHARGE){let at=0,best=-1;
   for(let n=0;n<49;n++){const r=Math.floor(n/7),c=n%7,cells=new Set();for(let k=0;k<7;k++){cells.add(r*7+k);cells.add(k*7+c);}const score=value(cells);if(score>best){best=score;at=n;}}
   return {kind:'lantern',at};
 }
 let best=null,bestScore=-Infinity;
 for(const [a,b] of legalMoves(game.board)){
   const copy=game.board.slice();[copy[a],copy[b]]=[copy[b],copy[a]];
   const gs=runs(copy),initial=new Set(gs.flatMap(g=>g.cells));
   if(game.board[a].special||game.board[b].special){initial.add(a);initial.add(b);}
   const cells=Game.prototype.expand.call({board:copy},initial);
   let score=value(cells)+(gs.some(g=>g.cells.length>=4)?4:0);
   if(game.board[a].special==='rainbow'||game.board[b].special==='rainbow')score+=8;
   if(score>bestScore){bestScore=score;best={kind:'swap',a,b};}
 }return best;
}
export function solve(game,max=150){
 let actions=0;
 while(!game.finished&&actions++<max){const action=bestAction(game);if(!action)break;const result=action.kind==='lantern'?game.lantern(action.at):game.swap(action.a,action.b);if(!result.ok)throw Error('Solver proposed invalid action');}
 return game.won();
}