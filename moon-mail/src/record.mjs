import {Game} from './core.mjs?v=3';
export const KEY='mintyberries_moon_mail_v1';
const defaults=()=>({version:1,stars:{},freeDone:0,attempts:{},active:null,seen:{},sound:true,music:false,motion:null,lastArrival:null});
export class Record{
 constructor(storage){this.storage=storage;this.available=true;this.state=defaults();
   try{const raw=JSON.parse(storage.getItem(KEY)||'null');if(raw?.version===1){
     this.state.stars=Object.fromEntries(Object.entries(raw.stars||{}).filter(([k,v])=>/^([1-9]|1[0-2])$/.test(k)&&Number.isInteger(v)&&v>=1&&v<=3));
     this.state.freeDone=Number.isSafeInteger(raw.freeDone)?Math.max(0,raw.freeDone):0;
     this.state.attempts=raw.attempts&&typeof raw.attempts==='object'?raw.attempts:{};
     this.state.seen=raw.seen&&typeof raw.seen==='object'?raw.seen:{};
     this.state.motion=['normal','reduced'].includes(raw.motion)?raw.motion:null;this.state.sound=raw.sound!==false;this.state.music=raw.music===true;
     this.state.lastArrival=raw.lastArrival||null;
     if(raw.active)try{Game.restore(raw.active);this.state.active=raw.active;}catch{}
   }}catch{}
 }
 save(){try{this.storage.setItem(KEY,JSON.stringify(this.state));}catch{this.available=false;}return this.available;}
 unlocked(){for(let i=1;i<=12;i++)if(!this.state.stars[i])return i;return 13;}
 totalStars(){return Object.values(this.state.stars).reduce((n,v)=>n+v,0);}
 begin(level){
   if((level.free&&this.unlocked()!==13)||(!level.free&&level.id>this.unlocked()))return null;
   const attempt=(Number(this.state.attempts[level.id])||0)+1;this.state.attempts[level.id]=attempt;
   const g=new Game(level,level.seed+attempt*503);this.state.active=g.export();this.state.seen[level.id]=true;this.save();return g;
 }
 checkpoint(game){this.state.active=game.export();this.save();}
 complete(game){
   if(!game.won())return false;
   if(game.level.free)this.state.freeDone=Math.max(this.state.freeDone,game.level.free);
   else this.state.stars[game.level.id]=Math.max(this.state.stars[game.level.id]||0,game.stars());
   this.state.lastArrival={id:game.level.id,stars:game.stars(),score:game.score};
   this.state.active=null;this.save();return true;
 }
}
