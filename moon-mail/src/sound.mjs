// Small locally synthesized celesta score. No downloads, microphones or external calls.
export class Sound{
 constructor(record){this.record=record;this.ctx=null;this.timer=null;this.note=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stop();else if(this.ctx)this.music();});}
 unlock(){try{this.ctx??=new (window.AudioContext||window.webkitAudioContext)();this.ctx.resume().catch(()=>{});this.music();}catch{}}
 tone(f,d=.18,v=.035,delay=0){
   if(!this.ctx||document.hidden)return;
   const at=this.ctx.currentTime+delay,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type='sine';
   o.frequency.value=f;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(v,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+d);
   o.connect(g).connect(this.ctx.destination);o.start(at);o.stop(at+d+.02);
 }
 play(kind,chain=1){
   if(!this.record.state.sound)return;
   if(kind==='bad'){this.tone(190,.10,.025);return;}
   if(kind==='swap'){this.tone(430,.07,.018);return;}
   if(kind==='win'){[523.25,659.25,783.99,1046.5].forEach((f,i)=>this.tone(f,.6,.038,i*.11));return;}
   if(kind==='lantern'){[261.63,392,523.25,783.99].forEach((f,i)=>this.tone(f,.7,.025,i*.08));return;}
   this.tone(523.25*Math.pow(2,Math.min(7,chain-1)/12),.20,.032);this.tone(783.99,.26,.012,.055);
 }
 music(){
   if(this.timer||!this.ctx||!this.record.state.music||document.hidden)return;
   const notes=[261.63,392,523.25,493.88,329.63,392,440,392,293.66,440,587.33,523.25,329.63,392,493.88,392];
   this.timer=setInterval(()=>{const n=this.note++%notes.length;this.tone(notes[n],.8,.009);if(n%4===0)this.tone(notes[n]/2,1.5,.008);},620);
 }
 stop(){clearInterval(this.timer);this.timer=null;}
 toggleMusic(){this.record.state.music=!this.record.state.music;this.record.save();this.stop();if(this.record.state.music)this.unlock();}
 toggleSound(){this.record.state.sound=!this.record.state.sound;this.record.save();this.unlock();}
}
