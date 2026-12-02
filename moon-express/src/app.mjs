import {Expedition,RESOURCES,NODES} from './rules.mjs?v=1';
import {Save} from './save.mjs?v=1';
import {BoardView} from './board-view.mjs?v=1';
import {sceneHTML,updateScene,travel,positionTrain} from './scene.mjs?v=1';
import {suggest} from './advice.mjs?v=1';
import {Sound} from '../../moon-mail/src/sound.mjs?v=3';
const $=s=>document.querySelector(s),main=$('#main'),dialog=$('#dialog');
let storage;try{storage=localStorage;}catch{storage={getItem:()=>null,setItem:()=>{throw Error('storage')}};}
const save=new Save(storage),sound=new Sound(save),reduced=()=>save.state.motion==='reduced'||save.state.motion!=='normal'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
let game,board,busy=false,revision=0,toastTimer;
window.Express={ready:false,get game(){return game},get busy(){return busy},get save(){return save}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function toast(text){clearTimeout(toastTimer);$('#toast').textContent=text;$('#toast').classList.add('show');toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500);}
function modal(title,body,buttons,closable=true){
 if(dialog.open)dialog.close();dialog.oncancel=e=>{if(!closable)e.preventDefault();};
 dialog.innerHTML=`<div class="modal-inner"><div class="eyebrow">Почта должна дойти</div><h2 id="dialog-title">${title}</h2><div class="modal-copy">${body}</div><div class="modal-actions">${buttons.map((b,i)=>`<button class="${b.secondary?'secondary':'primary'}" data-modal="${i}">${b.text}</button>`).join('')}</div></div>`;
 for(const el of dialog.querySelectorAll('[data-modal]'))el.onclick=()=>{const action=buttons[Number(el.dataset.modal)].action;dialog.close();sound.unlock();action?.();};dialog.showModal();
}
function bank(stock){for(const r of RESOURCES){const el=$('#stock-'+r.key);if(el){el.querySelector('b').textContent=stock[r.key];el.querySelector('.bank-fill').style.width=(stock[r.key]/r.cap*100)+'%';}}}
function settings(){$('#sound').textContent='Звук: '+(save.state.sound?'вкл':'выкл');$('#music').textContent='Музыка: '+(save.state.music?'вкл':'выкл');}
const COMMANDS={bridge:['Починить мост','2 инструмента · 1 ход'],signal:['Зажечь сигнал','2 света · 1 ход'],tea:['Перекус кочегару','1 перекус → 2 топлива · 1 ход'],parcel:['Поднять посылку','+1 марка, +1 топливо · 1 ход'],snail:['Подобрать Семёна','1 перекус → +2 хода и марка']};
const blockText={route:'Развилка: выберите короткий мост или длинный брод.',fuel:'Нет топлива. Соберите поленья или накормите кочегара.',bridge:'Мост разобран. Нужны 2 инструмента и ход на ремонт.',fog:'Впереди туман. Для брода нужен 1 свет — потратится при проезде.',signal:'Сигнал закрыт. Зажгите его за 2 света и один ход.',mail:'Рассвет рядом. Для доставки нужны 2 марки.',won:'Рассвет доставлен. Семьям пора просыпаться.',lost:'Шторм догнал поезд. Попробуем другой план?'};
function updateHUD(){
 const s=game.state(),left=s.deadline-s.turn;bank(s.stock);
 $('#current-place').textContent=NODES[s.pos].name;$('#remaining').textContent=left;$('#storm-title').textContent=s.status==='won'?'Рассвет прибыл':s.status==='lost'?'Шторм рядом':'Ходов до шторма';
 $('#storm-fill').style.width=(s.turn/s.deadline*100)+'%';$('.storm-meter').classList.toggle('urgent',left<=3&&s.status==='playing');
 $('#dispatch-note').textContent=s.hold?'Следующее сочетание пополнит запасы. Этот ход поезд стоит.':blockText[game.blocking()]||'Путь открыт. Следующее сочетание продвинет поезд; топливо −1.';
 const passport=[save.state.awards.short?'Мост ✓':'',save.state.awards.long?'Брод ✓':'',save.state.awards.parcel?'Посылка ✓':'',save.state.awards.snail?'Семён ✓':''].filter(Boolean).join(' · ');document.querySelector('footer').textContent=passport?'Паспорт рейсов: '+passport:'Один рейс. Два пути. Рассвет в почтовом вагоне.';
 $('#route-name').textContent=s.route==='short'?'Через мост · финиш: 2 марки':s.route==='long'?'Через брод · финиш: 2 марки':'Выберите путь · финиш: 2 марки';
 for(const el of main.querySelectorAll('[data-route]')){el.classList.toggle('chosen',s.route===el.dataset.route);el.disabled=busy||s.pos>2||s.status!=='playing';}
 $('#route-choices').hidden=s.pos>2;
 for(const [command,label] of Object.entries(COMMANDS)){const el=$('#command-'+command);el.disabled=busy||!game.available(command);el.hidden=command==='parcel'?s.pos!==4||s.parcel:command==='snail'?s.pos!==6||s.snail:command==='bridge'?s.route!=='short'||s.bridge:command==='signal'?s.signal:false;}
 $('#brake').textContent=s.hold?'Постоим этот ход ✓':'Притормозить';$('#brake').setAttribute('aria-pressed',String(s.hold));
 for(const id of ['brake','hint','shuffle'])$('#'+id).disabled=busy||s.status!=='playing'||id==='shuffle'&&game.board.usedShuffle;
 $('#new-run').disabled=busy;$('#report').hidden=s.status==='playing';$('#hint-note').textContent='3 одинаковых предмета → 1 запас. Длинные сочетания дают спецпосылки.';
 updateScene(main,s);
}
function render(g){
 revision++;game=g;busy=false;if(dialog.open)dialog.close();$('#toast').classList.remove('show');
 main.innerHTML=`<section class="mission-strip"><div><div class="eyebrow">Довезти рассвет</div><h1 id="current-place">Перрон</h1><p id="route-name"></p></div><div class="storm-meter"><div><span id="storm-title">Ходов до шторма</span><strong id="remaining">12</strong></div><div class="storm-track"><i id="storm-fill"></i></div></div><button id="new-run" class="quiet">Новый рейс</button></section>
 <div class="cockpit"><section class="route-panel"><div class="scene-wrap">${sceneHTML()}<div class="scene-caption" id="scene-caption">Филя везёт рассвет. Управляйте поездом через сочетания.</div></div><div class="dispatch"><div class="dispatch-heading"><b>Диспетчерская</b><span>Каждая команда — один ход</span></div><p id="dispatch-note"></p><div id="route-choices"><button class="route-choice" data-route="short"><b>Через мост</b><span>Короче · ремонт за 2 инструмента</span></button><button class="route-choice" data-route="long"><b>Через брод</b><span>На перегон дольше · нужен 1 свет</span></button></div><div class="commands">${Object.entries(COMMANDS).map(([id,[label,cost]])=>`<button class="command" id="command-${id}" data-command="${id}"><b>${label}</b><small>${cost}</small></button>`).join('')}</div></div><div class="conductor-line"><img src="../moon-mail/assets/owl.webp" alt="Филя, проводник"><p id="conductor-copy">«Утро у нас в вагоне. Осталось выбрать, как его довезти».</p><button id="report" class="secondary" hidden>Итоги рейса</button></div></section>
 <section class="cargo-panel"><div class="inventory" aria-label="Запасы поезда">${RESOURCES.map(r=>`<div class="bank" id="stock-${r.key}" style="--resource:${r.color}" aria-label="${r.name}"><img src="${r.icon}" alt=""><div><span>${r.name}</span><b>0</b><small> / ${r.cap}</small></div><div class="bank-track"><i class="bank-fill"></i></div></div>`).join('')}</div><div class="board-frame"><div id="board" class="board" role="grid" aria-label="Поле запасов, семь на семь" aria-rowcount="7" aria-colcount="7"></div></div><p id="hint-note"></p><div class="board-controls"><button id="brake" class="secondary">Притормозить</button><button id="hint" class="secondary">Подсказка</button><button id="shuffle" class="secondary">Перемешать · 1</button></div></section></div>`;
 board=new BoardView($('#board'),{cell:onCell,reduced,phase:p=>{if(p.kind==='clear')sound.play('match',p.chain);if(p.notice)toast(p.notice);}});
 board.draw(game.board.snapshot());positionTrain(main,game.pos);updateHUD();
 for(const el of main.querySelectorAll('[data-route]'))el.onclick=()=>{if(busy)return;const r=game.choose(el.dataset.route);if(r.ok){save.checkpoint(game);updateHUD();toast(game.route==='short'?'Через мост: подготовьте инструменты.':'Через брод: берегите свет и перекус для Семёна.');}};
 for(const el of main.querySelectorAll('[data-command]'))el.onclick=()=>{if(!busy)apply(game.command(el.dataset.command));};
 $('#brake').onclick=()=>{if(busy)return;game.brake();save.checkpoint(game);updateHUD();};
 $('#hint').onclick=()=>{if(busy)return;if(game.pos===2&&!game.route){toast('Сначала выберите путь: мост или брод.');return;}const pair=suggest(game);board.highlight(pair);toast('Подсветили доступное сочетание. Сверьтесь с нужными запасами и выберите ход.');};
 $('#shuffle').onclick=()=>{if(!busy)apply(game.shuffle());};
 $('#new-run').onclick=()=>{if(busy)return;if(game.status!=='playing'){render(save.start());return;}modal('Отправить новый поезд?','<p>Текущий рейс начнётся заново с другой раскладкой. Полученные знаки отличия останутся.</p>',[{text:'Новый рейс',action:()=>render(save.start())},{text:'Продолжить этот',secondary:true}]);};
 $('#report').onclick=finish;
 if(game.status!=='playing')finish();
}
function onCell(a,b){
 sound.unlock();if(busy||game.status!=='playing')return;
 board.highlight([]);
 if(b!==undefined){board.selected=null;attempt(a,b);return;}
 if(board.selected===null){board.selected=a;board.draw(game.board.snapshot());return;}
 if(board.selected===a){board.selected=null;board.draw(game.board.snapshot());return;}
 const prev=board.selected;if(Math.abs(Math.floor(prev/7)-Math.floor(a/7))+Math.abs(prev%7-a%7)!==1){board.selected=a;board.draw(game.board.snapshot());return;}
 board.selected=null;attempt(prev,a);
}
function attempt(a,b){const result=game.swap(a,b);if(!result.ok){board.draw(game.board.snapshot());sound.play('bad');if(result.reason==='choose-route')toast('Перед развилкой выберите путь в диспетчерской. Ход не потрачен.');else toast('Нужно сочетание из трёх. Этот ход не потрачен.');return;}sound.play('swap');apply(result);}
function gainLabels(gains){for(const [key,n] of Object.entries(gains)){const el=$('#stock-'+key);if(!el)continue;const badge=document.createElement('span');badge.className='gain-label';badge.textContent='+'+n;el.append(badge);setTimeout(()=>badge.remove(),1000);}}
async function apply(result){
 if(!result?.ok)return;
 const token=revision;busy=true;clearTimeout(toastTimer);$('#toast').classList.remove('show');save.checkpoint(game);for(const button of main.querySelectorAll('button'))button.disabled=true;board.busy=true;
 try{
  if(result.match)await board.play(result.match.phases);
  if(token!==revision)return;
  if(Object.keys(result.gains||{}).length){const credited={...result.before.stock};for(const [key,n] of Object.entries(result.gains))credited[key]+=n;bank(credited);gainLabels(result.gains);if(!reduced())await wait(250);}
  for(const event of result.events||[]){
   if(token!==revision)return;
   if(event.kind==='travel'){$('#scene-caption').textContent='Едем: '+NODES[event.to].name+' · топливо −1';await travel(main,event.from,event.to,reduced());}
   if(event.kind==='bridge'){updateScene(main,result.after);$('#scene-caption').textContent='Бригада собрала мост. Теперь можно ехать!';sound.play('lantern');if(!reduced()){const deck=$('#bridge-deck'),a=deck.animate([{opacity:0,transform:'translateY(-28px)'},{opacity:1,transform:'translateY(0)'}],{duration:500,easing:'ease-out'});await a.finished.catch(()=>{});}}
   if(event.kind==='signal'){updateScene(main,result.after);$('#scene-caption').textContent='Сигнал открыт. Света хватит до станции.';sound.play('lantern');if(!reduced())await wait(350);}
   if(event.kind==='snail'){$('#scene-caption').textContent='Семён на борту! Он знает дорогу: +2 хода до шторма.';toast('Семён подсказал укрытие: +2 хода и одна марка.');sound.play('lantern');}
   if(event.kind==='parcel'){toast('Посылка спасена: +1 марка и +1 топливо.');$('#scene-caption').textContent='Забытая посылка тоже едет домой.';}
   if(event.kind==='tea'){toast('Кочегар подкрепился: +2 топлива.');$('#scene-caption').textContent='Сытый кочегар — уверенный поезд.';}
   if(event.kind==='blocked'){$('#scene-caption').textContent=blockText[event.reason]||'Поезд пока стоит.';toast(blockText[event.reason]||'Поезд пока стоит.');}
   if(event.kind==='held')$('#scene-caption').textContent='Притормозили. Запасы пополнены, топливо сбережено.';
   if(event.kind==='fork')toast(game.route==='short'?'Развилка. Идём через мост.':game.route==='long'?'Развилка. Идём через туманный брод.':'Развилка: выберите путь в диспетчерской.');
  }
 }finally{if(token===revision){busy=false;board.unlock(game.board.snapshot());updateHUD();if(!save.available)toast('Не удалось сохранить в браузере. Рейс доступен до закрытия страницы.');}}
 if(token===revision&&game.status!=='playing')finish();
}
function finish(){
 if(game.status==='playing'||busy)return;save.checkpoint(game);const won=game.status==='won';if(won)sound.play('win');else sound.play('bad');
 const extra=game.snail?'Семён успел на почту. Впервые за полгода. Филя пообещал выдать ему проездной.':game.parcel?'Забытая посылка тоже нашла дорогу домой. Филя поставил на ней вторую печать: «Не забывать».':'Филя поставил печать: «Рассвет доставлен». В следующий рейс можно взять попутчика или спасти посылку.';
 const advice=game.stock.fuel===0?'Попробуйте раньше собрать поленья или оставить перекус кочегару.':!game.signal?'Сигнал можно зажечь заранее. На брод сохраните ещё один свет.':game.stock.mail<2?'К прибытию нужны две марки. Посылка и Семён дают по одной.':'Команды тоже тратят ход. Попробуйте заранее подготовить нужный запас.';
 modal(won?'Рассвет доставлен!':'Шторм догнал поезд',`<div class="result-stamp">${won?'☀':'☁'}</div><p>${won?extra:'Филя укрыл почтовый вагон. Рассвет в безопасности — попробуем ещё раз.'}</p><div class="result-facts"><span>${game.route==='short'?'Через мост':game.route==='long'?'Через брод':'Без маршрута'}</span><span>${game.turn} ходов</span><span>${won?game.deadline-game.turn+' до шторма':'Рейс задержан'}</span></div>${won?`<p class="muted">Знаки рейса: ${game.parcel?'✉ Посылка спасена':game.snail?'♙ Семён на борту':'☾ Почта доставлена'}. Попробуйте другой путь.</p>`:`<p class="muted">${advice}</p>`}`,[{text:'Повторить этот рейс',action:()=>render(save.start(game.seed))},{text:'Новая раскладка',secondary:true,action:()=>render(save.start())},{text:'Осмотреть маршрут',secondary:true}]);
}
function help(){
 if(busy){toast('Поезд закончит движение — и откроем памятку.');return;}
 modal('Как довезти рассвет',`<div class="help-row"><b>Сочетание — действие.</b><p>Три одинаковых предмета дают один запас. Четыре в ряд создают линейную спецпосылку, пять — радугу. Меняйте спецпосылку с соседом, чтобы открыть её. После каждого успешного хода поезд пытается проехать один перегон за одно топливо.</p></div><div class="help-row"><b>Смотрите вперёд.</b><p>Мост требует ремонта за 2 инструмента, брод — 1 свет при проезде. Перед станцией нужно зажечь сигнал за 2 света и накопить 2 марки.</p></div><div class="help-row"><b>Команды тоже тратят ход.</b><p>Ремонт, сигнал и перекус удерживают поезд на месте. «Притормозить» оставит его на месте после следующего сочетания. Перемешивание одно и бесплатное.</p></div><div class="help-row"><b>Кого возьмём?</b><p>На коротком пути лежит посылка: даёт марку и топливо. На длинном ждёт Семён: за один перекус он даст марку и ещё два хода до шторма. Подбирайте их до следующего сочетания.</p></div><p class="muted">Таймер идёт только от ваших действий. Можно спокойно подумать. Касания, свайп или стрелки и Enter; Escape снимает выбор.</p>`,[{text:'Понятно',action:()=>{}},{text:reduced()?'Включить плавную анимацию':'Сократить анимацию',secondary:true,action:()=>{save.state.motion=reduced()?'normal':'reduced';save.save();help();}}]);
}
function intro(){
 modal('В вагоне — рассвет',`<img class="intro-owl" src="../moon-mail/assets/owl.webp" alt="Проводник Филя"><p>«Утро надо довезти до шторма. Через мост короче, через брод — спокойнее. Заодно кого-нибудь подберём?»</p><div class="intro-items"><span><img src="assets/fuel.webp" alt="">Поленья<br><b>двигают поезд</b></span><span><img src="assets/tools.webp" alt="">Инструменты<br><b>чинят мост</b></span><span><img src="assets/lantern.webp" alt="">Свет<br><b>открывает путь</b></span></div><p>У вас <b>12 ходов</b>. Три одинаковых предмета дают один запас. На финише понадобятся <b>2 марки</b>. Отдавайте команды в диспетчерской. Поезд после сочетания поедет сам, если дорога открыта.</p>`,[{text:'Поехали',action:()=>{save.state.intro=true;save.save();}},{text:'Как управлять',secondary:true,action:()=>{save.state.intro=true;save.save();help();}}],false);
}
$('#sound').onclick=()=>{sound.toggleSound();settings();};$('#music').onclick=()=>{sound.toggleMusic();settings();};$('#help').onclick=help;$('#brand').onclick=help;
addEventListener('pagehide',()=>{if(game)save.checkpoint(game);sound.stop();});
settings();
const files=[...RESOURCES.map(r=>r.icon),'../moon-mail/assets/owl.webp','../moon-mail/assets/snail.webp'];
const loaded=await Promise.all(files.map(src=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(true);im.onerror=()=>resolve(false);im.src=src;setTimeout(()=>resolve(false),5000);})));
render(save.resume()||save.start());window.Express.ready=true;if(!save.state.intro&&game.status==='playing')intro();if(loaded.some(v=>!v))toast('Часть рисунков задержалась. Игра уже готова к рейсу.');
