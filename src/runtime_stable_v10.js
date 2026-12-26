(() => {
'use strict';

const Campaign=window.BerriesCampaign;
const W=1920,H=1080,R=8,C=8;
const MOBILE_LAYOUT=!!(window.matchMedia?.('(pointer: coarse)').matches||window.navigator?.maxTouchPoints>0);
const CELL=MOBILE_LAYOUT?110:96,BX=(W-C*CELL)/2,BY=MOBILE_LAYOUT?130:150;
const TYPES=['strawberry','raspberry','blueberry','gooseberry','blackberry','cloudberry'];
const TOUCH_SCALE=MOBILE_LAYOUT?1.35:1;
const FONT='Arial Rounded MT Bold, Trebuchet MS, Arial, sans-serif';
const pause=ms=>window.BerriesLifecycle.wait(ms);
const fit=(img,maxW,maxH)=>{const s=Math.min(maxW/img.width,maxH/img.height);img.setScale(s);return img};
// The paid shop is available only through a real purchasing adapter. Preserve
// its original UI when supported; the SDK-free build has no misleading plus.
const royalShopAvailable=()=>window.BerriesPlatform?.realMoneyPurchasesEnabled===true&&window.BerriesPlatform?.capabilities?.purchases===true;
function currencyPlaque(scene,kind,x,y,w,h,depth){
  const paid=royalShopAvailable(),texture=kind==='coins'?'pcoins':'plives';
  if(paid)return {panel:fit(scene.add.image(x,y,texture),w,h).setDepth(depth),paid:true,textColor:'#57301d'};
  const panel=fit(scene.add.image(x,y,'plevel'),w,h).setDepth(depth);
  if(kind==='coins')fit(scene.add.image(x-panel.displayWidth*.34,y,'ui_coin'),h*.86,h*.86).setDepth(depth+.5);
  else{
    // Crop only the existing illustrated heart and foliage, never the paid plus.
    const heart=scene.add.image(x-panel.displayWidth*.43,y,'plives').setOrigin(0,.5).setDepth(depth+.5);
    const cropW=Math.floor(heart.width*.365),cropH=heart.height;
    heart.setScale(Math.min(panel.displayWidth*.32/cropW,h*.92/cropH));
    heart.setCrop(0,0,cropW,cropH);
  }
  return {panel,paid:false,textColor:'#fff4cf'};
}
function currencyPlus(scene,panel,depth){
  if(!royalShopAvailable())return null;
  return scene.add.zone(panel.x+panel.displayWidth*.39,panel.y,panel.displayWidth*.22,panel.displayHeight*.9).setDepth(depth).setInteractive({useHandCursor:true}).on('pointerdown',()=>scene.openPaidShop());
}

// Full lives on entry stay hidden; a newly restored fifth life displays briefly.
function lifeTimer(scene,panel,text){
  let previous=Campaign.read().lives,fullSince=null,fading=false;
  return function(){
    const lives=Campaign.read().lives;
    if(previous<5&&lives>=5)fullSince=Date.now();
    previous=lives;
    if(lives<5){
      fullSince=null;fading=false;scene.tweens.killTweensOf([panel,text]);
      panel.setVisible(true).setAlpha(1);text.setVisible(true).setAlpha(1);
      text.setText([window.BerriesI18n.t('lives.next'),(Campaign.lifeLabel().split(' • ')[1]||'')].join('\n'));
    }else if(fullSince!==null&&Date.now()-fullSince<5000){
      panel.setVisible(true);text.setVisible(true).setText(window.BerriesI18n.t('lives.max'));
    }else if(fullSince!==null&&!fading){
      fading=true;scene.tweens.add({targets:[panel,text],alpha:0,duration:300,onComplete:()=>{panel.setVisible(false);text.setVisible(false)}});
    }else if(fullSince===null){panel.setVisible(false);text.setVisible(false)}
  };
}
// Keep the chest art and its caption away from level and portal hit areas.
function trailChestPosition(preferred,captionWidth,obstacles){
  const half=Math.max(82,captionWidth/2)+6;
  const clear=(x,y)=>x-half>12&&x+half<W-12&&y>=205&&y<=840&&
    obstacles.every(o=>x+half<o.x-o.hw||x-half>o.x+o.hw||y+98<o.y-o.hh||y-62>o.y+o.hh);
  if(clear(...preferred))return preferred;
  let best=null,dist=Infinity;
  for(let y=205;y<=840;y+=12)for(let x=Math.ceil(half+13);x<W-half-12;x+=12){
    const d=(x-preferred[0])**2+(y-preferred[1])**2;
    if(d<dist&&clear(x,y)){best=[x,y];dist=d}
  }
  return best??preferred;
}
function outsideClose(scene,box,x,y,close){
  const blocker=scene.add.zone(W/2-x,H/2-y,W,H).setInteractive();
  blocker.on('pointerdown',(p,lx,ly,event)=>{event?.stopPropagation();close()});
  box.add(blocker);
}
function getProto(){
  const scene=window.__berriesGame?.scene?.keys?.Play;
  return scene?Object.getPrototypeOf(scene):null;
}

function install(){
  const p=getProto();
  if(!p||p.__berriesStableV10)return false;
  p.__berriesStableV10=true;

  p.assertBoard=function(stage){
    const seen=new Set();
    for(let r=0;r<R;r++)for(let c=0;c<C;c++){
      const anchored=!!(this.cell[r][c].block||this.cell[r][c].ice);
      const item=this.board[r][c],sprite=this.spr[r][c];
      if(!anchored&&!item)throw new Error(`empty movable cell at ${r},${c} after ${stage}`);
      if(item&&!sprite)throw new Error(`missing sprite at ${r},${c} after ${stage}`);
      if(sprite){
        if(seen.has(sprite))throw new Error(`duplicate sprite reference after ${stage}`);
        seen.add(sprite);
        sprite.setData('r',r);sprite.setData('c',c);
      }
    }
    return true;
  };

  p.fallRefill=async function fallRefillStable() {
      const animations = [];
      const availableTypes = TYPES.slice(0, this.cfg.n);
      const pickSpawnType = (r,c) => {
        // Keep lucky cascades, but stop refill from constantly building free triples.
        const makesImmediateTriple = id => {
          const below1=this.board?.[r+1]?.[c]?.id,below2=this.board?.[r+2]?.[c]?.id;
          const left1=this.board?.[r]?.[c-1]?.id,left2=this.board?.[r]?.[c-2]?.id;
          return (below1===id&&below2===id)||(left1===id&&left2===id);
        };
        let id=Phaser.Utils.Array.GetRandom(availableTypes);
        for(let attempt=0;attempt<7&&makesImmediateTriple(id)&&Math.random()>.18;attempt++)id=Phaser.Utils.Array.GetRandom(availableTypes);
        return id;
      };

      const rebind = (sprite, r, c) => {
        if (!sprite) return;
        sprite.setData('r', r);
        sprite.setData('c', c);
        sprite.removeAllListeners('pointerdown');
        sprite.setInteractive({ useHandCursor: true });
        sprite.on('pointerdown', () => this.tap(r, c));
      };

      for (let c = 0; c < C; c++) {
        let r = R - 1;
        while (r >= 0) {
          if (this.cell[r][c].block || this.cell[r][c].ice) {
            // Re-render the anchor once to guarantee exactly one berry + overlay.
            // The berry under ice stays in the same logical cell.
            this.render(r, c, false, false);
            r--;
            continue;
          }

          const bottom = r;
          while (r >= 0 && !this.cell[r][c].block && !this.cell[r][c].ice) r--;
          const top = r + 1;
          const hasAnchorAbove = top > 0 && (this.cell[top - 1][c].block || this.cell[top - 1][c].ice);

          const existing = [];
          for (let rr = bottom; rr >= top; rr--) {
            if (this.board[rr][c]) {
              existing.push({ item: this.board[rr][c], sprite: this.spr[rr][c], from: rr });
            }
          }

          for (let rr = top; rr <= bottom; rr++) {
            this.board[rr][c] = null;
            this.spr[rr][c] = null;
          }

          let target = bottom;
          for (const entry of existing) {
            const tr = target--;
            this.board[tr][c] = entry.item;
            this.spr[tr][c] = entry.sprite;
            const s = entry.sprite;
            if (!s) continue;
            rebind(s, tr, c);
            const p = this.pos(tr, c);
            const distance = Math.max(0, tr - entry.from);
            const baseAngle = s.getData('ang') ?? s.angle ?? 0;
            s.setData('ang', baseAngle);
            if (distance > 0) {
              animations.push(new Promise(resolve => {
                this.tweens.add({
                  targets: s,
                  x: p.x,
                  y: p.y,
                  angle: baseAngle,
                  duration: 210 + distance * 95,
                  ease: 'Cubic.in',
                  onComplete: () => {
                    this.tweens.add({
                      targets: s,
                      scaleX: (s.getData('sx') || s.scaleX) * 1.04,
                      scaleY: (s.getData('sy') || s.scaleY) * 0.94,
                      duration: 75,
                      yoyo: true,
                      ease: 'Sine.inOut',
                    });
                    resolve();
                  },
                });
              }));
            }
          }

          let spawnIndex = 0;
          while (target >= top) {
            const tr = target--;
            this.board[tr][c] = { id: pickSpawnType(tr,c), sp: null };
            this.render(tr, c, false, false);
            const s = this.spr[tr][c];
            if (!s) continue;
            rebind(s, tr, c);
            const p = this.pos(tr, c);
            const finalAngle = s.getData('ang') ?? s.angle ?? 0;
            const finalSX = s.getData('sx') || s.scaleX;
            const finalSY = s.getData('sy') || s.scaleY;
            spawnIndex++;

            if (hasAnchorAbove) {
              // Do not cross the intact ice/blocker visually.
              const segmentTopY = this.pos(top, c).y;
              s.y = segmentTopY - 18 - (spawnIndex - 1) * 8;
              s.x = p.x;
              s.alpha = 0;
              s.setScale(finalSX * .66, finalSY * .66);
              animations.push(new Promise(resolve => {
                this.tweens.add({
                  targets: s,
                  y: p.y,
                  alpha: 1,
                  scaleX: finalSX,
                  scaleY: finalSY,
                  angle: finalAngle,
                  duration: 300 + spawnIndex * 45,
                  ease: 'Back.out',
                  onComplete: resolve,
                });
              }));
            } else {
              const startY = BY - CELL * spawnIndex - 35;
              s.y = startY;
              s.x = p.x;
              s.angle = finalAngle + (Math.random() - .5) * 12;
              s.alpha = .98;
              animations.push(new Promise(resolve => {
                this.tweens.add({
                  targets: s,
                  y: p.y,
                  angle: finalAngle,
                  alpha: 1,
                  duration: 410 + spawnIndex * 55 + (tr - top) * 20,
                  ease: 'Bounce.out',
                  onComplete: resolve,
                });
              }));
            }
          }
        }
      }

      if (animations.length) await Promise.all(animations);
      await pause(80);
    };


  p.resolve=async function resolveStable(){
    const MAX_CHAINS=24;
    let chain=0;
    while(this.scene?.isActive?.()&&chain<MAX_CHAINS){
      const groups=this.groups();
      if(!groups.length)break;
      chain++;
      const create=this.findCreation(groups),cells=new Set();
      groups.forEach(group=>group.p.forEach(q=>cells.add(`${q.r},${q.c}`)));
      if(create)cells.delete(`${create.at.r},${create.at.c}`);
      await this.clearCells(cells,chain);
      if(create&&this.board?.[create.at.r]?.[create.at.c]){
        this.board[create.at.r][create.at.c].sp=create.sp;
        this.render(create.at.r,create.at.c);
        this.specialCreateFx(create.at);
        this.showSpecialInfo?.(create.sp,3000);
        this.kingReact?.(chain>=2?'celebrate':'point',650);
      }
      await this.fallRefill();
      await pause(70);
      if(this.allDone?.())break;
    }
    if(chain>=2)this.fx?.comboGlitter?.();
    if(chain===MAX_CHAINS){
      for(let attempt=0;attempt<60;attempt++){
        this.shuffleBoard();
        if(!this.groups().length&&this.hasMove())break;
      }
      this.drawAll(false,false);
      try{this.assertBoard('cascade safety shuffle')}catch(error){console.warn('[berries] board diagnostic',error)}
    }
    if(!this.hasMove())await this.autoShuffle();
    try{this.assertBoard('resolve')}catch(error){console.warn('[berries] board diagnostic',error)}
  };

  const baseSwap=p.swap;
  p.swap=async function swapStable(a,b){
    const sa=this.board?.[a.r]?.[a.c]?.sp;
    const sb=this.board?.[b.r]?.[b.c]?.sp;
    const direct=(sa&&sa!=='rainbow')||(sb&&sb!=='rainbow');
    if(!direct){
      try{return await baseSwap.call(this,a,b)}
      catch(error){
        console.error('[berries] normal swap failed',error);
        try{this.drawAll(false,false);this.updateHud?.()}catch{}
        this.busy=false;
        this.endCheck?.();
        if(this.moves>0&&!this.allDone?.())this.scheduleHint?.();
      }
      return;
    }

    this.busy=true;this.hideHint?.();this.last=b;this.fx?.swap?.();
    try{
      const A=this.spr[a.r][a.c],B=this.spr[b.r][b.c];
      await Promise.all([this.move(A,b),this.move(B,a)]);
      if(!this.scene?.isActive?.())return;
      this.swapData(a,b);
      this.spr[a.r][a.c]=B;this.spr[b.r][b.c]=A;
      if(A){A.setData('r',b.r);A.setData('c',b.c)}
      if(B){B.setData('r',a.r);B.setData('c',a.c)}
      this.moves--;
      const fire=new Set();
      if(sa)fire.add(`${b.r},${b.c}`);
      if(sb)fire.add(`${a.r},${a.c}`);
      if(sa&&sb){
        this.music?.duck?.(520,.38);
        this.fx?.specialCombo?.();
      }
      this.kingReact?.('celebrate',850);
      await this.clearCells(fire,2);
      await this.fallRefill();
      await this.resolve();
      if(!this.scene?.isActive?.())return;
      this.updateHud();
      this.busy=false;
      this.endCheck();
      if(this.scene?.isActive?.()&&!this.allDone?.()&&this.moves>0)this.scheduleHint?.();
    }catch(error){
      console.error('[berries] special swap failed',error);
      try{this.drawAll(false,false);this.updateHud?.()}catch{}
      this.busy=false;
      this.endCheck?.();
      if(this.scene?.isActive?.()&&this.moves>0&&!this.allDone?.())this.scheduleHint?.();
    }
  };

  p.hideHint=function hideHintStable(){
    clearTimeout(this.hintTimer);clearTimeout(this.hintCleanupTimer);
    // Only hint-owned objects: berry tweens complete the pending game operation.
    for(const obj of this.hintObjs||[]){
      try{this.tweens.killTweensOf(obj);obj.destroy?.()}catch{}
    }
    this.hintObjs=[];
  };

  p.isHintCell=function(q){
    const cell=this.cell?.[q.r]?.[q.c],sprite=this.spr?.[q.r]?.[q.c];
    return !!(cell&&!cell.ice&&!cell.block&&this.board?.[q.r]?.[q.c]&&sprite?.active);
  };
  p.findHintMove=function(){
    for(let r=0;r<R;r++)for(let c=0;c<C;c++){
      const a={r,c};if(!this.isHintCell(a))continue;
      for(const [dr,dc] of [[0,1],[1,0]]){
        const b={r:r+dr,c:c+dc};if(!this.isHintCell(b))continue;
        const A=this.board[r][c],B=this.board[b.r][b.c];
        if(A.sp||B.sp)return [a,b];
        if(A.id===B.id)continue;
        let valid=false;
        this.swapData(a,b);
        try{valid=this.groups().some(g=>g.p.some(q=>(q.r===a.r&&q.c===a.c)||(q.r===b.r&&q.c===b.c)))}
        finally{this.swapData(a,b)}
        if(valid)return [a,b];
      }
    }
    return null;
  };
  p.showHint=function showHintStable(){
    if(window.BerriesLifecycle.paused||this.busy||this.boosterMode||!this.scene?.isActive?.())return;
    this.hideHint();
    const move=this.findHintMove();
    if(!move||!move.every(q=>this.isHintCell(q)))return;
    move.forEach((q,index)=>{
      const sprite=this.spr[q.r][q.c];
      const halo=this.add.circle(sprite.x,sprite.y,CELL*.40,0xffb52b,.25).setDepth(2.8);
      const rays=this.add.graphics().setPosition(sprite.x,sprite.y).setDepth(2.9);
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6,spread=.085,inner=CELL*.32,outer=CELL*.485;
        rays.fillStyle(i%2?0xffb820:0xda7905,.95);
        rays.fillTriangle(Math.cos(angle-spread)*inner,Math.sin(angle-spread)*inner,Math.cos(angle)*outer,Math.sin(angle)*outer,Math.cos(angle+spread)*inner,Math.sin(angle+spread)*inner);
      }
      this.hintObjs.push(halo,rays);
      this.tweens.add({targets:rays,angle:360,duration:6500+index*500,repeat:-1,ease:'Linear'});
      this.tweens.add({targets:rays,alpha:{from:.35,to:1},duration:1100,yoyo:true,repeat:-1,ease:'Sine.inOut'});
      this.tweens.add({targets:halo,alpha:{from:.12,to:.36},duration:1100,yoyo:true,repeat:-1,ease:'Sine.inOut'});
    });
  };

  p.showSpecialInfo=function(sp,autoHide=3100){
    const label=sp==='line_h'?window.BerriesI18n.t('special.lineH'):
      sp==='line_v'?window.BerriesI18n.t('special.lineV'):
      sp==='bomb'?window.BerriesI18n.t('special.bomb'):
      sp==='rainbow'?window.BerriesI18n.t('special.rainbow'):'';
    if(!label)return;
    if(!this.specialInfoText?.scene)this.specialInfoText=this.add.text(W/2,955,'',{
      fontFamily:FONT,fontSize:'25px',fontStyle:'bold',color:'#fff7c8',stroke:'#512715',
      strokeThickness:6,backgroundColor:'#3a2117dd',padding:{x:22,y:12},align:'center'
    }).setOrigin(.5).setDepth(25);
    clearTimeout(this.specialInfoTimer);
    this.specialInfoText.setText(label).setAlpha(1).setScale(.88);
    this.tweens.add({targets:this.specialInfoText,scale:1,duration:170,ease:'Back.out'});
    this.specialInfoTimer=setTimeout(()=>this.specialInfoText?.scene&&this.tweens.add({targets:this.specialInfoText,alpha:0,duration:220}),autoHide);
  };

  const baseSelect=p.select;
  p.select=function(r,c){baseSelect.call(this,r,c);const sp=this.board?.[r]?.[c]?.sp;if(sp)this.showSpecialInfo(sp,3200)};


  p.hud=function hudDesigned(){
    // Board stays in its proven position; only the visual shell is rebuilt.
    const frame=this.add.graphics().setDepth(1);
    frame.fillStyle(0xfff5e6,.62);frame.fillRoundedRect(BX-20,BY-20,C*CELL+40,R*CELL+40,28);
    frame.lineStyle(5,0xd5aa62,.82);frame.strokeRoundedRect(BX-20,BY-20,C*CELL+40,R*CELL+40,28);
    for(let r=0;r<R;r++)for(let c=0;c<C;c++){
      frame.fillStyle((r+c)%2?0xf3e6d2:0xfffaf0,.42);
      frame.fillRoundedRect(BX+c*CELL+5,BY+r*CELL+5,CELL-10,CELL-10,15);
    }

    const label=(x,y,value,size=30,color='#fff4cf')=>this.add.text(x,y,value,{fontFamily:FONT,fontSize:size+'px',fontStyle:'bold',color,stroke:color==='#57301d'?'#fff4d5':'#63351e',strokeThickness:color==='#57301d'?1:5,align:'center'}).setOrigin(.5).setDepth(20);
    const wood=(x,y,w,h)=>fit(this.add.image(x,y,'wood_flat'),w,h).setDepth(17);
    const backOnly=(x,y,action)=>{
      const icon=fit(this.add.image(x,y,'ui_back'),76,76).setDepth(24);
      const hit=this.add.zone(x,y,112,112).setDepth(25).setInteractive({useHandCursor:true});
      hit.on('pointerover',()=>this.tweens.add({targets:icon,scaleX:icon.scaleX*1.08,scaleY:icon.scaleY*1.08,duration:90}));
      hit.on('pointerout',()=>this.tweens.add({targets:icon,scaleX:icon.scaleX/1.08,scaleY:icon.scaleY/1.08,duration:90}));
      hit.on('pointerdown',()=>{this.fx.click();this.tweens.add({targets:icon,scaleX:icon.scaleX*.90,scaleY:icon.scaleY*.90,duration:70,yoyo:true,onComplete:action})});
      return {icon,hit};
    };
    fit(this.add.image(960,73,'plevel'),610,140).setDepth(18);
    label(960,70,this.berryMode==='wild'?'Хаос · '+this.no:window.BerriesI18n.t('hud.level',{level:this.no}),42);
    let save=Campaign.read();
    const coinHud=currencyPlaque(this,'coins',300,77,380,104,18),coinPanel=coinHud.panel;
    this.coinText=label(310,77,String(save.coins||0),32,coinHud.textColor);
    currencyPlus(this,coinPanel,21);
    const lifeHud=currencyPlaque(this,'lives',1610,77,380,104,18),lifePanel=lifeHud.panel;
    this.lifeText=label(1627,84,String(Campaign.read().lives),32,lifeHud.textColor);
    const clockX=1610,clockY=172;
    this.lifeClockPanel=fit(this.add.image(clockX,clockY,'time_panel'),340,112).setDepth(17);
    this.lifeClock=label(clockX+this.lifeClockPanel.displayWidth*.11,clockY+this.lifeClockPanel.displayHeight*.04,'',21);
    const updateClock=lifeTimer(this,this.lifeClockPanel,this.lifeClock);
    this.refreshLifeDisplay=()=>{this.lifeText.setText(String(Campaign.read().lives));updateClock()};
    this.refreshLifeDisplay();
    this.time.addEvent({delay:1000,loop:true,callback:()=>this.refreshLifeDisplay()});
    currencyPlus(this,lifePanel,21);
    wood(300,180,300,88);this.mt=label(300,180,'',29);
    this.st=null;
    backOnly(72,74,()=>{window.BerriesPlatform?.gameplayStop?.();this.scene.start('Map')});
    const shopButton=fit(this.add.image(1285,1016,'shop_plaque_new'),370,96).setDepth(17).setInteractive({useHandCursor:true});
    label(1325,1016,window.BerriesI18n.t('shop.title'),28);shopButton.on('pointerdown',()=>{this.fx.click();this.openShop()});

    const settingsBg=this.add.circle(1858,66,38*TOUCH_SCALE,0x75401f,.97).setStrokeStyle(4,0xe5bd6b,.96).setDepth(19);
    const settings=fit(this.add.image(1858,66,'ui_settings'),49*TOUCH_SCALE,49*TOUCH_SCALE).setDepth(20).setInteractive({useHandCursor:true});
    settings.on('pointerdown',()=>{
      if(this._soundMenu?.active){this._soundMenu.destroy();this._soundMenu=null;return}
      const box=this.add.container(1640,265).setDepth(80);
      outsideClose(this,box,1640,265,()=>{box.destroy();this._soundMenu=null});
      const bg=this.add.graphics();
      bg.fillStyle(0xfff7e9,.95);bg.fillRoundedRect(-235,-145,470,290,24);
      bg.lineStyle(3,0xcda36a,1);bg.strokeRoundedRect(-235,-145,470,290,24);
      box.add(bg);
      const blocker=this.add.zone(0,0,470,290).setInteractive();
      box.add(blocker);
      const text=(x,y,value,size=26)=>this.add.text(x,y,value,{fontFamily:FONT,fontSize:size+'px',fontStyle:'bold',color:'#543922',align:'center'}).setOrigin(.5);
      box.add(text(0,-100,window.BerriesI18n.t('settings.title'),30));
      const close=text(200,-108,'×',34).setInteractive({useHandCursor:true});
      close.on('pointerdown',()=>{box.destroy();this._soundMenu=null});box.add(close);
      const row=(y,title,bus)=>{
        box.add(text(-112,y,title));
        const button=fit(this.add.image(106,y,'btn'),170,65).setInteractive({useHandCursor:true});
        const label=text(106,y,'',22);label.setColor('#fff5da').setStroke('#59331c',3);
        const update=()=>label.setText(bus?.muted?window.BerriesI18n.t('common.off'):window.BerriesI18n.t('common.on'));
        button.on('pointerdown',()=>{
          if(!bus)return;bus.muted=!bus.muted;
          if(bus===this.music){
            if(bus.muted)bus.stop();
            else bus.play(this.berryMode==='wild'?'music_gameplay_magic':'music_gameplay_calm');
          }
          update();
        });
        update();box.add([button,label]);
      };
      row(-22,window.BerriesI18n.t('settings.sound'),this.fx);row(70,window.BerriesI18n.t('settings.music'),this.music);
      const credits=text(0,122,window.BerriesI18n.t('settings.credits'),18).setInteractive({useHandCursor:true});
      credits.on('pointerdown',()=>{
        if(this._musicCredits?.active){this._musicCredits.destroy();return}
        const card=this.add.container(960,540).setDepth(60);
        card.add(this.add.rectangle(0,0,1080,430,0xfff7e9,.98).setStrokeStyle(3,0xcda36a).setInteractive());
        const copy=window.BerriesI18n.t('settings.creditsBody');
        card.add(text(0,-20,copy,26));
        const exit=text(0,155,window.BerriesI18n.t('common.close'),26).setInteractive({useHandCursor:true});
        exit.on('pointerdown',()=>card.destroy());card.add(exit);this._musicCredits=card;
      });
      box.add(credits);
      this._soundMenu=box;
    });

    // Fixed-size panels and slot centres in the 1920x1080 reference grid.
    const goalsPanel=fit(this.add.image(300,480,'goals_panel_new'),345,520).setDepth(3);
    const slots=[.369,.553,.738];
    this.gt=this.goals.map((goal,index)=>{
      const y=goalsPanel.y+(slots[index]-.5)*goalsPanel.displayHeight;
      const key=goal.type==='berry'?'b_'+goal.id:goal.type==='ice'?'ice1':goal.type==='acorn'?'acorn':goal.type==='roots'?'roots':'ui_coin';
      fit(this.add.image(goalsPanel.x-.16*goalsPanel.displayWidth,y,key),72,72).setDepth(5);
      const value=label(goalsPanel.x+.16*goalsPanel.displayWidth,y,'',27,'#57301d');
      value.setAlign('center').setOrigin(.5,.5);
      if(goal.type==='score'){
        value.setFontSize(24).setLineSpacing(-4);
        value.setWordWrapWidth(116,false);
      }
      value.goalType=goal.type;
      return value;
    });
    fit(this.add.image(1610,570,'pboost'),280,650).setDepth(3);
    const boosterHead=fit(this.add.image(1610,302,'head_boosters'),380,110).setDepth(20);
    this.add.zone(1610+boosterHead.displayWidth*.338,302,70,70).setDepth(21).setInteractive({useHandCursor:true}).on('pointerdown',()=>this.openShop());
    this.boosterButtons={};
    [['hammer',441],['shuffle',582],['fan',722]].forEach(([id,y])=>{
      const im=fit(this.add.image(1610,y,id),96*TOUCH_SCALE,96*TOUCH_SCALE).setDepth(5).setInteractive({useHandCursor:true});
      this.add.circle(1660,y+39,24,0x237fbd,1).setStrokeStyle(3,0xffe9b0).setDepth(6);
      const tx=label(1660,y+39,'',24);tx.setDepth(7);
      im.on('pointerdown',()=>this.pickBooster(id));this.boosterButtons[id]={im,tx};
    });
    this.boosterHint=this.add.text(1610,920,'',{fontFamily:FONT,fontSize:'19px',fontStyle:'bold',align:'center',color:'#fff1c9',stroke:'#4b2915',strokeThickness:4,wordWrap:{width:330}}).setOrigin(.5).setDepth(6);

    // Hero corner: production art assets. No procedural placeholder geometry.
    const stump=fit(this.add.image(300,1010,'hero_stump_forest'),390,273).setDepth(4);
    this.king=fit(this.add.image(300,830,'king_idle'),350,350).setDepth(7);
    this.kingBaseX=300;this.kingBaseY=830;this.kingBaseScale=this.king.scaleX;
    this.startKingBlink?.();

    // Royal Family stays visible as a beautiful coming-soon element, but is intentionally non-interactive.
    fit(this.add.image(1765,980,'royal_family_soon'),280,196).setDepth(18);


  };

  const referenceRefreshBoosters=p.refreshBoosters;
  p.refreshBoosters=function(){
    referenceRefreshBoosters.call(this);
    for(const [id,b] of Object.entries(this.boosterButtons))b.tx.setText(String(this.inventory[id]));
  };
  const referenceUpdateHud=p.updateHud;
  p.updateHud=function(){
    referenceUpdateHud.call(this);
    const state=Campaign.read();this.coinText?.setText(String(state.coins));this.refreshLifeDisplay?.();
    // Fit text to fixed slots; never change panel dimensions.
    for(const [text,width,size] of [[this.mt,245,29],[this.st,245,27],[this.coinText,165,32],[this.lifeText,165,32]]){
      if(!text)continue;text.setFontSize(size);
      if(text.width>width)text.setFontSize(Math.max(16,Math.floor(size*width/text.width)));
    }
    this.goals.forEach((g,i)=>{
      const value=this.gt[i];
      const done=g.type==='score'?Math.min(g.need,Math.round(this.score)):g.done;
      if(g.type==='score'){
        value.setFontSize(24).setAlign('center').setLineSpacing(-4);
        value.setText(`${done}\n/ ${g.need}`);
      }else{
        value.setFontSize(27).setAlign('center').setLineSpacing(0);
        value.setText(`${done} / ${g.need}`);
      }
    });
    for(const [id,b] of Object.entries(this.boosterButtons))b.tx.setText(String(this.inventory[id]));
  };
  p.openPaidShop=function(){
    if(!royalShopAvailable())return false;
    if(this._paidShopModal?.active)return;
    const box=this.add.container(0,0).setDepth(90);this._paidShopModal=box;
    const close=()=>{box.destroy();this._paidShopModal=null};
    const shade=this.add.rectangle(W/2,H/2,W,H,0x102419,.82).setInteractive();box.add(shade);
    shade.on('pointerdown',close);

    // New RU production art: title is baked into the artwork, while product labels,
    // SDK prices and status remain dynamic so the same layout can later be localized.
    const panel=fit(this.add.image(W/2,H/2,'popup_royal_shop'),780,980).setInteractive();box.add(panel);
    window.BerriesLocalizedUI?.shop(this,box,panel);
    const at=(u,v)=>[panel.x+(u-.5)*panel.displayWidth,panel.y+(v-.5)*panel.displayHeight];
    const closeHit=this.add.zone(...at(.91,.17),panel.displayWidth*.12,panel.displayHeight*.09).setInteractive({useHandCursor:true});
    closeHit.on('pointerdown',close);box.add(closeHit);

    const localizedShop=window.BerriesI18n.language!=='ru';
    const header=this.add.text(...at(localizedShop?.5:.595,.327),window.BerriesI18n.t('common.choose'),{
      fontFamily:FONT,fontSize:'27px',fontStyle:'bold',color:'#6b3b20',
      stroke:'#fff0c7',strokeThickness:2,align:'center'
    }).setOrigin(.5).setDepth(94);box.add(header);

    const status=this.add.text(...at(.5,localizedShop?1.005:.9),'',{
      fontFamily:FONT,fontSize:'18px',fontStyle:'bold',color:localizedShop?'#fff4cf':'#6b3b20',
      stroke:localizedShop?'#3b2012':undefined,strokeThickness:localizedShop?3:0,
      align:'center',wordWrap:{width:panel.displayWidth*.85}
    }).setOrigin(.5).setDepth(95);box.add(status);
    const setStatus=message=>{
      status.setFontSize(18).setText(message);
      if(status.height>panel.displayHeight*.062)
        status.setFontSize(Math.max(14,Math.floor(18*panel.displayHeight*.062/status.height)));
    };

    const products=[
      ['coins_1000',.472,window.BerriesI18n.t('product.coins1000'),window.BerriesI18n.t('purchase.coinsGranted')],
      ['lives_5',.634,window.BerriesI18n.t('product.lives5'),window.BerriesI18n.t('purchase.livesGranted')],
      ['boosters_3',.789,window.BerriesI18n.t('product.boosters3'),window.BerriesI18n.t('purchase.boostersGranted')]
    ];
    const controls=[];let pending=false;

    const layoutPrice=control=>{
      const {price,currencyIcon,x,y}=control;
      const iconWidth=currencyIcon?.displayWidth||0;
      const gap=iconWidth?8:0;
      const maxTextWidth=panel.displayWidth*.22-iconWidth-gap;
      price.setFontSize(24);
      if(price.width>maxTextWidth)price.setFontSize(Math.max(16,Math.floor(24*maxTextWidth/price.width)));
      price.setPosition(x+(iconWidth+gap)/2,y);
      if(currencyIcon)currencyIcon.setPosition(x-(price.width+gap)/2,y);
    };

    const setCurrencyIcon=(control,item)=>{
      const uri=typeof item?.getPriceCurrencyImage==='function'?item.getPriceCurrencyImage('small'):null;
      if(!uri)return;
      const key='portal_currency_'+String(item.priceCurrencyCode||'default').replace(/[^a-z0-9_-]/gi,'_').toLowerCase();
      const attach=()=>{
        if(!this.scene?.isActive?.()||!this.textures.exists(key))return;
        control.currencyIcon?.destroy?.();
        control.currencyIcon=fit(this.add.image(control.x,control.y,key),26,26).setDepth(94);
        box.add(control.currencyIcon);
        layoutPrice(control);
      };
      if(this.textures.exists(key)){attach();return}
      this.load.once('filecomplete-image-'+key,attach);
      this.load.image(key,uri);
      if(!this.load.isLoading())this.load.start();
    };

    for(const [id,v,title,successText] of products){
      const row=localizedShop?v-.028:v;
      const [x,y]=at(.77,row),w=panel.displayWidth*.25,h=panel.displayHeight*.09;
      const [tx,ty]=at(localizedShop?.54:.475,row);
      const productText=this.add.text(tx,ty,title,{
        fontFamily:FONT,fontSize:'24px',fontStyle:'bold',color:'#674028',
        align:'center',wordWrap:{width:panel.displayWidth*(localizedShop?.24:.285)}
      }).setOrigin(.5).setLineSpacing(-2).setDepth(94);box.add(productText);
      if(productText.width>panel.displayWidth*.285||productText.height>panel.displayHeight*.09)
        productText.setFontSize(21);

      const price=this.add.text(x,y,'',{
        fontFamily:FONT,fontSize:'24px',fontStyle:'bold',color:'#fff7c9',
        stroke:'#4e2b16',strokeThickness:4,align:'center'
      }).setOrigin(.5).setDepth(94);box.add(price);

      const hit=this.add.zone(x,y,w,h).setDepth(96);
      hit.on('pointerdown',async()=>{
        if(pending)return;
        pending=true;this.fx?.click?.();setStatus(window.BerriesI18n.t('purchase.opening'));
        controls.forEach(c=>c.hit.disableInteractive());
        if(!royalShopAvailable())return;
        const result=await window.BerriesPlatform.purchaseProduct(id);
        if(result.ok){
          this.fx?.reward?.();setStatus(successText);
          this.updateHud?.();this.refreshLifeDisplay?.();this.refreshBoosters?.();
        }else if(result.reason==='save_pending'){
          setStatus(window.BerriesI18n.t('purchase.savePending'));
        }else if(result.reason==='confirm_pending'){
          setStatus(window.BerriesI18n.t('purchase.confirmPending'));
        }else if(result.reason==='unavailable'){
          setStatus(window.BerriesI18n.t('purchase.unavailable'));
        }else{
          setStatus(window.BerriesI18n.t('purchase.cancelled'));
        }
        pending=false;
        controls.forEach(c=>{if(c.available)c.hit.setInteractive({useHandCursor:true})});
      });
      controls.push({id,x,y,price,hit,currencyIcon:null,available:false});
      box.add(hit);
    }

    if(!window.BerriesPlatform.capabilities.purchases)setStatus(window.BerriesI18n.t('purchase.unsupported'));
    window.BerriesPlatform.getPurchaseCatalog().then(catalog=>{
      const byId=new Map(catalog.map(item=>[item.id,item]));
      controls.forEach(control=>{
        const item=byId.get(control.id);
        control.available=!!item;
        if(item){
          control.price.setText(item.price||'');
          layoutPrice(control);
          setCurrencyIcon(control,item);
          control.hit.setInteractive({useHandCursor:true});
        }else{
          control.price.setText('—');
          layoutPrice(control);
          control.hit.disableInteractive();
        }
      });
      if(!catalog.length)setStatus(window.BerriesI18n.t('purchase.unavailable'));
    }).catch(()=>setStatus(window.BerriesI18n.t('purchase.unavailable')));
  };

  p.openShop=function(){
    if(this._shopModal?.active)return;
    const box=this.add.container(0,0).setDepth(70);this._shopModal=box;
    const close=()=>{box.destroy();this._shopModal=null;this.updateHud?.()};
    const shade=this.add.rectangle(W/2,H/2,W,H,0x102419,.8).setInteractive();box.add(shade);
    shade.on('pointerdown',close);
    const panel=fit(this.add.image(960,540,'coin_shop_new'),720,960).setInteractive();box.add(panel);
    const text=(x,y,t,size=28)=>this.add.text(x,y,t,{fontFamily:FONT,fontSize:size+'px',fontStyle:'bold',color:'#59331d',align:'center'}).setOrigin(.5);
    const at=(u,v)=>[panel.x+(u-.5)*panel.displayWidth,panel.y+(v-.5)*panel.displayHeight];
    const coins=text(...at(.635,.33),'',24),message=text(...at(.5,.92),window.BerriesI18n.t('shop.persistent'),18);message.setLineSpacing(0);box.add([coins,message]);
    const counts=[];
    const refresh=()=>{const state=Campaign.read();coins.setText(window.BerriesI18n.t('hud.coins',{count:state.coins}));counts.forEach(([id,title,t])=>t.setText(title+'\n'+window.BerriesI18n.t('shop.inventory',{count:state.inventory[id]})));if(this.inventory)this.inventory={...state.inventory};this.refreshBoosters?.()};
    [['hammer',window.BerriesI18n.t('booster.hammer')],['shuffle',window.BerriesI18n.t('booster.shuffle')],['fan',window.BerriesI18n.t('booster.fan')]].forEach(([id,title],i)=>{
      const v=[.473,.632,.792][i];
      const count=text(...at(.465,v),'',22);counts.push([id,title,count]);box.add(count);
      const buy=this.add.zone(...at(.775,v),panel.displayWidth*.25,panel.displayHeight*.085).setInteractive({useHandCursor:true});
      const price=text(...at(.775,v),window.BerriesI18n.t('shop.coinsAmount',{count:Campaign.PRICES[id]}),24);price.setColor('#fff7c9').setStroke('#276318',4);
      buy.on('pointerdown',()=>{if(Campaign.buy(id)){this.fx?.reward?.();message.setText(window.BerriesI18n.t('shop.bought',{item:title}));refresh();this.updateHud?.()}else message.setText(window.BerriesI18n.t('shop.insufficient'))});
      box.add([buy,price]);
    });
    const closeHit=this.add.zone(1260,218,90,90).setInteractive({useHandCursor:true});closeHit.on('pointerdown',close);box.add(closeHit);refresh();
  };

  p.resultPopup=function resultPopupStable(win){
    const shade=this.add.rectangle(W/2,H/2,W,H,0x061008,.76).setDepth(30).setInteractive();
    const box=this.add.container(W/2,H/2).setDepth(31);
    const art=fit(this.add.image(0,0,win?'popup_win':'popup_lose'),860,820);box.add(art);
    const X=x=>(x-.5)*art.displayWidth,Y=y=>(y-.5)*art.displayHeight;
    const info=this.add.graphics();box.add(info);
    info.fillStyle(0xffe1a5,1);info.lineStyle(2,0xc18b48,1);
    const rect=win?[.46,.422,.43,.21]:[.48,.433,.425,.173];
    info.fillRoundedRect(X(rect[0]),Y(rect[1]),rect[2]*art.displayWidth,rect[3]*art.displayHeight,12);
    info.strokeRoundedRect(X(rect[0]),Y(rect[1]),rect[2]*art.displayWidth,rect[3]*art.displayHeight,12);
    const infoText=this.add.text(X(win?.675:.692),Y(win?.525:.52),'',{
      fontFamily:FONT,fontSize:'29px',fontStyle:'bold',color:'#59331d',align:'center',wordWrap:{width:art.displayWidth*.39}
    }).setOrigin(.5);box.add(infoText);
    const names={strawberry:window.BerriesI18n.t('berry.strawberry'),raspberry:window.BerriesI18n.t('berry.raspberry'),blueberry:window.BerriesI18n.t('berry.blueberry'),gooseberry:window.BerriesI18n.t('berry.gooseberry'),blackberry:window.BerriesI18n.t('berry.blackberry'),cloudberry:window.BerriesI18n.t('berry.cloudberry'),ice:window.BerriesI18n.t('obstacle.ice'),roots:window.BerriesI18n.t('obstacle.roots'),acorn:window.BerriesI18n.t('obstacle.acorn'),score:window.BerriesI18n.t('goal.score')};
    const refreshInfo=()=>{
      if(win){const reward=Campaign.read().lastWin;infoText.setText(window.BerriesI18n.t('result.reward',{count:reward?.id===this.attemptId?reward.reward*(reward.doubled?2:1):0}))}
      else infoText.setText(window.BerriesI18n.t('result.remaining',{goals:this.goals.map(g=>({g,left:Math.max(0,g.need-(g.type==='score'?Math.round(this.score):g.done))})).filter(q=>q.left>0).map(q=>(names[q.g.id||q.g.type]||window.BerriesI18n.t('goal.generic'))+': '+q.left).join('\n')}));
      infoText.setFontSize(29);
      if(infoText.height>art.displayHeight*(win?.19:.155))infoText.setFontSize(23);
    };refreshInfo();
    const adStatus=this.add.text(0,art.displayHeight/2+25,'',{fontFamily:FONT,fontSize:'23px',color:'#fff4cf',align:'center',stroke:'#402515',strokeThickness:4}).setOrigin(.5);box.add(adStatus);
    const hit=(x,y,w,h,cb)=>{
      const area=this.add.zone((x-.5)*art.displayWidth,(y-.5)*art.displayHeight,w*art.displayWidth,h*art.displayHeight).setInteractive({useHandCursor:true});
      box.add(area);area.on('pointerdown',()=>{this.fx.click();cb(area)});return area;
    };
    hit(win?.891:.918,win?.172:.237,.14,.115,()=>this.scene.start('Map'));
    if(win){
      const doubleAd=hit(.5,.737,.74,.16,async area=>{
        if(this.winRewardDoubled)return;
        const attempt=this.attemptId;
        area.disableInteractive();
        const ok=await window.BerriesPlatform?.showRewardedVideo?.();
        if(!this.scene.isActive()||this.attemptId!==attempt)return;
        if(ok&&Campaign.doubleReward(attempt)){
          this.updateHud();
          this.winRewardDoubled=true;this.fx.reward();refreshInfo();adStatus.setText(window.BerriesI18n.t('result.doubled'));
        }else{area.setInteractive({useHandCursor:true});adStatus.setText(window.BerriesI18n.t('ads.unavailable'))}
      });
      if(!window.BerriesPlatform.capabilities.rewarded){doubleAd.disableInteractive();adStatus.setText(window.BerriesI18n.t('result.noDouble'))}
      hit(.5,.899,.55,.13,()=>{
        const next=Campaign.LEVELS[this.no+1]?this.no+1:null;
        if(window.BerriesOnboarding?.shouldReturnToMap(Campaign.read(),this.no))this.scene.start('Map');
        else if(next)this.scene.start('Play',{n:next});else this.scene.start('Map');
      });
    }else{
      const continueAd=hit(.5,.697,.74,.16,async area=>{
        if(this.continueUsed){adStatus.setText(window.BerriesI18n.t('result.continueUsed'));return}
        const attempt=this.attemptId;
        area.disableInteractive();
        const ok=await window.BerriesPlatform?.showRewardedVideo?.();
        if(!this.scene.isActive()||this.attemptId!==attempt)return;
        if(ok&&Campaign.resume(attempt)){
          this.continueUsed=true;this.moves+=5;this.fx.reward();shade.destroy();box.destroy();this.busy=false;
          window.__berriesGameplayShouldRun=true;window.BerriesPlatform?.gameplayStart?.();
          this.kingAnim('idle');this.updateHud();this.scheduleHint();
        }else{area.setInteractive({useHandCursor:true});adStatus.setText(window.BerriesI18n.t('ads.unavailable'))}
      });
      if(!window.BerriesPlatform.capabilities.rewarded){continueAd.disableInteractive();adStatus.setText(window.BerriesI18n.t('result.noContinue'))}
      hit(.294,.873,.40,.105,()=>this.scene.restart({n:this.no}));
      hit(.714,.873,.40,.105,()=>this.scene.start('Map'));
    }
    window.BerriesLocalizedUI?.result(this,box,art,win);
    box.setScale(.84).setAlpha(0);
    this.tweens.add({targets:box,scale:1,alpha:1,duration:250,ease:'Back.out'});
  };

  const basePickBooster=p.pickBooster;
  p.pickBooster=function(id){
    if(!this.busy&&this.inventory[id]<=0){this.openShop();return}
    basePickBooster.call(this,id);
    if(!this.boosterMode)return;
    const label=this.boosterMode==='hammer'?window.BerriesI18n.t('booster.hammerPrompt'):this.boosterMode==='fan'?window.BerriesI18n.t('booster.fanPrompt'):'';
    if(label)this.boosterHint.setText(label);
  };

  // Cosmetic objects only. No tween below owns a berry sprite or gates a move.
  p.fxAllow=function(key,gap=180){
    this._fxTimes??={};const now=this.time.now;
    if(now<(this._fxTimes[key]??-Infinity))return false;
    this._fxTimes[key]=now+gap;return true;
  };
  p.fxTween=function(object,config){
    this._fxObjects??=new Set();
    if(this._fxObjects.size>=700){object.destroy();return}
    this._fxObjects.add(object);
    object.once?.('destroy',()=>this._fxObjects?.delete(object));
    this.tweens.add({targets:object,...config,onComplete:()=>{this._fxObjects.delete(object);object.destroy()}});
  };
  p.fxBits=function(x,y,colors,count=14,radius=110,depth=14){
    for(let i=0;i<count;i++){
      const a=Math.PI*2*i/count+Math.random()*.25,d=radius*(.4+Math.random()*.6);
      const bit=i%3===0?this.add.star(x,y,4,3,9,colors[i%colors.length],1):this.add.ellipse(x,y,6+Math.random()*5,12+Math.random()*7,colors[i%colors.length],.95);
      bit.setDepth(depth).setAngle(a*180/Math.PI);
      this.fxTween(bit,{x:x+Math.cos(a)*d,y:y+Math.sin(a)*d+24,angle:bit.angle+100,scale:0,alpha:0,duration:440+Math.random()*280,ease:'Cubic.out'});
    }
  };
  p.fxWave=function(x,y,color,radius,depth=14){
    const ring=this.add.circle(x,y,16,color,.06).setStrokeStyle(6,color,.9).setDepth(depth);
    this.fxTween(ring,{scale:radius/16,alpha:0,duration:450,ease:'Cubic.out'});
  };
  p.burst=function(x,y,color=0xffe36d,n=8){
    this.fxBits(x,y,[color,0xfff4c3,0xffbb54],Math.min(n,14),70);
  };
  // Premium berry fireworks: two/four/six distinct spherical splashes and glowing arcs.
  // The entire layer is decorative. It never owns cells, a blocker, an input zone or progress.
  p.juicyComboBurst=function(chain,origin,reduced=false){
    const tier=Math.min(4,Math.max(2,Math.floor(chain)));
    const duration=reduced?650:1800;
    this._juicyVolleys??=[];
    const volleys=this._juicyVolleys;
    // At most two overlapping volleys; keep newer effects instead of accumulating sprites/tweens.
    while(volleys.length>=2){const old=volleys.shift();old.dispose(true)}
    const boardRight=BX+C*CELL,boardBottom=BY+R*CELL;
    const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
    const onBoard=(x,y,pad=0)=>x>BX-pad&&x<boardRight+pad&&y>BY-pad&&y<boardBottom+pad;
    const originX=clamp(origin?.x??W/2,BX+CELL/2,boardRight-CELL/2),originY=clamp(origin?.y??H/2,BY+CELL/2,boardBottom-CELL/2);
    const colors=[0xff6285,0xffa4dc,0x93d4ff,0xa7fb82,0xdfa3ff,0xffca65];
    const g=this.add.graphics().setDepth(19);
    const fruits=[],dots=[];
    const rnd=Math.random;
    const curves=[
      [[originX,originY],[BX-155,H*.63],[90,H*.30],[BX-155,H*.12]],
      [[originX,originY],[boardRight+155,H*.60],[W-90,H*.27],[boardRight+148,H*.12]],
      [[originX,originY],[BX-180,H*.07],[80,H*.09],[60,H*.68]],
      [[originX,originY],[boardRight+180,H*.07],[W-80,H*.10],[W-60,H*.68]],
      [[originX,originY],[BX-125,H*.97],[130,H*.82],[22,H*.96]],
      [[originX,originY],[boardRight+125,H*.97],[W-130,H*.82],[W-22,H*.96]]
    ].slice(0,2*(tier-1));
    const cubic=(c,t)=>{
      const u=1-t;
      return [u*u*u*c[0][0]+3*u*u*t*c[1][0]+3*u*t*t*c[2][0]+t*t*t*c[3][0],u*u*u*c[0][1]+3*u*u*t*c[1][1]+3*u*t*t*c[2][1]+t*t*t*c[3][1]];
    };
    const screen=(x,y)=>x>=8&&x<W-8&&y>=10&&y<H-10;
    const safeFruit=(x,y,r)=>{
      // Avoid covering functional HUD panels even during the opening burst.
      if(y<126+r||y>H-25)return false;
      if(x>135-r&&x<465+r&&y>140-r&&y<743+r)return false;
      if(x>1450-r&&x<1770+r&&y>250-r&&y<920+r)return false;
      if(x<205+r&&y>H-180-r)return false; // fullscreen control
      return true;
    };
    const star=(x,y,size,color,alpha,rot=0)=>{
      g.fillStyle(color,alpha);g.beginPath();
      for(let j=0;j<8;j++){
        const a=rot+j*Math.PI/4,b=j%2?size*.24:size,px=x+Math.cos(a)*b,py=y+Math.sin(a)*b;
        if(!j)g.moveTo(px,py);else g.lineTo(px,py);
      }
      g.closePath();g.fillPath();
    };
    if(!reduced){
      // A single batched graphics object carries most particles; only the real fruit sprites
      // need display objects. Maximum per volley: 152 decorative dots + 20 fruit sprites.
      const count=[0,0,72,108,152][tier],spriteCount=[0,0,10,15,20][tier];
      for(let i=0;i<count;i++){
        const curve=curves[i%curves.length],tint=colors[(i+tier)%colors.length];
        dots.push({curve,tint,start:rnd()*.35,life:.84+rnd()*.55,spread:(rnd()-.5)*190,drift:(rnd()-.5)*135,
          size:12+rnd()*14+(tier-2)*2,star:i%4===0,rot:rnd()*Math.PI});
      }
      const types=origin?.types?.length?origin.types:TYPES;
      for(let i=0;i<spriteCount;i++){
        const key='b_'+types[i%types.length];
        if(!this.textures.exists(key))continue;
        const size=63+rnd()*45+(tier-2)*8;
        const sprite=fit(this.add.image(originX,originY,key).setDepth(18),size,size).setAlpha(0);
        fruits.push({sprite,scale:sprite.scaleX,curve:curves[i%curves.length],start:.05+rnd()*.25,life:1.04+rnd()*.32,
          spread:(rnd()-.5)*166,drift:(rnd()-.5)*128,angle:rnd()*360,turn:(rnd()-.5)*240,size});
      }
    }
    const point=(p,t)=>{
      const q=clamp((t-p.start)/p.life),v=1-(1-q)**2.4,[cx,cy]=cubic(p.curve,v);
      return {q,x:cx+p.spread*Math.sin(Math.PI*v*.95),y:cy+p.drift*v+134*v*v};
    };
    const render=ms=>{
      if(!g.active)return;
      g.clear();
      if(reduced){
        // No zoom, strobe or screen-travel in reduced motion.
        g.lineStyle(5,0xffe6a3,.8);g.strokeRoundedRect(BX-14,BY-14,C*CELL+28,R*CELL+28,28);
        for(let i=0;i<8;i++){const x=i%2?boardRight+23:BX-23,y=225+Math.floor(i/2)*170;star(x,y,20,0xffe4a0,.9,.15)}
        return;
      }
      const t=ms/1000;
      // A bright but non-white flash at the exact cleared position, gone before the refill.
      if(t<.34){
        const q=t/.34,r=46+q*(115+(tier-2)*44),alpha=(1-q)*.8;
        g.lineStyle(20,0xffb875,alpha*.28);g.strokeCircle(originX,originY,r);
        g.lineStyle(6,0xfff0b5,alpha);g.strokeCircle(originX,originY,r);
        g.lineStyle(3,0xfffdf0,alpha*.8);g.strokeCircle(originX,originY,r-10);
        for(let j=0;j<8;j++){const a=j*Math.PI/4+t;star(originX+Math.cos(a)*r,originY+Math.sin(a)*r,18+(tier-2)*4,0xffe7a0,alpha,a)}
      }
      // Three-pass soft glow, saturated fruit colour, then white-hot comet core.
      curves.forEach((curve,i)=>{
        const q=(t-i*.045)/.89;if(q<=0||q>=1.38)return;
        const a=clamp((1.38-q)/.36),head=clamp(q),tail=clamp(q-.46);
        if(head-tail<.003)return;
        const tint=colors[(i+tier)%colors.length],pts=[];
        for(let j=0;j<=32;j++)pts.push(cubic(curve,tail+(head-tail)*j/32));
        const trail=(width,color,opacity)=>{
          g.lineStyle(width,color,opacity);g.beginPath();let drawing=false;
          pts.forEach(([x,y])=>{
            if(t>.58&&onBoard(x,y,5)){drawing=false;return}
            if(!drawing){g.moveTo(x,y);drawing=true}else g.lineTo(x,y);
          });
          g.strokePath();
        };
        trail(tier>=4?42:32,tint,a*.14);trail(tier>=4?22:14,tint,a*.46);
        trail(tier>=4?13:8,tint,a*.95);trail(3,0xfff4d0,a*.97);
        const [x,y]=pts.at(-1);
        if(screen(x,y)&&(t<.58||!onBoard(x,y,24))){
          star(x,y,tier>=4?30:24,tint,a*.82,t+i);
          star(x,y,tier>=4?18:14,0xfffbe0,a,t+i);
        }
      });
      // Droplets carry specular white highlights; stars are deliberately large at phone scale.
      for(const p of dots){
        if(t<=p.start||t>=p.start+p.life)continue;
        const {q,x,y}=point(p,t);
        if(!screen(x,y)||t>.58&&onBoard(x,y,p.size))continue;
        const a=Math.min(1,q*10,(1-q)*4.5)*(t<.58&&onBoard(x,y)? .72:1);
        const s=p.size*(1-.38*q);
        if(p.star){
          star(x,y,s,p.tint,a*.95,p.rot+t);star(x,y,s*.57,0xfff9df,a,p.rot+t);
        }else{
          g.fillStyle(p.tint,a*.94);g.fillEllipse(x,y,s*.78,s*1.52);
          g.fillStyle(0xfff5dc,a*.92);g.fillEllipse(x-s*.14,y-s*.30,s*.23,s*.46);
        }
      }
      for(const p of fruits){
        const {q,x,y}=point(p,t);
        const boardFade=onBoard(x,y,p.size/2)?clamp((.58-t)/.18)*.57:1;
        const visible=t>p.start&&q<1&&boardFade>0&&screen(x,y)&&safeFruit(x,y,p.size*.40);
        if(!visible){p.sprite.setAlpha(0);continue}
        p.sprite.setPosition(x,y).setAngle(p.angle+p.turn*q)
          .setScale(p.scale*(1-.22*q)).setAlpha(Math.min(1,q*10,(1-q)*4)*boardFade);
      }
    };
    let tween=null,disposed=false;
    const volley={dispose:(stop=false)=>{
      if(disposed)return;disposed=true;
      if(stop)tween?.stop();
      if(g.active)g.destroy();
      fruits.forEach(p=>{if(p.sprite.active)p.sprite.destroy()});
      const index=volleys.indexOf(volley);if(index>=0)volleys.splice(index,1);
    }};
    volleys.push(volley);
    render(0);
    // Phaser tweens and game time are paused by BerriesLifecycle, including hidden tabs.
    tween=this.tweens.addCounter({from:0,to:duration,duration,ease:'Linear',
      onUpdate:tw=>render(tw.getValue()),onComplete:()=>volley.dispose()});
    return volley;
  };
  // One readable ordinal badge for each cascade; the number is not a score multiplier.
  // Keep the approved 2550 ms caption independent of the short nonblocking particle animation.
  p.comboCelebration=function(chain,origin){
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.juicyComboBurst(chain,origin,reduced);
    let x=270,y=995,fitScale=1;
    // The web fullscreen button is above the canvas. Reserve its real visible footprint.
    const button=window.document?.getElementById('web-fullscreen-toggle')?.getBoundingClientRect();
    const canvas=this.sys?.game?.canvas?.getBoundingClientRect();
    if(button?.width>0&&button.height>0&&canvas?.width>0&&canvas.height>0){
      const sx=canvas.width/W,sy=canvas.height/H,half=245;
      const left=(button.left-canvas.left)/sx,right=(button.right+6-canvas.left)/sx;
      const top=(button.top-canvas.top)/sy,bottom=(button.bottom-canvas.top)/sy;
      if(left<x+half&&right>x-half&&top<y+80&&bottom>y-74){
        const edge=Math.max(x-half,right),room=BX-10-edge;
        if(room>=2*half*.64){
          fitScale=Math.min(1,room/(2*half));
          x=edge+half*fitScale;
        }else{
          y=Math.max(200,top-88);
        }
      }
    }
    if(this._comboBadge?.active){
      this.tweens.killTweensOf(this._comboBadge);
      this._comboBadge.destroy();
    }
    const badge=this.add.container(x,y).setDepth(28);
    this._comboBadge=badge;
    // No plaque/button-like rectangle: the floating light type is an annotation, not the reward effect.
    const word=this.add.text(-57,-2,window.BerriesI18n.t('combo.combo'),{
      fontFamily:FONT,fontSize:'68px',fontStyle:'bold',color:'#fff4dc',
      stroke:'#291124',strokeThickness:8
    }).setOrigin(.5);
    if(word.width>298)word.setScale(298/word.width);
    const number=this.add.text(151,-2,'×'+chain,{
      fontFamily:FONT,fontSize:chain>=10?'59px':'78px',fontStyle:'bold',color:'#ffe080',
      stroke:'#291124',strokeThickness:8
    }).setOrigin(.5);
    if(number.width>139)number.setScale(139/number.width);
    badge.add([word,number]);
    badge.setScale(fitScale).setAlpha(.88);
    if(reduced){this.fxTween(badge,{alpha:.88,duration:2550});return}
    badge.setScale(fitScale*.91);
    this.fxTween(badge,{
      scale:{value:fitScale,duration:245,ease:'Back.out'},
      alpha:{value:0,delay:2170,duration:380,ease:'Sine.in'},
      duration:2550
    });


  };

  const baseClearCells=p.clearCells;
  p.clearCells=async function clearCellsPolished(initial,chain=1){
    const beforeGoals=this.goals.map(g=>g.done);
    const source=chain>=2?[...initial].map(key=>{const [r,c]=key.split(',').map(Number);return {...this.pos(r,c),type:this.board?.[r]?.[c]?.id}}):[];
    const origin=source.length?{x:source.reduce((n,p)=>n+p.x,0)/source.length,y:source.reduce((n,p)=>n+p.y,0)/source.length,types:source.map(p=>p.type).filter(type=>TYPES.includes(type))}:null;
    await baseClearCells.call(this,initial,chain);
    this.goals.forEach((goal,index)=>{
      if(goal.done>beforeGoals[index]){
        const target=this.gt?.[index];
        if(target)this.tweens.add({targets:target,scale:1.12,duration:115,yoyo:true,ease:'Back.out'});
      }
    });
    if(chain>=2){
      this.music?.accent?.('combo',true);
    }
    if(chain>=2&&this.fxAllow('combo-vfx',220)){
      this.comboCelebration(chain,origin);
      this.kingReact('celebrate',1050);
      // Old combo accent is replayed for every cascade step above.
    }
  };
  p.iceShards=function(x,y){
    for(let i=0;i<12;i++){
      const angle=Math.PI*2*i/12,d=45+Math.random()*65;
      const shard=this.add.triangle(x,y,0,-17,-10,8,11,6,i%2?0x93edff:0xffffff,1).setStrokeStyle(2,0x318eac,.9).setDepth(15);
      this.fxTween(shard,{x:x+Math.cos(angle)*d,y:y+Math.sin(angle)*d+30,angle:90+i*23,alpha:0,scale:.2,duration:470+Math.random()*130,ease:'Cubic.out'});
    }
  };
  p.specialCreateFx=function(cell){
    const q=this.pos(cell.r,cell.c);
    this.fxWave(q.x,q.y,0xffdf6a,88);
    this.fxBits(q.x,q.y,[0xffed9c,0xffffff,0xffa851],18,110);
    this.music?.duck?.(180,.72);
    this.fx.specialCreate?.();
  };
  p.lineFx=function(r,c,dir){
    if(!this.fxAllow('line-'+dir+'-'+(dir==='h'?r:c),180))return;
    const q=this.pos(r,c),horizontal=dir==='h';
    const x=horizontal?BX+C*CELL/2:q.x,y=horizontal?q.y:BY+R*CELL/2;
    [64,27,9].forEach((thickness,i)=>{
      const beam=this.add.rectangle(x,y,horizontal?C*CELL:thickness,horizontal?thickness:R*CELL,i===2?0xffffff:0xffcf59,i===0?.36:.92).setDepth(13+i);
      beam.setScale(horizontal?.05:1,horizontal?1:.05);
      this.fxTween(beam,{scaleX:1,scaleY:1,alpha:{value:0,delay:115,duration:270+i*65},duration:465,ease:'Expo.out'});
    });
    for(let i=0;i<8;i++){
      const at=this.pos(horizontal?r:i,horizontal?i:c);
      this.fxBits(at.x,at.y,[0xffee9f,0xffffff],4,52);
    }
  };
  p.bombFx=function(r,c){
    if(!this.fxAllow('bomb-'+r+'-'+c,220))return;
    const q=this.pos(r,c);
    this.fxWave(q.x,q.y,0xffd268,CELL*1.5);
    this.fxWave(q.x,q.y,0xff7697,CELL*1.25);
    this.fxBits(q.x,q.y,[0xffc45e,0xfff7be,0xff7c99],28,CELL*1.7);
    const colors=[0xf4a0c9,0xb8a5ef,0x8fd9d2,0xffcb94];
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4;
      const cloud=this.add.graphics().setPosition(q.x,q.y).setDepth(12);
      cloud.fillStyle(colors[i%colors.length],.34);
      cloud.fillCircle(-15,0,20);cloud.fillCircle(6,-10,25);cloud.fillCircle(23,6,18);cloud.fillCircle(3,13,20);
      cloud.setScale(.35);
      this.fxTween(cloud,{x:q.x+Math.cos(angle)*110,y:q.y+Math.sin(angle)*95-30,scale:1.35,alpha:0,angle:(i%2?1:-1)*25,duration:950+i*45,ease:'Cubic.out'});
    }
    const flash=this.add.star(q.x,q.y,8,31,66,0xfff1b1,.82).setDepth(16);
    this.fxTween(flash,{scale:1.66,angle:18,alpha:{value:0,delay:70,duration:320},duration:390,ease:'Quad.out'});
  };
  p.rainbowFx=function(){
    if(!this.fxAllow('rainbow',650))return;
    const x=BX+C*CELL/2,y=BY+R*CELL/2,colors=[0xff719c,0xffd56b,0x81edb0,0x72d8ff,0xc78aff];
    colors.forEach((color,i)=>{
      this.fxWave(x,y,color,170+i*42);
      this.fxBits(x,y,[color,0xffffff],9,180+i*30);
    });
    this.music?.accent('combo');this.fx.rainbow();this.kingReact('celebrate',900);
  };
  const baseResultPopup=p.resultPopup;
  p.resultPopup=function(win,...args){
    const result=baseResultPopup.call(this,win,...args);
    if(win){
      this.music?.accent('victory');
      // Confetti stays behind popup controls; never captures input.
      [[W/2-420,H/2],[W/2+420,H/2]].forEach(([x,y])=>{
        this.fxBits(x,y,[0xffd35f,0xff79a6,0x7de4c5,0xffffff],36,280,30);
        this.fxWave(x,y,0xffe7a0,210,30);
      });
      this.kingReact('celebrate',1400);
    }
    return result;
  };

  p.toggleDebugGrid=function(force){
    const enabled=force??!this.__debugGrid;
    this.__debugGrid?.destroy?.();this.__debugGrid=null;
    if(!enabled)return;
    const container=this.add.container(0,0).setDepth(1000);
    const g=this.add.graphics();
    g.fillStyle(0x001018,.12);g.fillRect(0,0,W,H);
    for(let x=0;x<=W;x+=96){g.lineStyle(x%480===0?3:1,x%480===0?0xffd65a:0xffffff,x%480===0?.8:.28);g.lineBetween(x,0,x,H)}
    for(let y=0;y<=H;y+=90){g.lineStyle(y%180===0?3:1,y%180===0?0xffd65a:0xffffff,y%180===0?.8:.28);g.lineBetween(0,y,W,y)}
    g.lineStyle(5,0x65ffab,.95);g.strokeRect(48,48,W-96,H-96);
    g.lineStyle(5,0xff7a7a,.95);g.strokeRect(BX,BY,C*CELL,R*CELL);
    container.add(g);
    for(let x=0;x<=W;x+=96)container.add(this.add.text(x+4,4,String(x),{fontFamily:FONT,fontSize:'16px',color:'#ffffff',backgroundColor:'#000000aa'}));
    for(let y=90;y<=H;y+=90)container.add(this.add.text(4,y+2,String(y),{fontFamily:FONT,fontSize:'16px',color:'#ffffff',backgroundColor:'#000000aa'}));
    for(let r=0;r<R;r++)for(let c=0;c<C;c++){
      const q=this.pos(r,c);
      container.add(this.add.text(q.x,q.y,`${r},${c}`,{fontFamily:FONT,fontSize:'15px',color:'#ffffff',stroke:'#000000',strokeThickness:4}).setOrigin(.5));
    }
    container.add(this.add.text(W-18,H-18,window.BerriesI18n.t('debug.hideGrid'),{fontFamily:FONT,fontSize:'20px',color:'#fff3a6',backgroundColor:'#142016dd',padding:{x:10,y:6}}).setOrigin(1));
    this.__debugGrid=container;
  };

  const baseCreate=p.create;
  p.create=function createPolished(){
    this.specialInfoText=null;
    this._fxObjects=new Set();this._fxTimes={};this._juicyVolleys=[];
    if(baseCreate.call(this)===false)return;
    // Load both outcomes while the player plays, never after the final move.
    for(const group of ['win','lose'])window.__berriesEnsurePopupAssets(this,group).catch(error=>console.warn('[Result preload]',error.message));
    this.events.once('shutdown',()=>{clearTimeout(this.hintTimer);clearTimeout(this.hintCleanupTimer);clearTimeout(this.specialInfoTimer);this.specialInfoText=null;for(const volley of [...this._juicyVolleys])volley.dispose(true);this._juicyVolleys=[]});
    // Production: debug keyboard shortcut disabled.
    if(false)this.time.delayedCall(50,()=>this.toggleDebugGrid(true));
    if(this.fx&&!this.fx.__juicyV12){
      this.fx.__juicyV12=true;
      this.fx.pop=(chain=1)=>{
        if(this.fx.berryPop(chain))return;
        if(!this.fx.can?.('berry_pop',30))return;
        const ctx=this.sound?.context;if(!ctx||this.fx.muted)return;
        if(ctx.state==='suspended')ctx.resume().catch(()=>{});
        const now=ctx.currentTime;
        const pitch=1+Math.min(chain,5)*.045+(Math.random()-.5)*.075;
        const makeTone=(from,to,volume,duration,type='sine',delay=0)=>{
          const o=ctx.createOscillator(),g=ctx.createGain(),t=now+delay;
          o.type=type;o.frequency.setValueAtTime(from*pitch,t);o.frequency.exponentialRampToValueAtTime(to*pitch,t+duration);
          g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
          o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+duration+.015);
        };
        // Bright skin snap followed by a tiny round juice bubble.
        makeTone(1050,520,.026,.032,'triangle');
        makeTone(470,210,.038,.082,'sine',.008);
        const len=Math.floor(ctx.sampleRate*.038),buf=ctx.createBuffer(1,len,ctx.sampleRate),data=buf.getChannelData(0);
        for(let i=0;i<len;i++){const fade=1-i/len;data[i]=(Math.random()*2-1)*fade*fade}
        const src=ctx.createBufferSource(),band=ctx.createBiquadFilter(),ng=ctx.createGain();
        src.buffer=buf;band.type='bandpass';band.frequency.value=2500;band.Q.value=.7;
        ng.gain.setValueAtTime(.020,now);ng.gain.exponentialRampToValueAtTime(.0001,now+.04);
        src.connect(band).connect(ng).connect(ctx.destination);src.start(now);src.stop(now+.045);
        if(chain>=3)makeTone(760+chain*45,980+chain*45,.007,.065,'sine',.022);
      };
    }
    this.ambientFx=[];
    for(let i=0;i<18;i++){
      const x=70+Math.random()*(W-140),y=150+Math.random()*(H-210);
      if(x>BX-70&&x<BX+C*CELL+70&&y>BY-70&&y<BY+R*CELL+70)continue;
      const mote=this.add.circle(x,y,1.5+Math.random()*2.2,Math.random()>.5?0xffed8b:0x9dffb8,.18+Math.random()*.3).setDepth(2);
      this.ambientFx.push(mote);
      this.tweens.add({targets:mote,x:x-25+Math.random()*50,y:y-35-Math.random()*45,alpha:{from:mote.alpha,to:.05},duration:2200+Math.random()*2800,yoyo:true,repeat:-1,delay:Math.random()*1600,ease:'Sine.inOut'});
    }
  };



  const withPopupAssets=(original,group)=>async function(...args){
    const selected=typeof group==='function'?group(...args):group;
    if(selected==='royalShop'&&!royalShopAvailable())return false;
    this._popupAssetPending??=new Set();
    if(this._popupAssetPending.has(selected))return;
    this._popupAssetPending.add(selected);
    const notice=this.add.text(W/2,H-45,window.BerriesI18n.t('common.loading'),{
      fontFamily:FONT,fontSize:'26px',color:'#fff4cf',stroke:'#402515',strokeThickness:4
    }).setOrigin(.5).setDepth(100);
    let failed=false;
    try{
      await window.__berriesEnsurePopupAssets(this,selected);
      if(this.scene.isActive())return original.apply(this,args);
    }catch(error){
      if(this.scene.isActive()){
        console.warn('[Assets]',selected,error.message);
        failed=true;
        notice.setText(window.BerriesI18n.t('result.retry')+' ↻').setInteractive({useHandCursor:true});
        notice.once('pointerdown',()=>{
          notice.destroy();
          if(selected==='win'||selected==='lose')this.resultPopup(...args);
          else if(selected==='royalShop')this.openPaidShop(...args);
          else this.openShop(...args);
        });
        return false;
      }
    }finally{
      this._popupAssetPending.delete(selected);
      if(!failed&&notice.active)notice.destroy();
    }
  };
  p.openShop=withPopupAssets(p.openShop,'boosterShop');
  p.openPaidShop=withPopupAssets(p.openPaidShop,'royalShop');
  p.resultPopup=withPopupAssets(p.resultPopup,win=>win?'win':'lose');

  // Full level map: logo asset plus 30 stops following the existing winding trail.
  const mapScene=window.__berriesGame?.scene?.keys?.Map;
  const mapProto=mapScene?Object.getPrototypeOf(mapScene):null;
  if(mapProto&&!mapProto.__berriesMapV11){
    mapProto.__berriesMapV11=true;
    mapProto.openShop=p.openShop;
    mapProto.openPaidShop=p.openPaidShop;
    mapProto.openLevel=function(n){
      const state=Campaign.read();
      if(state.lives<=0){
        if(!this._mapNotice?.scene)this._mapNotice=this.add.text(W/2,944,'',{
          fontFamily:FONT,fontSize:'26px',fontStyle:'bold',color:'#fff4cf',
          backgroundColor:'#542f20',padding:{x:22,y:14},align:'center'
        }).setOrigin(.5).setDepth(60);
        this._mapNotice.setText(window.BerriesI18n.t('lives.none',{time:Campaign.lifeLabel().split(' • ')[1]})+(window.BerriesPlatform?.canRewardedLife?'\n'+window.BerriesI18n.t('lives.adHint'):'')).setVisible(true);
        return;
      }
      this._mapNotice?.setVisible(false);
      this.scene.start('Play',{n});
    };
    mapProto.preload=function(){
      this._routeMap=null;
      if(!window.BerriesRouteMap||new URLSearchParams(window.location.search).get('mapEditor')==='1')return;
      this._routeMap=window.BerriesRouteMap.prepare(Campaign,window.location.search,window.BERRIES_PREVIEW===true);
      window.BerriesRouteMap.preload(this,this._routeMap,Campaign);
    };
    mapProto.create=function createMapWithEditor(){
      this.music=new window.BerriesMusicBus(this);
      this._trailChestSfx=null;
      window.__berriesGameplayShouldRun=false;window.BerriesPlatform?.gameplayStop?.();
      const chaos=Campaign.read().mode==='wild';
      const switchMap=()=>{if(Campaign.setMode(chaos?'calm':'wild'))this.scene.restart();};
      if(this._routeMap)window.BerriesRouteMap.mapBackground(this,this._routeMap);
      else this.add.image(W/2,H/2,chaos?'map_wild':'mapbg').setDisplaySize(W,H);
      const header=this._routeMap?.map.hud?.header;
      const headerWidth=header?.size??(this._routeMap?500:560);
      fit(this.add.image(header?.x??W/2,header?.y??(this._routeMap?77:100),'map_header_levels'),headerWidth,this._routeMap?headerWidth*132/500:175).setDepth(8);

      const topCoinHud=currencyPlaque(this,'coins',250,72,400,108,40),topCoinPanel=topCoinHud.panel;
      const topCoinText=this.add.text(264,72,'',{fontFamily:FONT,fontSize:'31px',fontStyle:'bold',color:topCoinHud.textColor,align:'center',stroke:topCoinHud.paid?'#fff4d5':'#63351e',strokeThickness:topCoinHud.paid?1:4}).setOrigin(.5).setDepth(41);
      if(!this._routeMap?.preview)currencyPlus(this,topCoinPanel,42);
      this.updateHud=()=>topCoinText.setText(String(Campaign.read().coins));
      this.updateHud();

      this.add.circle(1848,68,45*TOUCH_SCALE,0x75401f,.97).setStrokeStyle(4,0xe5bd6b,.96).setDepth(40);
      const mapSettings=fit(this.add.image(1848,68,'ui_settings'),58*TOUCH_SCALE,58*TOUCH_SCALE).setDepth(41).setInteractive({useHandCursor:true});
      mapSettings.on('pointerdown',()=>{
        if(this._mapSettings?.active){this._mapSettings.destroy();this._mapSettings=null;return}
        const box=this.add.container(1635,245).setDepth(70);this._mapSettings=box;
        outsideClose(this,box,1635,245,()=>{box.destroy();this._mapSettings=null});
        const bg=this.add.graphics();bg.fillStyle(0xfff7e9,.97);bg.fillRoundedRect(-235,-145,470,290,24);bg.lineStyle(4,0xcda36a,1);bg.strokeRoundedRect(-235,-145,470,290,24);box.add(bg);
        box.add(this.add.zone(0,0,470,290).setInteractive());
        const text=(x,y,value,size=26)=>this.add.text(x,y,value,{fontFamily:FONT,fontSize:size+'px',fontStyle:'bold',color:'#543922',align:'center'}).setOrigin(.5);
        box.add(text(0,-102,window.BerriesI18n.t('settings.title'),30));
        const close=text(202,-108,'×',36).setInteractive({useHandCursor:true});close.on('pointerdown',()=>{box.destroy();this._mapSettings=null});box.add(close);
        const buttonRow=(y,title,isMuted,toggle)=>{
          box.add(text(-110,y,title));
          const button=fit(this.add.image(108,y,'btn'),170,65).setInteractive({useHandCursor:true});
          const state=text(108,y,'',22);state.setColor('#fff5da').setStroke('#59331c',3);
          const refresh=()=>state.setText(isMuted()?window.BerriesI18n.t('common.off'):window.BerriesI18n.t('common.on'));
          button.on('pointerdown',()=>{toggle();refresh()});refresh();box.add([button,state]);
        };
        buttonRow(-20,window.BerriesI18n.t('settings.sound'),()=>localStorage.getItem('berries_sfx_muted')==='1',()=>{const muted=localStorage.getItem('berries_sfx_muted')==='1';localStorage.setItem('berries_sfx_muted',muted?'0':'1')});
        buttonRow(72,window.BerriesI18n.t('settings.music'),()=>!!this.music?.muted,()=>{if(!this.music)return;this.music.muted=!this.music.muted;if(this.music.muted)this.music.stop();else this.music.play('music_menu')});
      });

      let save=Campaign.read();
      if(!this._routeMap?.preview)Campaign.abandon();save=Campaign.read();
      const done=new Set(save.done||[]),highest=Campaign.unlocked(save);
      const defaults=[
        [291,734,1.43],[433,785,1.56],[531,858,1.48],[660,923,1.56],[816,926,1.28],
        [190,388,1.72],[317,400,1.48],[406,450,1.40],[464,531,1.48],[553,605,1.12],
        [692,608,1.72],[736,453,1.56],[851,573,1.48],[971,564,1.56],[1117,580,1.20],
        [1238,540,1.72],[1316,440,1.40],[1582,322,1.48],[1219,335,1.56],[1077,298,1.12],
        [846,277,1.64],[731,222,1.40],[944,213,1.40],[1213,666,1.40],[1289,746,1.20],
        [1385,690,1.40],[1504,681,1.40],[1619,633,1.40],[1721,577,1.32],[1784,463,1.26]
      ];
      const LAYOUT_KEY='berries_map_layout_v2';
      let stored=[];try{stored=JSON.parse(localStorage.getItem(LAYOUT_KEY)||'[]')}catch{}
      const layout=defaults.map((base,index)=>({
        x:Number(stored[index]?.x??base[0]),y:Number(stored[index]?.y??base[1]),
        scale:Number(stored[index]?.scale??base[2])
      }));
      // Opt-in visual map editor. Normal players never enter this mode.
      const editor=new URLSearchParams(window.location.search).get('mapEditor')==='1';
      const nodes=[];let selected=null,selection=null,status=null;
      if(!editor&&!this._routeMap?.preview){
        const topLevelPanel=fit(this.add.image(1560,76,'map_level_panel'),470,150).setDepth(40);
        const footerStyle={fontFamily:FONT,fontStyle:'bold',color:'#fff4cf',align:'center',stroke:'#67371d',strokeThickness:4};
        const levelNumber=this.add.text(topLevelPanel.x-.32*topLevelPanel.displayWidth,topLevelPanel.y,'',{fontFamily:FONT,fontStyle:'bold',color:'#6b3218',align:'center',fontSize:'34px',stroke:'#fff1b8',strokeThickness:3}).setOrigin(.5).setDepth(41);
        const extra=this.add.text(topLevelPanel.x+.13*topLevelPanel.displayWidth,topLevelPanel.y,'Уровень',{...footerStyle,fontSize:'28px'}).setOrigin(.5).setDepth(41);
        levelNumber.y+=levelNumber.height*.4;
        extra.y+=extra.height*.4;
        if(!this._routeMap){
          const gate=fit(this.add.image(1275,96,'chaos_gate'),MOBILE_LAYOUT?196:150, MOBILE_LAYOUT?155:118).setFlipX(chaos).setDepth(43);
          this.add.zone(gate.x,gate.y,Math.max(150,gate.displayWidth),Math.max(136,gate.displayHeight)).setDepth(44).setData({routeAction:'mode'}).setInteractive({useHandCursor:true}).on('pointerdown',switchMap);
        }else{
          // Help belongs in the free gap between the coin panel and the new map heading.
          this.add.circle(560,72,48*TOUCH_SCALE,0x56306d,.98).setStrokeStyle(4,0xf1c477,.98).setDepth(43);
          this.add.text(560,72,'?',{fontFamily:FONT,fontSize:'54px',fontStyle:'bold',color:'#fff4ca',stroke:'#38203d',strokeThickness:4}).setOrigin(.5).setDepth(44);
          this.add.zone(560,72,112*TOUCH_SCALE,112*TOUCH_SCALE).setDepth(45).setData({routeAction:'help'}).setInteractive({useHandCursor:true}).on('pointerdown',()=>window.BerriesOnboarding?.openHelp(this));
        }
        const footer=window.BerriesRouteMap?.footerLayout?.(this._routeMap?.map)||{royal:{x:250,y:1006},lives:{x:710,y:1006},timer:{x:1100,y:1006},shop:{x:1640,y:1006}};
        if(royalShopAvailable()){
          const royalShop=fit(this.add.image(footer.royal.x,footer.royal.y,'panel_king_shop'),footer.royal.w??520,footer.royal.h??140).setDepth(40).setInteractive({useHandCursor:true});
          royalShop.on('pointerdown',()=>this.openPaidShop());
        }
        const mapLifeHud=currencyPlaque(this,'lives',footer.lives.x,footer.lives.y,footer.lives.w??396,footer.lives.h??126,40),mapLivesPanel=mapLifeHud.panel;
        currencyPlus(this,mapLivesPanel,43);
        const timerPanel=fit(this.add.image(footer.timer.x,footer.timer.y,'time_panel'),390,140).setDepth(40);
        fit(this.add.image(footer.shop.x,footer.shop.y,'shop_plaque_new'),520,140).setDepth(40);
        const lives=this.add.text(footer.lives.x+17,footer.lives.y+8,'',{fontFamily:FONT,fontStyle:'bold',color:mapLifeHud.textColor,align:'center',fontSize:'28px',stroke:mapLifeHud.paid?'#fff4d5':'#63351e',strokeThickness:mapLifeHud.paid?1:4}).setOrigin(.5).setDepth(41);
        const timer=this.add.text(timerPanel.x+.11*timerPanel.displayWidth,timerPanel.y+.04*timerPanel.displayHeight,'',{...footerStyle,fontSize:'21px'}).setOrigin(.5).setDepth(41);
        const shop=this.add.text(footer.shop.x+53,footer.shop.y,'',{...footerStyle,fontSize:'28px'}).setOrigin(.5).setDepth(41);
        this.add.zone(footer.shop.x,footer.shop.y,520,140).setDepth(42).setInteractive({useHandCursor:true}).on('pointerdown',()=>this.openShop());
        const refreshTimer=lifeTimer(this,timerPanel,timer);
        let pending=false;
        const lifeAd=this.add.zone(footer.timer.x,footer.timer.y,390,140).setDepth(42).on('pointerdown',async()=>{
          const platform=window.BerriesPlatform;
          if(pending||Campaign.read().lives>=Campaign.MAX_LIVES||!platform?.canRewardedLife||platform.rewardedCooldownRemaining())return;
          pending=true;lifeAd.disableInteractive();timer.setText(window.BerriesI18n.t('common.loading'));
          try{const ok=await platform.showRewardedLife();if(!ok&&timer.active)timer.setText(window.BerriesI18n.t('ads.shortUnavailable'))}
          finally{pending=false}
        });
        const update=()=>{const state=Campaign.read(),lifeParts=Campaign.lifeLabel().split(' • '),platform=window.BerriesPlatform;
          lives.setText(String(state.lives));
          if(!pending){
            refreshTimer();
            const deficit=state.lives<Campaign.MAX_LIVES,eligible=deficit&&platform?.canRewardedLife&&!platform.rewardedCooldownRemaining();
            if(eligible){lifeAd.setInteractive({useHandCursor:true});timer.setText([window.BerriesI18n.t(platform.rewardedMock?'lives.mockAd':'lives.watchAd'),lifeParts[1]||''].join('\n'))}
            else lifeAd.disableInteractive();
          }
          shop.setText(window.BerriesI18n.t('shop.title'));
          levelNumber.setText(String(highest));
        };
        update();this.time.addEvent({delay:1000,loop:true,callback:update});
      }


      if(this._routeMap){
        window.BerriesRouteMap.mount(this,this._routeMap,{Campaign,mobile:MOBILE_LAYOUT,switchMap});
        return;
      }

      const saveLayout=()=>{
        localStorage.setItem(LAYOUT_KEY,JSON.stringify(layout.map(q=>({x:Math.round(q.x),y:Math.round(q.y),scale:+q.scale.toFixed(2)}))));
        status?.setText(window.BerriesI18n.t('common.saved'));
      };
      const select=node=>{
        selected=node;
        selection?.destroy();
        selection=this.add.rectangle(node.x,node.y,node.getData('size')*node.scaleX+14,node.getData('size')*node.scaleY+14,0xffffff,.02).setStrokeStyle(4,0x66ffb0,.95).setDepth(49);
        status?.setText(window.BerriesI18n.t('editor.position',{level:node.getData('level'),x:Math.round(node.x),y:Math.round(node.y),scale:node.scaleX.toFixed(2)}));
      };
      const resize=delta=>{
        if(!selected)return;
        const index=selected.getData('level')-1,next=Phaser.Math.Clamp(selected.scaleX+delta,.55,2.2);
        selected.setScale(next);layout[index].scale=next;select(selected);saveLayout();
      };

      layout.forEach((q,index)=>{
        const n=index+1,completed=done.has(n),unlocked=n<=highest;
        const key=completed?'level_done_new':unlocked?'level_current_new':'level_locked_new';
        const major=n%5===0||n===1||n===30,size=major?88:70;
        const nearest=Math.min(...layout.filter((_,j)=>j!==index).map(v=>Math.hypot(v.x-q.x,v.y-q.y)));
        const mobileScale=MOBILE_LAYOUT?Math.max(1,Math.min(1.35,(nearest-8)/(size*q.scale))):1;
        const button=fit(this.add.image(0,0,key),size,size);
        const number=this.add.text(0,button.displayHeight*.07,String(n),{
          fontFamily:'BerriesDigits',fontSize:(major?31:27)+'px',fontStyle:'bold',
          color:completed?'#794423':'#fff5df',stroke:completed?'#ffefb5':'#633452',strokeThickness:1.2,
          shadow:{offsetX:0,offsetY:1,color:'rgba(45,20,35,.3)',blur:1,fill:true}
        }).setOrigin(.5).setResolution(3);
        number.y-=number.height*.1;
        const node=this.add.container(q.x,q.y,[button,number]).setDepth(5).setSize(size,size).setScale(q.scale*mobileScale);
        node.setData({level:n,size,number});nodes.push(node);
        if(editor){
          node.setInteractive(new Phaser.Geom.Rectangle(-size/2,-size/2,size,size),Phaser.Geom.Rectangle.Contains);
          this.input.setDraggable(node);
          node.on('pointerdown',()=>select(node));
          node.on('drag',(pointer,x,y)=>{
            node.x=Phaser.Math.Clamp(x,35,W-35);node.y=Phaser.Math.Clamp(y,175,H-35);
            layout[index].x=node.x;layout[index].y=node.y;
            if(selection){selection.x=node.x;selection.y=node.y}
            status?.setText(window.BerriesI18n.t('editor.position',{level:n,x:Math.round(node.x),y:Math.round(node.y),scale:node.scaleX.toFixed(2)}));
          });
          node.on('dragend',saveLayout);
        }else if(unlocked){
          node.setInteractive({useHandCursor:true}).on('pointerdown',()=>this.openLevel(n));
        }
      });

      if(!editor){
        // Keep all thirty original buttons usable. Landmarks occupy open map space.
        const portals=chaos?[2,5,8,12,16,20,24,28]:[2,7,12,17,22,27];
        const unlockedPortal=portals.filter(n=>done.has(n));
        const portalBounds=[];
        for(const n of unlockedPortal){
          const node=nodes[n-1];
          const diameter=node.list[0].displayWidth*node.scaleX;
          const cloud=this.add.image(node.x,node.y,'chaos_cloud').setDisplaySize(diameter*1.72,diameter*1.42).setDepth(4.5).setInteractive({useHandCursor:true});
          portalBounds.push({x:node.x,y:node.y,hw:cloud.displayWidth/2,hh:cloud.displayHeight/2});
          cloud.on('pointerdown',switchMap);
          if(n===Math.max(...done)){
            this.tweens.add({targets:cloud,alpha:{from:0,to:1},scaleX:{from:cloud.scaleX*.75,to:cloud.scaleX},scaleY:{from:cloud.scaleY*.75,to:cloud.scaleY},duration:600,ease:'Back.out'});
          }
        }
        const unclaimed=Campaign.CHESTS[save.mode].filter(n=>!save.trailChests.includes(save.mode+':'+n));
        // A locked earlier stop must not hide a different chest that is ready to claim.
        const nextChest=unclaimed.find(n=>done.has(n))??unclaimed[0];
        if(nextChest){
          const n=nextChest,ready=done.has(n);
          const sites={3:[625,785],5:[945,884],8:[430,335],10:[560,488],13:[900,465],15:[1100,700],18:[1570,430],20:[1080,190],23:[930,320],25:[1350,853],28:[1610,525],30:[1760,345]};
          const resting=ready?'Открыть':'После уровня '+n, tip='Пройдите уровень '+n;
          const badge=this.add.text(0,0,ready?resting:tip,{
            fontFamily:FONT,fontSize:'36px',fontStyle:'bold',color:ready?'#ffe481':'#fff4cf',
            backgroundColor:'#352017',padding:{x:14,y:7}
          }).setOrigin(.5).setDepth(9);
          const widest=Math.max(badge.width,badge.setText(resting).width);
          const obstacles=nodes.map(node=>({
            x:node.x,y:node.y,hw:node.width*node.scaleX/2+8,hh:node.height*node.scaleY/2+8
          })).concat(portalBounds);
          const [x,y]=trailChestPosition(sites[n],widest,obstacles);
          const chest=fit(this.add.image(x,y,'chaos_chest'),132,120).setDepth(8);
          badge.setPosition(x,y+64);
          const captionHit=this.add.zone(x,y+64,widest,Math.max(58,badge.height)).setDepth(4.4).setInteractive({useHandCursor:true});
          // Give the level nodes priority even if a custom layout has no free space.
          const hit=this.add.zone(x,y+10,164,136).setDepth(4.4).setInteractive({useHandCursor:true});
          const glow=ready?this.add.circle(x,y,66,0xffd770,.08).setStrokeStyle(5,0xffdf8d,.78).setDepth(7):null;
          const pulse=glow?this.tweens.add({targets:glow,scale:{from:.88,to:1.13},alpha:{from:.65,to:1},duration:850,yoyo:true,repeat:-1,ease:'Sine.inOut'}):null;
          let lockedTip;
          const claim=()=>{
            if(!ready){
              badge.setText(tip);
              lockedTip?.remove();
              lockedTip=this.time.delayedCall(1550,()=>badge.setText(resting));
              return;
            }
            const gift=Campaign.claimTrailChest(n);
            if(!gift.ok)return;
            hit.disableInteractive();captionHit.disableInteractive();pulse?.stop();glow?.destroy();
            chest.setVisible(false);badge.setVisible(false);
            this.updateHud();
            window.BerriesPlatform?.flushProgress?.();

            // Reuse the daily reward's lid, gold sparkles and sound; keep the result until dismissed.
            const box=this.add.container(W/2,H/2).setDepth(100);
            const shade=this.add.rectangle(0,0,W,H,0x101812,.78).setInteractive();
            shade.on('pointerdown',(_p,_x,_y,event)=>event?.stopPropagation());
            const card=this.add.graphics();
            card.fillStyle(0x301b23,1).fillRoundedRect(-450,-388,900,776,62);
            card.lineStyle(7,0xf3be65,.93).strokeRoundedRect(-450,-388,900,776,62);
            const label=(yy,words,size,color)=>this.add.text(0,yy,words,{
              fontFamily:FONT,fontSize:size+'px',fontStyle:'bold',color,stroke:'#261719',strokeThickness:5
            }).setOrigin(.5);
            box.add([shade,card,label(-290,'Сундук открыт',62,'#fff0c8')]);
            const art=this.add.container(0,-50);
            const sparkleLayer=this.add.container(0,-44).setScale(1.44);
            box.add([sparkleLayer,art]);
            window.BerriesChestEffects.sparkles(this,sparkleLayer,true,true);
            const base=fit(this.add.image(0,12,'daily_chest_base'),364,364);
            const lid=fit(this.add.image(0,-2,'daily_chest_lid'),364,364);
            art.add([base,lid]);
            this.tweens.add({targets:lid,y:-96,angle:-8,duration:390,ease:'Back.out'});
            this.tweens.add({targets:art,scale:1.06,duration:190,yoyo:true,ease:'Sine.inOut'});
            if(!this._trailChestSfx)this._trailChestSfx=window.BerriesChestEffects.sound(this);
            this._trailChestSfx.chestOpen();
            const amount=label(151,'+'+gift.coins,112,'#ffe184');
            const coin=fit(this.add.image(180,151,'ui_coin'),79,79);
            box.add([amount,coin]);
            const button=this.add.rectangle(0,278,410,96,0x865127).setStrokeStyle(4,0xffd26f).setInteractive({useHandCursor:true});
            const close=()=>this.scene.restart();
            button.once('pointerdown',close);
            box.add([button,label(279,'К карте',47,'#fff2cb')]);
          };
          hit.on('pointerdown',claim);captionHit.on('pointerdown',claim);
        }
      }
      const king=fit(this.add.image(1715,790,'king_point'),265,265).setDepth(4);
      this.tweens.add({targets:king,y:778,angle:{from:-1.5,to:1.5},duration:1350,yoyo:true,repeat:-1,ease:'Sine.inOut'});

      if(editor){
        const panel=this.add.rectangle(W/2,1025,1320,82,0x10281b,.94).setStrokeStyle(3,0xe1b45f,.9).setDepth(45);
        const makeButton=(x,label,width,cb)=>{
          const bg=this.add.rectangle(x,1025,width,52,0x784322,.98).setStrokeStyle(2,0xf0c873,.9).setDepth(46).setInteractive({useHandCursor:true});
          this.add.text(x,1025,label,{fontFamily:FONT,fontSize:'20px',fontStyle:'bold',color:'#fff4c5'}).setOrigin(.5).setDepth(47);
          bg.on('pointerdown',cb);
        };
        makeButton(420,'−',62,()=>resize(-.08));makeButton(500,'+',62,()=>resize(.08));
        makeButton(720,window.BerriesI18n.t('debug.copy'),300,async()=>{
          saveLayout();const json=JSON.stringify(layout.map(q=>({x:Math.round(q.x),y:Math.round(q.y),scale:+q.scale.toFixed(2)})),null,2);
          try{await navigator.clipboard.writeText(json);status.setText(window.BerriesI18n.t('debug.copied'))}catch{status.setText(window.BerriesI18n.t('debug.savedLocal'))}
        });
        makeButton(1000,window.BerriesI18n.t('debug.reset'),180,()=>{
          localStorage.removeItem(LAYOUT_KEY);this.scene.restart();
        });
        this.add.text(1180,1025,window.BerriesI18n.t('debug.drag'),{fontFamily:FONT,fontSize:'18px',color:'#fff0bd'}).setOrigin(.5).setDepth(47);
        status=this.add.text(28,160,window.BerriesI18n.t('debug.chooseLevel'),{fontFamily:FONT,fontSize:'20px',fontStyle:'bold',color:'#caffd9',backgroundColor:'#10281bdd',padding:{x:12,y:7}}).setDepth(50);
        this.input.on('wheel',(pointer,objects,dx,dy)=>resize(dy>0?-.05:.05));
      }
    };
  }

  return true;
}

let attempts=0;
const timer=setInterval(()=>{attempts++;if(install()||attempts>250)clearInterval(timer)},20);
})();
