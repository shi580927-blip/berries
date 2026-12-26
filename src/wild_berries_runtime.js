/* Two selectable campaigns over the same level layouts. Loaded after cycle 3. */
(() => {
 'use strict';
 const C=window.BerriesCampaign,G=window.BerriesGameplay3,Wild=window.BerriesWildCore;
 const MOBILE=!!(window.matchMedia?.('(pointer: coarse)').matches||navigator.maxTouchPoints>0);
 const W=1920,H=1080,FONT='Trebuchet MS, Arial, sans-serif';
 const names={calm:'Спокойный сбор',wild:'Дикие ягоды'};
 const fit=(im,w,h)=>im.setScale(Math.min(w/im.width,h/im.height));
 const label=(s,x,y,text,size=28)=>s.add.text(x,y,text,{fontFamily:FONT,fontSize:size+'px',fontStyle:'bold',color:'#fff6d8',stroke:'#533018',strokeThickness:5,align:'center'}).setOrigin(.5).setDepth(42);
 function button(s,x,y,text,cb,w=350,h=95){
   const im=fit(s.add.image(x,y,'btn'),w,h).setDepth(40).setInteractive({useHandCursor:true});
   const tx=label(s,x,y,text,27);tx.setWordWrapWidth(w-45);
   im.on('pointerdown',()=>{s.fx?.click?.();cb()});return {im,tx};
 }
 function notice(s,text){
   const play=s.sys.settings.key==='Play';
   const t=label(s,play?1650:W/2,play?850:900,text,play?22:29).setDepth(95).setBackgroundColor('#18392eea').setPadding(20,12);
   if(play)t.setWordWrapWidth(380);
   s.time.delayedCall(3000,()=>t.destroy());
 }
 function install(){
   const game=window.__berriesGame,p=game?.scene?.keys?.Play&&Object.getPrototypeOf(game.scene.keys.Play);
   if(!p?.__berriesStableV10)return false;
   if(p.__berriesWildModes)return true;
   p.__berriesWildModes=true;
   const originalInit=p.init,originalCreate=p.create,originalSwap=p.swap,originalEnd=p.endCheck,originalHud=p.updateHud;
   p.init=function initWild(data){
     originalInit.call(this,data);
     this.berryMode=C.read().mode||'calm';
     this.jumpLevel=this.berryMode==='wild'?this.no>=2:[2,9,19,27].includes(this.no);
     this.jumpClock=0;this.wildFrozen=false;
     // Never mutate shared campaign layouts or run legacy every-resolve madness.
     if(this.berryMode==='wild'){
       // Restore established wild ice/layout goals; the jump pause is a separate optional booster.
       this.cfg=C.wildLevel(this.no);
     }else{
       const normal=[1,2,11,4,16,6,3,21,9,10,5,12,13,14,15,7,17,18,19,20,8,22,23,24,25,26,27,28,29,30];
       this.cfg=C.LEVELS[normal[this.no-1]];
     }
   };
   p.syncWildBerries=function(){
     if(!this.jumpLevel)return;
     const blocked=G.blockedCells(this.cell),items=[];
     for(let r=0;r<8;r++)for(let c=0;c<8;c++){
       const it=this.board[r][c];if(!it)continue;
       if(it.sp||blocked.has(G.key(r,c))){delete it.wild;continue;}
       items.push({it,r,c});
     }
     const desired=Wild.count(this.no);
     let marked=items.filter(p=>p.it.wild);
     while(marked.length>desired)delete marked.pop().it.wild;
     Phaser.Utils.Array.Shuffle(items);
     for(const q of items){
       if(marked.length>=desired)break;
       const it=this.board[q.r]?.[q.c];
       if(it&&!it.sp&&!it.wild&&!blocked.has(G.key(q.r,q.c))){it.wild=true;marked.push({it});}
     }
   };
   p.updateWildHud=function(){
     if(!this.freezeButton?.im?.active)return;
     const a=C.read().active,frozen=(a?.id===this.attemptId?a.freezeLeft:0)||0;
     this.wildFrozen=frozen>0;
     this.freezeButton.tx.setText(frozen?'Заморозка ягод\n'+frozen+' ход.':this.no===4&&!C.read().wildTutorialUsed?'Заморозка ягод\nПроба бесплатно':'Заморозка ягод\n'+C.FREEZE_PRICE+' монет');
     this.freezeButton.im.setAlpha(frozen?.55:1);
   };
   p.hopWildBerry=function(sprite,target){
     const start={x:sprite.x,y:sprite.y},end=this.pos(target.r,target.c);
     return new Promise(resolve=>{
       const stop=()=>resolve();this.events.once('shutdown',stop);
       this.tweens.addCounter({from:0,to:1,duration:340,ease:'Sine.inOut',onUpdate:t=>{
         if(!sprite.active)return;const f=t.getValue();
         sprite.setPosition(start.x+(end.x-start.x)*f,start.y+(end.y-start.y)*f-Math.sin(Math.PI*f)*42);
       },onComplete:()=>{this.events.off('shutdown',stop);if(sprite.active)sprite.setPosition(end.x,end.y);resolve();}});
     });
   };
   p.updateHud=function(){originalHud.call(this);this.updateWildHud();};
   p.openWildFreeze=function(){
     if(this.busy||this.boosterMode||this.sel||this._wildModal||window.BerriesLifecycle.paused||this.allDone()||this.moves<=0)return;
     const a=C.read().active;if(a?.id!==this.attemptId||a.freezeLeft>0)return;
     this.busy=true;this.hideHint?.();
     const box=this.add.container(0,0).setDepth(100);this._wildModal=box;
     const close=()=>{if(!box.active)return;box.destroy();this._wildModal=null;this.busy=false;this.scheduleHint?.()};
     box.add(this.add.rectangle(W/2,H/2,W,H,0x071d19,.72).setInteractive().on('pointerdown',close));
     // Same warm gilded, purple-accented visual language as the Royal guide.
     const panel=this.add.graphics();
     panel.fillStyle(0x110b1b,.58).fillRoundedRect(396,250,1146,608,46);
     panel.fillStyle(0x312047,1).fillRoundedRect(385,235,1150,600,46);
     panel.lineStyle(8,0xffd184,1).strokeRoundedRect(385,235,1150,600,46);
     panel.fillStyle(0xffedc4,1).fillRoundedRect(406,256,1108,558,36);
     panel.lineStyle(3,0xbc823e,1).strokeRoundedRect(406,256,1108,558,36);
     panel.fillStyle(0x633985,1).fillRoundedRect(433,278,1054,88,24);
     panel.lineStyle(4,0xe7ba68,1).strokeRoundedRect(433,278,1054,88,24);
     panel.fillStyle(0xd5a45a,.28).fillCircle(592,517,152);
     panel.lineStyle(5,0xc58b3e,.88).strokeCircle(592,517,152);
     box.add(panel);
     const block=this.add.zone(W/2,H/2,1150,600).setInteractive();box.add(block);block.on('pointerdown',(_p,_x,_y,event)=>event?.stopPropagation?.());
     box.add(label(this,W/2,322,'Заморозка ягод · '+C.FREEZE_TURNS+' ходов',43));
     box.add(fit(this.add.image(592,517,'king_point'),272,275));
     const copy=(x,y,text,size,wrap)=>this.add.text(x,y,text,{fontFamily:FONT,fontSize:size+'px',fontStyle:'bold',color:'#55321f',align:'center',lineSpacing:8,wordWrap:{width:wrap,useAdvancedWrap:true}}).setOrigin(.5);
     const detail=copy(1040,480,'Остановятся только самостоятельные прыжки.\nЛёд на поле останется, ручная игра продолжится.',34,726);box.add(detail);
     const free=this.no===4&&!C.read().wildTutorialUsed;
     const description=copy(1040,600,free?'Первая проба — бесплатно':'Стоимость: '+C.FREEZE_PRICE+' игровых монет',31,700);box.add(description);
     const cancel=button(this,740,721,'Отмена',close,340,104);cancel.tx.setFontSize(32);
     const confirm=button(this,1180,721,free?'Попробовать':'Заморозить',()=>{
       const result=C.freezeWild(this.attemptId);
       if(!result.ok){description.setText(result.reason==='coins'?'Не хватает монет. Можно продолжать без заморозки.':'Сейчас заморозка недоступна');return;}
       close();this.updateHud();this.fx?.reward?.();
     },390,104);confirm.tx.setFontSize(32);box.add([cancel.im,cancel.tx,confirm.im,confirm.tx]);
   };
   p.create=function createWild(){
     this._wildTurnInProgress=false;this._wildModal=null;this._wildJumpCount=0;this.freezeButton=null;
     if(originalCreate.call(this)===false||!this.board)return false;
     if(this.berryMode==='wild'){
       this.children.list.find(o=>o.texture?.key==='gamebg')?.setTexture('gamebg_wild').setDisplaySize(W,H);
     }
     // One hero only; the old family teaser is not a second character selector.
     this.children.list.filter(o=>o.texture?.key==='royal_family_soon').forEach(o=>o.setVisible(false));
     if(!this.jumpLevel)return;
     this.syncWildBerries();

     if(this.berryMode==='wild'){
     this.freezeButton=button(this,1650,970,'',()=>this.openWildFreeze(),430,100);
     this.freezeButton.tx.setFontSize(30);
     this.freezeButton.im.setName('wild-freeze');
     }
     this.time.addEvent({delay:1400,loop:true,callback:()=>{
       if(this.busy||this.sel||this.wildFrozen)return;
       this.board.forEach((row,r)=>row.forEach((it,c)=>{
         const sprite=this.spr[r][c];
         if(it?.wild&&sprite?.active)this.tweens.add({targets:sprite,angle:sprite.angle+9,duration:85,yoyo:true,repeat:1});
       }));
     }});
     this.updateWildHud();
     // Contextual King tutorial is provided by onboarding.js (once, with replay).
   };
   p.endCheck=function(){if(!this._wildTurnInProgress)return originalEnd.call(this);};
   p.swap=async function swapWild(a,b){
     if(this.busy||this._wildModal||this.moves<=0||window.BerriesLifecycle.paused)return;
     if(!this.jumpLevel)return originalSwap.call(this,a,b);
     const before=this.moves,attempt=this.attemptId;
     this._wildTurnInProgress=true;
     try{
       await originalSwap.call(this,a,b);
       if(!this.scene.isActive()||this.attemptId!==attempt)return;
       const spent=this.moves===before-1;
       if(spent){
         this.busy=true;this.hideHint?.();
         const turn=this.berryMode==='wild'?C.advanceWildTurn(attempt):{jump:++this.jumpClock%3===0};
         this.syncWildBerries();
         if(turn.jump&&!this.allDone()&&this.moves>0){
           for(let n=0;n<Wild.count(this.no);n++){
             if(!this.scene.isActive()||this.allDone())break;
             const selection=Wild.chooseJump(this.board,G.blockedCells(this.cell));
             if(!selection)break;
             this.board[selection.a.r][selection.a.c].wild=true;
             await window.BerriesLifecycle.wait(220);
             if(!this.scene.isActive())return;
             const {a,b}=selection,A=this.spr[a.r][a.c],B=this.spr[b.r][b.c];
             if(!A||!B)break;
             this.fx?.swap?.();
             await Promise.all([this.hopWildBerry(A,b),this.hopWildBerry(B,a)]);
             if(!this.scene.isActive())return;
             this.swapData(a,b);this._wildJumpCount++;this.spr[a.r][a.c]=B;this.spr[b.r][b.c]=A;
             for(const [sp,q] of [[A,b],[B,a]]){sp.setData({r:q.r,c:q.c});sp.removeAllListeners('pointerdown');sp.on('pointerdown',()=>this.tap(q.r,q.c));}
             await this.resolve();this.syncWildBerries();
           }
         }
       }
     }finally{
       this._wildTurnInProgress=false;
       if(this.scene.isActive()&&this.attemptId===attempt){this.busy=false;this.updateHud();this.endCheck();if(!this.busy)this.scheduleHint?.();}
     }
   };
   return true;
 }
 let attempts=0;const timer=setInterval(()=>{if(install()||++attempts>300)clearInterval(timer)},20);
})();
