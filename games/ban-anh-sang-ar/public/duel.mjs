import {act,player,guns} from './rules.mjs'
import {weapon} from './gun.mjs'
const $=id=>document.getElementById(id),video=document.querySelector('video'),cv=document.querySelector('canvas'),ctx=cv.getContext('2d'),box=document.querySelector('article')
let en=localStorage.duelLang==='en',T=(v,e)=>en?e:v,sel=0,online=false,active=false,me,other,code='',key,rev=-1,start=0,offset=0,pose=null,seen=0,model,stream,loop,busy=false,fx=0,hurt=0,msg=0,w,h,ax,ay,score=0,ac,epoch=0,failures=0
const images=guns.map((_,i)=>{let a=new Image();a.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(weapon(i));return a})
const names=()=>({arm:T('Tay','Arm'),leg:T('Chân','Leg'),head:'HEADSHOT',body:T('Thân','Torso'),ammo:T('Đạn +24','Ammo +24'),gun:T('Đổi súng','Swap gun'),ion:T('Đạn ion ×10','Ion ×10'),mod:T('Nâng cấp','Upgrade')})
function home(){
 document.documentElement.lang=en?'en':'vi'
 $('lang').textContent=en?'EN / VI':'VI / EN'
 $('title').innerHTML=T('BẮN <em>ÁNH SÁNG</em>','PHOTON <em>DUEL</em>')
 $('art').innerHTML=weapon(sel)
 $('name').textContent='0'+(sel+1)+'  /  '+guns[sel][0]
 let [,n,d,l,b]=guns[sel]
 $('stats').textContent=T(n+' viên  •  Tay chân '+l+'  •  Thân '+b+'  •  Đầu 100',n+' rounds  •  Limbs '+l+'  •  Torso '+b+'  •  Head 100')
 for(let [id,v,e] of [['solo','◎   Tập bắn ngay','◎   Shooting range'],['create','＋ Tạo phòng','＋ Host duel'],['join','Vào phòng →','Join duel →'],['guide','Cách chơi','How to play'],['note','Đấu 1v1 cần camera. Chỉ chơi ở nơi trống, với người đồng ý tham gia.','1v1 requires a camera. Play in a clear space with a consenting partner.'],['reload','Nạp đạn','Reload'],['fire','BẮN','FIRE']])$(id).textContent=T(v,e)
}
home()
$('lang').onclick=()=>{en=!en;localStorage.duelLang=en?'en':'vi';home()}
$('prev').onclick=()=>{sel=(sel+2)%3;home()}
$('next').onclick=()=>{sel=(sel+1)%3;home()}
function modal(html){$('panel').hidden=false;box.innerHTML=html+'<button id="back">'+T('Quay lại','Back')+'</button>';$('back').onclick=stop}
$('guide').onclick=()=>modal('<h2>'+T('Luật đấu','Duel rules')+'</h2><p>'+T('Tập bắn bằng cách chạm mục tiêu hoặc kéo tâm ngắm. Khi đấu, tạo phòng rồi gửi mã 6 số cho bạn. Cả hai bắt đầu với NOVA 12. Đứng tại chỗ, hướng camera về bạn chơi và bấm BẮN. Tránh để người khác lọt vào hình.','Tap the target or drag to aim in practice. For duels, share the 6-digit room code. Both players start with NOVA 12. Stay still, point the camera at your partner and press FIRE. Keep other people out of view.')+'</p><p>'+T('Đầu mất 100 máu. Nút tiếp tế sáng lại sau 5,5 giây. Mỗi cấp tăng 15% sát thương thân và chi, tối đa 3 cấp. Đạn ion tăng thêm 40%. AI ước lượng vùng trúng trên máy, không xác minh danh tính.','Headshots deal 100. Supplies recharge in 5.5s. Each level adds 15% limb and torso damage, up to 3 levels. Ion rounds add 40%. On-device AI estimates hits and cannot identify players.')+'</p>')
function sound(f){try{ac??=new AudioContext();ac.resume();let q=ac.createOscillator(),v=ac.createGain();q.connect(v).connect(ac.destination);q.frequency.value=f;q.frequency.exponentialRampToValueAtTime(65,ac.currentTime+.15);v.gain.value=.11;v.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.18);q.start();q.stop(ac.currentTime+.2)}catch{}}
function stop(){epoch++;active=false;clearInterval(loop);stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;model?.close();model=null;pose=null;$('game').hidden=$('panel').hidden=true;$('home').hidden=false;busy=false;code='';rev=-1;start=0;offset=0;failures=0;msg=fx=hurt=0;$('bang').textContent=''}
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
 online=true;me=player();other=player();key=crypto.randomUUID();sound(420)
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
$('solo').onclick=()=>{online=false;me=player();me.g=sel;me.n=guns[sel][1];other=player();score=0;start=Date.now();sound(450);begin()}
function begin(){active=true;$('home').hidden=true;$('game').hidden=false;resize();frame()}
function resize(){w=innerWidth;h=innerHeight;let k=Math.min(devicePixelRatio,2);cv.width=w*k;cv.height=h*k;ctx.setTransform(k,0,0,k,0,0);ax=w/2;ay=h*.46}
window.onresize=resize
function aim(e){if(!online){ax=e.clientX;ay=e.clientY}}
cv.onpointermove=e=>{if(e.buttons)aim(e)}
cv.onpointerdown=e=>{if(!online){aim(e);action('fire')}}
$('fire').onpointerdown=e=>{e.preventDefault();action('fire')}
$('reload').onclick=()=>action('load')
let drop='ammo'
$('loot').onclick=()=>action('loot',drop)
async function action(a,z){
 if(!active||busy||!start||now()<start||now()<me.r)return
 if(a==='fire'){
 if(!me.n)return tell(me.res?T('Nạp đạn','Reload'):T('Nhặt đạn','Get ammo'))
 if(now()<me.t)return
 z=zone();fx=Date.now();sound(900-me.g*200)
 }else sound(560)
 if(online){busy=true;await request(a,z);busy=false}
 else if(act(me,other,a,z,now())&&a==='fire'&&z!=='miss'){
 tell(names()[z]+' −'+other.loss)
 if(!other.hp){score++;other=player()}
 }
 if(a==='loot')tell(names()[z])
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
 let k=Math.max(w/video.videoWidth,h/video.videoHeight),W=k*video.videoWidth,H=k*video.videoHeight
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
function ring(x,y,r,c,d=2){ctx.lineWidth=d;ctx.strokeStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.stroke()}
function range(){
 let bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#061425');bg.addColorStop(.55,'#183655');bg.addColorStop(1,'#040913');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
 for(let i=-12;i<=12;i++){line([w/2+i*25,h*.62],[w/2+i*115,h],1,'#326892');line([w/2+i*85,0],[w/2+i*85,h*.62],1,'#29506a')}
 for(let i=0;i<11;i++)line([0,h*(.62+i*i*.004)],[w,h*(.62+i*i*.004)],1,'#21537b')
 let s=Math.min(h*.075,w*.15),x=w/2+Math.sin(Date.now()/1350)*w*.095,y=h*.46
 let pt=(a,b)=>[x+s*a,y+s*b],lines=[]
 for(let j of [-1,1]){
 lines.push([pt(.57*j,-.82),pt(1.05*j,.04),s*.155,'arm'],[pt(1.05*j,.04),pt(1.3*j,.76),s*.14,'arm'],[pt(.26*j,.6),pt(.45*j,1.62),s*.22,'leg'],[pt(.45*j,1.62),pt(.61*j,2.52),s*.16,'leg'])
 }
 lines.push([pt(0,-.55),pt(0,.38),s*.51,'body'])
 pose={head:pt(0,-1.65),r:s*.43,lines}
 for(let [a,b,r,z] of [...lines,[pose.head,pose.head,pose.r,'head']]){
 let c=z==='head'?'#ff7e56':z==='body'?'#57e8ff':'#8facd6'
 line(a,b,r*2+5,'#06101e');line(a,b,r*2,c);line(a,b,r*1.62,'#13304c');line(a,b,r*.92,'#264565')
 }
 line(pt(-.26,-1.65),pt(.26,-1.65),s*.12,'#ff8050')
 ring(x,y,s*.27,'#56f6ff',3);ring(x,y,s*.12,'white')
}
function frame(){
 if(!active)return
 ctx.clearRect(0,0,w,h)
 if(online){try{detect()}catch{stop();modal(T('AI bị gián đoạn. Hãy mở lại phòng.','AI stopped. Reopen the room.'));return}}else range()
 let t=now(),f=Math.max(0,1-(Date.now()-fx)/180),c=zone()==='miss'?'#fff':'#68ffdb'
 if(online){ax=w/2;ay=h/2}
 let u=Math.min(w*.77,h*.47),x=w*.53,y=h*.69
 ctx.save();ctx.translate(x,y+f*9);ctx.rotate(.66+f*.07)
 let im=images[me.g];if(im.naturalWidth)ctx.drawImage(im,-u*(me.g?.02:.17),-u*.18,u,u*.415);ctx.restore()
 if(f){ctx.shadowColor='#60fbff';ctx.shadowBlur=18;line([x,y],[ax,ay],9*f,'#42f7ff');line([x,y],[ax,ay],3*f,'white');ring(ax,ay,32*(1-f),'white');ctx.shadowBlur=0}
 ring(ax,ay,16,'#00111a99',4);ring(ax,ay,16,c);ring(ax,ay,2,c)
 for(let i=0;i<4;i++){let a=Math.cos(i*1.571),b=Math.sin(i*1.571);line([ax+a*10,ay+b*10],[ax+a*23,ay+b*23],2,c)}
 if(Date.now()-hurt<250){ctx.lineWidth=22;ctx.strokeStyle='coral';ctx.strokeRect(0,0,w,h)}
 let bar=(n,p)=>n+' · '+p.hp+' HP<i style="width:'+p.hp+'%"></i>'
 $('you').innerHTML=bar(T('Bạn','You'),me);$('foe').innerHTML=bar(online?T('Đối thủ','Rival'):T('Bia','Bot'),other)
 $('notice').textContent=online?(t<start?Math.ceil((start-t)/1000):code+' • '+(pose?T('Đã bắt mục tiêu','Locked on'):T('Cần đúng 1 người trong hình','Keep one person in frame'))):T('Chạm bia để bắn','Tap target to fire')+'  •  '+score+' KO'
 if(Date.now()>msg)$('bang').textContent=''
 $('info').innerHTML=guns[me.g][0]+' • LV '+(me.l+1)+'<br>'+me.n+' / '+me.res+'  ·  ION '+me.b
 $('reload').disabled=t<me.r||!me.res||me.n===guns[me.g][1]
 $('reload').textContent=t<me.r?'…':T('Nạp đạn','Reload')
 drop=me.n+me.res<9?'ammo':['gun','mod','ion','ammo'][Math.max(0,Math.floor((t-start)/3200))%4]
 if(drop==='mod'&&me.l===3)drop='ion'
 $('loot').disabled=t<me.d
 $('loot').textContent=t<me.d?Math.ceil((me.d-t)/1000)+'s':'↓ '+names()[drop]
 requestAnimationFrame(frame)
}
