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
