/* Deterministic, non-mutating plans. No timer, wallet or Phaser dependency. */
(function(root,factory){
 const api=factory(typeof module==='object'?require('./gameplay_cycle_3_core.js'):root.BerriesGameplay3);
 if(typeof module==='object')module.exports=api;else root.BerriesWildCore=api;
})(typeof window==='undefined'?globalThis:window,function(G){
 'use strict';
 const key=p=>G.key(p.r,p.c);
 const count=n=>n<2?0:n<4?1:Math.min(5,2+Math.floor((n-4)/7));
 function chooseJump(grid,blocked=new Set(),goals=[]){
   if(G.tileMatches(grid).size)return null; // Only settled boards.
   const before=G.legalMoves(grid,blocked);
   // Preserve existing four/five opportunities and every special activation.
   const protectedCells=new Set();
   for(const m of before)if(m.matches>=4||grid[m.a.r][m.a.c].sp||grid[m.b.r][m.b.c].sp){
     protectedCells.add(key(m.a));protectedCells.add(key(m.b));
   }
   let best=null;
   for(const m of G.madnessCandidates(grid,blocked)){
     const A=grid[m.a.r][m.a.c],B=grid[m.b.r][m.b.c];
     if((!A.wild&&!B.wild)||protectedCells.has(key(m.a))||protectedCells.has(key(m.b)))continue;
     const copy=grid.map(row=>row.slice());
     copy[m.a.r][m.a.c]=B;copy[m.b.r][m.b.c]=A;
     const matches=G.tileMatches(copy);
     if(matches.size<3)continue; // No speculative neutral/harmful shuffles.
     // Never accidentally trigger an existing special elsewhere in the match.
     if([...matches].some(k=>{const [r,c]=k.split(',').map(Number);return copy[r][c]?.sp||blocked.has(k)||protectedCells.has(k)}))continue;
     let score=matches.size;
     for(const k of matches){const [r,c]=k.split(',').map(Number);
       if(goals.some(g=>g.type==='berry'&&g.id===copy[r][c]?.id&&g.done<g.need))score+=3;
     }
     if(!best||score>best.score)best={...m,score};
   }
   return best;
 }
 return Object.freeze({count,chooseJump});
});
