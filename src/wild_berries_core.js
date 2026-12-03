/* Deterministic, non-mutating plans. No timer, wallet or Phaser dependency. */
(function(root,factory){
 const api=factory(typeof module==='object'?require('./gameplay_cycle_3_core.js'):root.BerriesGameplay3);
 if(typeof module==='object')module.exports=api;else root.BerriesWildCore=api;
})(typeof window==='undefined'?globalThis:window,function(G){
 'use strict';
 const key=p=>G.key(p.r,p.c);
 const count=n=>n<2?0:n<4?1:Math.min(5,2+Math.floor((n-4)/7));
 function chooseJump(grid,blocked=new Set(),random=Math.random){
   const pairs=G.madnessCandidates(grid,blocked);
   const marked=pairs.filter(({a,b})=>grid[a.r][a.c].wild||grid[b.r][b.c].wild);
   const pool=marked.length?marked:pairs;
   return pool[Math.floor(random()*pool.length)]||null;
 }
 return Object.freeze({count,chooseJump});
});
