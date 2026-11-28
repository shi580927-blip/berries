import {Game} from '../src/core.mjs';
import {LEVELS} from '../src/story.mjs';
import {solve} from './solver.mjs';
const samples=Number(process.env.MOON_SAMPLES||30),results=[];
for(const level of LEVELS){let wins=0,moves=0,chains=0;
 for(let n=1;n<=samples;n++){const game=new Game(level,level.seed+n*503);if(solve(game)){wins++;moves+=game.moves;}chains=Math.max(chains,game.maxChain);}
 results.push({station:level.id,name:level.name,moves:level.moves,samples,wins,winRate:Math.round(wins/samples*100),averageMovesLeft:wins?+(moves/wins).toFixed(1):0,maxChain:chains});
}
console.log(JSON.stringify(results,null,2));
if(results.some(r=>r.winRate<60))process.exitCode=1;
