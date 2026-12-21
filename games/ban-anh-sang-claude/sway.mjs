// Weapon weight: the gun hangs on damped springs, so it trails the phone when you turn, lean or
// walk, swings a little past and settles. Also measures how far the phone itself is leaning.
const rad=Math.PI/180,clamp=(v,m)=>Math.max(-m,Math.min(m,v))
const turnBy=a=>((a%360+540)%360)-180

// Clockwise angle on screen (radians) of the real "up" direction. 0 = phone level, null = unknown
// (camera pointing straight up or down, where "up" has no direction on screen).
export function tiltOf(beta,gamma,screenAngle=0){
 if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null
 const b=beta*rad,g=gamma*rad,s=screenAngle*rad
 const ux=-Math.cos(b)*Math.sin(g),uy=Math.sin(b)
 const x=ux*Math.cos(s)-uy*Math.sin(s),y=ux*Math.sin(s)+uy*Math.cos(s)
 return Math.hypot(x,y)<.35?null:Math.atan2(x,y)
}

let raw=0,seenAt=-Infinity,level=9.8,jolt=0,on=false
const orient=e=>{
 const v=tiltOf(e.beta,e.gamma,screen.orientation?.angle??window.orientation??0)
 if(v===null)return
 raw=v;seenAt=performance.now()
}
const shake=e=>{
 const a=e.accelerationIncludingGravity
 if(!a||!Number.isFinite(a.x))return
 const m=Math.hypot(a.x,a.y,a.z)
 level+=(m-level)*.08
 jolt=clamp(m-level,7)
}
// Safe to call again after iOS grants motion access: listeners are re-added, never doubled.
export function listen(){
 for(const [n,f] of [['deviceorientation',orient],['devicemotion',shake]]){removeEventListener(n,f);addEventListener(n,f)}
 on=true
}
export const active=()=>on&&performance.now()-seenAt<1000

const spring=(w,z)=>({v:0,x:0,w,z,step(t,dt){this.v+=((t-this.x)*this.w*this.w-2*this.z*this.w*this.v)*dt;this.x+=this.v*dt}})
const X=spring(13,.5),Y=spring(14,.55),R=spring(9.5,.42),B=spring(15,.3)
let world=0,slow=0,rateX=0,rateY=0,yaw0=0,pitch0=0,last=0
export function reset(){for(const s of [X,Y,R,B])s.v=s.x=0;rateX=rateY=0;last=0;world=slow=active()?raw:0}
// Per frame. x,y: sideways/vertical lag, roll: gun roll on screen (clockwise +), bob: step bounce,
// tilt: how far the real world is rotated on screen, lean: the same, limited, for posture.
export function update(time,yaw,pitch,zoom){
 const gap=time-last,dt=Math.min(.05,Math.max(.001,gap/1000)),fresh=!last||gap>220
 const dx=turnBy(yaw-yaw0),dy=pitch-pitch0
 yaw0=yaw;pitch0=pitch;last=time
 const live=active(),goal=live?raw:0
 if(fresh){rateX=rateY=0;world=slow=goal}
 else{
  const k=1-Math.exp(-dt/.05)
  rateX+=(clamp(dx/dt,420)-rateX)*k;rateY+=(clamp(dy/dt,300)-rateY)*k
 }
 const near=(v,k)=>{let e=goal-v;e=Math.atan2(Math.sin(e),Math.cos(e));return v+e*(1-Math.exp(-dt/k))}
 world=near(world,.035);slow=near(slow,.28)
 let lag=world-slow;lag=Math.atan2(Math.sin(lag),Math.cos(lag))
 const lean=clamp(world,.6),aim=zoom>1?.35:1
 // While leaning the gun first stays upright with the room, then follows the phone but keeps a
 // small cant. Fast turns bank it as well.
 const roll=clamp(clamp(lag,.6)*.7+lean*.3+rateX*.0007,.42)
 const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n
 for(let i=0;i<n;i++){
  X.step(clamp(-rateX*.00042,.075)*aim,h);Y.step(clamp(rateY*.00038,.055)*aim,h)
  R.step(roll*aim,h);B.step(clamp(jolt*.0035,.018)*aim,h)
 }
 return {x:X.x,y:Y.x,roll:R.x,bob:B.x,lean,tilt:live?world:0}
}
