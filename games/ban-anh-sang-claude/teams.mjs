export const colors=[['Đỏ','Red',0],['Xanh dương','Blue',225],['Vàng','Yellow',55],['Xanh lá','Green',125],['Hồng','Pink',322],['Xanh ngọc','Cyan',180]]
export function identify(data,n){
 const votes=Array(n).fill(0)
 for(let i=0;i<data.length;i+=4){
 const [r,g,b]=[data[i],data[i+1],data[i+2]],m=Math.max(r,g,b),d=m-Math.min(r,g,b)
 if(m<48||d<.34*m||d<28)continue
 const h=(60*(m===r?(g-b)/d:m===g?2+(b-r)/d:4+(r-g)/d)+360)%360
 let best=-1,min=26
 for(let k=0;k<n;k++){
 const v=Math.abs((h-colors[k][2]+540)%360-180)
 if(v<min){min=v;best=k}
 }
 if(best>=0)votes[best]++
 }
 const v=Math.max(...votes)
 return v>data.length*.115?votes.indexOf(v):-1
}
let ctx
export function shirt(video,points,n){
 ctx??=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 const [l,r]=[points[11],points[12]]
 const w=video.videoWidth,h=video.videoHeight
 const s=Math.hypot((l.x-r.x)*w,(l.y-r.y)*h)
 if(s<22)return -1
 ctx.drawImage(video,(l.x+r.x)*w/2-s*.26,(l.y+r.y)*h/2+s*.21,s*.52,s*.43,0,0,12,12)
 return identify(ctx.getImageData(0,0,12,12).data,n)
}

// ---- Outfit fingerprint: lets players tap "📌" on an opponent once, then only that person counts as a target.
// A fingerprint is a small colour histogram of the torso and of the legs (8 hues + dark/mid/light greys).
let octx
function hist(video,x,y,w,h){
 octx??=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
 octx.clearRect(0,0,10,10)
 octx.drawImage(video,x,y,Math.max(4,w),Math.max(4,h),0,0,10,10)
 const d=octx.getImageData(0,0,10,10).data,bins=new Array(11).fill(0)
 let n=0
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]<128)continue
  const r=d[i],g=d[i+1],b=d[i+2],m=Math.max(r,g,b),c=m-Math.min(r,g,b)
  n++
  if(m>45&&c>.28*m&&c>22){const hu=(60*(m===r?(g-b)/c:m===g?2+(b-r)/c:4+(r-g)/c)+360)%360;bins[Math.floor(hu/45)%8]++}
  else bins[m<70?8:m<170?9:10]++
 }
 return n>20?bins.map(v=>v/n):null
}
export function outfit(video,pts){
 const W=video.videoWidth,H=video.videoHeight,P=i=>pts[i]&&pts[i].visibility>.5?[pts[i].x*W,pts[i].y*H]:null
 const l=P(11),r=P(12);if(!l||!r)return null
 const s=Math.hypot(l[0]-r[0],l[1]-r[1]);if(s<22)return null
 const cx=(l[0]+r[0])/2,cy=(l[1]+r[1])/2,lh=P(23),rh=P(24)
 const hy=lh&&rh?(lh[1]+rh[1])/2:cy+s*1.1,hx=lh&&rh?(lh[0]+rh[0])/2:cx
 const top=hist(video,cx-s*.3,cy+s*.12,s*.6,Math.max(s*.4,(hy-cy)*.72))
 const low=lh&&rh&&(P(25)||P(26))?hist(video,hx-s*.35,hy+s*.12,s*.7,s*.55):null
 return top?{top,low}:null
}
const meet=(a,b)=>a.reduce((t,v,i)=>t+Math.min(v,b[i]),0)
export function alike(a,b){
 const t=meet(a.top,b.top)
 return a.low&&b.low?t*.68+meet(a.low,b.low)*.32:t
}
