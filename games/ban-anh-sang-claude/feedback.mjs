// Decode once per session. A short sync pulse outside all clips measures decoder padding.
import {encoded,index} from './recordings.mjs?v=140'
let clips=null,loading=null
const takes=[0,0,0],playing=new Set()
export function prepare(ac){
 if(!ac)return Promise.resolve(false)
 if(loading)return loading
 loading=(async()=>{
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 const bank=await ac.decodeAudioData(bytes.buffer),sr=bank.sampleRate,x=bank.getChannelData(0)
 const pulse=x.subarray(0,Math.round(sr*.08)).findIndex(a=>Math.abs(a)>.15)
 const pad=pulse<0?0:Math.max(0,pulse-Math.round(sr*.020))
 const ready={}
 for(const [id,[offset,len]] of Object.entries(index)){
 const n=Math.round(sr*len),start=Math.max(0,pad+Math.round(sr*offset)-(id==='rotor'?0:Math.round(sr*.002)))
 const b=ac.createBuffer(1,n,sr)
 b.getChannelData(0).set(x.subarray(start,start+n))
 ready[id]=b
 }
 clips=ready
 return true
 })().catch(()=>{loading=null;return false})
 return loading
}
let motor,bus,recordTo
const variants=new Set(['step','groan','snarl','claw','blast'])
const alternate={}
function master(ac){
 if(bus?.context!==ac){
  bus=ac.createDynamicsCompressor()
  bus.threshold.value=-10
  bus.knee.value=9
  bus.ratio.value=8
  bus.attack.value=.003
  bus.release.value=.16
  bus.connect(ac.destination)
  recordTo=null
 }
 if(recordTo!==ac.clip){
  if(recordTo)bus.disconnect(recordTo)
  recordTo=ac.clip
  if(recordTo)bus.connect(recordTo)
 }
 return bus
}
export function stopEngine(){
 if(!motor)return
 const {source,volume}=motor
 motor=null
 const now=source.context.currentTime
 volume.gain.setTargetAtTime(0,now,.018)
 source.stop(now+.1)
}
export function engine(ac,side,near,dive){
 if(!ac||!clips?.rotor||ac.state!=='running')return
 const now=ac.currentTime
 if(!motor){
  const source=ac.createBufferSource(),volume=ac.createGain(),pan=ac.createStereoPanner?.()
  source.buffer=clips.rotor
  source.loop=true
  volume.gain.value=0
  source.connect(volume)
  if(pan)volume.connect(pan).connect(master(ac))
  else volume.connect(master(ac))
  source.start()
  motor={source,volume,pan,next:0}
 }
 if(now<motor.next)return
 motor.next=now+.045
 motor.pan?.pan.setTargetAtTime(Math.max(-.85,Math.min(.85,side)),now,.085)
 motor.source.playbackRate.setTargetAtTime(.89+.19*near+.37*dive,now,.09)
 motor.volume.gain.setTargetAtTime(.07+.11*near+.09*dive,now,.07)
}
export function stopSounds(){
 stopEngine()
 for(const s of playing)try{s.stop()}catch{}
 playing.clear()
}
// Sound design uses short generated PCM samples, shared between shots.
const sounds=new Map()
import {kind} from './rules.mjs'
export function synth(cue,g,rate){
 g=kind(g)
 const length={shot:[.36,.23,.59][g],reload:.95,swap:.32,hit:.12,kill:.49,empty:.1,alert:.48,hurt:.32,bolt:.4,ram:.58,claw:.44,snarl:.8,crash:.55}[cue]
 const samples=new Float32Array(Math.ceil(rate*length))
 function pulse(at,len,f0,f1,gain,noise=0){
 let phase=0,low=0
 const start=Math.floor(at*rate)
 for(let i=0;i<len*rate&&i+start<samples.length;i++){
 const t=i/rate,u=t/len,env=Math.min(1,t*800)*Math.exp(-6*u)
 phase+=6.283185*(f1+(f0-f1)*Math.exp(-6*u))/rate
 let n=Math.random()*2-1
 low+=Math.min(1,8500/rate)*(n-low)
 samples[i+start]+=gain*env*((1-noise)*Math.sin(phase)+noise*(n-low))
 }
 }
 function clack(t,v,k=1){
 pulse(t,.076,2800*k,730*k,v,.74)
 pulse(t+.007,.057,880*k,390*k,v*.56,.24)
 pulse(t+.017,.085,3740*k,3500*k,v*.17)
 }
 if(cue==='shot'){
 pulse(0,length,[310,230,177][g],[58,82,38][g],.41)
 pulse(.002,length*.53,[1820,1240,760][g],[310,260,95][g],.31,.22)
 pulse(.009,length*.65,680,130,.17,.86)
 clack(.033,.14,1.2-.24*g)
 if(g===2)pulse(.09,.49,330,63,.2,.11)
 }else if(cue==='reload'){
 clack(.09,.32);clack(.23,.18,.7);pulse(.43,.24,275,810,.12,.83)
 clack(.65,.39,.68);clack(.77,.25,.93);clack(.87,.31,1.26)
 }else if(cue==='hit'){pulse(0,.105,2200,1040,.18,.28);pulse(.012,.083,1330,1330,.1)}
 else if(cue==='kill'){pulse(0,.46,195,38,.44,.3);pulse(.06,.33,670,92,.28,.69);pulse(.11,.3,900,1460,.14)}
 else if(cue==='swap'){clack(.045,.24,.75);clack(.24,.32)}
 else if(cue==='empty')clack(0,.25,1.55)
 else if(cue==='alert'){pulse(0,.23,640,820,.15);pulse(.21,.24,840,960,.15)}
 else if(cue==='bolt'){
 pulse(0,.39,2350,180,.32,.09);pulse(.02,.35,830,90,.22,.32)
 }else if(cue==='ram'){
 for(let i=0;i<16;i++)pulse(i*.03,.108,100+i*38,170+i*41,.045+.008*i,.29)
 }else if(cue==='snarl'){
 for(let i=0;i<24;i++)pulse(i*.029,.095,124+36*Math.sin(i*.3),73,.11+.06*Math.sin(i*.12),.2)
 }else if(cue==='claw'){
 for(let i=0;i<3;i++)pulse(.052*i,.3,1540-i*230,155,.23,.84)
 pulse(.055,.32,190,50,.29)
 }else if(cue==='crash'){
 pulse(0,.53,220,44,.42,.28);pulse(.01,.4,1160,81,.27,.94);clack(.022,.2,.54)
 }
 else if(cue==='hurt')pulse(0,.31,200,49,.4,.23)
 return samples
}
// Length of a reload in ms: normal, and with the fast-hands kit.
export const RELOAD=[1650,1200]
export function play(ac,cue,g=0,pan=0,silenced=false,fast=false){
 if(!ac)return
 const own=g;g=kind(g)
 try{
 const suffix=variants.has(cue)&&(alternate[cue]=!alternate[cue])===false?'2':''
 const id=cue==='shot'?'shot'+g+(takes[g]++%2):cue==='reload'?'reload'+g:cue+suffix
 const recording=clips?.[id]
 if(!recording){
  if(['step','earth','groan'].includes(cue))return
  cue=({blast:'crash',burst:'hurt',death:'kill'})[cue]||cue
 }
 const key=cue==='shot'?cue+g:cue
 if(!recording&&!sounds.has(key)){
 const data=synth(cue,g,ac.sampleRate)
 const b=ac.createBuffer(1,data.length,ac.sampleRate)
 b.getChannelData(0).set(data);sounds.set(key,b)
 }
 if(cue==='reload'&&recording){
  // Cut the take where the hands are: magazine out, magazine home, bolt back and forward.
  const D=RELOAD[fast?1:0]/1000,out=[.1,.36],home=[.49,.15],bolt=[.635,.3]
  const cues=own===4?[[home,.2],[home,.39],[home,.58],[bolt,.8]]:own===3||own===6?[[out,.12],[home,.6]]:[[out,.1],[home,.475],[bolt,.755]]
  for(const [[from,len],p] of cues){
   const s=ac.createBufferSource(),v=ac.createGain();s.buffer=recording;v.gain.value=.76
   playing.add(s);s.onended=()=>playing.delete(s);s.connect(v).connect(master(ac));s.start(ac.currentTime+p*D,from,len)
  }
  return
 }
 const source=ac.createBufferSource()
 source.buffer=recording||sounds.get(key)
 source.playbackRate.value=cue==='shot'? .988+Math.random()*.024:variants.has(cue)?.94+Math.random()*.12:1
 playing.add(source)
 source.onended=()=>playing.delete(source)
 const gain=ac.createGain()
 gain.gain.value=cue==='shot'?[.91,.63,.98][g]:({hit:.32,kill:.55,step:.4,earth:.52,groan:.64,death:.84,blast:.86,burst:.76,reload:.76})[cue]??1
 if(fast&&cue==='reload')source.playbackRate.value=1.25
 if(silenced&&cue==='shot'){const filter=ac.createBiquadFilter();filter.frequency.value=1900;gain.gain.value*=.56;source.connect(filter).connect(gain)}else source.connect(gain)
 const out=master(ac)
 if(pan&&ac.createStereoPanner){
 const p=ac.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));gain.connect(p).connect(out)
 }else gain.connect(out)
 if(ac.state==='suspended')ac.resume().catch(()=>{})
 source.start()
 }catch{}
}
export const colors=['#67faff','#ffbc51','#d5a1ff','#9dffb0','#ff7a5c','#ffd27a','#ff9b3d']
export function recoil(g,age){
 g=kind(g)
 const u=Math.max(0,age)/[39,26,55][g]
 return u>8?0:u*Math.exp(1-u)-.105*Math.max(0,u-2.4)**2*Math.exp(-Math.max(0,u-3.5))
}
export function approach(age){
 const phase=(age%4700)/4700
 return 1+.56*Math.sin(Math.PI*phase)**4
}
const hits=[],shots=[]
let previous=0,yaw0=0,pitch0=0,sx=0,sy=0
export function reset(){hits.length=shots.length=previous=sx=sy=0}
export function inertia(time,yaw,pitch,zoom){
 const dt=Math.min(100,Math.max(1,time-previous)),k=Math.exp(-dt/98)
 const dx=((yaw-yaw0+540)%360)-180
 if(previous&&time-previous<150&&zoom===1){
 sx=Math.max(-.032,Math.min(.032,sx*k-dx*.0019))
 sy=Math.max(-.023,Math.min(.023,sy*k+(pitch-pitch0)*.0018))
 }else sx=sy=0
 yaw0=yaw;pitch0=pitch;previous=time
 return [sx,sy]
}
export function fired(t,g,x,y){
 shots.push({t,g,x,y})
 if(shots.length>6)shots.shift()
}
export function struck(t,x,y,loss,kill,critical){
 hits.push({t,x,y,loss,kill,critical})
 if(hits.length>6)hits.shift()
}
export function effects(c,w,h,d,origin,zoom){
 const scale=Math.min(1.4,Math.max(.72,h/450))
 const stroke=(x,y,X,Y,color,width)=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 c.save()
 while(shots.length&&d-shots[0].t>620)shots.shift()
 while(hits.length&&d-hits[0].t>530)hits.shift()
 for(const s of shots){
 const u=Math.max(0,(d-s.t)/1000),col=colors[s.g]||colors[0]
 if(!s.muzzle)s.muzzle=origin.slice()
 if(zoom===1&&u>.055&&u<.48){
 const [mx,my]=s.muzzle
 c.save();c.globalAlpha=.24*(1-u/.48)
 for(let n=0;n<3;n++){
 const x=mx+Math.sin(9*u+n)*u*31,y=my-u*(53+32*n),r=scale*(6+u*42)
 const vapor=c.createRadialGradient(x,y,0,x,y,r)
 vapor.addColorStop(0,'#deefff');vapor.addColorStop(1,'#c1d6f200')
 c.fillStyle=vapor;c.fillRect(x-r,y-r,2*r,2*r)
 }
 c.restore()
 }
 if(u<.105){
 c.save();c.globalAlpha=1-u/.105;c.shadowColor=col;c.shadowBlur=15
 const [x,y]=origin
 stroke(x,y,s.x,s.y,col,6*scale);stroke(x,y,s.x,s.y,'#fff',2*scale)
 const r=h*.087
 const grad=c.createRadialGradient(x,y,0,x,y,r)
 grad.addColorStop(0,'white');grad.addColorStop(.28,col);grad.addColorStop(1,col+'00')
 c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);c.restore()
 }
 if(zoom===1){
 c.save();c.translate(w*.5+h*(.31+u*.91),h*(.78-1.37*u+3.55*u*u));c.rotate(22*u)
 c.scale(scale,scale)
 const brass=c.createLinearGradient(0,-3,0,3)
 ;['#512911','#fff0a1','#c29145','#613212'].forEach((col,i)=>brass.addColorStop(i/3,col))
 c.fillStyle=brass;c.fillRect(-8,-3,16,6);c.fillRect(-10,-3.5,1.5,7);c.restore()
 }
 }
 for(const hit of hits){
 const u=Math.max(0,(d-hit.t)/530),color=hit.kill?'#ff7049':hit.critical?'#ffde76':'#ffffff'
 c.save();c.translate(hit.x,hit.y);c.scale(scale,scale)
 if(u<.43){
 c.shadowColor='#011022';c.shadowBlur=3
 for(const x of [-1,1])for(const y of [-1,1]){
 const a=9+u*9,b=a+(hit.kill?12:7)
 stroke(x*a,y*a,x*b,y*b,'#111821ab',5);stroke(x*a,y*a,x*b,y*b,color,2.5)
 }
 }
 c.globalAlpha=Math.min(1,(1-u)*2.4)
 for(let i=0;i<9;i++){
 const a=i*2.4+hit.t%17,r=11+(35+i*6)*Math.sqrt(u),x=Math.cos(a),y=Math.sin(a)
 stroke(x*r,y*r+u*u*31,x*(r+6),y*(r+6)+u*u*31,i%2?'#ffe9a0':color,1.65)
 }
 c.globalAlpha=Math.min(1,(1-u)*3);c.font='900 '+(hit.kill||hit.critical?30:24)+'px system-ui,Arial';c.textAlign='left';c.lineWidth=4
 c.strokeStyle='#05101ccc';c.fillStyle=hit.critical?'#ffd34d':'#ffffff'
 const label=String(hit.loss),X=22+u*8,Y=22-u*30
 c.strokeText(label,X,Y);c.fillText(label,X,Y)
 c.restore()
 }
 c.restore()
}
