// Keep only the best ten-second segment on device. No microphone or upload.
export const supported=()=>!!(window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream)
export function record(canvas,video,audio){
 const mix=document.createElement('canvas')
 const scale=854/Math.max(canvas.width,canvas.height)
 mix.width=2*Math.round(canvas.width*scale/2);mix.height=2*Math.round(canvas.height*scale/2)
 const c=mix.getContext('2d'),W=mix.width,H=mix.height
 const out=mix.captureStream(24)
 if(audio)out.addTrack(audio.stream.getAudioTracks()[0])
 let best=null,rank=-1,last=0,done=false,resolve,live=0
 const result=new Promise(f=>resolve=f)
 // Two recorders, started 6 s apart, each records 12 s then restarts: whatever the best moment is,
 // one of them has it with a few seconds of lead-in. Only the best clip is kept.
 const slots=[]
 function segment(slot){
 const parts=[],r=new MediaRecorder(out,{videoBitsPerSecond:2200000})
 slot.r=r;slot.score=0;live++
 r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
 r.onstop=()=>{
 live--
 if(parts.length&&slot.score>rank){best=new Blob(parts,{type:r.mimeType||parts[0].type});rank=slot.score}
 if(!done){try{segment(slot);return}catch{}}
 if(!live){out.getTracks().forEach(t=>t.stop());resolve(best)}
 }
 r.start();slot.timer=setTimeout(()=>{if(r.state!=='inactive')r.stop()},12000)
 }
 const first={};slots.push(first);segment(first)
 const second={};slots.push(second);second.wait=setTimeout(()=>{if(!done)try{segment(second)}catch{}},6000)
 return {
 mark(n){for(const k of slots)if(k.r&&k.r.state==='recording')k.score+=n},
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
 c.fillStyle='#fff';c.font='bold 16px Arial';c.fillText('BẮN ÁNH SÁNG     '+score,22,31)
 c.font='11px Arial';c.fillStyle='#82eeff';c.fillText(location.host,22,46)
 const by=H-34;c.fillStyle='#061222cc';c.fillRect(0,by,W,34)
 c.fillStyle='#ffd34d';c.font='bold 15px Arial';c.textAlign='center';c.fillText('🎯 Chơi miễn phí trên điện thoại • '+location.host,W/2,by+22);c.textAlign='start'
 },
 finish(){
 done=true
 for(const k of slots){clearTimeout(k.timer);clearTimeout(k.wait);if(k.r&&k.r.state!=='inactive')k.r.stop()}
 if(!live){out.getTracks().forEach(t=>t.stop());resolve(best)}
 return result
 }
 }
}
export function present(blob,el,T){
 if(!blob||!el?.isConnected)return
 const ext=blob.type.includes('mp4')?'mp4':'webm'
 const file=new File([blob],'BanAnhSang-'+new Date().toISOString().slice(0,10)+'.'+ext,{type:blob.type.split(';')[0]})
 const url=URL.createObjectURL(blob),link=location.origin
 el.innerHTML='<p class=cliptitle>🎬 '+T('Khoảnh khắc hay nhất của bạn','Your best moment')+'</p><video controls playsinline loop></video><div class=row></div><small>'+T('Đăng lên TikTok, Zalo hay Facebook để rủ bạn bè vào chơi.','Post it on TikTok, Zalo or Facebook to bring friends in.')+'</small>'
 el.querySelector('video').src=url
 const row=el.querySelector('.row')
 const watch=new MutationObserver(()=>{if(!el.isConnected){URL.revokeObjectURL(url);watch.disconnect()}})
 watch.observe(el.parentNode,{childList:true})
 if(navigator.canShare?.({files:[file]})){
 const btn=document.createElement('button');btn.className='primary';btn.textContent='📤 '+T('Chia sẻ clip','Share clip')
 btn.onclick=()=>navigator.share({files:[file],text:T('Xem mình bắn drone nè! Chơi miễn phí: ','Watch me take down drones! Play free: ')+link}).catch(()=>navigator.share({files:[file]}).catch(()=>{}))
 row.append(btn)
 }
 const save=document.createElement('a');save.download=file.name;save.href=url;save.textContent='💾 '+T('Lưu video','Save clip');save.className='btn'
 row.append(save)
}
