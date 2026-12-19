export const wrap=a=>((a%360+540)%360)-180
const rad=Math.PI/180
export function direction({alpha,beta,gamma}){
 if(![alpha,beta,gamma].every(Number.isFinite))return null
 const a=alpha*rad,b=beta*rad,g=gamma*rad
 const x=-Math.cos(a)*Math.sin(g)-Math.sin(a)*Math.sin(b)*Math.cos(g)
 const y=-Math.sin(a)*Math.sin(g)+Math.cos(a)*Math.sin(b)*Math.cos(g)
 if(Math.hypot(x,y)<.12)return null
 return {heading:Math.atan2(x,y)/rad,el:Math.asin(-Math.cos(b)*Math.cos(g))/rad,roll:Math.sin(b)}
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
