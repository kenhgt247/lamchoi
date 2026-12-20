// Track background motion at low resolution, entirely on the device.
// Each textured tile votes for a translation. Reject weak or inconsistent matches.
const W=120,H=72
export function flow(a,b){
 const votes=[]
 for(let cy=14;cy<H-13;cy+=14)for(let cx=20;cx<W-19;cx+=16){
 let energy=0
 for(let j=-4;j<=4;j+=2)for(let i=-4;i<=4;i+=2){
 const k=(cy+j)*W+cx+i
 energy+=Math.abs(a[k]-a[k+1])+Math.abs(a[k]-a[k+W])
 }
 if(energy<140)continue
 let min=Infinity,dx=0,dy=0
 for(let y=-9;y<=9;y++)for(let x=-15;x<=15;x++){
 let cost=0
 for(let j=-4;j<=4&&cost<=min;j+=2){
 const row=(cy+j)*W+cx
 for(let i=-4;i<=4;i+=2)cost+=Math.abs(a[row+i]-b[row+i+x+y*W])
 }
 if(cost<min||cost===min&&x*x+y*y<dx*dx+dy*dy){min=cost;dx=x;dy=y}
 }
 if(min<550)votes.push({dx,dy})
 }
 if(votes.length<4)return null
 const median=key=>votes.map(v=>v[key]).sort((a,b)=>a-b)[votes.length>>1]
 const x=median('dx'),y=median('dy')
 const near=votes.filter(v=>Math.abs(v.dx-x)<=1&&Math.abs(v.dy-y)<=1)
 if(near.length<Math.max(4,votes.length*.55))return null
 return {yaw:-x*90/W,pitch:y*90/W}
}
export function cameraTurn(){
 let previous=null,time=-Infinity
 const cv=document.createElement('canvas');cv.width=W;cv.height=H
 const c=cv.getContext('2d',{willReadFrequently:true})
 return (video,t)=>{
 if(t-time<65||video.readyState<2||!video.videoWidth)return
 if(t-time>260)previous=null
 time=t
 const f=Math.max(W/video.videoWidth,H/video.videoHeight),w=f*video.videoWidth,h=f*video.videoHeight
 try{
 c.drawImage(video,(W-w)/2,(H-h)/2,w,h)
 const pixels=c.getImageData(0,0,W,H).data,b=new Uint8Array(W*H)
 for(let i=0;i<b.length;i++)b[i]=(pixels[4*i]+2*pixels[4*i+1]+pixels[4*i+2])>>2
 const delta=previous&&flow(previous,b)
 previous=b
 if(delta&&video.videoHeight>video.videoWidth){const ratio=video.videoWidth/video.videoHeight;delta.yaw*=ratio;delta.pitch*=ratio}
 return delta
 }catch{return null}
 }
}
export async function requestSensor(api){
 if(!api)return 'missing'
 if(!api.requestPermission)return 'auto'
 try{return await api.requestPermission()}catch{return 'failed'}
}
