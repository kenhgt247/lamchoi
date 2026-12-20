import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {play} from './game.mjs'
const d=new DatabaseSync(':memory:')
d.exec(readFileSync('drizzle/0000_talented_wendigo.sql','utf8'))
const db={prepare(sql){const q=d.prepare(sql);return {bind(...v){return {first:()=>q.get(...v),run:()=>({meta:q.run(...v)})}}}}}
let t=Date.now(),code
Date.now=()=>t
const keys=Array.from({length:3},()=>crypto.randomUUID())
async function run(i,a,z){return (await play({json:async()=>({key:keys[i],a,z,code})},db)).json()}
code=(await run(0,'new')).code
assert.equal(code.length,6)
await run(1,'join')
assert.equal((await run(2,'join')).error,'full')
assert.equal((await run(0,'fire','head')).other.hp,100)
t+=4000
assert.equal((await run(0,'fire','leg')).other.hp,90)
assert.equal((await run(1,'poll')).me.hp,90)
assert.equal((await run(0,'fire','arm')).other.hp,90)
t+=500
assert.equal((await run(0,'fire','body')).other.hp,68)
assert.equal((await run(0,'load')).me.n,12)
t+=1100
assert.equal((await run(1,'loot','gun')).me.g,2)
assert.equal((await run(1,'fire','head')).other.hp,0)
assert.equal((await run(0,'poll')).me.hp,0)
console.log('Room tests passed')
import {player,act} from './public/rules.mjs'
let p=player(),o=player()
act(p,o,'fire','miss',500)
act(p,o,'swap',null,1000)
assert.equal(p.n,24)
act(p,o,'swap',null,1500)
assert.equal(p.n,11)
act(p,o,'loot','gun',2000)
assert.equal(p.g,2)
assert.equal(p.spare.g,1)
assert.equal(act(p,o,'loot','ammo',2200),undefined)
p.hp=80
act(p,o,'loot','heal',8000)
assert.equal(p.hp,100)
console.log('Inventory passed')
import {direction,gyroStep,dragStep,target,wrap} from './public/aim.mjs'
for(let side of [90,-90]){
 const r=direction({alpha:0,beta:0,gamma:-side})
 const q=direction({alpha:330,beta:0,gamma:-side})
 assert.ok(Math.abs(wrap(q.heading-r.heading)-30)<.001)
 assert.ok(Math.abs(gyroStep({beta:-side,gamma:0},side,.1).yaw-9)<.001)
}
for(const zoom of [1,2]){
 const step=dragStep(-250,-50,800,zoom)
 assert.equal(step.yaw*800*zoom/90,250)
 assert.equal(step.pitch*800*zoom/90,-50)
 for(let i=0;i<500;i++){
 const b=target(178,10,zoom,false)
 assert.ok(Math.abs(wrap(b.a-178))*zoom<=17.01)
 assert.ok(Math.abs(b.b-10)*zoom<=2.01)
 }}
console.log('Both landscape rotations, touch drag, zoom and spawn passed')
import {view,patrol,locationAt,project} from './public/aim.mjs'
for(const side of [90,-90])for(const sign of [1,-1]){
 const reading=i=>direction({alpha:(117-i*sign+720)%360,beta:0,gamma:side})
 const home=reading(0)
 for(let i=0;i<=720;i++){
 const v=view(home,reading(i))
 assert.ok(Math.abs(wrap(v.yaw-i*sign))<1e-6)
 const loc=project(0,0,v.yaw,v.pitch,844,390,1)
 if(i%360===180)assert.ok(loc.behind)
 if(i%360===0)assert.ok(!loc.behind&&Math.abs(loc.x-422)<.001)
 }
}
for(let i=0;i<8;i++){
 const b=patrol(i,179,0)
 const loc=locationAt(b,2000)
 const v=project(loc.a,loc.b,loc.a,loc.b,844,390,2)
 assert.ok(!v.behind&&Math.abs(v.x-422)<.01&&Math.abs(v.y-195)<.01)
}
console.log('720° left/right, both landscape grips, rear visibility and radar intercepts passed')
for(const size of [4,6]){
 const ids=Array.from({length:size+1},()=>crypto.randomUUID())
 async function playTeam(i,a,target,z='head'){return (await play({json:async()=>({key:ids[i],a,z,code,size,target})},db)).json()}
 code=(await playTeam(0,'new')).code
 for(let j=1;j<size;j++)assert.equal((await playTeam(j,'join')).index,j)
 assert.equal((await playTeam(size,'join')).error,'full')
 t+=4000
 assert.equal((await playTeam(0,'fire',2)).other.hp,100)
 t+=400
 assert.deepEqual((await playTeam(0,'fire',3)).points,[1,0])
 assert.equal((await playTeam(3,'poll')).me.hp,0)
 t+=5100
 assert.equal((await playTeam(3,'poll')).me.hp,100)
 t+=420000
 assert.equal((await playTeam(0,'poll')).done,true)
}
console.log('Teams 4/6 passed')
import {identify} from './public/teams.mjs'
for(const [id,pixel] of [[0,[200,0,5]],[1,[10,30,200]],[2,[222,218,10]],[3,[20,188,10]],[4,[230,10,155]],[5,[10,220,220]],[-1,[110,110,110]]]){
 assert.equal(identify([...pixel,255],6),id)
}
import {model,equip} from './public/rig.mjs'
equip({grip:true,scope:true,mag:true,skin:1,silencer:true})
for(let g=0;g<3;g++)assert.ok(model(g,true).every(Number.isFinite))
const unit={...player(),extra:4,duration:760,n:0}
act(unit,player(),'load',null,1100)
assert.equal(unit.n,16);assert.equal(unit.r,1860)
console.log('Shirts, armory and upgraded reload passed')
import {walker,floorPoint,supplySite} from './public/terrain.mjs'
for(const aspect of [[844,390],[1366,920],[667,375]]){
 const [w,h]=aspect
 const b={base:179,born:0,kind:'S'}
 walker(b,0,179,-6,w,h,1)
 assert.equal(b.rise,0);assert.equal(b.aimed,false)
 const floorY=b.foot.y
 walker(b,600,179,-6,w,h,1)
 assert.equal(b.foot.y,floorY);assert.ok(b.rise>0&&b.rise<1)
 walker(b,1400,179,-6,w,h,1)
 assert.equal(b.rise,1);assert.equal(b.aimed,true)
 const far=b.tall
 walker(b,7000,179,0,w,h,1)
 assert.ok(b.tall>far&&b.foot.y>floorY)
 assert.equal(b.aimed,true)
 walker(b,7200,-1,0,w,h,1)
 assert.ok(b.behind&&!b.aimed)
 const site=supplySite(-177,0,'ammo')
 const point=a=>floorPoint(site.a,site.distance,a,-6,w,h,1)
 assert.ok(point(site.a+180).behind)
 assert.deepEqual(point(site.a),point(site.a+360))
 assert.ok(point(site.a).y>h/2)
}
console.log('Ground contact, emergence, movement, pickups and 360° checks passed')
import {flow,requestSensor} from './public/turn.mjs'
assert.equal(await requestSensor(undefined),'missing')
assert.equal(await requestSensor({}),'auto')
assert.equal(await requestSensor({requestPermission:async()=>{throw Error()}}),'failed')
for(const state of ['granted','denied'])assert.equal(await requestSensor({requestPermission:async()=>state}),state)
const scene=(dx,dy)=>Uint8Array.from({length:120*72},(_,i)=>{
 const x=i%120-dx,y=Math.floor(i/120)-dy
 return (Math.sin(x*41+y*115)*25412)&255
})
for(const [dx,dy] of [[-9,0],[6,2],[0,-5],[0,0],[13,8]]){
 const m=flow(scene(0,0),scene(dx,dy))
 assert.ok(Math.abs(m.yaw+dx*.75)<.001&&Math.abs(m.pitch-dy*.75)<.001)
}
assert.equal(flow(new Uint8Array(8640),new Uint8Array(8640)),null)
console.log('Permission outcomes and camera direction passed')
import {focalWidth} from './public/aim.mjs'
for(let i=0;i<=360;i++){
 const portrait=direction({alpha:-i,beta:90,gamma:0})
 const landscape=direction({alpha:90-i,beta:0,gamma:-90})
 assert.ok(Math.abs(wrap(portrait.heading-landscape.heading))<.001)
 assert.ok(Math.abs(portrait.el)<.001)
}
for(const [w,h] of [[390,844],[320,568],[430,932],[768,1024],[844,390]]){
 const p=floorPoint(-14,5.6,0,-6,w,h,1)
 assert.ok(p.x>0&&p.x<w&&p.y>h/2&&p.y<h)
 const center=project(72,5,72,5,w,h,2)
 assert.ok(Math.abs(center.x-w/2)<.01&&Math.abs(center.y-h/2)<.01)
 assert.ok(focalWidth(w,h)>=w)
}
assert.equal(gyroStep({beta:0,gamma:-90},0,.1).yaw,9)
console.log('Portrait, landscape, yaw continuity, center aim and loot visibility passed')
import {makeWave,locate,threat,resolveStrike,rush,dodgeStrike} from './public/swarm.mjs'
import {synth} from './public/feedback.mjs'
for(const kind of ['claw','crash','snarl','ram','bolt']){
 const audio=synth(kind,0,44100)
 assert.ok(audio.every(Number.isFinite)&&audio.some(n=>Math.abs(n)>.05))
}
for(const horde of [false,true]){
 const fleet=makeWave(1,0,0),me={hp:100}
 if(horde)fleet[0].period=1800
 let current=null,hits=[]
 for(let t=0;t<19000&&me.hp;t+=10){
 const b=fleet[0]
 const yaw=t>500?180:0
 ;(horde?walker:locate)(b,t,yaw,0,390,844,1)
 current=threat(fleet,current,t,false,horde)
 if(t===1000)assert.ok(b.behind)
 const hit=resolveStrike(current,me,t)
 if(hit){
 hits.push([t,hit.kind,hit.loss])
 assert.equal(resolveStrike(current,me,t),null)
 current=null
 }
 }
 assert.equal(hits[0][0],horde?2450:1680)
 assert.equal(hits[0][1],horde?'claw':'bolt')
 assert.equal(hits[1][1],horde?'claw':'ram')
 assert.equal(me.hp,0)
 console.log('Idle round',hits)
}
const pack=makeWave(2,0,0),victim={hp:100}
const foe=threat(pack,null,0,false)
assert.equal(dodgeStrike(foe,0,0),false)
assert.equal(dodgeStrike(foe,foe.attack-740,0),true)
assert.equal(dodgeStrike(foe,foe.attack-300,0),false)
assert.equal(resolveStrike(foe,victim,foe.attack).loss,0)
assert.equal(victim.hp,100)
const next=threat(pack,null,1900,false)
assert.notEqual(next,foe)
assert.equal(threat(pack,next,1950,true),null)
assert.equal(next.attack,Infinity)
assert.equal(resolveStrike(next,victim,6000),null)
const charger=makeWave(3,0,0)[1]
threat([charger],null,0,false)
assert.equal(charger.strike,'ram')
assert.ok(rush(charger,charger.attack-50)>.75)
charger.hp=0
assert.equal(resolveStrike(charger,victim,charger.attack),null)
console.log('Dodge, interrupted strike, sensor loss and ram passed')

// Exercise decoded audio routing, alternating samples and engine cleanup.
import * as audio14 from './public/feedback.mjs'
import {index as bank14,encoded as mp314} from './public/recordings.mjs'
{
 assert.ok(atob(mp314).length>300000)
 const nodes=[],param=()=>({setTargetAtTime(v){assert.ok(Number.isFinite(v));this.value=v}})
 const node=()=>({context:ac,connect(dest){return dest},disconnect(){},gain:param(),pan:param(),playbackRate:param(),threshold:{},knee:{},ratio:{},attack:{},release:{}})
 const buffer=length=>({length,getChannelData:()=>new Float32Array(length)})
 const ac={currentTime:0,state:'running',destination:{},createBuffer:(_,n)=>buffer(n),createGain:node,createStereoPanner:node,createDynamicsCompressor:node,
 decodeAudioData:async()=>({...buffer(48000*30),sampleRate:48000}),
 createBufferSource(){const n={...node(),start(){nodes.push(this)},stop(){this.stopped=true}};return n}}
 assert.ok(await audio14.prepare(ac))
 for(const id of ['step','groan','claw','snarl','death','earth','blast','crash','bolt','ram','burst']){
  const n=nodes.length
  audio14.play(ac,id,0,.5)
  assert.equal(nodes[n].buffer.length,Math.round(bank14[id][1]*48000))
  if(bank14[id+'2']){
   audio14.play(ac,id)
   assert.notEqual(nodes[n].buffer,nodes[n+1].buffer)
  }
 }
 audio14.engine(ac,0,.2,0)
 const motor=nodes.at(-1)
 assert.ok(motor.loop)
 ac.currentTime+=.1
 audio14.engine(ac,1,1,1)
 assert.equal(motor,nodes.at(-1))
 assert.ok(motor.playbackRate.value>1)
 audio14.stopSounds()
 assert.ok(nodes.every(n=>n.stopped))
}

// Both sleeve cuffs stay connected to the hands and the centre of the optic stays clear.
import {positions as pose15,raster as raster15} from './public/rig.mjs'
equip({})
for(let g=0;g<3;g++){
 const mesh=model(g)
 assert.ok(mesh.every(Number.isFinite))
 for(const load of [0,.25,.5,.75,1]){
  const m=pose15(g,0,load,0,100,0)
  const wrist=t=>[0,1,2].map(i=>m[t+i+12]-5.6*m[t+i]-7*m[t+i+4]-16*m[t+i+8])
  assert.ok(wrist(48).every((v,i)=>Math.abs(v-wrist(64)[i])<1e-5))
 }
 for(const aspect of [.46,1.6]){
  const {W,H,top,pixels}=raster15(mesh,pose15(g,0,0,0,100,1),1,400,aspect,aspect<1)
  assert.equal(pixels[((H/2-top)*W+W/2)*4+3],0)
  assert.ok(pixels.some(v=>v===255))
 }
}
