import {resourceWeights,RESOURCES} from './rules.mjs?v=1';
import {legalMoves,runs} from '../../moon-mail/src/core.mjs?v=3';
export function suggest(game,random=false){
 const choices=legalMoves(game.board.board);if(random)return choices[(game.seed+game.turn*31)%choices.length];
 const weights=resourceWeights(game);let best=choices[0],value=-Infinity;
 for(const pair of choices){const [a,b]=pair,board=game.board.board.slice();[board[a],board[b]]=[board[b],board[a]];
  const groups=runs(board),initial=new Set(groups.flatMap(g=>g.cells));if(board[a].special||board[b].special){initial.add(a);initial.add(b);}
  const clear=game.board.expand.call({board},initial);let score=0;
  for(const at of clear)score+=weights[RESOURCES[board[at].type].key]||0;
  if(groups.some(g=>g.cells.length>=4))score+=8;if(board[a].special==='rainbow'||board[b].special==='rainbow')score+=25;
  if(score>value){value=score;best=pair;}
 }return best;
}
