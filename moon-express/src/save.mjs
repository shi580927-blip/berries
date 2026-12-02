import {Expedition,KEY} from './rules.mjs?v=1';
export class Save{
 constructor(storage){this.storage=storage;this.available=true;this.state={version:1,sequence:0,active:null,awards:{},best:{},sound:true,music:false,motion:null,intro:false};
  try{const raw=JSON.parse(storage.getItem(KEY)||'null');if(raw?.version===1){this.state.sequence=Number.isInteger(raw.sequence)&&raw.sequence>=0?raw.sequence:0;this.state.awards=Object.fromEntries(['short','long','parcel','snail'].filter(k=>raw.awards?.[k]===true).map(k=>[k,true]));this.state.best=Object.fromEntries(['short','long'].filter(k=>Number.isInteger(raw.best?.[k])&&raw.best[k]>=1&&raw.best[k]<=14).map(k=>[k,raw.best[k]]));this.state.intro=raw.intro===true;this.state.sound=raw.sound!==false;this.state.music=raw.music===true;this.state.motion=['normal','reduced'].includes(raw.motion)?raw.motion:null;if(raw.active)try{Expedition.restore(raw.active);this.state.active=raw.active;}catch{}}}catch{}
 }
 save(){try{this.storage.setItem(KEY,JSON.stringify(this.state));}catch{this.available=false;}}
 start(seed){if(seed===undefined){seed=71411+this.state.sequence*137;this.state.sequence++;}const g=new Expedition(seed);this.checkpoint(g);return g;}
 checkpoint(game){this.state.active=game.export();if(game.status==='won'){const route=game.route;this.state.best[route]=Math.min(this.state.best[route]||99,game.turn);if(game.parcel)this.state.awards.parcel=true;if(game.snail)this.state.awards.snail=true;this.state.awards[route]=true;}this.save();}
 resume(){return this.state.active?Expedition.restore(this.state.active):null;}
}
