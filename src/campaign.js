(function(root){
'use strict';
const BASE_KEY='berries_campaign_v1',PREVIEW=typeof window!=='undefined'&&window.BERRIES_PREVIEW===true,MOCK=PREVIEW&&window.BERRIES_REWARDED_MOCK===true&&(window.BerriesPlatformConfig?.platform||'local')==='local',KEY=PREVIEW?BASE_KEY+'_wild_preview'+(MOCK?'_rewarded_mock':''):BASE_KEY,LEGACY='berries_vs_04',MAX_LIVES=5,REGEN_MS=30*60*1000,DAY_MS=24*60*60*1000;

const LEVELS_PER_LOCATION=20;
const locationForLevel=level=>{
 if(!Number.isSafeInteger(level)||level<1)return null;
 const index=Math.floor((level-1)/LEVELS_PER_LOCATION);
 return {id:'location_'+String(index+1).padStart(3,'0'),index,
  firstLevel:index*LEVELS_PER_LOCATION+1,lastLevel:(index+1)*LEVELS_PER_LOCATION,
  localLevel:(level-1)%LEVELS_PER_LOCATION+1};
};
const PRICES={hammer:250,shuffle:300,fan:400};
// Trial balance: one early-level reward buys six quiet moves. Shared wallet, separate maps.
const FREEZE_PRICE=80,FREEZE_TURNS=6;
const MODES=['calm','wild'];
const CHESTS={calm:[5,10,15,20,25,30],wild:[3,5,8,10,13,15,18,20,23,25,28,30]};
const DAILY_REWARDS={
 coins_100:{coins:100},
 booster_1:{booster:1},
 royal_bonus:{coins:250,booster:1}
};
const ROYAL_PRODUCTS={
 coins_1000:{coins:1000},
 lives_5:{lives:5},
 boosters_3:{boosters:{hammer:3,shuffle:3,fan:3}}
};
const iceSlots=[[1,1],[1,6],[3,2],[3,5],[5,2],[5,5],[6,1],[6,6],[0,3],[0,4],[7,3],[7,4]];
const acSlots=[[2,2],[2,5],[5,2],[5,5],[3,3],[4,4],[3,4]];
const rootSlots=[[1,2],[1,5],[2,1],[2,6],[5,1],[5,6],[6,2],[6,5],[3,0],[4,7]];
const goals=(...g)=>g;
const berry=(id,n)=>['berry',id,n],ice=n=>['ice',null,n],ac=n=>['acorn',null,n],roots=n=>['roots',null,n],score=n=>['score',null,n];
const rows=[
[18,5,goals(berry('strawberry',12))],[18,5,goals(berry('raspberry',14))],
[19,5,goals(berry('blueberry',10),berry('strawberry',10))],[16,5,goals(score(900))],
[16,6,goals(berry('gooseberry',14))],[16,6,goals(berry('blackberry',18))],
[15,6,goals(berry('raspberry',16))],[15,6,goals(berry('blueberry',16))],
[18,6,goals(score(1100))],[18,6,goals(berry('strawberry',12),berry('cloudberry',12))],
[20,6,goals(ice(8)),8],[19,6,goals(ice(12)),12],
[19,6,goals(berry('strawberry',10)),10],[21,6,goals(ice(8)),8,2],
[20,6,goals(ice(12),score(1000)),12,'mixed'],
[20,6,goals(ac(4)),0,1,4],[20,6,goals(ac(6)),0,1,6],
[21,6,goals(ac(5)),0,1,5,0,3],[21,6,goals(ac(7)),6,1,7],
[22,6,goals(ac(6),berry('raspberry',10)),6,1,6,0,2],
[20,6,goals(roots(8)),0,1,0,8],[20,6,goals(roots(10)),0,1,0,10],
[22,6,goals(roots(8),ice(8)),8,1,0,8],[22,6,goals(ac(5)),0,1,5,8],
[21,6,goals(berry('strawberry',12),ice(10)),10,1,0,6],
[20,6,goals(score(1400)),0,1,0,10],
[22,6,goals(ac(7),ice(8)),8,1,7,6],
[21,6,goals(roots(10),berry('cloudberry',12)),0,1,0,10],
[23,6,goals(ac(6),ice(8)),8,2,6,6],
[24,6,goals(ice(12),ac(6),roots(8)),12,'mixed',6,8]
];
const LEVELS=Object.fromEntries(rows.map((row,i)=>{
const [m,n,g,ic=0,h=1,a=0,r=0,frozenAc=0]=row;
return [i+1,{locationId:locationForLevel(i+1).id,m,n,g,ice:[...iceSlots.slice(0,ic).map(([y,x],k)=>[y,x,h==='mixed'?(k%3===0?2:1):h]),...acSlots.slice(0,frozenAc).map(([y,x])=>[y,x,1])],ac:acSlots.slice(0,a).map(x=>x.slice()),root:rootSlots.slice(0,r).map(x=>x.slice())}];
}));
const MAX_LEVEL=Math.max(...Object.keys(LEVELS).map(Number));
const WILD_LAYOUTS=[1,2,11,4,16,5,12,7,21,9,13,6,17,8,22,10,14,18,3,23,15,19,24,20,25,27,26,29,28,30];
// V2 private balance candidate: additional moves only on restored ice boards that
// showed the greatest difficulty in the seeded no-booster headless audit.
const WILD_ICE_MOVE_CUSHIONS=Object.freeze({3:4,7:8,17:12,21:12,25:4,28:12,30:8});
// The wild campaign reuses the established authored layouts, including real ice.
// This is separate from the optional power-up that pauses spontaneous jumps.
function wildLevel(level){
 const cfg=LEVELS[WILD_LAYOUTS[level-1]];if(!cfg)return null;
 return {...cfg,m:cfg.m+(WILD_ICE_MOVE_CUSHIONS[level]||0),g:cfg.g.map(x=>x.slice()),ice:cfg.ice.map(x=>x.slice()),ac:cfg.ac.map(x=>x.slice()),root:cfg.root.map(x=>x.slice())};
}
const GUIDE_STEPS=['modes','portal','wildIntro','basic','calmJump','wildJump','ice','freeze','chest'];
function create(storage,now=Date.now,cloud=()=>{}){
const number=(v,f=0)=>Number.isFinite(Number(v))?Math.max(0,Math.floor(Number(v))):f;
const dayKey=(value=now())=>{const d=new Date(value),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
function write(s){if(s.modeProgress&&MODES.includes(s.mode))s.modeProgress[s.mode]=s.done.slice();s.updatedAt=now();storage.setItem(KEY,JSON.stringify(s));cloud(s);return s}
function tick(s){
if(s.lives<MAX_LIVES&&s.nextLifeAt&&now()>=s.nextLifeAt){
const gain=1+Math.floor((now()-s.nextLifeAt)/REGEN_MS);
s.lives=Math.min(MAX_LIVES,s.lives+gain);s.nextLifeAt=s.lives===MAX_LIVES?null:s.nextLifeAt+gain*REGEN_MS;
}return s;
}
function read(){
let raw=storage.getItem(KEY);
if(!raw&&KEY!==BASE_KEY){
 try{const source=JSON.parse(storage.getItem(BASE_KEY)||'null');if(source?.version===1){source.active=null;raw=JSON.stringify(source);storage.setItem(KEY,raw);}}catch{}
}
let s;try{s=JSON.parse(raw||'null')}catch{}
if(!s||s.version!==1){
let old;try{old=JSON.parse(storage.getItem(LEGACY)||'{}')}catch{}
s={version:1,lifePolicy:2,done:[],mode:'calm',modeProgress:{calm:[],wild:[]},trailChests:[],wildTutorialUsed:false,guide:{seen:[],skipped:false},coins:number(old?.coins),inventory:{hammer:2,shuffle:2,fan:2},lives:5,nextLifeAt:null,active:null,serial:0,lastWin:null,purchaseTokens:[],rewardedLifeTokens:[],daily:{lastClaimDay:null,lastReward:null}};return write(s);
}
// One-time compensation: old saves did not distinguish losses from exits.
if(s.lifePolicy!==2){s.lives=MAX_LIVES;s.nextLifeAt=null;s.lifePolicy=2;write(s)}
s.done=[...new Set((s.done||[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=MAX_LEVEL))];
if(!s.modeProgress){
 storage.setItem(KEY+'_before_wild_modes',JSON.stringify(s));
 s.mode='calm';s.modeProgress={calm:s.done.slice(),wild:[]};
}
if(!MODES.includes(s.mode))s.mode='calm';
for(const mode of MODES)s.modeProgress[mode]=[...new Set((Array.isArray(s.modeProgress[mode])?s.modeProgress[mode]:[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=MAX_LEVEL))];
s.done=s.modeProgress[s.mode].slice();
s.trailChests=Array.isArray(s.trailChests)?s.trailChests.filter(x=>typeof x==='string'):[];
s.wildTutorialUsed=s.wildTutorialUsed===true;
const guide=s.guide&&typeof s.guide==='object'&&!Array.isArray(s.guide)?s.guide:{};
s.guide={seen:[...new Set((Array.isArray(guide.seen)?guide.seen:[]).filter(id=>GUIDE_STEPS.includes(id)))],skipped:guide.skipped===true};
s.coins=number(s.coins);s.inventory??={};
for(const id of Object.keys(PRICES))s.inventory[id]=number(s.inventory[id]);
s.purchaseTokens=Array.isArray(s.purchaseTokens)?s.purchaseTokens.filter(x=>typeof x==='string').slice(-100):[];
s.rewardedLifeTokens=Array.isArray(s.rewardedLifeTokens)?s.rewardedLifeTokens.filter(x=>typeof x==='string').slice(-100):[];
s.daily=s.daily&&typeof s.daily==='object'?s.daily:{lastClaimDay:null,lastReward:null};
if(typeof s.daily.lastClaimDay!=='string')s.daily.lastClaimDay=null;
if(!s.daily.lastReward||typeof s.daily.lastReward!=='object')s.daily.lastReward=null;
s.lives=Math.min(5,number(s.lives,5));if(s.lives<5&&!s.nextLifeAt)s.nextLifeAt=now()+REGEN_MS;
const old=JSON.stringify(s);tick(s);if(JSON.stringify(s)!==old)write(s);return s;
}
function restore(remote){
let local;try{local=JSON.parse(storage.getItem(KEY)||'null')}catch{}
if(!remote||remote.version!==1||!Array.isArray(remote.done)||!remote.inventory||!Number.isFinite(remote.coins)||!Number.isFinite(remote.lives))return read();
const remoteTime=number(remote.updatedAt),localTime=number(local?.updatedAt);
const useRemote=!local||local.version!==1||remoteTime>localTime||(!remoteTime&&!localTime&&remote.done.length>(local.done?.length||0));
if(useRemote){if(local)storage.setItem(KEY+'_before_cloud',JSON.stringify(local));const copy=JSON.parse(JSON.stringify(remote));copy.active=null;storage.setItem(KEY,JSON.stringify(copy))}
return read();
}
function unlocked(s=read()){let n=1;const done=new Set(s.done);while(n<MAX_LEVEL&&done.has(n))n++;return n}
function debit(s){s.lives=Math.max(0,s.lives-1);if(!s.nextLifeAt)s.nextLifeAt=now()+REGEN_MS}
function abandon(token){const s=read();if(!s.active||(token&&s.active.id!==token))return s;s.active=null;return write(s)}
function begin(n){
let s=read();if(!LEVELS[n]||n>unlocked(s))return null;
if(s.active)s=abandon(s.active.id);
if(s.lives<=0)return null;
s.serial=number(s.serial)+1;s.active={id:s.serial,level:n,mode:s.mode,lost:false,wildTurn:0,freezeLeft:0};write(s);return s.active.id;
}
function lose(token){const s=read();if(s.active?.id!==token||s.active.lost)return false;debit(s);s.active.lost=true;write(s);return true}
function resume(token){const s=read();if(s.active?.id!==token||!s.active.lost)return false;s.lives=Math.min(5,s.lives+1);if(s.lives===5)s.nextLifeAt=null;s.active.lost=false;write(s);return true}
const reward=n=>80+Math.floor((n-1)/5)*20;
function win(token){const s=read();if(s.active?.id!==token)return false;const n=s.active.level,mode=s.active.mode||'calm';s.modeProgress[mode]=[...new Set([...s.modeProgress[mode],n])];s.done=s.modeProgress[s.mode].slice();s.coins+=reward(n);s.lastWin={id:token,reward:reward(n),doubled:false,mode};s.active=null;write(s);return true}
function setMode(mode){if(!MODES.includes(mode))return false;const s=read();if(s.active)return false;s.mode=mode;s.done=s.modeProgress[mode].slice();write(s);return true}
function claimTrailChest(level){
 const s=read(),id=s.mode+':'+level;
 if(!CHESTS[s.mode].includes(level)||!s.done.includes(level)||s.trailChests.includes(id))return {ok:false};
 const coins=s.mode==='wild'?60:100;s.coins+=coins;s.trailChests.push(id);write(s);return {ok:true,coins};
}
function freezeWild(token){
 const s=read(),a=s.active;
 if(a?.id!==token||a.mode!=='wild'||a.level<2||a.lost||a.freezeLeft>0)return {ok:false,reason:'unavailable'};
 const free=a.level===4&&!s.wildTutorialUsed;
 if(!free&&s.coins<FREEZE_PRICE)return {ok:false,reason:'coins'};
 if(free)s.wildTutorialUsed=true;else s.coins-=FREEZE_PRICE;
 a.freezeLeft=FREEZE_TURNS;a.wildTurn=0;write(s);return {ok:true,free,left:a.freezeLeft};
}
function advanceWildTurn(token){
 const s=read(),a=s.active;
 if(a?.id!==token||a.mode!=='wild'||a.level<2||a.lost)return {jump:false};
 if(a.freezeLeft>0){a.freezeLeft--;a.wildTurn=0;write(s);return {jump:false,frozen:true,left:a.freezeLeft};}
 a.wildTurn=(number(a.wildTurn)+1)%3;write(s);return {jump:a.wildTurn===0,left:3-a.wildTurn};
}
function acknowledgeWildIntro(){const s=read();s.wildIntroSeen=true;write(s);return true}
function markGuide(id){if(!GUIDE_STEPS.includes(id))return false;const s=read();if(s.guide.seen.includes(id))return true;s.guide.seen.push(id);if(id==='wildIntro')s.wildIntroSeen=true;write(s);return true}
function skipGuide(){const s=read();if(s.guide.skipped)return true;s.guide.skipped=true;write(s);return true}
function chooseGuideMode(mode,id){
 if(!MODES.includes(mode)||!['modes','portal'].includes(id))return false;const s=read();if(s.active)return false;
 if(!s.guide.seen.includes(id))s.guide.seen.push(id);s.mode=mode;s.done=s.modeProgress[mode].slice();write(s);return true
}
function doubleReward(token){const s=read();if(s.lastWin?.id!==token||s.lastWin.doubled)return false;s.coins+=s.lastWin.reward;s.lastWin.doubled=true;write(s);return true}
function consume(id){const s=read();if(!PRICES[id]||s.inventory[id]<=0)return false;s.inventory[id]--;write(s);return true}
function buy(id){const s=read(),price=PRICES[id];if(!price||s.coins<price)return false;s.coins-=price;s.inventory[id]++;write(s);return true}
function addLife(){const s=read();if(s.lives!==0)return false;s.lives=1;write(s);return true}
// The platform owns confirmed ad receipts; each receipt adds at most one life and never exceeds the cap.
function grantRewardedLife(token){
 if(typeof token!=='string'||!token||token.length>160)return false;
 const s=read();if(s.rewardedLifeTokens.includes(token))return false;
 s.rewardedLifeTokens=[...s.rewardedLifeTokens,token].slice(-100);
 const added=s.lives<MAX_LIVES;
 if(added){s.lives++;if(s.lives===MAX_LIVES)s.nextLifeAt=null}
 write(s);return added;
}
function dailyRewardAvailable(){const s=read();return s.daily?.lastClaimDay!==dayKey()}
function claimDailyReward(id){
const reward=DAILY_REWARDS[id];if(!reward)return {ok:false,reason:'unknown_reward'};
const s=read(),today=dayKey();if(s.daily?.lastClaimDay===today)return {ok:false,reason:'already_claimed',state:s};
let booster=null;
if(reward.coins)s.coins+=reward.coins;
if(reward.booster){
 const ids=Object.keys(PRICES),seed=Math.floor(now()/DAY_MS)+number(s.serial)+(s.done?.length||0);
 booster=ids[Math.abs(seed)%ids.length];s.inventory[booster]=number(s.inventory[booster])+reward.booster;
}
const result={id,coins:reward.coins||0,booster,boosterCount:reward.booster||0,best:id==='royal_bonus'};
s.daily={lastClaimDay:today,lastReward:{...result,claimedAt:now()}};
write(s);return {ok:true,...result,state:s};
}
function grantPurchase(productID,purchaseToken){
const product=ROYAL_PRODUCTS[productID];if(!product||!purchaseToken)return {ok:false,reason:'unknown'};
const s=read();if(s.purchaseTokens.includes(purchaseToken))return {ok:true,duplicate:true,state:s};
if(product.coins)s.coins+=product.coins;
if(product.lives){s.lives=Math.min(MAX_LIVES,product.lives);s.nextLifeAt=null}
if(product.boosters)for(const [id,count] of Object.entries(product.boosters))s.inventory[id]=number(s.inventory[id])+count;
s.purchaseTokens=[...s.purchaseTokens,purchaseToken].slice(-100);write(s);return {ok:true,duplicate:false,state:s};
}
function lifeLabel(){const s=read();if(s.lives===5)return '5 / 5';const sec=Math.max(0,Math.ceil((s.nextLifeAt-now())/1000));return s.lives+' / 5  • '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
return {read,restore,unlocked,begin,abandon,lose,resume,win,doubleReward,consume,buy,addLife,grantRewardedLife,dailyRewardAvailable,claimDailyReward,grantPurchase,lifeLabel,setMode,claimTrailChest,freezeWild,advanceWildTurn,acknowledgeWildIntro,markGuide,skipGuide,chooseGuideMode};
}
const api={KEY,LEVELS,wildLevel,MAX_LIVES,LEVELS_PER_LOCATION,MAX_LEVEL,locationForLevel,PRICES,ROYAL_PRODUCTS,DAILY_REWARDS,create,REGEN_MS,DAY_MS,MODES,CHESTS,FREEZE_PRICE,FREEZE_TURNS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.BerriesCampaign={...api,...create(root.localStorage,Date.now,s=>root.BerriesPlatform?.saveProgress?.(s,false))};
})(typeof window!=='undefined'?window:this);
