import {Expedition,resourceWeights,RESOURCES} from '../src/rules.mjs';
import {legalMoves,runs} from '../../moon-mail/src/core.mjs?v=3';
export {suggest as move} from '../src/advice.mjs';
import {suggest as move} from '../src/advice.mjs';
export function nextAction(game,route='short',bonus=true,random=false){
 if(!game.route)return {kind:'route',route};
 if(bonus&&game.available('parcel'))return {kind:'command',action:'parcel'};
 if(bonus&&game.available('snail'))return {kind:'command',action:'snail'};
 if(game.available('bridge'))return {kind:'command',action:'bridge'};
 // Reserve the fog's lamp until the ford has been passed.
 if(game.available('signal')&&(game.route==='short'||game.pos>=7||game.stock.light>=3))return {kind:'command',action:'signal'};
 if(game.stock.fuel===0&&game.available('tea'))return {kind:'command',action:'tea'};
 return {kind:'swap',pair:move(game,random)};
}
export function solve(seed,route='short',bonus=true,random=false){
 const g=new Expedition(seed);for(let n=0;n<40&&g.status==='playing';n++){const a=nextAction(g,route,bonus,random);const r=a.kind==='route'?g.choose(a.route):a.kind==='command'?g.command(a.action):g.swap(...a.pair);if(!r.ok)throw Error(JSON.stringify({a,state:g.state(),reason:r.reason}));}return g;
}
