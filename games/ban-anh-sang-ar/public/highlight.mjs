// Keep only the best ten-second segment on device. No microphone or upload.
export const supported=()=>!!(window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream)
export function record(canvas,video,audio){
 const mix=document.createElement('canvas')
 const scale=854/Math.max(canvas.width,canvas.height)
 mix.width=2*Math.round(canvas.width*scale/2);mix.height=2*Math.round(canvas.height*scale/2)
 const c=mix.getContext('2d'),W=mix.width,H=mix.height
 const out=mix.captureStream(24)
 if(audio)out.addTrack(audio.stream.getAudioTracks()[0])
 let best=null,rank=-1,current=0,timer,last=0,done=false,r,resolve
 const result=new Promise(f=>resolve=f)
 function segment(){
 const parts=[]
 r=new MediaRecorder(out,{videoBitsPerSecond:2200000})
 r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
 r.onstop=()=>{
 if(parts.length&&current>rank){best=new Blob(parts,{type:r.mimeType||parts[0].type});rank=current}
 if(!done){current=0;try{segment();return}catch{}}
 out.getTracks().forEach(t=>t.stop());resolve(best)
 }
 r.start();timer=setTimeout(()=>{if(r.state!=='inactive')r.stop()},10000)
 }
 segment()
 return {
 mark(n){current+=n},
 frame(t,z,score){
 if(t-last<40||done)return
 last=t
 c.fillStyle='#07131f';c.fillRect(0,0,W,H)
 const scale=Math.min(W/canvas.width,H/canvas.height),vw=canvas.width*scale,vh=canvas.height*scale
 c.save();c.translate((W-vw)/2,(H-vh)/2);c.beginPath();c.rect(0,0,vw,vh);c.clip()
 if(video.readyState>=2&&video.videoWidth){
 const f=z*Math.max(vw/video.videoWidth,vh/video.videoHeight)
 const w=f*video.videoWidth,h=f*video.videoHeight
 c.drawImage(video,(vw-w)/2,(vh-h)/2,w,h)
 }
 c.drawImage(canvas,0,0,vw,vh);c.restore()
 c.fillStyle='#061222dc';c.fillRect(12,12,308,41)
 c.fillStyle='#fff';c.font='bold 16px Arial';c.fillText('PHOTON   /   BẮN ÁNH SÁNG     '+score,22,31)
 c.font='11px Arial';c.fillStyle='#82eeff';c.fillText(location.host,22,46)
 },
 finish(){done=true;clearTimeout(timer);if(r.state!=='inactive')r.stop();return result}
 }
}
export function present(blob,el,T){
 if(!blob||!el?.isConnected)return
 const file=new File([blob],'Photon.'+(blob.type.includes('mp4')?'mp4':'webm'),{type:blob.type.split(';')[0]})
 const url=URL.createObjectURL(blob)
 el.innerHTML='<video controls playsinline></video><a download="'+file.name+'">'+T('Lưu video','Save clip')+'</a>'
 el.querySelector('video').src=el.querySelector('a').href=url
 const watch=new MutationObserver(()=>{if(!el.isConnected){URL.revokeObjectURL(url);watch.disconnect()}})
 watch.observe(el.parentNode,{childList:true})
 if(navigator.canShare?.({files:[file]})){
 const btn=document.createElement('button');btn.textContent=T('Chia sẻ','Share')
 btn.onclick=()=>navigator.share({files:[file]}).catch(()=>{})
 el.append(btn)
 }
}
