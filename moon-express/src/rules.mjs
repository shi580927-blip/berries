import {Game,legalMoves,runs} from '../../moon-mail/src/core.mjs?v=3';
export const RESOURCES=[
 {key:'fuel',name:'Топливо',color:'#f9a36b',icon:'assets/fuel.webp',cap:6},
 {key:'tools',name:'Инструменты',color:'#a9cbea',icon:'assets/tools.webp',cap:4},
 {key:'light',name:'Свет',color:'#f9da87',icon:'assets/lantern.webp',cap:4},
 {key:'food',name:'Перекус',color:'#a6e2bd',icon:'../moon-mail/assets/cookie.webp',cap:3},
 {key:'mail',name:'Марки',color:'#d2b2ed',icon:'../moon-mail/assets/letter.webp',cap:3}
];
export const NODES={
 0:{x:85,y:300,name:'Перрон',symbol:'⌂'},1:{x:215,y:300,name:'Перегон',symbol:'•'},2:{x:345,y:300,name:'Развилка',symbol:'⑂'},
 3:{x:480,y:185,name:'Старый мост',symbol:'⚒'},4:{x:675,y:185,name:'Забытая посылка',symbol:'✉'},
 5:{x:430,y:430,name:'Яблоневый сад',symbol:'♧'},6:{x:580,y:440,name:'Семён',symbol:'♙'},7:{x:735,y:415,name:'Туманный брод',symbol:'☁'},
 8:{x:850,y:300,name:'Сигнал',symbol:'☼'},9:{x:1010,y:300,name:'Рассвет',symbol:'☀'}
};
export const PATHS={short:[0,1,2,3,4,8,9],long:[0,1,2,5,6,7,8,9]};
export const LIMIT=12,KEY='mintyberries_moon_express_v1';
const level={id:1,act:0,name:'Рейс до рассвета',seed:71411,colors:5,moves:120,seals:[],goals:[{kind:'light',need:999}]};
const clone=x=>JSON.parse(JSON.stringify(x));
export class Expedition{
 constructor(seed=71411){
  this.seed=seed>>>0;this.board=new Game(level,this.seed);this.turn=0;this.deadline=LIMIT;this.pos=0;this.route=null;
  this.stock={fuel:2,tools:0,light:0,food:1,mail:0};this.carry={fuel:0,tools:0,light:0,food:0,mail:0};
  this.bridge=false;this.signal=false;this.parcel=false;this.snail=false;this.hold=false;this.log=[];this.status='playing';
 }
 state(){return {seed:this.seed,turn:this.turn,deadline:this.deadline,pos:this.pos,route:this.route,stock:{...this.stock},carry:{...this.carry},bridge:this.bridge,signal:this.signal,parcel:this.parcel,snail:this.snail,hold:this.hold,status:this.status};}
 next(){if(this.pos<2)return this.pos+1;if(!this.route)return null;const p=PATHS[this.route];return p[p.indexOf(this.pos)+1]??null;}
 blocking(){
  if(this.status!=='playing')return this.status;
  const next=this.next();if(next===null)return 'route';
  if(this.stock.fuel<1)return 'fuel';
  if(next===3&&!this.bridge)return 'bridge';
  if(next===7&&this.stock.light<1)return 'fog';
  if(next===8&&!this.signal)return 'signal';
  if(next===9&&this.stock.mail<2)return 'mail';return null;
 }
 preview(){return {next:this.next(),block:this.blocking(),left:this.deadline-this.turn};}
 available(action){
  if(this.status!=='playing')return false;
  if(action==='bridge')return this.route==='short'&&!this.bridge&&this.pos<=2&&this.stock.tools>=2;
  if(action==='signal')return !this.signal&&this.stock.light>=2;
  if(action==='tea')return this.stock.food>=1&&this.stock.fuel<=4;
  if(action==='parcel')return this.pos===4&&!this.parcel;
  if(action==='snail')return this.pos===6&&!this.snail&&this.stock.food>=1;
  return false;
 }
 result(before,events,match=null,gains={}){
  if(this.status==='playing'&&this.turn>=this.deadline)this.status='lost';
  const after=this.state();const entry={turn:this.turn,pos:this.pos,route:this.route,events:clone(events),stock:{...this.stock},status:this.status};
  this.log.push(entry);if(this.log.length>40)this.log.shift();return {ok:true,before,after,events,match,gains};
 }
 choose(route){
  if(this.status!=='playing'||!PATHS[route]||this.pos>2)return {ok:false,reason:'route-locked'};
  this.route=route;return {ok:true,free:true,after:this.state(),events:[{kind:'route',route}]};
 }
 brake(){if(this.status!=='playing')return {ok:false};this.hold=!this.hold;return {ok:true,free:true,after:this.state(),events:[{kind:'brake',hold:this.hold}]};}
 credit(type,count){const r=RESOURCES[type],total=this.carry[r.key]+count,units=Math.floor(total/3);this.carry[r.key]=total%3;const actual=Math.min(r.cap-this.stock[r.key],units);this.stock[r.key]+=actual;return actual;}
 advance(events){
  if(this.hold){this.hold=false;events.push({kind:'held'});return;}
  const block=this.blocking();if(block){events.push({kind:'blocked',reason:block});return;}
  const from=this.pos,to=this.next();this.stock.fuel--;if(to===7)this.stock.light--;
  this.pos=to;events.push({kind:'travel',from,to});
  if(to===2)events.push({kind:'fork'});
  if(to===9){this.stock.mail-=2;this.status='won';events.push({kind:'delivered'});}
 }
 swap(a,b){
  if(this.status!=='playing')return {ok:false,reason:'finished'};
  if(this.pos===2&&!this.route)return {ok:false,reason:'choose-route'};
  const before=this.state(),collected=this.board.collected.slice(),match=this.board.swap(a,b);if(!match.ok)return {ok:false,reason:'no-match'};
  this.turn++;const gains={};for(let type=0;type<5;type++){const n=this.credit(type,this.board.collected[type]-collected[type]);if(n)gains[RESOURCES[type].key]=n;}
  const events=[{kind:'supplies',gains:{...gains}}];this.advance(events);return this.result(before,events,match,gains);
 }
 command(action){
  if(!this.available(action))return {ok:false,reason:'unavailable'};
  const before=this.state(),events=[];this.turn++;
  if(action==='bridge'){this.stock.tools-=2;this.bridge=true;events.push({kind:'bridge'});}
  if(action==='signal'){this.stock.light-=2;this.signal=true;events.push({kind:'signal'});}
  if(action==='tea'){this.stock.food--;this.stock.fuel+=2;events.push({kind:'tea'});}
  if(action==='parcel'){this.parcel=true;this.stock.mail=Math.min(3,this.stock.mail+1);this.stock.fuel=Math.min(6,this.stock.fuel+1);events.push({kind:'parcel'});}
  if(action==='snail'){this.snail=true;this.stock.food--;this.deadline+=2;this.stock.mail=Math.min(3,this.stock.mail+1);events.push({kind:'snail'});}
  return this.result(before,events);
 }
 shuffle(){if(this.status!=='playing')return {ok:false};const before=this.state(),match=this.board.shuffle();if(!match.ok)return {ok:false,reason:'used-shuffle'};return {ok:true,free:true,before,after:this.state(),match,events:[{kind:'shuffle'}],gains:{}};}
 export(){return {version:1,...this.state(),board:this.board.export(),log:clone(this.log)};}
 static restore(raw){
  if(!raw||raw.version!==1||!Number.isInteger(raw.seed)||raw.seed<0||raw.seed>0xffffffff||!Number.isInteger(raw.turn)||raw.turn<0||raw.turn>14||raw.turn>raw.deadline||!Number.isInteger(raw.deadline)||raw.deadline!==LIMIT+(raw.snail?2:0)||!NODES[raw.pos]||![null,'short','long'].includes(raw.route))throw Error('Invalid expedition');
  for(const r of RESOURCES)if(!Number.isInteger(raw.stock?.[r.key])||raw.stock[r.key]<0||raw.stock[r.key]>r.cap||!Number.isInteger(raw.carry?.[r.key])||raw.carry[r.key]<0||raw.carry[r.key]>2)throw Error('Invalid supplies');
  for(const k of ['bridge','signal','parcel','snail','hold'])if(typeof raw[k]!=='boolean')throw Error('Invalid flags');
  if(raw.pos>2&&(!raw.route||!PATHS[raw.route].includes(raw.pos)))throw Error('Invalid route');
  if(raw.route==='short'&&raw.pos>=3&&!raw.bridge)throw Error('Bridge missing');
  if(raw.pos>=8&&!raw.signal)throw Error('Signal missing');
  if((raw.parcel&&raw.route!=='short')||(raw.snail&&raw.route!=='long'))throw Error('Invalid passenger');
  const g=Object.create(Expedition.prototype);Object.assign(g,clone(raw));g.board=Game.restore(raw.board);
  if(g.board.turn>g.turn||g.board.moves!==120-g.board.turn||g.board.uid<Math.max(...g.board.board.map(t=>t.uid)))throw Error('Invalid turn history');
  if(g.board.level.id!==1||g.board.level.colors!==5||g.board.level.goals[0]?.kind!=='light'||g.board.level.goals[0]?.need!==999||g.board.level.moves!==120||g.board.light!==0)throw Error('Invalid cargo field');
  if(!g.board.board.every(t=>t.type<5)||runs(g.board.board).length||!legalMoves(g.board.board).length)throw Error('Invalid field');
  g.status=g.pos===9?'won':g.turn>=g.deadline?'lost':'playing';g.log=Array.isArray(raw.log)?raw.log.slice(-40):[];return g;
 }
}
export function resourceWeights(game){
 const s=game.stock,w={fuel:s.fuel<2?9:s.fuel<4?4:.3,tools:game.route==='short'&&!game.bridge?(s.tools<2?10:1):.2,light:(!game.signal||game.route==='long'&&game.pos<7)?(s.light<2?9:4):.3,food:game.route==='long'&&!game.snail&&s.food<1?7:.4,mail:s.mail<2?5:.2};
 if(!game.route&&game.pos<=2)w.tools=s.tools<2?5:1;return w;
}
