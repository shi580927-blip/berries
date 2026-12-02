import {RESOURCES} from './rules.mjs?v=1';
export class BoardView{
 constructor(el,{cell,reduced,phase}){
  this.el=el;this.cell=cell;this.reduced=reduced;this.phase=phase;this.selected=null;this.busy=false;this.focused=0;this.drag=null;this.skip=false;this.keyboard=false;
  el.addEventListener('click',event=>{const target=event.target.closest('[data-cell]');if(!target||this.busy)return;if(this.skip){this.skip=false;return;}this.keyboard=event.detail===0;this.focused=Number(target.dataset.cell);this.cell(this.focused);if(this.keyboard)this.focus();});
  el.addEventListener('pointerdown',event=>{this.keyboard=false;const target=event.target.closest('[data-cell]');if(target)this.drag={at:Number(target.dataset.cell),x:event.clientX,y:event.clientY};});
  el.addEventListener('pointerup',event=>{if(!this.drag||this.busy){this.drag=null;return;}const d=this.drag;this.drag=null;const dx=event.clientX-d.x,dy=event.clientY-d.y;if(Math.max(Math.abs(dx),Math.abs(dy))<18)return;const next=d.at+(Math.abs(dx)>Math.abs(dy)?(dx>0?1:-1):(dy>0?7:-7));if(next<0||next>=49||Math.abs(Math.floor(d.at/7)-Math.floor(next/7))+Math.abs(d.at%7-next%7)!==1)return;this.skip=true;setTimeout(()=>this.skip=false,0);this.cell(d.at,next);});
  el.addEventListener('pointercancel',()=>this.drag=null);
  el.addEventListener('keydown',event=>{const target=event.target.closest('[data-cell]');if(target)this.focused=Number(target.dataset.cell);const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];if(delta!==undefined){event.preventDefault();this.keyboard=true;const n=this.focused+delta;if(n>=0&&n<49&&Math.abs(Math.floor(n/7)-Math.floor(this.focused/7))+Math.abs(n%7-this.focused%7)===1){this.focused=n;this.focus();}}else if(event.key==='Escape'){this.selected=null;for(const t of el.querySelectorAll('.selected'))t.classList.remove('selected');}});
 }
 focus(){for(const b of this.el.querySelectorAll('[data-cell]'))b.tabIndex=Number(b.dataset.cell)===this.focused?0:-1;this.el.querySelector(`[data-cell="${this.focused}"]`)?.focus({preventScroll:true});}
 async draw(snapshot,{motion=false,duration=230}={}){
  const old=new Map([...this.el.querySelectorAll('img[data-uid]')].map(im=>[Number(im.dataset.uid),{im,shell:im.closest('.piece'),rect:im.getBoundingClientRect()}]));
  const births=Array(7).fill(0);snapshot.board.forEach((t,i)=>{if(t&&!old.has(t.uid))births[i%7]++;});
  this.el.innerHTML=snapshot.board.map((t,i)=>`<button role="gridcell" class="tile ${this.selected===i?'selected':''} ${t?.special?'special-'+t.special:''}" data-cell="${i}" aria-label="${t?RESOURCES[t.type].name+(t.special?', спецпосылка':''):'Пустая клетка'}" aria-selected="${this.selected===i}" aria-rowindex="${Math.floor(i/7)+1}" aria-colindex="${i%7+1}" tabindex="${i===this.focused?0:-1}" ${this.busy||!t?'disabled':''}>${t?`<span data-slot="${i}"></span>`:''}</button>`).join('');
  this.el.setAttribute('aria-busy',String(this.busy));const targets=[];
  for(const slot of this.el.querySelectorAll('[data-slot]')){
   const at=Number(slot.dataset.slot),t=snapshot.board[at],prev=old.get(t.uid),im=prev?.im||new Image(),shell=prev?.shell||document.createElement('span');shell.className='piece';
   if(im.getAttribute('src')!==RESOURCES[t.type].icon)im.src=RESOURCES[t.type].icon;im.alt='';im.draggable=false;im.dataset.uid=t.uid;im.dataset.type=t.type;
   shell.replaceChildren(im);if(t.special){const mark=document.createElement('span');mark.className='special-mark';mark.setAttribute('aria-hidden','true');shell.append(mark);}slot.replaceWith(shell);targets.push({at,im,shell,prev});
  }
  if(!motion||this.reduced())return;
  const gap=parseFloat(getComputedStyle(this.el).rowGap)||0,promises=[];
  for(const {at,im,shell,prev} of targets){const rect=im.getBoundingClientRect(),dx=prev?prev.rect.x-rect.x:0,dy=prev?prev.rect.y-rect.y:-births[at%7]*(this.el.children[at].getBoundingClientRect().height+gap);if(Math.hypot(dx,dy)<1)continue;
   promises.push(shell.animate([{transform:`translate(${dx}px,${dy}px)`,opacity:prev?1:.8},{transform:'translate(0,0)',opacity:1}],{duration,easing:'cubic-bezier(.2,.65,.3,1)'}).finished.catch(()=>{}));
  }await Promise.all(promises);
 }
 async play(phases){
  this.busy=true;this.selected=null;
  for(const p of phases){
   this.el.dataset.phase=p.kind;this.phase?.(p);
   if(p.kind==='clear'){
    const promises=[];for(const {at} of p.removed||[]){const piece=this.el.querySelector(`[data-cell="${at}"] .piece`);if(piece&&!this.reduced())promises.push(piece.animate([{transform:'scale(1)',opacity:1},{transform:'scale(.25)',opacity:0}],{duration:135,fill:'forwards',easing:'ease-in'}).finished.catch(()=>{}));}
    if(promises.length)await Promise.all(promises);else await new Promise(r=>setTimeout(r,20));
   }
   if(p.kind==='shuffle'){this.phase?.({...p,notice:'Доступных сочетаний нет. Перемешиваем без расхода хода.'});await new Promise(r=>setTimeout(r,this.reduced()?10:300));}
   await this.draw(p,{motion:['swap','fall','shuffle'].includes(p.kind),duration:p.kind==='shuffle'?380:220});
   if(this.reduced())await new Promise(r=>setTimeout(r,10));
  }
  this.busy=false;this.el.dataset.phase='idle';
 }
 unlock(snapshot){this.busy=false;this.draw(snapshot);if(this.keyboard)this.focus();}
 highlight(pair){for(const b of this.el.querySelectorAll('.hint'))b.classList.remove('hint');for(const at of pair||[])this.el.querySelector(`[data-cell="${at}"]`)?.classList.add('hint');}
}
