export const wrap=a=>((a%360+540)%360)-180
const rad=Math.PI/180
export function direction({alpha,beta,gamma}){
 if(![alpha,beta,gamma].every(Number.isFinite))return null
 const a=alpha*rad,b=beta*rad,g=gamma*rad
 const x=-Math.cos(a)*Math.sin(g)-Math.sin(a)*Math.sin(b)*Math.cos(g)
 const y=-Math.sin(a)*Math.sin(g)+Math.cos(a)*Math.sin(b)*Math.cos(g)
 if(Math.hypot(x,y)<.12)return null
 return {heading:Math.atan2(x,y)/rad,el:Math.asin(-Math.cos(b)*Math.cos(g))/rad,roll:Math.sin(b),side:-Math.cos(b)*Math.sin(g)}
}
export function gyroStep(rate,degrees,dt){
 if(!rate||![rate.beta,rate.gamma].every(Number.isFinite)||dt<=0||dt>.15)return null
 const r=degrees*rad,dx=rate.beta,dy=rate.gamma
 return {yaw:-(dx*Math.sin(r)+dy*Math.cos(r))*dt,pitch:(dx*Math.cos(r)-dy*Math.sin(r))*dt}
}
export function dragStep(dx,dy,w,zoom){return {yaw:-dx*90/w/zoom,pitch:dy*90/w/zoom}}
export function target(yaw,pitch,zoom,first,random=Math.random){
 const offset=first?0:(random()<.5?-1:1)*(10+random()*7)/zoom
 return {a:wrap(yaw+offset),b:Math.max(-48,Math.min(48,pitch+(first?0:random()*4-2)/zoom))}
}

// Use a single reference for the round. Crossing north never resets the view.
export function view(origin,pose){
 return {yaw:wrap(pose.heading-origin.heading),pitch:Math.max(-80,Math.min(80,pose.el-origin.el))}
}
export function patrol(index,yaw,now){
 const offsets=[0,63,-104,155,88,-142,113,-75]
 return {base:wrap(yaw+offsets[index%offsets.length]),height:[0,4,-5,2,6,-4][index%6],born:now,sign:index%2?-1:1,index}
}
export function locationAt(bot,time){
 const t=(time-bot.born)/1000
 const amplitude=bot.index===0?3:bot.index%4===3?18:11
 return {a:wrap(bot.base+bot.sign*amplitude*Math.sin(t*.68)),b:bot.height+Math.sin(t*1.21)*1.7}
}
export const focalWidth=(w,h)=>Math.max(w,h*.92)
export function project(a,b,yaw,pitch,w,h,zoom){
 const delta=wrap(a-yaw),d=delta*rad,e=b*rad,p=pitch*rad
 const side=Math.sin(d)*Math.cos(e),front=Math.cos(d)*Math.cos(e)
 const depth=front*Math.cos(p)+Math.sin(e)*Math.sin(p)
 const up=Math.sin(e)*Math.cos(p)-front*Math.sin(p)
 const f=focalWidth(w,h)*.67*zoom
 return {delta,behind:depth<=.05,x:w/2+f*side/Math.max(.05,depth),y:h/2-f*up/Math.max(.05,depth)}
}
