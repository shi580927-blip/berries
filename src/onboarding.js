/* Royal guide: opt-in mode choice, one-time contextual lessons and replay. No board/economy mutations. */
(function(root,factory){
 'use strict';
 const api=factory(root);if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else{root.BerriesOnboarding=api;api.start();}
})(typeof window!=='undefined'?window:globalThis,function(root){
 'use strict';
 const W=1920,H=1080,FONT='Trebuchet MS, Arial, sans-serif';
 const CARDS={
  modes:{title:'Две тропы Лесного королевства',quote:'«В моём королевстве всё под контролем. Ну, почти.»',hint:'Спокойный сбор: редкие шалости.\nДикие ягоды: чаще прыжки, больше сундуков.',king:'king_idle',choice:true},
  basic:{title:'Как собрать ягодки',quote:'«Три одинаковые ягодки в ряд — и порядок восстановлен. Хотя бы на эту минуту.»',hint:'Меняйте соседние ягоды местами и выполняйте цель уровня.',king:'king_point'},
  calmJump:{title:'Ягодки шалят!',quote:'«Я только отвернулся! Кто переставил ягоды?!»',hint:'На отдельных обычных уровнях — прыжок после 3 удачных ходов. Ход не тратится.',king:'king_sad'},
  portal:{title:'Неожиданный портал',quote:'«Всё началось с мороженого: Принц и Принцесса уверяли, что всё по плану. Вот только портал в плане не значился!»',hint:'В Безумном лесу свой путь. Вернуться можно через портал; пройденные уровни сохраняются.',king:'king_point',choice:true,wild:true},
  wildIntro:{title:'Дикие ягоды',quote:'«На Лесное королевство пало проклятие. Я вчера отвернулся на минутку — вся малина ушла к водопаду!»',hint:'С уровня 2 — прыжки. Сундуков больше; прогресс раздельный, монеты и жизни общие.',king:'king_sad',wild:true},
  wildJump:{title:'Ягодный переполох',quote:'«Я только отвернулся! Кто переставил ягоды?!»',hint:'Прыжки после 3 удачных ручных ходов. Каскады и неверные перестановки не считаются.',king:'king_sad',wild:true},
  ice:{title:'Лёд на поле',quote:'«Одни разбегаются, другие примёрзли. Что за королевство!»',hint:'Собирайте комбинации на ледяных клетках, чтобы разбить лёд. Двойному слою нужно два попадания.',king:'king_sad'},
  freeze:{title:'Заморозка ягод',quote:'«Так! Всем ягодам — стоять. Ну, хотя бы ненадолго.»',hint:'Пауза прыжков на 6 ходов; ручная игра и лёд не меняются. Проба на уровне 4 бесплатно, далее 80 монет.',king:'king_point',wild:true},
  chest:{title:'Королевские припасы',quote:'«Сундук с припасами! Хорошо, что ягоды не успели до него добраться.»',hint:'Сундук открывается после указанного уровня один раз. Монеты общие для двух троп.',king:'king_celebrate'}
 };
 const HELP_ORDER=['modes','basic','calmJump','portal','wildIntro','wildJump','ice','freeze','chest'];
 const seen=(s,id)=>Array.isArray(s.guide?.seen)&&s.guide.seen.includes(id);
 const progress=(s,mode)=>Array.isArray(s.modeProgress?.[mode])?s.modeProgress[mode]:(s.mode===mode&&Array.isArray(s.done)?s.done:[]);
 const maxProgress=(s,mode)=>Math.max(0,...progress(s,mode));
 function portalPending(s){
  const calm=progress(s,'calm');return !s.guide?.skipped&&!s.active&&s.mode==='calm'&&!seen(s,'portal')&&!seen(s,'wildIntro')&&!s.wildIntroSeen&&
    calm.includes(1)&&calm.includes(2)&&maxProgress(s,'calm')===2&&!progress(s,'wild').length;
 }
 function mapStep(s){
  if(s.guide?.skipped||s.active)return null;
  if(!seen(s,'modes')&&!s.wildIntroSeen&&maxProgress(s,'calm')===0&&maxProgress(s,'wild')===0)return 'modes';
  if(portalPending(s))return 'portal';
  if(s.mode==='wild'&&!seen(s,'wildIntro')&&!s.wildIntroSeen&&maxProgress(s,'wild')<=2)return 'wildIntro';
  const milestone=s.mode==='wild'?3:5;
  if(!seen(s,'chest')&&progress(s,s.mode).includes(milestone)&&maxProgress(s,s.mode)===milestone)return 'chest';
  return null;
 }
 function playSteps(s,level,cfg,jumpLevel){
  if(s.guide?.skipped||!cfg)return [];
  const mode=s.mode||'calm',max=maxProgress(s,mode),ids=[];
  if(level===1&&!seen(s,'basic')&&max<=1)ids.push('basic');
  const jump=mode==='wild'?'wildJump':'calmJump';
  if(level===2&&jumpLevel&&!seen(s,jump)&&max<=2)ids.push(jump);
  if(cfg.ice?.length&&!seen(s,'ice')&&max<=4)ids.push('ice');
  if(mode==='wild'&&level===4&&!seen(s,'freeze')&&!s.wildTutorialUsed&&max<=4)ids.push('freeze');
  return ids;
 }
 function shouldReturnToMap(s,level){
  const step=mapStep(s);return (step==='portal'&&level===2)||(step==='chest'&&level===(s.mode==='wild'?3:5));
 }
 const fit=(im,w,h)=>im.setScale(Math.min(w/im.width,h/im.height));
 function txt(scene,x,y,value,size,color,wrap){
  return scene.add.text(x,y,value,{fontFamily:FONT,fontSize:`${size}px`,fontStyle:'bold',color,align:'center',lineSpacing:10,
    ...(wrap?{wordWrap:{width:wrap,useAdvancedWrap:true}}:{}),stroke:'#492c28',strokeThickness:1}).setOrigin(.5);
 }
 function action(scene,box,x,y,w,h,label,cb,id,accent=false){
  const g=scene.add.graphics();g.fillStyle(accent?0x49266d:0x684220,.99).fillRoundedRect(x-w/2,y-h/2,w,h,34);
  g.lineStyle(6,accent?0xe8a9ff:0xffdc86,1).strokeRoundedRect(x-w/2,y-h/2,w,h,34);
  g.lineStyle(2,0xfff0cc,.55).strokeRoundedRect(x-w/2+9,y-h/2+9,w-18,h-18,27);
  const tx=txt(scene,x,y,label,38,'#fff6db',w-30);
  const zone=scene.add.zone(x,y,w,h).setInteractive({useHandCursor:true}).setName('guide-action-'+id).setData({guideAction:id});
  box.add([g,tx,zone]);zone.on('pointerdown',(_p,_x,_y,event)=>{event?.stopPropagation?.();cb()});return zone;
 }
 function modal(scene,id,{replay=false,replayIndex=0,advance,close,skip,choose}={}){
  if(scene._berriesGuide?.active)return false;
  const card=CARDS[id];if(!card)return false;
  const box=scene.add.container(W/2,H/2).setDepth(115).setName('royal-guide-'+id);scene._berriesGuide=box;
  const shade=scene.add.rectangle(0,0,W,H,0x101324,.76).setInteractive();box.add(shade);
  const panel=scene.add.graphics(),wild=card.wild;
  panel.fillStyle(0x0d0a11,.50).fillRoundedRect(-745,-394,1490,824,54);
  panel.fillStyle(wild?0x312047:0x3e2418,1).fillRoundedRect(-730,-413,1460,826,53);
  panel.lineStyle(9,wild?0xe4b1f8:0xffc974,1).strokeRoundedRect(-730,-413,1460,826,53);
  panel.fillStyle(0xffedc4,1).fillRoundedRect(-702,-385,1404,770,42);
  panel.lineStyle(3,0xbc823e,1).strokeRoundedRect(-702,-385,1404,770,42);
  panel.fillStyle(wild?0x633985:0x77412a,1).fillRoundedRect(-678,-360,1356,102,25);
  panel.lineStyle(4,0xe7ba68,1).strokeRoundedRect(-678,-360,1356,102,25);
  // Portrait medallion and parchment speech bubble, using the existing canonical King.
  panel.fillStyle(0xd5a45a,.28).fillCircle(-462,-38,208);
  panel.lineStyle(6,0xc58b3e,.88).strokeCircle(-462,-38,208);
  panel.fillStyle(wild?0xf0dcff:0xfff7e0,1).fillRoundedRect(-212,-214,850,246,30);
  panel.lineStyle(3,wild?0xc38ddb:0xd19c52,1).strokeRoundedRect(-212,-214,850,246,30);
  panel.fillStyle(wild?0xf0dcff:0xfff7e0,1).fillTriangle(-210,-25,-267,0,-210,22);
  box.add(panel);
  box.add(txt(scene,0,-309,card.title,54,'#fff4d2',1140));
  const portrait=fit(scene.add.image(-462,-38,card.king),370,390);box.add(portrait);
  const quote=txt(scene,213,-91,card.quote,44,'#4e2a20',795);if(quote.height>214)quote.setFontSize?.(Math.max(34,Math.floor(44*214/quote.height)));box.add(quote);
  const hint=txt(scene,208,134,card.hint,36,'#55321f',838);if(hint.height>166)hint.setFontSize?.(Math.max(29,Math.floor(36*166/hint.height)));box.add(hint);
  box.add(txt(scene,-462,190,'Король',38,'#704022',300));
  const x=scene.add.circle(665,-309,52,wild?0x43275f:0x5e3421,1).setStrokeStyle(3,0xffd48a,1);
  const xText=txt(scene,665,-309,'×',55,'#fff5d8');const xHit=scene.add.zone(665,-309,108,108).setInteractive({useHandCursor:true}).setName('guide-action-close').setData({guideAction:'close'});box.add([x,xText,xHit]);
  const onShutdown=()=>{if(scene._berriesGuide===box)scene._berriesGuide=null;};
  let done=false;const finish=fn=>{if(done)return;done=true;scene.events.off('shutdown',onShutdown);scene._berriesGuide=null;box.destroy();fn?.();};
  xHit.on('pointerdown',(_p,_x,_y,event)=>{event?.stopPropagation?.();finish(close||advance)});
  if(!replay&&card.choice){
   action(scene,box,-332,290,530,99,id==='portal'?'Пока остаться':'Спокойный сбор',()=>finish(()=>choose?.('calm')), 'calm');
   action(scene,box,246,290,530,99,id==='portal'?'В Безумный лес':'Дикие ягоды',()=>finish(()=>choose?.('wild')), 'wild',true);
  }else if(replay){
   action(scene,box,-266,290,420,99,'Закрыть',()=>finish(close),'replay-close');
   action(scene,box,229,290,450,99,replayIndex===HELP_ORDER.length-1?'На карту':'Далее  '+(replayIndex+1)+'/'+HELP_ORDER.length,()=>finish(advance),'next',true);
  }else{
   action(scene,box,-311,290,455,99,'Пропустить',()=>finish(skip),'skip');
   action(scene,box,194,290,520,99,id==='wildIntro'?'На тропу!':'Понятно!',()=>finish(advance),'next',wild);
  }
  if(!replay&&card.choice){
   const skipTx=txt(scene,0,368,'Пропустить обучение',27,'#71452c',600);const skipHit=scene.add.zone(0,368,440,48).setInteractive({useHandCursor:true}).setName('guide-action-skip').setData({guideAction:'skip'});box.add([skipTx,skipHit]);
   skipHit.on('pointerdown',(_p,_x,_y,event)=>{event?.stopPropagation?.();finish(skip)});
  }
  scene.events.once('shutdown',onShutdown);
  scene.fx?.click?.();return true;
 }
 const campaign=()=>root.BerriesCampaign;
 function onMap(scene){
  if(scene._routeMap?.preview||new URLSearchParams(root.location?.search||'').get('mapEditor')==='1')return false;
  const C=campaign(),step=mapStep(C.read());if(!step)return false;
  const close=()=>C.markGuide(step),skip=()=>C.skipGuide();
  const choose=mode=>{
   const before=C.read().mode;if(!C.chooseGuideMode(mode,step))return;
   if(before!==mode){root.BerriesPlatform?.flushProgress?.();scene.cameras?.main?.flash?.(250,mode==='wild'?180:252,mode==='wild'?80:206,mode==='wild'?235:94);scene.scene.restart();}
  };
  return modal(scene,step,{advance:close,close,skip,choose});
 }
 function onPlay(scene){
  const C=campaign(),state=C.read();if(state.active?.id!==scene.attemptId||!scene.board)return false;
  const ids=playSteps(state,scene.no,scene.cfg,scene.jumpLevel);if(!ids.length)return false;
  const attempt=scene.attemptId;scene.busy=true;clearTimeout(scene.hintTimer);scene.hideHint?.();
  root.__berriesGameplayShouldRun=false;root.BerriesPlatform?.gameplayStop?.();
  const finish=()=>{
   if(!scene.scene.isActive()||scene.attemptId!==attempt||C.read().active?.id!==attempt)return;
   scene.busy=false;root.__berriesGameplayShouldRun=true;
   if(!root.BerriesLifecycle?.paused)root.BerriesPlatform?.gameplayStart?.();scene.scheduleHint?.();
  };
  let i=0;const next=()=>{
   if(i>=ids.length){finish();return}const id=ids[i++],advance=()=>{C.markGuide(id);next()};
   if(!modal(scene,id,{advance,close:advance,skip:()=>{C.skipGuide();finish()}}))finish();
  };next();return true;
 }
 function openHelp(scene){
  if(scene._berriesGuide?.active)return false;
  let index=0;
  const next=()=>{if(index>=HELP_ORDER.length)return;const i=index++;modal(scene,HELP_ORDER[i],{replay:true,replayIndex:i,advance:next,close:()=>{}});};
  next();return true;
 }
 function install(){
  const keys=root.__berriesGame?.scene?.keys,play=keys?.Play&&Object.getPrototypeOf(keys.Play),map=keys?.Map&&Object.getPrototypeOf(keys.Map);
  if(!play?.__berriesWildModes||!map?.__berriesMapV11)return false;
  if(!map.__berriesGuideV2){map.__berriesGuideV2=true;const original=map.create;map.create=function(...args){const result=original.apply(this,args);onMap(this);return result;};}
  if(!play.__berriesGuideV2){play.__berriesGuideV2=true;const original=play.create;play.create=function(...args){const result=original.apply(this,args);if(result!==false)onPlay(this);return result;};}
  return true;
 }
 function start(){let attempts=0;const timer=setInterval(()=>{if(install()||++attempts>300)clearInterval(timer);},20);}
 return {CARDS,HELP_ORDER,seen,portalPending,mapStep,playSteps,shouldReturnToMap,onMap,onPlay,openHelp,install,start};
});
