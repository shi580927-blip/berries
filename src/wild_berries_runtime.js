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
   if(!p?.__berriesCycle3)return false;
   if(p.__berriesWildModes)return true;
   p.__berriesWildModes=true;
   const originalInit=p.init,originalCreate=p.create,originalSwap=p.swap,originalEnd=p.endCheck,originalHud=p.updateHud;
   p.init=function initWild(data){
     originalInit.call(this,data);
     this.berryMode=C.read().mode||'calm';
     // Never mutate shared campaign layouts or run legacy every-resolve madness.
     this.cfg={...this.cfg,madnessStage:0};
   };
   p.syncWildBerries=function(){
     if(this.berryMode!=='wild')return;
     const blocked=G.blockedCells(this.cell),items=[];
     for(let r=0;r<8;r++)for(let c=0;c<8;c++){
       const it=this.board[r][c];if(!it)continue;
       if(it.sp||blocked.has(G.key(r,c))){delete it.wild;continue;}
       items.push({it,r,c});
     }
     const desired=Wild.count(this.no);
     let marked=items.filter(p=>p.it.wild);
     while(marked.length>desired)delete marked.pop().it.wild;
     // Prefer berries with an available helpful jump so the tutorial is demonstrable.
     const priority=G.legalMoves(this.board,blocked).filter(m=>m.matches===3&&!this.board[m.a.r][m.a.c].sp&&!this.board[m.b.r][m.b.c].sp).flatMap(m=>[m.a,m.b]);
     for(const q of [...priority,...items]){
       if(marked.length>=desired)break;
       const it=this.board[q.r]?.[q.c];
       if(it&&!it.sp&&!it.wild&&!blocked.has(G.key(q.r,q.c))){it.wild=true;marked.push({it});}
     }
   };
   p.updateWildHud=function(){
     if(!this.wildStatus?.active)return;
     const a=C.read().active,frozen=(a?.id===this.attemptId?a.freezeLeft:0)||0;
     this.wildFrozen=frozen>0;
     this.wildStatus.setText(frozen?'Заморозка: '+frozen+' ход.':'До прыжка: '+(3-((a?.wildTurn||0)%3)));
     this.freezeButton.tx.setText(frozen?'Заморожены ❄':this.no===4&&!C.read().wildTutorialUsed?'❄ Попробовать бесплатно':'❄ Заморозить · '+C.FREEZE_PRICE+' монет');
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
     box.add(this.add.rectangle(W/2,H/2,900,450,0x173d36,.99).setStrokeStyle(5,0xc9e8ef).setInteractive());
     const text=label(this,W/2,430,'Заморозить дикие ягоды\nна '+C.FREEZE_TURNS+' ходов?',35);box.add(text);
     const free=this.no===4&&!C.read().wildTutorialUsed;
     const description=label(this,W/2,535,free?'Первая проба — бесплатно':'Стоимость: '+C.FREEZE_PRICE+' игровых монет',27);box.add(description);
     const cancel=button(this,740,650,'Отмена',close,300,95);
     const confirm=button(this,1180,650,free?'Попробовать':'Заморозить',()=>{
       const result=C.freezeWild(this.attemptId);
       if(!result.ok){description.setText(result.reason==='coins'?'Не хватает монет. Можно продолжать без заморозки.':'Сейчас заморозка недоступна');return;}
       close();this.updateHud();this.fx?.reward?.();
     },350,95);box.add([cancel.im,cancel.tx,confirm.im,confirm.tx]);
   };
   p.create=function createWild(){
     this._wildTurnInProgress=false;this._wildModal=null;this._wildJumpCount=0;this.wildStatus=null;
     if(originalCreate.call(this)===false||!this.board)return false;
     if(this.berryMode==='wild'){
       this.children.list.find(o=>o.texture?.key==='gamebg')?.setTexture('gamebg_wild').setDisplaySize(W,H);
     }
     // One hero only; the old family teaser is not a second character selector.
     this.children.list.filter(o=>o.texture?.key==='royal_family_soon').forEach(o=>o.setVisible(false));
     if(this.berryMode!=='wild'||this.no<2)return;
     this.syncWildBerries();
     this.wildStatus=label(this,960,MOBILE?1044:952,'',25).setName('wild-countdown');
     this.freezeButton=button(this,1650,970,'',()=>this.openWildFreeze(),430,100);
     this.freezeButton.tx.setFontSize(23);
     this.freezeButton.im.setName('wild-freeze');
     this.wildRings=this.add.graphics().setDepth(9).setName('wild-rings');
     const draw=()=>{
       const g=this.wildRings;if(!g?.active)return;g.clear();
       const frozen=this.wildFrozen===true;
       g.lineStyle(4,frozen?0x9eeeff:0xe3a2ff,.95);
       for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(this.board[r][c]?.wild){
         const sp=this.spr[r][c];if(!sp?.active)continue;
         g.strokeCircle(sp.x,sp.y,39);
         g.fillStyle(frozen?0xc7f6ff:0xf4c9ff,.95);g.fillCircle(sp.x+30,sp.y-30,6);
       }
     };
     // Frozen state is cached outside the frame loop; no localStorage reads per frame.
     const drawCached=draw;
     this.events.on('update',drawCached);
     this.events.once('shutdown',()=>{this.events.off('update',drawCached);this._wildModal=null;});
     this.updateWildHud();draw();
     if(this.no===2)notice(this,'Дикая ягодка в сиреневом ободке помогает каждые 3 хода!');
     if(this.no===4&&!C.read().wildTutorialUsed)notice(this,'Попробуйте бесплатную заморозку — кнопка со снежинкой справа.');
   };
   p.endCheck=function(){if(!this._wildTurnInProgress)return originalEnd.call(this);};
   p.swap=async function swapWild(a,b){
     if(this.busy||this._wildModal||this.moves<=0||window.BerriesLifecycle.paused)return;
     const before=this.moves,attempt=this.attemptId;
     this._wildTurnInProgress=true;
     try{
       await originalSwap.call(this,a,b);
       if(!this.scene.isActive()||this.attemptId!==attempt)return;
       const spent=this.moves===before-1;
       if(spent&&this.berryMode==='wild'&&this.no>=2){
         this.busy=true;this.hideHint?.();
         const turn=C.advanceWildTurn(attempt);
         this.syncWildBerries();
         if(turn.jump&&!this.allDone()&&this.moves>0){
           for(let n=0;n<Wild.count(this.no);n++){
             if(!this.scene.isActive()||this.allDone())break;
             const selection=Wild.chooseJump(this.board,G.blockedCells(this.cell),this.goals);
             if(!selection)break;
             this.wildStatus.setText('Ягодка помогает!');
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
   const map=Object.getPrototypeOf(game.scene.keys.Map);
   const legacyCreate=map.create;
   map.create=function createModeMap(data={}){
     // Archived map remains available for visual comparison without editing saves/layout.
     if(new URLSearchParams(location.search).get('legacyMap')==='1'){legacyCreate.call(this);return;}
     window.__berriesGameplayShouldRun=false;window.BerriesPlatform.gameplayStop();
     C.abandon();const save=C.read(),mode=save.mode||'calm';
     this.fx=new window.BerriesSfx(this);
     this.music=new window.BerriesMusicBus(this);
     const highest=C.unlocked(save),done=new Set(save.done);
     const requested=Number(data.page),page=Number.isInteger(requested)&&requested>=0&&requested<6?requested:Math.min(5,Math.floor((highest-1)/5));
     this.mapPage=page;this.mapMode=mode;
     this.add.image(W/2,H/2,mode==='wild'?'map_wild':'map_calm').setDisplaySize(W,H);
     fit(this.add.image(960,100,'btn'),660,160).setDepth(40);
     label(this,960,95,names[mode],40);
     label(this,960,200,'Ступень '+(page+1)+' из 6 · Уровни '+(page*5+1)+'–'+(page*5+5),26);
     const coins=label(this,255,75,'Монеты: '+save.coins,28);
     const lives=label(this,255,135,'',24),clock=label(this,255,180,'',20);
     const refreshLife=()=>{const state=C.read();lives.setText('Жизни: '+state.lives+' / 5');clock.setText(state.lives<5?'Следующая: '+C.lifeLabel().split(' • ')[1]:'');};
     this.updateHud=()=>{coins.setText('Монеты: '+C.read().coins);refreshLife();};
     this.updateHud();this.time.addEvent({delay:1000,loop:true,callback:refreshLife});
     const music=button(this,1620,190,'',()=>{this.music.muted=!this.music.muted;if(this.music.muted)this.music.stop();else this.music.play('music_menu');music.tx.setText('Музыка: '+(this.music.muted?'выкл':'вкл'));},315,72);
     music.tx.setFontSize(22).setText('Музыка: '+(this.music.muted?'выкл':'вкл'));
     const sound=button(this,1620,270,'',()=>{const muted=localStorage.getItem('berries_sfx_muted')==='1';localStorage.setItem('berries_sfx_muted',muted?'0':'1');sound.tx.setText('Звук: '+(muted?'вкл':'выкл'));},315,72);
     sound.tx.setFontSize(22).setText('Звук: '+(localStorage.getItem('berries_sfx_muted')==='1'?'выкл':'вкл'));
     button(this,260,990,'← Главное меню',()=>this.scene.start('Title'),420);
     button(this,1640,85,mode==='wild'?'→ Спокойный сбор':'→ Дикие ягоды',()=>{C.setMode(mode==='wild'?'calm':'wild');this.scene.restart({page});},470);
     button(this,755,990,'← Участок',()=>this.scene.restart({page:Math.max(0,page-1)}),315);
     button(this,1150,990,'Участок →',()=>this.scene.restart({page:Math.min(5,page+1)}),315);
     button(this,1610,990,'Магазин бустеров',()=>this.openShop(),460);
     const positions=[[360,790],[900,640],[1560,575],[1095,375],[595,260]];
     for(let i=0;i<5;i++){
       const n=page*5+i+1,[x,y]=positions[i],unlocked=n<=highest;
       const texture=done.has(n)?'level_done_new':unlocked?'level_current_new':'level_locked_new';
       const node=fit(this.add.image(x,y,texture),145,145).setDepth(12).setName('mode-level-'+n);
       if(mode==='wild')this.add.circle(x,y,77,0x9d6ae0,.10).setStrokeStyle(4,0xc89bff,.9).setDepth(11);
       label(this,x,y+3,String(n),45).setDepth(13);
       if(done.has(n))label(this,x+55,y+50,'✓',26).setDepth(14);
       else if(!unlocked)label(this,x+55,y+50,'🔒',22).setDepth(14);
       if(unlocked)node.setInteractive({useHandCursor:true}).on('pointerdown',()=>this.openLevel(n));
     }
     const stops=C.CHESTS[mode].filter(n=>n>page*5&&n<=page*5+5);
     stops.forEach((n,i)=>{
       const claimed=save.trailChests.includes(mode+':'+n),ready=done.has(n)&&!claimed,[x,y]=n%5===0?[765,270]:[1460,780];
       const chest=fit(this.add.image(x,y,claimed?'daily_chest_base':'daily_chest_closed'),125,125).setDepth(15).setName('trail-chest-'+n).setAlpha(claimed?.65:1);
       if(mode==='wild')this.add.ellipse(x,y+45,125,42,0xc38cff,.25).setDepth(14);
       label(this,x,y+78,claimed?'Получено':'После '+n+' уровня',20).setDepth(16);
       chest.setInteractive({useHandCursor:true}).on('pointerdown',()=>{
         if(!ready){notice(this,claimed?'Этот сундук уже открыт.':'Пройдите уровень '+n+', чтобы открыть сундук.');return;}
         const result=C.claimTrailChest(n);if(!result.ok)return;
         this.fx?.reward?.();this.updateHud();chest.disableInteractive().setTexture('daily_chest_base').setAlpha(.65);
         notice(this,'Припасы короля: +'+result.coins+' монет!');
       });
     });
     fit(this.add.image(1755,810,'king_point'),225,225).setDepth(10);
     if(mode==='wild'&&!save.wildIntroSeen){
       const intro=this.add.container(0,0).setDepth(100);
       intro.add(this.add.rectangle(W/2,H/2,W,H,0x071d19,.75).setInteractive());
       intro.add(this.add.rectangle(W/2,H/2,1120,590,0x173d36,.99).setStrokeStyle(5,0xe6c17d).setInteractive());
       intro.add(label(this,960,350,'Дикие ягоды',42));
       const story=label(this,960,520,'На Лесное королевство пало проклятие. С тех пор ягоды бродят сами по себе. Я вчера отвернулся на минутку — вся малина ушла к водопаду! Если отправишься следом, заглядывай в сундуки у тропы. Я велел оставить там припасы.',29);
       story.setWordWrapWidth(930).setLineSpacing(10);intro.add(story);
       const go=button(this,960,720,'На тропу!',()=>{C.acknowledgeWildIntro();intro.destroy();},390,100);intro.add([go.im,go.tx]);
     }
   };
   return true;
 }
 let attempts=0;const timer=setInterval(()=>{if(install()||++attempts>300)clearInterval(timer)},20);
})();
