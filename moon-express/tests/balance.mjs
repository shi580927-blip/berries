import assert from 'node:assert/strict';
import {solve} from './agent.mjs';
const report=[];
for(const route of ['short','long'])for(const random of [false,true]){
 let wins=0,bonus=0,turns=0;
 for(let n=0;n<100;n++){const g=solve(71411+n*137,route,true,random);wins+=g.status==='won'?1:0;bonus+=route==='short'?Number(g.parcel):Number(g.snail);turns+=g.turn;}
 const row={route,policy:random?'unfocused':'resource-aware',attempts:100,wins,bonus,averageTurns:Math.round(turns/10)/10};report.push(row);
 if(!random)assert(wins>=60,route+' should be consistently achievable');
}
for(const route of ['short','long']){const rows=report.filter(r=>r.route===route);assert(rows[0].wins>=rows[1].wins+10,'planning should materially improve '+route+' outcomes');}
console.log(JSON.stringify(report,null,2));
