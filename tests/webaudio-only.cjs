const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('src/vertical_slice.js','utf8');
const helpers=new Function(src.slice(src.indexOf('function webAudioConfig('),src.indexOf('// Fast boot:'))+';return {webAudioConfig,hasWebAudio}')();
const {webAudioConfig,hasWebAudio}=helpers;
assert.equal(webAudioConfig({}).noAudio,true);
assert.equal(webAudioConfig({AudioContext:function(){}}).noAudio,false);
assert.equal(webAudioConfig({webkitAudioContext:function(){}}).noAudio,false);
assert.equal(webAudioConfig({AudioContext:function(){}}).disableWebAudio,false);
const window={BerriesLifecycle:{paused:false,register(){}},__berriesDailyAssetsPromise:null,__berriesCoreAssetsPromise:null};
const storage={getItem(){return null},setItem(){}};const document={hidden:false,addEventListener(){},removeEventListener(){}};
let loads=0,plays=0,images=0;
function makeScene(web,cache=true){return {sys:{settings:{key:'Title'}},events:{once(){}},time:{now:10},cache:{audio:{exists:()=>cache}},textures:{exists:()=>false},load:{audio(){loads++},image(){images++},once(e,fn){if(e==='complete')this.done=fn},isLoading(){return false},start(){this.done?.()}},sound:{...(web?{context:{createBufferSource(){},state:'running'}}:{}),add(){return {play(){plays++},pause(){},resume(){},destroy(){},once(){}}}}}}
const Sfx=new Function('window','localStorage','document','performance','hasWebAudio',src.slice(src.indexOf('class Sfx'),src.indexOf('const MUSIC_TRACKS'))+';return Sfx')(window,storage,document,{now:()=>1000},hasWebAudio);
const MusicBus=new Function('window','localStorage','document','hasWebAudio',src.slice(src.indexOf('const MUSIC_TRACKS'),src.indexOf('window.BerriesMusicBus'))+';return MusicBus')(window,storage,document,hasWebAudio);
const ensure=new Function('window','hasWebAudio','TYPES',src.slice(src.indexOf("const ASSET_REV="),src.indexOf('window.__berriesEnsureCoreAssets='))+';return {ensureDailyAssets,ensureCoreAssets}')(window,hasWebAudio,['strawberry']);
;(async()=>{
const silent=makeScene(false);assert(!hasWebAudio(silent));let bus=new MusicBus(silent);assert.equal(bus.accent('combo'),false);let fx=new Sfx(silent);assert.equal(fx.sample('anything'),false);await ensure.ensureDailyAssets(makeScene(false,false));await ensure.ensureCoreAssets(makeScene(false,false));assert.equal(plays,0);assert.equal(loads,0);assert(images>0);
window.__berriesDailyAssetsPromise=null;window.__berriesCoreAssetsPromise=null;await ensure.ensureDailyAssets(makeScene(true,false));await ensure.ensureCoreAssets(makeScene(true,false));assert(loads>0);const web=makeScene(true);assert(hasWebAudio(web));let webBus=new MusicBus(web);assert.equal(plays,1);assert.equal(new Sfx(web).sample('anything'),true);assert.equal(plays,2);
assert(src.includes('audio:webAudioConfig()'));assert(!/<(?:audio|video)\b|new\s+Audio\s*\(/i.test(src));
console.log('PASS WebAudio-only config, silent fallback never loads/plays HTML5 media, regular game audio retained');
})().catch(err=>{console.error(err);process.exitCode=1});
