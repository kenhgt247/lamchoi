import {act,player,guns} from './rules.mjs'
import {weapon} from './gun.mjs'
const $=id=>document.getElementById(id),video=document.querySelector('video'),cv=document.querySelector('canvas'),ctx=cv.getContext('2d'),box=document.querySelector('article')
let en=localStorage.duelLang==='en',T=(v,e)=>en?e:v,sel=0,online=false,active=false,me,other,code='',key,rev=-1,start=0,offset=0,pose=null,seen=0,model,stream,loop,busy=false,fx=0,hurt=0,msg=0,w,h,ax,ay,score=0,ac,epoch=0,failures=0
import {fps,drone} from './render.mjs'
let mode='range',zoom=1,held=false,slot=0,swapAt=0,empty=0,cache='',yaw=0,pitch=0,orient=null,bot,parts=[],streak=0,expiry=0,lootAt=0,lastFrame=0,raf,drag=null,locked=0,tilt=0,evade=0
const images=guns.map((_,i)=>{let a=new Image();a.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(weapon(i));return a})
const names=()=>({arm:T('Tay','Arm'),leg:T('Chân','Leg'),head:'HEADSHOT',body:T('Thân','Torso'),ammo:T('Đạn +24','Ammo +24'),heal:T('Máu +35','Health +35'),gun:T('Nhặt súng','Pick up'),ion:T('Đạn ion ×10','Ion ×10'),mod:T('Nâng cấp','Upgrade')})
function home(){
 document.documentElement.lang=en?'en':'vi'
 $('lang').textContent=en?'EN / VI':'VI / EN'
 $('title').innerHTML=T('BẮN <em>ÁNH SÁNG</em>','PHOTON <em>DUEL</em>')
 $('art').innerHTML=weapon(sel)
 $('name').textContent='0'+(sel+1)+'  /  '+guns[sel][0]
 let [,n,d,l,b]=guns[sel]
 $('stats').textContent=T(n+' viên  •  Tay chân '+l+'  •  Thân '+b+'  •  Đầu 100',n+' rounds  •  Limbs '+l+'  •  Torso '+b+'  •  Head 100')
 for(let [id,v,e] of [['drone','◈   Drone tấn công','◈   Drone assault'],['solo','◎   Tập bắn ngay','◎   Shooting range'],['create','＋ Tạo phòng','＋ Host duel'],['join','Vào phòng →','Join duel →'],['guide','Cách chơi','How to play'],['note','Đấu 1v1 cần camera. Chỉ chơi ở nơi trống, với người đồng ý tham gia.','1v1 requires a camera. Play in a clear space with a consenting partner.'],['reload','Nạp đạn','Reload'],['fire','BẮN','FIRE']])$(id).textContent=T(v,e)
}
home()
$('lang').onclick=()=>{en=!en;localStorage.duelLang=en?'en':'vi';home()}
$('prev').onclick=()=>{sel=(sel+2)%3;home()}
$('next').onclick=()=>{sel=(sel+1)%3;home()}
function modal(html){$('panel').hidden=false;box.innerHTML=html+'<button id="back">'+T('Quay lại','Back')+'</button>';$('back').onclick=stop}
function sound(f){try{ac??=new AudioContext();ac.resume();let q=ac.createOscillator(),v=ac.createGain();q.connect(v).connect(ac.destination);q.frequency.value=f;q.frequency.exponentialRampToValueAtTime(65,ac.currentTime+.15);v.gain.value=.11;v.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.18);q.start();q.stop(ac.currentTime+.2)}catch{}}
function stop(){window.removeEventListener('devicemotion',track);fireDrag=null;cancelAnimationFrame(raf);held=false;window.removeEventListener('deviceorientation',motion);video.style.transform='';epoch++;active=false;clearInterval(loop);stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;model?.close();model=null;pose=null;$('game').hidden=$('panel').hidden=true;$('home').hidden=false;busy=false;code='';rev=-1;start=0;offset=0;failures=0;msg=fx=hurt=0;$('bang').textContent=''}
$('exit').onclick=stop
function tell(s){$('bang').textContent=s;msg=Date.now()+740}
function end(){let win=!!me.hp;stop();modal('<h2>'+T(win?'CHIẾN THẮNG':'THUA TRẬN',win?'VICTORY':'DEFEAT')+'</h2><p>'+me.hp+' HP  /  '+other.hp+' HP</p>')}
const now=()=>Date.now()+offset
async function request(a,z){
 let id=epoch
 try{
 let res=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({a,z,key,code}),signal:AbortSignal.timeout(6000)})
 let s=await res.json()
 if(id!==epoch)return
 if(s.error){if(s.error==='busy')return tell(T('Thử lại','Retry'));stop();modal(T('Phòng đầy, sai mã hoặc hết hạn.','Room full, invalid or expired.'));return}
 failures=0
 if(s.rev<rev)return
 if(me&&me.hp>s.me.hp){hurt=Date.now();sound(160)}
 if(other&&other.hp>s.other.hp)tell(names()[s.other.hit]+' −'+s.other.loss)
 rev=s.rev;me=s.me;other=s.other;code=s.code
 if(!start&&s.start){$('panel').hidden=true;offset=s.now-Date.now()}
 start=s.start
 if(!me.hp||!other.hp)end()
 }catch{if(id!==epoch)return;if(!code||++failures>6){stop();modal(T('Mất kết nối. Hãy thử lại.','Connection lost. Please retry.'))}else tell(T('Đang kết nối…','Reconnecting…'))}
}
async function duel(join){
 let id=++epoch
 mode="duel";online=true;me=player();other=player();key=crypto.randomUUID();sound(420)
 modal(T('Đang mở camera và tải AI…','Opening camera and loading AI…'))
 try{
 let st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:720}},audio:false})
 if(epoch!==id){st.getTracks().forEach(t=>t.stop());return}
 stream=st;video.srcObject=stream;await video.play()
 const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304'
 const {FilesetResolver,PoseLandmarker}=await import(base+'/vision_bundle.mjs')
 let m=await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(base+'/wasm'),{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'},runningMode:'VIDEO',numPoses:2})
 if(epoch!==id){m.close();return}
 model=m;await request(join?'join':'new')
 if(epoch!==id||!code)return
 if(!start)modal('<h2>'+T('Mã phòng','Room code')+'</h2><strong>'+code+'</strong><p>'+T('Đợi bạn nhập mã trên máy thứ hai…','Waiting for the second device…')+'</p>')
 begin()
 let pending=false;loop=setInterval(async()=>{if(!pending){pending=true;await request('poll');pending=false}},420)
 }catch{if(epoch===id){stop();modal(T('Không mở được camera hoặc mô hình AI. Cho phép camera, kiểm tra mạng và mở bằng Safari hoặc Chrome.','Camera or AI unavailable. Allow camera access, check your network and open in Safari or Chrome.'))}}
}
$('join').onclick=()=>{modal('<input inputmode="numeric" maxlength="6" placeholder="000000"><button class="primary" id="go">'+T('Vào phòng','Join room')+'</button>');$('go').onclick=()=>{code=box.querySelector('input').value.trim();if(/^\d{6}$/.test(code))duel(true);else box.querySelector('input').style.borderColor='coral'}}
$('create').onclick=()=>duel(false)
$('guide').onclick=()=>modal('<h2>'+T('Điều khiển','Controls')+'</h2><p>'+T('Xoay ngang máy. Chạm bia để tập bắn. Săn drone trong 90 giây bằng cách xoay máy hoặc kéo cảnh. Drone đỏ sắp bắn, nghiêng máy hoặc chạm NÉ. Đứng tại chỗ, tránh cầu thang và xe cộ.','Turn sideways. Tap targets to practice. In the 90s drone hunt, rotate or drag to aim. Tilt or tap DODGE when a drone turns red. Stay still away from stairs and traffic.')+'</p><p>'+T('Giữ BẮN với VOLT 24. Chạm ô súng để chuyển, bấm NẠP để nạp đạn. Chạm thùng sáng hoặc ngắm vào thùng 1 giây. Thùng súng thay khẩu đang cầm. Trong 1v1, dùng nút nhặt ở góc trái.','Hold FIRE with VOLT 24. Tap a weapon slot to switch, tap LOAD to reload. Tap a crate or aim at it for one second. A new gun replaces the active one. In a duel use the pickup button.')+'</p><p>'+T('Đấu 1v1 bằng mã 6 số. Chỉ để một bạn chơi trong hình. AI ước lượng vùng trúng, không xác minh danh tính. Trúng đầu mất 100 máu.','Join a duel with six digits. Keep only your partner in view. AI estimates hit zones without identifying people. Headshots deal 100.')+'</p>')
const icon=path=>'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
const fireIcon=icon('M5 22L17 10L22 15L10 27ZM19 8Q23 3 29 3Q29 9 24 13ZM4 25L7 28M3 16L11 8M16 29L24 21')
const reloadIcon=icon('M26 12A11 11 0 1 0 26 21M26 4V12H18M14 13L16 10L18 13V21H14Z')
const scope=icon('M16 2V10M16 22V30M2 16H10M22 16H30M27 16A11 11 0 1 1 5 16A11 11 0 1 1 27 16M15 16H17')
import {wrap as angle,direction,gyroStep,dragStep,target} from './aim.mjs'
let lastGyro=0,lastPose=0,lastTurn=0,fireDrag=null,control='touch',lastTouch=0
function shift(delta){
 yaw=angle(yaw+delta.yaw)
 pitch=Math.max(-60,Math.min(60,pitch+delta.pitch))
}
function track(e){
 if(!active||mode!=='drone')return
 const t=performance.now(),dt=(t-lastGyro)/1000
 lastGyro=t
 if(t-lastPose<550||!lastPose&&Date.now()-start<700)return
 const step=gyroStep(e.rotationRate,window.orientation??screen.orientation?.angle??90,dt)
 if(!step||Math.hypot(step.yaw,step.pitch)<.018)return
 orient=null;control='gyro';lastTurn=t
 if(!drag&&t-lastTouch>160)shift(step)
}
function motion(e){
 if(!active||mode!=='drone')return
 const d=direction(e)
 if(!d)return
 const t=performance.now()
 if(orient){
 const delta={yaw:angle(d.heading-orient.heading),pitch:d.el-orient.el}
 const size=Math.hypot(delta.yaw,delta.pitch)
 if(size>.001&&size<50){
 lastPose=lastTurn=t;control='gyro'
 if(!drag&&t-lastTouch>160)shift(delta)
 }
 if(Math.abs(d.roll-tilt)>.36&&bot?.attack-Date.now()<1500){dodge();tilt=d.roll}
 }else tilt=d.roll
 orient=d
}
function pan(dx,dy){
 lastTouch=performance.now()
 shift(dragStep(dx,dy,w,zoom))
}
$('notice').onclick=()=>{
 if(mode!=='drone'||!bot)return
 const t=Date.now()
 yaw=angle(bot.a+Math.sin(t/750)*2.4)
 pitch=bot.b-Math.cos(t/610)*1.45
 orient=null;lastTouch=performance.now();lootAt=0
 tell(T('ĐÃ ĐẶT LẠI TÂM','RECENTERED'))
}
function dodge(){if(Date.now()>=evade){evade=Date.now()+3000;tell(T('NÉ','DODGE'));sound(320)}}
$('drone').onclick=()=>modal('<h2>'+T('Drone tấn công','Drone assault')+'</h2><p>'+T('90 giây • Đứng tại chỗ. Xoay máy hoặc kéo để ngắm. Bấm Về tâm nếu mất dấu drone.','90 seconds • Stay still. Rotate or drag to aim. Tap Recenter if you lose sight of the drone.')+'</p><button class=primary id=ar>'+T('Mở camera AR','Use AR camera')+'</button><button id=sim>'+T('Chơi không camera','Play without camera')+'</button>')
box.addEventListener('click',async e=>{
 if(e.target.id==='sim')solo('drone')
 if(e.target.id!=='ar')return
 let id=++epoch
 modal(T('Đang mở camera…','Opening camera…'))
 try{
 const ask=async api=>{try{return !api?.requestPermission||await api.requestPermission()==='granted'}catch{return false}}
 const [ok,moving]=await Promise.all([ask(window.DeviceOrientationEvent),ask(window.DeviceMotionEvent)])
 if(id!==epoch)return
 if(ok)window.addEventListener('deviceorientation',motion)
 if(moving)window.addEventListener('devicemotion',track)
 let st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
 if(id!==epoch){st.getTracks().forEach(t=>t.stop());return}
 stream=st;video.srcObject=st;await video.play()
 if(id===epoch)solo('drone')
 }catch{if(id===epoch){stop();modal('<p>'+T('Camera chưa sẵn sàng.','Camera unavailable.')+'</p><button id=sim>'+T('Chơi không camera','Play without camera')+'</button>')}}
})
$('solo').onclick=()=>solo('range')
function solo(type){
 mode=type;online=false;me=player();me.g=sel;me.n=guns[sel][1];if(sel===1)me.spare={g:0,n:12}
 other=player();start=Date.now();sound(420);begin()
}
function begin(){
 lastPose=lastGyro=lastTouch=lastTurn=0;control='touch';fireDrag=null
 $('notice').disabled=mode!=='drone'

 score=streak=slot=yaw=pitch=swapAt=empty=lootAt=evade=locked=0;cache='';orient=drag=null;parts=[];active=true;zoom=1
 $('home').hidden=$('panel').hidden=true;$('game').hidden=false
 $('fire').innerHTML=fireIcon+T('BẮN','FIRE')
 $('exit').ariaLabel=T('Thoát','Exit');$('full').ariaLabel=T('Toàn màn hình','Full screen')
 $('dodge').hidden=mode!=='drone'
 setZoom(1);resize();expiry=Date.now()+90000;if(mode==="drone")spawn(true);lastFrame=Date.now();frame()
}
function resize(){w=innerWidth;h=innerHeight;let k=Math.min(devicePixelRatio,2);cv.width=w*k;cv.height=h*k;ctx.setTransform(k,0,0,k,0,0);ax=w/2;ay=h/2}
window.onresize=resize
function setZoom(v){zoom=v;$('zoom').innerHTML=scope+v+'×';$('zoom').classList.toggle('on',v>1);video.style.transform='scale('+v+')';seen=0}
$('zoom').onclick=()=>setZoom(zoom===1?2:1)
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();await screen.orientation?.lock?.('landscape').catch(()=>{})}}catch{tell(T('Dùng chế độ ngang','Use landscape mode'))}}
$('dodge').onclick=dodge
function release(){held=false;drag=null}
window.addEventListener('blur',release)
document.addEventListener('visibilitychange',()=>{if(document.hidden)release()})
$('fire').onpointerdown=e=>{e.preventDefault();$('fire').setPointerCapture(e.pointerId);fireDrag={x:e.clientX,y:e.clientY};held=true;action('fire')}
$('fire').onpointermove=e=>{
 if(held&&mode==='drone'&&fireDrag){
 pan(e.clientX-fireDrag.x,e.clientY-fireDrag.y)
 fireDrag={x:e.clientX,y:e.clientY}
 }}
for(let n of ['pointerup','pointercancel','lostpointercapture'])$('fire').addEventListener(n,()=>held=false)
$('reload').onclick=()=>action('load')
for(let i of [0,1]){
 let b=$('slot'+i),x=0
 b.onpointerdown=e=>{x=e.clientX;b.setPointerCapture(e.pointerId)}
 b.onpointerup=e=>{if(i!==slot||Math.abs(e.clientX-x)>28)action('swap')}
 b.onclick=e=>{if(e.detail===0&&i!==slot)action('swap')}
}
let drop='gun',crate=null
$('loot').onclick=()=>action('loot',drop)
cv.onpointerdown=e=>{
 if(crate&&Math.hypot(e.clientX-crate.x,e.clientY-crate.y)<36&&now()>=me.d){action('loot',drop);return}
 cv.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY}
 if(mode==='range'){ax=e.clientX;ay=e.clientY}
}
cv.onpointermove=e=>{
 if(!drag)return
 if(mode==='drone'){
 pan(e.clientX-drag.x,e.clientY-drag.y)
 }else if(mode==='range'){ax=e.clientX;ay=e.clientY}
 drag.x=e.clientX;drag.y=e.clientY
}
cv.onpointerup=e=>{if(mode!=='drone'&&drag&&e.clientY-drag.oy>h*.28&&Math.abs(e.clientX-drag.ox)<40)action('load');else if(drag&&mode==='range')action('fire');drag=null}
cv.onpointercancel=()=>drag=null
async function action(a,z){
 if(!active||busy||!start||now()<start||now()<me.r||Date.now()<locked)return
 if(a==='fire'){
 if(!me.n)return tell(me.res?T('Nạp đạn','Reload'):T('Nhặt đạn','Get ammo'))
 if(now()<me.t)return
 z=mode==='drone'?(bot.hit?'body':'miss'):zone();fx=Date.now();sound(900-me.g*200)
 }else if(a==='swap'){swapAt=Date.now();locked=swapAt+330;held=false;sound(310)}
 else if(a==='loot'&&now()<me.d)return
 else sound(560)
 let prev=me.g
 if(online){busy=true;await request(a,z);busy=false;if(!active)return}
 else if(act(me,other,a,z,now())&&a==='fire'){
 if(z==='miss')streak=0
 else if(mode==='drone'){
 streak++;let mult=streak>=10?5:streak>=6?3:streak>=3?2:1
 tell('−'+other.loss+'   ×'+mult)
 if(!other.hp){score+=100*mult;explode(bot.x,bot.y);spawn(false)}
 }else{tell(names()[z]+' −'+other.loss);if(!other.hp){score++;other=player()}}
 }
 if(a==='swap'&&me.g!==prev)slot=1-slot
 if(a==='loot'){lootAt=0;tell(z==='gun'?guns[me.g][0]:names()[z]);if(z==='gun')swapAt=Date.now()}
 if(me.n===0&&!empty)empty=Date.now()
}
function dist(x,y,a,b){let u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(y-a[1])*v)/(u*u+v*v||1)));return Math.hypot(x-a[0]-u*t,y-a[1]-v*t)}
function zone(){
 if(!pose||online&&performance.now()-seen>500)return 'miss'
 let {head,r,lines}=pose
 if(head&&Math.hypot(ax-head[0],ay-head[1])<=r)return 'head'
 for(let [a,b,d,z] of lines)if(dist(ax,ay,a,b)<=d)return z
 return 'miss'
}
function detect(){
 if(video.readyState<2||performance.now()-seen<85)return
 seen=performance.now()
 let all=model.detectForVideo(video,seen).landmarks;pose=null
 if(all.length!==1)return
 let k=zoom*Math.max(w/video.videoWidth,h/video.videoHeight),W=k*video.videoWidth,H=k*video.videoHeight
 let p=all[0].map(a=>a.visibility>.55?[a.x*W+(w-W)/2,a.y*H+(h-H)/2]:null)
 if(!p[11]||!p[12])return
 let mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],s=Math.max(16,Math.hypot(p[11][0]-p[12][0],p[11][1]-p[12][1])),shoulder=mid(p[11],p[12])
 let lines=[]
 for(let i of [11,12,13,14,23,24,25,26])if(p[i]&&p[i+2])lines.push([p[i],p[i+2],s*(i<20?.14:.19),i<20?'arm':'leg'])
 if(p[23]&&p[24])lines.push([mid(shoulder,mid(shoulder,mid(p[23],p[24]))),mid(p[23],p[24]),s*.42,'body'])
 else lines.push([shoulder,[shoulder[0],shoulder[1]+s*.45],s*.34,'body'])
 pose={head:p[0],r:s*.26,lines}
}
function line(a,b,d,c){ctx.lineCap='round';ctx.lineWidth=d;ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()}
function ring(x,y,r,c,d=2){ctx.lineWidth=d;ctx.strokeStyle=c;ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,7);ctx.stroke()}
function range(){
 let bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#061425');bg.addColorStop(.55,'#183655');bg.addColorStop(1,'#040913');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
 for(let i=-12;i<=12;i++){line([w/2+i*25,h*.62],[w/2+i*115,h],1,'#326892');line([w/2+i*85,0],[w/2+i*85,h*.62],1,'#29506a')}
 for(let i=0;i<11;i++)line([0,h*(.62+i*i*.004)],[w,h*(.62+i*i*.004)],1,'#21537b')
 let s=Math.min(h*.092,w*.15)*zoom,x=w/2+Math.sin(Date.now()/1350)*w*.095*zoom,y=h*.46
 let pt=(a,b)=>[x+s*a,y+s*b],lines=[]
 for(let j of [-1,1]){
 lines.push([pt(.57*j,-.82),pt(1.05*j,.04),s*.155,'arm'],[pt(1.05*j,.04),pt(1.3*j,.76),s*.14,'arm'],[pt(.26*j,.6),pt(.45*j,1.62),s*.22,'leg'],[pt(.45*j,1.62),pt(.61*j,2.52),s*.16,'leg'])
 }
 lines.push([pt(0,-.55),pt(0,.38),s*.51,'body'])
 pose={head:pt(0,-1.65),r:s*.43,lines}
 for(let [a,b,r,z] of [...lines,[pose.head,pose.head,pose.r,'head']]){
 let c=z==='head'?'#ff7e56':z==='body'?'#57e8ff':'#8facd6'
 if(z==='head'){
 for(const [ratio,col] of [[1.08,'#06101e'],[1,c],[.85,'#173248'],[.62,'#071123']]){
 ctx.beginPath();ctx.arc(a[0],a[1],r*ratio,0,7);ctx.fillStyle=col;ctx.fill()
 }
 continue
 }
 line(a,b,r*2+5,'#06101e');line(a,b,r*2,c);line(a,b,r*1.62,'#13304c');line(a,b,r*.92,'#264565')
 }
 line(pt(-.26,-1.65),pt(.26,-1.65),s*.12,'#ff8050')
 ring(x,y,s*.27,'#56f6ff',3);ring(x,y,s*.12,'white')
}
function spawn(first){
 const life=score>=800?65:40
 other=player();other.hp=life
 bot={...target(yaw,pitch,zoom,first),visible:false,life,attack:Date.now()+5200,hit:false}
}
function explode(x,y){
 for(let i=0;i<32;i++)parts.push({x,y,v:Math.random()*6-3,u:Math.random()*6-3,b:Date.now()})
 sound(170)
}
function finish(){
 const best=Math.max(score,Number(localStorage.droneBest)||0);localStorage.droneBest=best;stop()
 modal('<h2>'+T('Kết thúc','Round over')+'</h2><strong>'+score+'</strong><p>'+T('Kỷ lục trên máy','Device best')+' • '+best+'</p><button id="sim" class="primary">'+T('Chơi lại không camera','Replay without camera')+'</button>')
}
function drones(t){
 if(!video.srcObject){
 let bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#071631');bg.addColorStop(.63,'#637ba1');bg.addColorStop(.76,'#ffb474');bg.addColorStop(1,'#121d35');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
 let sun=w*.7-angle(yaw)*w/90
 ctx.fillStyle='#ffdb9f';ctx.beginPath();ctx.arc(sun,h*.65,h*.10,0,7);ctx.fill()
 for(let layer=0;layer<2;layer++){
 let step=layer?56:32,off=yaw*w/90
 for(let i=Math.floor(off/step)-1;i<(w+off)/step+1;i++){
 let x=i*step-off,y=h*(.72+layer*.1+Math.sin(i*11.36+layer)*.13)
 ctx.fillStyle=layer?'#0b192c':'#293958';ctx.fillRect(x,y,step-1,h)
 ctx.fillStyle=layer?'#edbe7a88':'#bad7ff70'
 for(let j=0;j<4;j++)for(let l=0;l<6;l++)if((i*j+l)%3)ctx.fillRect(x+4+j*step/5,y+7+l*10,4,3)
 }}
 }
 let scale=Math.min(h/480,w/850)*zoom
 let x=bot.x=w/2+angle(bot.a-yaw+Math.sin(t/750)*2.4)*w/90*zoom,y=bot.y=h/2+(pitch-bot.b+Math.cos(t/610)*1.45)*w/90*zoom
 bot.hit=Math.hypot((x-ax)/(54*scale),(y-ay)/(28*scale))<=1
 const outside=x<w*.2||x>w*.77||y<h*.24||y>h*.69
 if(!outside&&!bot.visible){bot.visible=true;bot.attack=t+5200}
 if(outside)bot.attack=Math.max(bot.attack,t+1800)
 let left=bot.attack-t
 if(left<=0){
 if(evade-t<1900){me.hp=Math.max(0,me.hp-12);hurt=t;sound(150)}
 bot.attack=t+4700
 }
 if(outside){
 let a=Math.atan2(y-ay,x-ax)
 ctx.save();ctx.translate(ax+Math.cos(a)*w*.29,ay+Math.sin(a)*h*.24);ctx.rotate(a);ctx.fillStyle='#ffd564';ctx.beginPath();ctx.moveTo(13,0);ctx.lineTo(-8,-9);ctx.lineTo(-4,0);ctx.lineTo(-8,9);ctx.fill();ctx.restore()
 }
 drone(ctx,x,y,scale,t,left<1350)
 if(left>0&&left<1350)ring(ax,ay,24+left*.045,'#ff5b37',3)
 if(other.hp<bot.life){line([x-28,y-43*scale],[x+28,y-43*scale],5,'#061325');line([x-28,y-43*scale],[x-28+56*other.hp/bot.life,y-43*scale],4,'#63f9ff')}
 for(let p of parts){let k=(t-p.b)/16;ctx.fillStyle=k%2<1?'#fff7bd':'#ff9037';ctx.fillRect(p.x+k*p.v,p.y+k*p.u+k*k*.04,5,4)}
 parts=parts.filter(p=>t-p.b<560)
 $('dodge').disabled=t<evade;$('dodge').textContent=t<evade?Math.ceil((evade-t)/1000)+'s':T('NÉ','DODGE')
 $('hint').textContent=left<1350?T('⚠ NÉ NGAY','⚠ DODGE NOW'):outside?T('Kéo cảnh theo hướng ngược mũi tên','Drag opposite the arrow'):control==='touch'||performance.now()-lastTurn>3500?T('Kéo màn hình để ngắm','Drag to aim'):T('Xoay máy để ngắm','Rotate to aim')
}
function supplies(t){
 let choices=['gun','mod','ammo','ion','heal']
 let k=Math.max(0,Math.floor((t-start)/6200))
 let z=me.n+me.res<8?'ammo':choices[k%choices.length]
 if(z==='heal'&&me.hp===100||z==='mod'&&me.l>=3)z='ammo'
 if(drop!==z)lootAt=0
 drop=z
 let label=names()[drop]
 if(drop==='gun')label=guns[3-me.g-me.spare.g][0]
 $('loot').disabled=t<me.d||t<me.r||!start||t<start
 $('loot').textContent=t<me.d?'◷ '+Math.ceil((me.d-t)/1000)+'s':'↓ '+label
 crate=null
 if(online||t<me.d)return
 let x=mode==='range'?w*.28:w/2+angle([17,-16,0,19,-20][k%5]-yaw)*w/90*zoom
 let y=mode==='range'?h*.61:h/2+(pitch+6)*w/90*zoom
 crate={x,y}
 if(Math.hypot(x-ax,y-ay)<34){
 if(!lootAt)lootAt=t
 ring(x,y,28,'#fbd155',3)
 if(t-lootAt>=1000)action('loot',drop)
 }else lootAt=0
 ctx.save();ctx.translate(x,y);ctx.shadowColor='#ffba34';ctx.shadowBlur=14
 ctx.fillStyle='#382914';ctx.fillRect(-20,-13,40,26);ctx.shadowBlur=0;ctx.strokeStyle='#f5c657';ctx.lineWidth=2;ctx.strokeRect(-20,-13,40,26)
 ctx.fillStyle='#ffd453';ctx.fillRect(-19,-6,38,3);ctx.fillRect(-3,-12,6,24)
 ctx.textAlign='center';ctx.font='bold 12px Arial';ctx.strokeStyle='black';ctx.lineWidth=3;ctx.strokeText(label,0,-20);ctx.fillText(label,0,-20);ctx.restore()
}
function hud(t){
 let key=[me.hp,other.hp,me.n,me.g,me.spare.g,me.spare.n,me.res,me.l,me.b,slot,score,me.r>t].join(',')
 if(key!==cache){
 cache=key
 let bar=(n,p)=>n+' · '+p.hp+' HP<i><span style="width:'+p.hp+'%"></span></i>'
 $('you').innerHTML=bar(T('Bạn','You'),me)
 $('foe').innerHTML=mode==='drone'?T('Điểm','Score')+'  '+score:bar(online?T('Đối thủ','Rival'):T('Bia','Bot'),other)
 for(let i of [0,1]){
 let b=$('slot'+i),p=i===slot?me:me.spare
 b.className=i===slot?'selected':''
 b.innerHTML='<span>'+guns[p.g][0]+'</span>'+weapon(p.g).replaceAll('id="','id="s'+i).replaceAll('url(#','url(#s'+i)+'<strong>'+p.n+'</strong><small>/ '+me.res+'</small>'
 }
 $('info').textContent=(me.g===1?'AUTO':T('ĐƠN','SINGLE'))+'   •   LV '+(me.l+1)+'   •   ION '+me.b
 $('reload').disabled=t<me.r||!me.res||me.n===guns[me.g][1]
 $('reload').innerHTML=reloadIcon+(t<me.r?'…':T('NẠP','LOAD'))
 }
 $('notice').textContent=online?(t<start?Math.ceil((start-t)/1000):code+' • '+(pose?T('Đã ngắm','Locked'):T('Tìm đối thủ','Find rival'))):mode==='range'?T('TẬP BẮN','RANGE')+'  •  '+score+' KO':'⦿ '+T('Về tâm','Recenter')+' · '+Math.max(0,Math.ceil((expiry-Date.now())/1000))+'s'
 if(mode!=='drone')$('hint').textContent=t-start<4500?T('Giữ BẮN với VOLT 24 • Chạm ô súng để đổi','Hold FIRE with VOLT 24 • Tap a slot to swap'):''
}
function frame(){
 if(!active)return
 let d=Date.now(),t=now()
 if(mode==='drone'&&(d>=expiry||!me.hp))return finish()
 ctx.clearRect(0,0,w,h)
 if(mode!=='range'){ax=w/2;ay=h/2}
 if(online){try{detect()}catch{stop();modal(T('AI bị gián đoạn. Hãy mở lại phòng.','AI stopped. Reopen the room.'));return}}
 else if(mode==='drone')drones(d)
 else range()
 supplies(t)
 if(held&&me.g===1&&me.n&&t>=me.t)action('fire')
 if(me.n)empty=0
 else if(empty&&me.res&&d-empty>1000)action('load')
 const f=Math.min(1,Math.max(0,1-(d-fx)/150)),load=Math.max(0,(me.r-t)/950),sw=Math.max(0,1-(d-swapAt)/350)
 let origin=[w*.55,h*.67]
 if(zoom===1||load)origin=fps(ctx,w,h,me.g,f,Math.sin(load*Math.PI),sw,d)
 else ring(w/2,h/2,h*.38,'#081421cc',7)
 if(f){ctx.shadowColor='#62faff';ctx.shadowBlur=16;line(origin,[ax,ay],8*f,'#42f7ff');line(origin,[ax,ay],3*f,'white');ring(ax,ay,32*(1-f),'white');ctx.shadowBlur=0}
 let c=(mode==='drone'?bot.hit:zone()!=='miss')?'#70ffaf':'#fff'
 ring(ax,ay,13,'#00111a99',4);ring(ax,ay,13,c);ring(ax,ay,2,c)
 for(let i=0;i<4;i++){let a=Math.cos(i*1.571),b=Math.sin(i*1.571);line([ax+a*8,ay+b*8],[ax+a*20,ay+b*20],2,c)}
 if(load){ctx.beginPath();ctx.arc(ax,ay,27,-Math.PI/2,Math.PI*(1.5-2*load));ctx.strokeStyle='#ffcb44';ctx.lineWidth=4;ctx.stroke()}
 if(d-hurt<250){ctx.lineWidth=22;ctx.strokeStyle='coral';ctx.strokeRect(0,0,w,h)}
 if(d>msg)$('bang').textContent=''
 hud(t);raf=requestAnimationFrame(frame)
}
