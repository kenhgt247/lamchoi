import {rush} from './swarm.mjs?v=130'
import {focalWidth,project,wrap} from './aim.mjs?v=120'
// Approximate a flat plane with the camera at standing height. No depth sensor.
const eye=1.45, deg=180/Math.PI
const clamp=v=>Math.max(0,Math.min(1,v))
export const floorPoint=(a,d,yaw,pitch,w,h,z)=>project(a,-Math.atan2(eye,d)*deg,yaw,pitch,w,h,z)
export function walker(b,t,yaw,pitch,w,h,z){
 const age=Math.max(0,(t-b.born)/1000)
 const giant=b.boss||b.kind==='G'
 const height=(b.boss?2.48:giant?1.99:1.78)*(b.boss?1:b.sign<0?1.07:.96)
 const emergence=clamp(age/.68),rise=emergence**2*(3-2*emergence)
 const elapsed=Math.max(0,age-.68)
 // Lurching gait: surges forward on each step, then drags. Runners (A) stop, twitch, then burst.
 const lurch=(giant?.05:.12)*Math.sin(elapsed*(b.kind==='A'?10:8)*Math.PI)
 const pause=b.kind==='A'?Math.max(0,Math.sin(elapsed*1.9+(b.phase||0)))**6*.22:0
 const travel=clamp((elapsed+lurch-pause)/(b.kind==='A'?1.08:giant?1.65:1.45))
 const step=elapsed*(b.kind==='A'?10:8)
 const lunge=rush(b,t)
 const knock=(b.push||0)*Math.exp(-Math.max(0,t-(b.pushAt||0))/260)
 const distance=(b.boss?8:6.8)-(b.boss?4.8:4.35)*travel-lunge*(b.boss?1.1:.98)+knock
 const foot=floorPoint(b.base,distance,yaw,pitch,w,h,z)
 const top=project(b.base,Math.atan2(height-eye,distance)*deg,yaw,pitch,w,h,z)
 const behind=foot.behind||top.behind
 const tall=Math.max(1,foot.y-top.y)
 const shuffle=Math.sin(step*Math.PI*.5+(b.phase||0))*tall*(giant?.02:.04)*(1-lunge)
 const y=foot.y-tall*rise,x=foot.x*(1-rise)+top.x*rise+shuffle
 const dx=(w/2-x)/tall,dy=(h/2-y)/tall
 const head=giant?.14:.101
 const aimed=!behind&&rise>.15&&dy>=0&&dy<=rise&&
 (dy<.19?Math.hypot(dx,dy-head)<(giant?.12:.09):Math.abs(dx)<(giant?.265:dy<.56?.155:.121))
 const core=aimed&&Math.hypot(dx,dy-head)<.081
 const center=y+tall*Math.min(rise*.5,.33)
 Object.assign(b,{knock,lunge,giant,step,travel,rise,foot,topY:y,tall,distance,x,y:center,behind,
 delta:foot.delta,scale:tall/152,aimed,core,exposed:true,
 progress:b.boss?(b.hp<=b.life/3?3:b.hp<=b.life*2/3?2:1):1,
 outside:behind||x<w*.13||x>w*.87||center<h*.12||center>h*.85})
 return b
}
export function supplySite(yaw,sequence,kind){
 const lane=sequence%4
 return {a:wrap(yaw+[-14,15,-21,20][lane]),distance:[5.6,5.2,4.7,5.4][lane],kind}
}
export function shadow(c,x,y,r,depth){
 c.save();c.translate(x,y);c.scale(r,depth)
 const g=c.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'#010305c9');g.addColorStop(.63,'#01030572');g.addColorStop(1,'#01030500')
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
// Rooftop paving in the camera-free practice scene.
export function roof(c,w,h,yaw,pitch,z){
 const f=focalWidth(w,h)*.67*z,line=h/2+Math.tan(pitch/deg)*f
 if(line>=h)return
 const gradient=c.createLinearGradient(0,line,0,h)
 gradient.addColorStop(0,'#283345');gradient.addColorStop(.33,'#526077');gradient.addColorStop(1,'#1a2536')
 c.fillStyle=gradient;c.fillRect(0,line,w,h-line)
 c.save();c.beginPath();c.rect(0,line,w,h-line);c.clip()
 const p=pitch/deg,angle=yaw/deg
 function vertex(x,y){
 const side=x*Math.cos(angle)-y*Math.sin(angle),forward=x*Math.sin(angle)+y*Math.cos(angle)
 const d=forward*Math.cos(p)-eye*Math.sin(p)
 return [side*f, (eye*Math.cos(p)+forward*Math.sin(p))*f,d]
 }
 function seam(a,b){
 if(a[2]<.2&&b[2]<.2)return
 if(b[2]<.2)[a,b]=[b,a]
 if(a[2]<.2)a=a.map((v,i)=>v+(b[i]-v)*(.2-a[2])/(b[2]-a[2]))
 c.moveTo(w/2+a[0]/a[2],h/2+a[1]/a[2]);c.lineTo(w/2+b[0]/b[2],h/2+b[1]/b[2])
 }
 c.beginPath()
 for(let i=-16;i<=16;i+=2){
 seam(vertex(i,-17),vertex(i,17));seam(vertex(-17,i),vertex(17,i))
 }
 c.strokeStyle='#13192562';c.lineWidth=1.6;c.stroke()
 c.translate(0,1.5);c.lineWidth=.8;c.strokeStyle='#e3d7c826';c.stroke()
 c.restore()
}
