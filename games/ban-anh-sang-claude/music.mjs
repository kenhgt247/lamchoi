// Procedural background music (Web Audio): dark electronic loop, 4 layers, two moods.
// mood 0 = hunt, 1 = boss (faster hats, brighter lead). Everything is synthesised, no files.
let ac,out,timer=null,step=0,next=0,mood=0,on=false
const BPM=[118,132]
const bass=[0,0,12,0,3,0,12,5,0,0,12,0,7,0,10,3]          // semitones over the root
const lead=[0,null,7,null,10,null,7,12,null,15,null,12,10,null,7,null]
const chords=[[0,3,7],[ -4,0,3],[ -2,2,5],[ -5,-1,2]]
const root=41 // F2 (MIDI)
const hz=m=>440*2**((m-69)/12)

let noiseBuf
function noise(){
 if(noiseBuf?.sampleRate===ac.sampleRate)return noiseBuf
 noiseBuf=ac.createBuffer(1,ac.sampleRate*.5,ac.sampleRate)
 const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
 return noiseBuf
}
function env(g,at,a,peak,d){g.gain.setValueAtTime(0.0001,at);g.gain.exponentialRampToValueAtTime(peak,at+a);g.gain.exponentialRampToValueAtTime(0.0001,at+a+d)}
function kick(at){
 const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(120,at);o.frequency.exponentialRampToValueAtTime(42,at+.12)
 env(g,at,.002,.9,.22);o.connect(g).connect(out);o.start(at);o.stop(at+.3)
}
function hat(at,open){
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain()
 s.buffer=noise();f.type='highpass';f.frequency.value=7000;env(g,at,.001,open?.12:.07,open?.12:.03)
 s.connect(f).connect(g).connect(out);s.start(at);s.stop(at+.2)
}
function snare(at){
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain()
 s.buffer=noise();f.type='bandpass';f.frequency.value=1800;env(g,at,.002,.25,.16)
 s.connect(f).connect(g).connect(out);s.start(at);s.stop(at+.25)
}
function synth(at,m,len,type,peak,cut){
 const o=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain()
 o.type=type;o.frequency.value=hz(m);f.type='lowpass';f.frequency.setValueAtTime(cut,at);f.frequency.exponentialRampToValueAtTime(cut*.35,at+len)
 env(g,at,.01,peak,len);o.connect(f).connect(g).connect(out);o.start(at);o.stop(at+len+.05)
}
function pad(at,ch,len){for(const n of ch)synth(at,root+24+n,len,'sawtooth',.035,1400)}

function schedule(){
 const spb=60/BPM[mood]/4
 while(next<ac.currentTime+.2){
  const i=step%16,bar=Math.floor(step/16)%4,at=next
  if(i%4===0)kick(at)
  if(mood&&i===14)kick(at)
  if(i===4||i===12)snare(at)
  if(mood||i%2===0)hat(at,i%4===2)
  const b=bass[i];if(b!==null)synth(at,root+b+[0,-4,-2,-5][bar],spb*1.8,'sawtooth',.22,mood?900:600)
  const l=lead[i];if(l!==null&&(mood||bar%2))synth(at,root+36+l+[0,-4,-2,-5][bar],spb*1.4,'square',mood?.05:.035,mood?3200:2000)
  if(i===0)pad(at,chords[bar],spb*15)
  step++;next+=spb
 }
}
export function start(context,master){
 if(on||!context)return
 ac=context;on=true
 out=ac.createGain();out.gain.value=0.0001;out.gain.exponentialRampToValueAtTime(.16,ac.currentTime+1.2)
 out.connect(master||ac.destination)
 step=0;next=ac.currentTime+.08
 timer=setInterval(schedule,50);schedule()
}
export function setMood(m){mood=m?1:0}
export function stop(){
 if(!on)return
 on=false;clearInterval(timer);timer=null
 const o=out;try{o.gain.cancelScheduledValues(ac.currentTime);o.gain.setTargetAtTime(0.0001,ac.currentTime,.15)}catch{}
 setTimeout(()=>{try{o.disconnect()}catch{}},800)
}
export function playing(){return on}
