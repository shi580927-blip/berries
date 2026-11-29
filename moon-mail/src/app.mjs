import {Game,GOODS,CHARGE,SIZE,adjacent,legalMoves,runs} from './core.mjs?v=3';
import {LEVELS,ACTS,freeLevel} from './story.mjs?v=3';
import {Record} from './record.mjs?v=3';
import {Sound} from './sound.mjs?v=3';

const $=s=>document.querySelector(s),E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const screen=$('#screen'),dialog=$('#dialog'),back=$('#landscape'),particles=$('#particles');
let storage;try{storage=window.localStorage;}catch{storage={getItem:()=>null,setItem:()=>{throw Error('storage unavailable')}};}
const record=new Record(storage),sound=new Sound(record);
if(record.state.active)try{const saved=Game.restore(record.state.active);if(saved.won())record.complete(saved);}catch{}
let view='home',game=null,selected=null,focused=0,targeting=false,busy=false,revision=0,hintTimer=null,toastTimer=null,drag=null,skipClick=false,keyboardInput=false;
const reduced=()=>record.state.motion==='reduced'||(record.state.motion!=='normal'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const API={ready:false,record,get game(){return game},get view(){return view},get busy(){return busy},get selected(){return selected}};
window.MoonMail=API;

function toast(text){clearTimeout(toastTimer);const el=$('#toast');el.textContent=text;el.classList.add('show');toastTimer=setTimeout(()=>el.classList.remove('show'),3100);}
function background(act=0){back.style.backgroundImage=`linear-gradient(90deg,#061d2c00,#061d2c44),url('assets/${ACTS[act%3].art}')`;}
function changeView(next){revision++;view=next;busy=false;selected=null;targeting=false;clearTimeout(hintTimer);clearTimeout(toastTimer);$('#toast').classList.remove('show');particles.replaceChildren();document.body.classList.toggle('play-shell',next==='play');if(dialog.open)dialog.close();screen.replaceChildren();window.scrollTo({top:0,behavior:'instant'});}
function settings(){
 $('#sound').textContent='Звук: '+(record.state.sound?'вкл':'выкл');$('#sound').setAttribute('aria-pressed',String(record.state.sound));
 $('#music').textContent='Музыка: '+(record.state.music?'вкл':'выкл');$('#music').setAttribute('aria-pressed',String(record.state.music));
}
function save(game){record.checkpoint(game);if(!record.available&&!save.warned){save.warned=true;toast('Браузер не разрешил сохранить рейс. Прогресс останется до закрытия страницы.');}}
function button(text,id,cls='primary'){return `<button class="${cls}" id="${id}">${text}</button>`;}
function openDialog({title,kicker='Лунная почта',body='',buttons=[],closable=true}){
 if(dialog.open)dialog.close();
 dialog.oncancel=event=>{if(!closable)event.preventDefault();};
 dialog.innerHTML=`<div class="dialog-inner">${closable?'<button class="close-dialog" aria-label="Закрыть">×</button>':''}<div class="eyebrow">${E(kicker)}</div><h2 id="dialog-title">${E(title)}</h2><div class="dialog-copy">${body}</div><div class="dialog-actions">${buttons.map((b,i)=>`<button data-action="${i}" class="${b.secondary?'secondary':'primary'}">${E(b.text)}</button>`).join('')}</div></div>`;
 dialog.querySelector('.close-dialog')?.addEventListener('click',()=>dialog.close());
 for(const el of dialog.querySelectorAll('[data-action]'))el.addEventListener('click',()=>{const cb=buttons[Number(el.dataset.action)].action;dialog.close();sound.unlock();cb?.();});
 dialog.showModal();
}
function levelForNext(){return record.unlocked()>12?freeLevel(record.state.freeDone+1):LEVELS[record.unlocked()-1];}
function home(){
 changeView('home');const unlocked=record.unlocked(),active=record.state.active;
 background(active?.level?.act??(unlocked>12?2:LEVELS[unlocked-1].act));
 const title=active&&!active.finished?'Продолжить доставку':active?.finished?'Повторить станцию':unlocked>12?'В свободный рейс':'Начать ночной рейс';
 screen.innerHTML=`<section class="home-layout"><div class="home-character"><img src="assets/owl.webp" alt="Филя, совёнок — проводник Лунной почты"><div class="conductor-note">«Почта должна дойти.<br>Даже если адрес —<br><em>„Где-то после полуночи“</em>».<br>— Филя, проводник</div></div><div class="home-card"><div class="postmark"><span>ЛУННАЯ</span><b>12</b><small>СТАНЦИЙ</small></div><div class="eyebrow">Уютное приключение три в ряд</div><h1>ЛУННАЯ<span>ПОЧТА</span></h1><p class="subtitle">Ягодный рейс</p><p class="home-copy">Срочные письма, необычные попутчики и рассвет с потерянным адресом. Ловите посылки на поле и довезите утро до конца ночи.</p><div class="home-stat"><span><b>${Object.keys(record.state.stars).length} / 12</b>доставок</span><span><b>${record.totalStars()} / 36</b>звёзд на маршруте</span>${record.state.freeDone?`<span><b>${record.state.freeDone}</b>свободных рейсов</span>`:''}</div><div class="home-actions">${button(title,'continue')}<div class="small-actions">${button('Маршрут','route','secondary')}${button('Открытки','journal','secondary')}</div></div></div></section>`;
 $('#continue').onclick=()=>{
   sound.unlock();
   if(record.state.active){try{const restored=Game.restore(record.state.active);if(!restored.finished){play(restored);return;}if(restored.won()){record.complete(restored);home();return;}prepare(restored.level.free?freeLevel(restored.level.free):LEVELS[restored.level.id-1]);return;}catch{}}
   prepare(levelForNext());
 };
 $('#route').onclick=route;$('#journal').onclick=journal;
}
function route(){
 changeView('route');background(Math.min(2,Math.floor((record.unlocked()-1)/4)));
 const unlocked=record.unlocked();
 screen.innerHTML=`<section class="route"><div class="screen-heading"><div><div class="eyebrow">Ночь от первого письма до рассвета</div><h2>Маршрут рейса</h2><p>На каждой станции ждут посылку.<br>Все попытки — без ожидания. К пройденным станциям можно вернуться.</p></div><div class="postmark"><span>СОБРАНО</span><b>${record.totalStars()}</b><small>ИЗ 36 ЗВЁЗД</small></div></div><div class="chapters">${ACTS.map((act,a)=>`<section class="chapter"><div class="chapter-art" style="background-image:url('assets/${act.art}')"><div class="chapter-title"><small>Глава ${['I','II','III'][a]}</small><h3>${E(act.name)}</h3></div></div><div class="stops">${LEVELS.slice(a*4,a*4+4).map(l=>{const stars=record.state.stars[l.id]||0,locked=l.id>unlocked;return `<button class="stop ${stars?'done':l.id===unlocked?'current':''}" data-level="${l.id}" ${locked?'disabled':''}><span class="stop-number">${l.id}</span><span class="stop-copy"><b>${E(l.name)}</b><small>${locked?'Пока закрыто':stars?'★'.repeat(stars)+'☆'.repeat(3-stars):'Здесь ждут письмо'}</small></span>${locked?'<span aria-label="Закрыто">⌑</span>':''}</button>`;}).join('')}</div></section>`).join('')}</div><div class="route-footer">${button('Главное меню','route-home','secondary')}${button('Открытки рейса','route-journal','secondary')}${unlocked>12?button('Свободный рейс № '+(record.state.freeDone+1),'free-route'):''}</div></section>`;
 for(const el of screen.querySelectorAll('[data-level]'))el.onclick=()=>prepare(LEVELS[Number(el.dataset.level)-1]);
 $('#route-home').onclick=home;$('#route-journal').onclick=journal;if($('#free-route'))$('#free-route').onclick=()=>prepare(freeLevel(record.state.freeDone+1));
}
function prepare(level){
 if(!API.ready){toast('Погрузка почти закончена…');return;}
 if((level.free&&record.unlocked()<13)||(!level.free&&level.id>record.unlocked()))return;
 background(level.act);
 const icons=level.goals.map(g=>g.kind==='goods'?GOODS[g.type].name:g.kind==='seal'?'Почтовые пломбы':g.kind==='express'?'Срочные письма':'Зажечь фонарь').join(' · ');
 openDialog({title:level.name,kicker:level.free?'Свободный рейс':`Станция ${level.id} из 12 · ${ACTS[level.act].name}`,body:`<span class="letter-seal" aria-hidden="true">☾</span><p>${E(level.before)}</p><p style="font-size:12px;color:#b9d8cc">Заказ: ${E(icons)}.<br>Ходов: ${level.moves}. Можно вернуться и попробовать снова.</p>`,buttons:[{text:'На станцию',action:()=>{try{const next=record.begin(level);if(next)play(next);else{toast('Станция ещё закрыта. Откроем маршрут.');route();}}catch(error){console.error(error);openDialog({title:'Рейс задержался',body:'<p>Не удалось открыть станцию. Ваши звёзды сохранены. Вернитесь на маршрут и попробуйте снова.</p>',buttons:[{text:'К маршруту',action:route}]});}}},{text:'Позже',secondary:true,action:()=>background(view==='play'?game.level.act:Math.min(2,Math.floor((record.unlocked()-1)/4)))}]});
}
function goalHTML(goal,snap){
 const done=goal.kind==='express'?(snap.expressDelivered||0):goal.kind==='seal'?snap.sealsCleared:goal.kind==='light'?snap.light:snap.collected[goal.type];
 const name=goal.kind==='goods'?GOODS[goal.type].name:goal.kind==='seal'?'Пломбы':goal.kind==='express'?'Срочные письма':'Зажечь фонарь';
 const icon=goal.kind==='goods'?`<img src="assets/${GOODS[goal.type].file}" alt="">`:goal.kind==='seal'?'✦':goal.kind==='express'?'✉':'☼';
 return `<div class="goal ${done>=goal.need?'complete':''}" data-kind="${goal.kind}" data-type="${goal.type??''}"><span class="goal-icon">${icon}</span><span class="goal-label"><span>${E(name)}</span><b>${Math.min(done,goal.need)} / ${goal.need}</b></span></div>`;
}
function journey(level){
 const at=level.free?12:level.id,unlocked=record.unlocked();
 return `<nav class="journey" aria-label="Путь ночного поезда"><span class="journey-label">Ночь → рассвет</span>${LEVELS.map(l=>`<button class="journey-stop ${record.state.stars[l.id]?'arrived':''} ${l.id===at?'here':''}" data-journey="${l.id}" aria-label="Станция ${l.id}: ${E(l.name)}" ${l.id>unlocked?'disabled':''}>${l.id===at?'✉':l.id}</button>`).join('')}</nav>`;
}
function expressCard(level){
 if(level.id===1&&!level.free)return '';
 return `<section class="express-card" aria-label="Срочная доставка"><img src="assets/${level.id===3?'snail.webp':'letter.webp'}" alt="${level.id===3?'Семён, улитка-почтальон':'Срочное письмо'}"><div><b>${level.id===3?'Почтальон Семён':'Поймайте срочное письмо'}</b><p id="express-copy">Найдите конверт на поле.</p><small id="express-reward">Доставка: +2 хода и свет</small></div></section>`;
}
function play(next){
 changeView('play');game=next;focused=0;background(game.level.act);const l=game.level;
 screen.innerHTML=`<section class="station-bar"><div><div class="eyebrow">${l.free?'Свободный рейс № '+l.free:`Станция ${l.id} / 12`} · ${E(ACTS[l.act].name)}</div><h2>${E(l.name)}</h2></div><div class="moves" aria-label="Осталось ходов"><b id="moves">${game.moves}</b><small>ходов</small></div></section>${journey(l)}<section class="play-layout"><aside class="order-panel"><div class="order-paper"><div class="eyebrow">Доставить лично</div><h3>${E(l.parcel)}</h3><div class="goals" id="goals"></div></div>${expressCard(l)}<div class="conductor"><img src="assets/${l.id===3?'snail':'owl'}.webp" alt="${l.id===3?'Семён, улитка-почтальон':'Проводник Филя'}"><p id="quip">«Не спешите. Письма любят,<br>когда их собирают с толком».</p></div></aside><div class="board-zone"><div class="board-frame"><div class="board" id="board" role="grid" aria-label="Поле посылок, семь на семь" aria-rowcount="7" aria-colcount="7"></div></div><p class="board-note" id="board-note">Меняйте соседние посылки. Три одинаковых — в отправку.</p></div><aside class="side-panel"><section class="lamp-card"><div class="lamp-icon" aria-hidden="true">☼</div><h3>Ночной фонарь</h3><p>Сочетания заряжают свет.<br>Он расчистит строку и столбец.</p><div class="energy-track" role="progressbar" aria-label="Заряд фонаря" aria-valuemin="0" aria-valuemax="9" id="energy"><i></i></div>${button('Ещё немного света','lamp')}</section><div class="side-actions">${button('Подсказка <small>без потери хода</small>','hint','secondary')}${button('Перемешать <small>1 на станцию</small>','shuffle','secondary')}${button('К маршруту <small>прогресс сохранится</small>','play-route','secondary')}</div><div class="score-card"><span>ОЧКИ РЕЙСА</span><b id="score">0</b></div><p class="side-note">4 в ряд — спецпосылка.<br>5 в ряд — посылка-радуга.</p></aside></section>`;
 for(const stop of screen.querySelectorAll('[data-journey]'))stop.onclick=()=>{if(busy){toast('Сначала отправим эти посылки.');return;}save(game);prepare(LEVELS[Number(stop.dataset.journey)-1]);};
 $('#lamp').onclick=()=>{sound.unlock();if(busy||game.finished)return;if(game.energy<CHARGE){toast('Зарядите фонарь сочетаниями: '+game.energy+' из '+CHARGE+'.');return;}targeting=!targeting;selected=null;renderBoard(game.snapshot());$('#board-note').textContent=targeting?'Выберите клетку: свет очистит её строку и столбец.':'Меняйте соседние посылки.';updateHUD(game.snapshot());};
 $('#hint').onclick=()=>showHint(true);
 $('#shuffle').onclick=()=>{sound.unlock();if(busy)return;const result=game.shuffle();if(!result.ok){toast('На этой станции перемешивание уже использовано. Подсказка по-прежнему бесплатна.');return;}act(result);};
 $('#play-route').onclick=()=>{save(game);route();};
 $('#board').addEventListener('click',event=>{
   const tile=event.target.closest('[data-cell]');if(!tile)return;if(skipClick){skipClick=false;return;}keyboardInput=event.detail===0;tap(Number(tile.dataset.cell));if(keyboardInput)focusCell();
 });
 $('#board').addEventListener('pointerdown',event=>{keyboardInput=false;const tile=event.target.closest('[data-cell]');if(tile)drag={at:Number(tile.dataset.cell),x:event.clientX,y:event.clientY};});
 $('#board').addEventListener('pointerup',event=>{
   if(!drag)return;const start=drag;drag=null;const dx=event.clientX-start.x,dy=event.clientY-start.y;
   if(Math.max(Math.abs(dx),Math.abs(dy))<18)return;
   const end=start.at+(Math.abs(dx)>Math.abs(dy)?(dx>0?1:-1):(dy>0?7:-7));
   if(adjacent(start.at,end)){skipClick=true;setTimeout(()=>{skipClick=false;},0);selected=null;attempt(start.at,end);}
 });
 $('#board').addEventListener('pointercancel',()=>{drag=null;});
 $('#board').addEventListener('keydown',event=>{
   keyboardInput=true;
   const cell=event.target.closest('[data-cell]');if(cell)focused=Number(cell.dataset.cell);
   const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
   if(delta!==undefined){event.preventDefault();const n=focused+delta;if(adjacent(focused,n)){focused=n;focusCell();}}
   else if(event.key==='Escape'){selected=null;targeting=false;renderBoard(game.snapshot());updateHUD(game.snapshot());focusCell();}
 });
 updateHUD(game.snapshot());renderBoard(game.snapshot());save(game);scheduleHint();
 if(l.id===1&&!record.state.stars[1])toast('Нажмите на посылку, затем на соседнюю. Или проведите пальцем.');
}
function updateHUD(snap){
 if(view!=='play'||!$('#moves'))return;
 $('#moves').textContent=snap.moves;$('#moves').style.color=snap.moves<=5?'#ffb390':'';
 $('#goals').innerHTML=game.level.goals.map(g=>goalHTML(g,snap)).join('');
 $('#energy i').style.width=(snap.energy/CHARGE*100)+'%';$('#energy').setAttribute('aria-valuenow',String(snap.energy));
 const lamp=$('#lamp');lamp.textContent=targeting?'Отменить выбор':snap.energy>=CHARGE?'Зажечь фонарь':snap.energy+' / '+CHARGE+' · ещё заряжаем';lamp.disabled=busy||snap.energy<CHARGE;
 $('#shuffle').disabled=busy||game.usedShuffle;$('#shuffle').style.opacity=game.usedShuffle?'.5':'';
 $('#hint').disabled=busy;$('#score').textContent=snap.score.toLocaleString('ru-RU');
 if($('#express-copy')){$('#express-copy').textContent=snap.express?'Соберите предмет с ✉. Осталось ходов: '+snap.express.left:'Следующее письмо через '+(snap.expressWait||1)+' хода.';$('#express-reward').textContent='Доставлено: '+(snap.expressDelivered||0)+' · награда до +2 ходов';}
}
function renderBoard(snap,{motion=false,duration=240}={}){
 if(view!=='play'||!$('#board'))return Promise.resolve();
 const board=$('#board'),pieces=new Map();
 for(const im of board.querySelectorAll('img[data-uid]'))pieces.set(Number(im.dataset.uid),{im,shell:im.closest('.piece-shell'),rect:im.getBoundingClientRect()});
 const sealed=new Set(snap.seals),newInColumn=Array(7).fill(0);
 for(let i=0;i<49;i++)if(snap.board[i]&&!pieces.has(snap.board[i].uid))newInColumn[i%7]++;
 board.setAttribute('aria-busy',String(busy));
 board.innerHTML=snap.board.map((tile,i)=>{
   const good=tile?GOODS[tile.type]:null,special=tile?.special,urgent=tile&&tile.uid===snap.express?.uid;
   const desc=good?good.name+(sealed.has(i)?', почтовая пломба':'')+(special?', спецпосылка':''):'Отправлено';
   return `<button class="tile ${sealed.has(i)?'sealed':''} ${selected===i?'selected':''} ${targeting?'targeting':''} ${!tile?'empty':''} ${special?'special-'+special:''} ${urgent?'urgent':''}" data-cell="${i}" role="gridcell" aria-rowindex="${Math.floor(i/7)+1}" aria-colindex="${i%7+1}" aria-label="${E(desc+(urgent?', срочное письмо, '+snap.express.left+' хода':''))}" aria-selected="${selected===i}" tabindex="${focused===i?'0':'-1'}" ${busy||!tile?'disabled':''}>${tile?`<span data-piece-slot="${i}"></span>`:''}${sealed.has(i)?'<span class="seal-mark" aria-hidden="true">✦</span>':''}</button>`;
 }).join('');
 const targets=[];
 for(const slot of board.querySelectorAll('[data-piece-slot]')){
   const at=Number(slot.dataset.pieceSlot),tile=snap.board[at],old=pieces.get(tile.uid),im=old?.im||document.createElement('img');
   const src='assets/'+GOODS[tile.type].file;if(im.getAttribute('src')!==src)im.src=src;
   im.alt='';im.draggable=false;im.dataset.uid=String(tile.uid);im.dataset.type=String(tile.type);
   const shell=old?.shell||document.createElement('span');shell.className='piece-shell';
   for(const mark of shell.querySelectorAll('.special-mark,.urgent-badge'))mark.remove();shell.append(im);
   if(tile.special){const mark=document.createElement('span');mark.className='special-mark';mark.setAttribute('aria-hidden','true');shell.append(mark);}
   if(tile.uid===snap.express?.uid){const badge=document.createElement('span');badge.className='urgent-badge';badge.setAttribute('aria-hidden','true');badge.textContent='✉ '+snap.express.left;shell.append(badge);}
   slot.replaceWith(shell);targets.push({at,old,im,shell});
 }
 if(!motion||reduced())return Promise.resolve();
 const animations=[],gap=parseFloat(getComputedStyle(board).rowGap)||0;
 for(const {at,old,im,shell} of targets){
   const now=im.getBoundingClientRect(),dx=old?old.rect.x-now.x:0,dy=old?old.rect.y-now.y:-newInColumn[at%7]*(board.children[at].getBoundingClientRect().height+gap);
   if(Math.hypot(dx,dy)<1)continue;
   const animation=shell.animate([{transform:`translate(${dx}px,${dy}px)`,opacity:old?1:.85},{transform:'translate(0,0)',opacity:1}],{duration,easing:'cubic-bezier(.2,.65,.3,1)'});
   animations.push(animation.finished.catch(()=>{}));
 }
 return Promise.all(animations);
}
async function removePieces(phase){
 clearEffects(phase);sound.play('match',phase.chain);
 if(reduced()){await new Promise(resolve=>setTimeout(resolve,70));return;}
 const animations=[];
 for(const {at} of phase.removed||[]){
   const im=$(`[data-cell="${at}"] img[data-uid]`);if(!im)continue;
   const animation=(im.closest('.piece-shell')||im).animate([{transform:'scale(1)',opacity:1},{transform:'scale(.3)',opacity:0}],{duration:160,easing:'ease-in',fill:'forwards'});
   animations.push(animation.finished.catch(()=>{}));
 }
 await Promise.all(animations);
}

function focusCell(){const board=$('#board');if(!board)return;for(const el of board.querySelectorAll('[data-cell]'))el.tabIndex=Number(el.dataset.cell)===focused?0:-1;board.querySelector(`[data-cell="${focused}"]`)?.focus({preventScroll:true});}
function tap(at){
 sound.unlock();if(busy||game.finished)return;clearHint();focused=at;
 if(targeting){targeting=false;const result=game.lantern(at);if(result.ok){sound.play('lantern');act(result);}return;}
 if(selected===null){selected=at;renderBoard(game.snapshot());return;}
 if(selected===at){selected=null;renderBoard(game.snapshot());return;}
 if(!adjacent(selected,at)){selected=at;renderBoard(game.snapshot());return;}
 const from=selected;selected=null;attempt(from,at);
}
function attempt(a,b){
 if(busy||game.finished)return;sound.unlock();clearHint();selected=null;
 const result=game.swap(a,b);
 if(!result.ok){sound.play('bad');renderBoard(game.snapshot());const tile=$(`[data-cell="${a}"]`);if(tile&&!reduced())tile.animate([{boxShadow:'inset 0 0 0 1px #eab46a'},{boxShadow:'inset 0 0 0 3px #eab46a'},{boxShadow:'inset 0 0 0 1px #eab46a'}],{duration:180});scheduleHint();return;}
 sound.play('swap');act(result);
}
function animate(el,frames,options){if(reduced()){el.remove();return;}const anim=el.animate(frames,options);anim.finished.then(()=>el.remove()).catch(()=>el.remove());}
function sparkle(x,y,color,count=5){
 if(reduced())return;
 for(let i=0;i<count;i++){const p=document.createElement('span');p.className='particle';p.style.cssText=`left:${x}px;top:${y}px;background:${color};color:${color};`;particles.append(p);const a=Math.random()*Math.PI*2,d=18+Math.random()*44;animate(p,[{opacity:1,transform:'translate(-50%,-50%) scale(1)'},{opacity:0,transform:`translate(${Math.cos(a)*d}px,${Math.sin(a)*d}px) scale(.2)`}],{duration:400+Math.random()*180,easing:'ease-out'});}
}
function clearEffects(phase){
 const removed=phase.removed||[];
 for(const item of removed){
   const tile=$(`[data-cell="${item.at}"]`);if(!tile)continue;const r=tile.getBoundingClientRect(),good=GOODS[item.type];sparkle(r.x+r.width/2,r.y+r.height/2,good.color,phase.chain>1?6:4);
   if(reduced())continue;
   const goal=$(`.goal[data-kind="goods"][data-type="${item.type}"] .goal-icon`);
   if(goal&&Math.random()<.5){const target=goal.getBoundingClientRect(),im=document.createElement('img');im.src='assets/'+good.file;im.className='fly-good';im.style.left=(r.x+r.width/2-16)+'px';im.style.top=(r.y+r.height/2-16)+'px';particles.append(im);animate(im,[{opacity:.9,transform:'scale(1)'},{opacity:.15,transform:`translate(${target.x-r.x}px,${target.y-r.y}px) scale(.35)`}],{duration:620,easing:'cubic-bezier(.25,.65,.4,1)'});}
 }
 if(phase.chain>=2){const banner=document.createElement('div');banner.className='chain-label';banner.textContent=phase.chain>=4?'Почтовое чудо!':phase.chain===3?'Экспресс-доставка!':'Посылки летят!';$('.board-zone')?.append(banner);setTimeout(()=>banner.remove(),900);}
}
async function act(result){
 if(!result.ok)return;busy=true;targeting=false;selected=null;clearHint();const token=revision;save(game);
 const current=()=>view==='play'&&revision===token;
 try{
   for(const phase of result.phases){
     if(!current())return;
     $('#board').dataset.phase=phase.kind;
     if(phase.kind==='shuffle'){
       const message=phase.reason==='manual'?'Перемешиваем по вашему выбору.':phase.reason==='no-moves'?'Доступных сочетаний нет — перемешиваем без потери хода.':'Длинная цепочка закончилась — размещаем посылки заново.';
       $('#board-note').textContent=message;toast(message);await new Promise(resolve=>setTimeout(resolve,reduced()?70:350));if(!current())return;
     }
     if(phase.kind==='clear'){
       $('#board-note').textContent=phase.chain>1?'Новое совпадение после падения.':'Отправляем совпавшие посылки.';
       await removePieces(phase);if(!current())return;
     }else if(phase.kind==='fall')$('#board-note').textContent='Посылки падают вниз, новые приходят сверху.';
     else if(phase.kind==='swap')$('#board-note').textContent='Меняем две соседние посылки.';
     await renderBoard(phase,{motion:['swap','fall','shuffle'].includes(phase.kind),duration:phase.kind==='shuffle'?420:phase.kind==='swap'?220:250});
     if(!current())return;updateHUD(phase);
     if(phase.event==='delivered'){toast('Срочное письмо доставлено! +'+phase.bonus+' хода.');sound.play('lantern');}else if(phase.event==='departed')toast('Письмо уехало следующим рейсом. На поле уже новое — попробуем его.');
     if(phase.creation)toast(phase.creation.special==='rainbow'?'Посылка-радуга! Поменяйте её с нужным цветом.':phase.creation.special==='bomb'?'Большая спецпосылка! Сработает при перестановке.':'Спецпосылка расчистит целую линию.');
     if(reduced()&&phase.kind!=='clear')await new Promise(resolve=>setTimeout(resolve,20));
   }
 }finally{if(current()){
   busy=false;updateHUD(game.snapshot());renderBoard(game.snapshot());$('#board').dataset.phase='idle';$('#board-note').textContent='Меняйте соседние посылки. Три одинаковых — в отправку.';if(keyboardInput)focusCell();
 }}
 if(!current())return;
 if(game.won()){win();return;}if(game.lost()){lose();return;}
 const done=game.goals().filter(g=>g.done>=g.need).length;
 $('#quip').textContent=done?'«Одна посылка уже на месте. Остальным — приготовиться!»':game.energy>=CHARGE?'«Фонарь готов. Свет сегодня за наш счёт».':'«Каждое хорошее сочетание — маленькое письмо удаче». ';
 scheduleHint();
}

function clearHint(){clearTimeout(hintTimer);for(const el of document.querySelectorAll('.hint'))el.classList.remove('hint');}
function bestHint(){
 const moves=legalMoves(game.board);let best=moves[0],score=-Infinity;
 for(const [a,b] of moves){const board=game.board.slice();[board[a],board[b]]=[board[b],board[a]];const cells=new Set(runs(board).flatMap(g=>g.cells));let value=cells.size;
   for(const i of cells){if(game.seals.has(i))value+=3;if(board[i].uid===game.express?.uid)value+=8;const t=board[i].type;if(game.level.goals.some(g=>g.kind==='goods'&&g.type===t&&game.collected[t]<g.need))value+=2;}
   if(game.board[a].special||game.board[b].special)value+=5;if(value>score){score=value;best=[a,b];}
 }return best;
}
function showHint(manual=false){
 if(busy||view!=='play'||dialog.open||game.finished)return;
 clearHint();const pair=bestHint();if(!pair)return;
 for(const i of pair)$(`[data-cell="${i}"]`)?.classList.add('hint');
 if(manual)toast('Эти две соседние посылки можно поменять местами.');
 hintTimer=setTimeout(()=>{clearHint();scheduleHint();},3400);
}
function scheduleHint(){clearTimeout(hintTimer);if(view==='play'&&!game.finished)hintTimer=setTimeout(()=>showHint(),6500);}
function confetti(){if(reduced())return;const colors=['#ffd68e','#a6e8cf','#d9b7f4','#fff4ce'];for(let i=0;i<45;i++){const p=document.createElement('span');p.className='particle';p.style.cssText=`left:${30+Math.random()*40}vw;top:24vh;background:${colors[i%4]};border-radius:1px;width:7px;height:10px`;particles.append(p);animate(p,[{opacity:1,transform:'translateY(0) rotate(0)'},{opacity:0,transform:`translate(${(Math.random()-.5)*550}px,65vh) rotate(${Math.random()*600}deg)`}],{duration:1700+Math.random()*1000,delay:Math.random()*180,easing:'cubic-bezier(.1,.5,.5,1)'});}}
function win(){
 clearHint();record.complete(game);sound.play('win');confetti();const level=game.level;
 openDialog({title:'Посылка доставлена',kicker:level.free?'Свободный рейс завершён':`Станция ${level.id} из 12`,closable:false,body:`<div class="dialog-stars" aria-label="${game.stars()} звезды">${'★'.repeat(game.stars())}${'☆'.repeat(3-game.stars())}</div><p>${E(level.after)}</p><div class="dialog-stats"><span>${game.score.toLocaleString('ru-RU')} очков</span><span>Осталось ходов: ${game.moves}</span></div>`,buttons:[{text:level.id===12?'Встретить рассвет':level.free?'Следующая доставка':'Следующая станция',action:()=>level.id===12?ending():prepare(level.free?freeLevel(record.state.freeDone+1):LEVELS[level.id])},{text:'К маршруту',secondary:true,action:route}]});
}
function lose(){clearHint();sound.play('bad');openDialog({title:'Поезд немного задержится',kicker:'Филя уже ставит чайник',closable:false,body:'<p>Ходы закончились, но почта никуда не торопится без вас. Можно попробовать другую раскладку — без ожидания и потери жизней.</p><p style="font-size:12px;color:#bddacd">Совет Фили: длинные сочетания создают спецпосылки. Полный фонарь помогает закончить оставшиеся заказы.</p>',buttons:[{text:'Попробовать снова',action:()=>{const retry=game.level.free?freeLevel(game.level.free):LEVELS[game.level.id-1];const next=record.begin(retry);if(next)play(next);}},{text:'К маршруту',secondary:true,action:route}]});}
function ending(){
 changeView('ending');background(2);
 screen.innerHTML=`<section class="ending-wrap"><div class="ending"><img src="assets/owl.webp" alt="Филя с доставленным письмом"><div class="eyebrow">Все двенадцать доставок выполнены</div><h1>Почта доставлена.<br>Рассвет — тоже.</h1><p>Ночь закончилась не потому, что так было в расписании.<br>А потому, что кто-то довёз последнее письмо.</p><p style="margin-top:14px">Спасибо за рейс. Впереди — новые адреса.</p><div class="home-actions">${button('Отправиться в свободный рейс','ending-free')}${button('Открытки этой ночи','ending-journal','secondary')}${button('Вернуться на маршрут','ending-route','secondary')}</div></div></section>`;
 $('#ending-free').onclick=()=>prepare(freeLevel(record.state.freeDone+1));$('#ending-journal').onclick=journal;$('#ending-route').onclick=route;confetti();
}
function journal(){
 const unlocked=[4,8,12].filter(n=>record.state.stars[n]);
 const body=unlocked.length?`<div class="journal">${unlocked.map(n=>{const a=Math.floor((n-1)/4),act=ACTS[a];return `<article class="postcard"><img src="assets/${act.art}" alt="${E(act.name)}"><div><h3>${E(act.name)}</h3><p>${E(LEVELS[n-1].after)}</p></div></article>`;}).join('')}</div>`:'<p>У каждого рейса должны остаться воспоминания. Первая открытка появится после четвёртой станции.</p><p style="font-size:12px;color:#b9d7cc">Дальше вас ждут туманный виадук и обсерватория рассвета.</p>';
 openDialog({title:'Открытки этой ночи',kicker:`Собрано ${unlocked.length} из 3`,body,buttons:[{text:'Бережно убрать',secondary:true}]});
}
function help(){
 if(busy){toast('Сначала отправим эти посылки — и откроем памятку.');return;}
 openDialog({title:'Памятка ночного почтальона',body:`<div class="help-list"><div class="help-item"><b>Три одинаковых.</b> Нажмите на предмет и на соседний — или проведите пальцем. Собирайте указанные в заказе посылки.</div><div class="help-item"><b>Длинные сочетания.</b> Четыре в ряд создают линейную спецпосылку. Пять — посылку-радугу. Пересечения — большую взрывную посылку. Меняйте спецпосылку с соседней, чтобы открыть её.</div><div class="help-item"><b>Почтовые пломбы.</b> Собирайте сочетания над клетками с пунктирной рамкой и маленькой печатью.</div><div class="help-item"><b>Ночной фонарь.</b> Заряжается сочетаниями. Нажмите «Зажечь фонарь», затем на клетку: очистятся её строка и столбец. Ход не тратится.</div><div class="help-item"><b>Срочные письма.</b> Со второй станции ищите предмет с конвертом и числом. Соберите его за три своих хода: получите до двух ходов обратно и немного света. Если не успеете, письмо просто отправится следующим поездом. На станции улиток доставьте два таких письма.</div><div class="help-item"><b>Всегда можно ещё раз.</b> Подсказки бесплатны, перемешивание — одно на станцию. Повторные попытки без ожидания. Клавиатура: стрелки, Enter, Escape.</div></div>`,buttons:[{text:reduced()?'Включить плавную анимацию':'Сократить анимацию',secondary:true,action:()=>{record.state.motion=reduced()?'normal':'reduced';record.save();help();}},{text:'Всё понятно',action:()=>{if(view==='play')scheduleHint();}}]});
}
$('#home').onclick=()=>{if(game&&view==='play'&&!game.won())save(game);home();};
$('#sound').onclick=()=>{sound.toggleSound();settings();};$('#music').onclick=()=>{sound.toggleMusic();settings();};$('#help').onclick=help;
dialog.addEventListener('close',()=>{if(view==='play'&&!game?.finished)scheduleHint();});
window.addEventListener('pagehide',()=>{if(game&&view==='play'&&!game.won())save(game);sound.stop();});

settings();
const files=['night.webp','mist.webp','dawn.webp','owl.webp','snail.webp',...GOODS.map(g=>g.file)];
const loaded=await Promise.all(files.map(file=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(true);im.onerror=()=>resolve(false);im.src='assets/'+file;setTimeout(()=>resolve(false),6500);})));
API.ready=true;home();if(loaded.some(ok=>!ok))toast('Не все иллюстрации загрузились. Попробуйте обновить страницу.');
