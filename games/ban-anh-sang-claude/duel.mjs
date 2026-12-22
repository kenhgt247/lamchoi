import {burst} from './cadence.mjs?v=c51'
import {requestSensor,cameraTurn} from './turn.mjs?v=120'
let samples=0,tracker=null
import {preview,resetRack,drawLoot,monster,corpse,incoming,impact} from './field.mjs?v=c52'
import {react,walker,floorPoint,supplySite,roof} from './terrain.mjs?v=c62'
let siteIndex=0
import {model as meshOf,equip} from './rig.mjs?v=162'
import {outfit,alike,colors,shirt} from './teams.mjs'
import {supported,record,present} from './highlight.mjs?v=c19'
let profile={coins:0,xp:0,kit:{},owned:{}},earn=0,xp=0,horde=false,recording=false,reel=null
let coop=null,coopTimer=0,coopOk=false,foes=[],foe=false,look=null,lookAt=0,size=2,team=null,target=-1,ground=null,pickup=null
try{Object.assign(profile,JSON.parse(localStorage.photon10||'{}'))}catch{}
// Welcome gift and a small daily reward so new players can try the armory soon.
function gifts(){
 const d=new Date().toISOString().slice(0,10),msg=[]
 if(!profile.welcome){profile.welcome=1;profile.coins+=150;msg.push(T('🎁 Quà chào mừng +150 🪙','🎁 Welcome gift +150 🪙'))}
 if(profile.login!==d){
  // Login streak: 20, 30, 40 … 100 coins; missing a day starts again from day 1.
  const first=!profile.login,yesterday=new Date(Date.now()-86400e3).toISOString().slice(0,10)
  profile.streak=profile.login===yesterday?(profile.streak||1)+1:1;profile.login=d
  if(!first){const c=Math.min(100,10+10*profile.streak);profile.coins+=c;msg.push(T('📅 Chuỗi ','📅 Streak ')+profile.streak+T(' ngày +',' days +')+c+' 🪙')}
 }
 if(msg.length){save();setTimeout(()=>{const n=document.createElement('div');n.className='giftnote';n.textContent=msg.join('  •  ');document.body.append(n);setTimeout(()=>n.remove(),4200)},600)}
}
function save(){try{localStorage.photon10=JSON.stringify(profile)}catch{tell(T('Không lưu được','Save failed'))}}
function award(c,x){
 earn+=c;xp+=x;profile.coins+=c;profile.xp+=x;save()
}
const level=()=>1+Math.floor(profile.xp/150)
// Armory: buy real guns with coins, pick main + backup gun, buy accessories (solo play).
const owned=()=>{profile.guns=(profile.guns||[0,1,2]).filter(g=>guns[g]);return profile.guns}
const has=g=>owned().includes(g)
function backup(main){let b=profile.backup;if(b===undefined||b===main||!has(b))b=owned().find(g=>g!==main);return b}
function shop(){
 const items=[
 ['mag',30,'Băng đạn +4','Mag +4'],['grip',40,'Tay cầm • Giảm giật','Grip • Recoil ↓'],
 ['scope',55,'Ống ngắm 3×','Scope 3×'],['fast',45,'Nạp đạn nhanh','Fast reload'],
 ['silencer',65,'Ống giảm thanh','Suppressor'],['laser',35,'Ống laser • Tia ngắm xanh','Laser sight']
 ]
 const k=profile.kit
 equip(k);resetRack()
 const up=(profile.up||={})[sel]||={},{cap,delay,limb,body}=gunStats(sel,up),auto=guns[sel][5]
 modal('<h2>'+T('KHO SÚNG','ARMORY')+'　·　LV '+level()+'　·　'+profile.coins+' 🪙</h2><div id=bench></div>'+
  '<div class=gunbar><button id=gprev>‹</button><b>'+guns[sel][0]+'</b><button id=gnext>›</button></div>'+
  '<small>'+T(cap+' viên • '+(auto?'Liên thanh':'Bắn từng phát')+' • Thân '+body+' • Tay chân '+limb,cap+' rounds • '+(auto?'Full auto':'Semi') +' • Torso '+body+' • Limbs '+limb)+'</small>'+
  '<div id=gunact></div>'+(has(sel)?'<h3>'+T('Nâng cấp súng này','Upgrade this gun')+'</h3><div id=upgrades></div>':'')+'<h3>'+T('Phụ kiện','Accessories')+'</h3><div id=shop></div>')
 const cv=$('bench'),t0=performance.now()
 let spin,drawn=false
 const turn=()=>{if(!cv.isConnected||$('panel').hidden||active)return
  if(!presentGun(cv,sel,.6*Math.sin((performance.now()-t0)/1900),'',60)&&!drawn){drawn=true;const pic=preview(sel,1.28,330,meshOf(sel,true));pic.style.cssText='width:100%;height:100%;object-fit:contain';cv.append(pic)}
  spin=requestAnimationFrame(turn)}
 turn()
 $('gprev').onclick=()=>{cancelAnimationFrame(spin);sel=(sel+guns.length-1)%guns.length;home();shop()}
 $('gnext').onclick=()=>{cancelAnimationFrame(spin);sel=(sel+1)%guns.length;home();shop()}
 const act=$('gunact'),btn=(label,on,cls='')=>{const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=()=>{on();save();cancelAnimationFrame(spin);home();shop()};act.append(b);return b}
 if(!has(sel)){
  const c=price[sel]||0,b=btn(T('Mua','Buy')+' · '+c+' 🪙',()=>{if(profile.coins<c)return;profile.coins-=c;profile.guns=[...owned(),sel]},'primary')
  b.disabled=profile.coins<c
  if(profile.coins<c)act.insertAdjacentHTML('beforeend','<small>'+T('Chơi Săn 360° để kiếm thêm xu','Play the 360° hunt to earn coins')+'</small>')
 }else{
  btn(T('✓ Súng chính','✓ Main gun'),()=>{},'owned').disabled=true
  const b=backup(sel)
  for(const g of owned())if(g!==sel)btn((g===b?'✓ ':'')+T('Súng phụ: ','Backup: ')+guns[g][0],()=>{profile.backup=g},g===b?'owned':'')
 }
 if(has(sel))for(const [id,vi,en] of UPGRADES){
  const lv=up[id]||0,c=upgradeCost(sel,lv),b=document.createElement('button')
  b.innerHTML=T(vi,en)+' <b>'+'★'.repeat(lv)+'☆'.repeat(5-lv)+'</b><br>'+(lv>=5?T('Tối đa','Max'):c+' 🪙')
  b.disabled=lv>=5||profile.coins<c
  b.onclick=()=>{if(lv>=5||profile.coins<c)return;profile.coins-=c;up[id]=lv+1;cancelAnimationFrame(spin);save();home();shop()}
  $('upgrades').append(b)
 }
 for(const [id,c,v,e] of items){
 const b=document.createElement('button'),on=k[id],got=profile.owned[id]
 b.className=on?'owned':''
 b.textContent=T(v,e)+' · '+(got?(on?'✓':T('Lắp','Equip')):c+' 🪙')
 b.disabled=!got&&profile.coins<c
 b.onclick=()=>{
 if(!got){if(profile.coins<c)return;profile.coins-=c;profile.owned[id]=true}
 k[id]=!on
 cancelAnimationFrame(spin);save();home();shop()
 }
 $('shop').append(b)
 }
}
function teamName(i){return T(colors[i][0],colors[i][1])}
function host(){
 modal('<h2>'+T('Tạo phòng','Host match')+'</h2>'+(coopOk?'<h3>🤝 '+T('Cùng săn drone','Co-op drone hunt')+'</h3><div class=row><button id=c2 class=primary>'+T('2 người','2 players')+'</button><button id=c3>3</button><button id=c4>4</button></div><p>'+T('Cả đội đánh chung từng đợt, boss có máu chung. Ai gục thì đồng đội hạ 3 drone để cứu. Chương ','Clear each wave together, bosses share one health bar. Teammates down 3 drones to revive you. Chapter ')+chapter+'</p><h3>⚔️ '+T('Đấu nhau','Versus')+'</h3>':'')+'<div class=row><button id=p2>1v1</button><button id=p4>2v2</button><button id=p6>3v3</button></div><p>'+T('Đấu đội cần áo trơn đúng màu. Chỉ để một đối thủ trong khung hình. Hệ thống ước lượng theo màu áo, ánh sáng có thể gây nhầm.','Teams require solid shirts. Keep one player in frame. Lighting affects shirt detection.')+'</p><p>A · '+[0,2,4].map(teamName).join(' / ')+'<br>B · '+[1,3,5].map(teamName).join(' / ')+'</p><small>'+T('Vào lần lượt A, B. 2v2 dùng 4 màu đầu. 15 hoặc 20 điểm • 7 phút.','Join alternately A, B. 2v2 uses first two pairs. 15 or 20 kills • 7 min.')+'</small>')
 for(const n of [2,4,6])$('p'+n).onclick=()=>{size=n;duel(false)}
 if(coopOk)for(const n of [2,3,4])$('c'+n).onclick=()=>coopEnter('new',n)
}
import {makeWave,locate,selectTarget,threat,warningMs,dodgeStrike,resolveStrike,damage,drawShip} from './swarm.mjs?v=c52'
let strikeEffect=null
// Campaign chapters (unlock the next by clearing wave 10) and daily missions.
const CH=[
 {vi:'Thành phố đêm',en:'Night city',boss:'BOSS • ECLIPSE',bossEn:'BOSS • ECLIPSE'},
 {vi:'Khu cảng',en:'Harbour',boss:'BOSS • THỦY QUÁI',bossEn:'BOSS • KRAKEN'},
 {vi:'Nhà máy',en:'Factory',boss:'BOSS • LÒ RÈN',bossEn:'BOSS • FORGE'},
 {vi:'Trạm quỹ đạo',en:'Orbital station',boss:'BOSS • VỆ TINH',bossEn:'BOSS • SATELLITE'},
 {vi:'Lõi Eclipse',en:'Eclipse core',boss:'BOSS • TRÙM CUỐI',bossEn:'BOSS • OVERLORD'}]
let chapter=1
const unlocked=()=>Math.min(CH.length,profile.chapter||1)
const MISSIONS=[
 ['kills',25,'Hạ 25 drone','Destroy 25 drones',40],['head',12,'Bắn trúng lõi 12 lần','12 core hits',40],
 ['wave',5,'Vượt đợt 5 (chiến dịch)','Reach wave 5 (campaign)',50],['boss',1,'Hạ 1 boss','Defeat a boss',60],
 ['rounds',3,'Chơi 3 trận','Play 3 rounds',30],['acc',60,'Độ chính xác 60% trong 1 trận','60% accuracy in a round',50],
 ['streak',8,'Chuỗi hạ 8 liên tiếp','8-kill streak',50]]
function today(){
 const d=new Date().toISOString().slice(0,10)
 if(profile.daily?.day!==d){
  let seed=[...d].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7),pick=[]
  while(pick.length<3){seed=(seed*1103515245+12345)&0x7fffffff;const m=MISSIONS[seed%MISSIONS.length];if(!pick.includes(m[0]))pick.push(m[0])}
  profile.daily={day:d,list:pick.map(id=>({id,p:0,claimed:false}))};save()
 }
 return profile.daily
}
function progress(key,value,max=false){
 for(const m of today().list){if(m.id!==key)continue;m.p=max?Math.max(m.p,value):m.p+value}
 save()
}
function missions(){
 const d=today()
 modal('<h2>'+T('NHIỆM VỤ HÔM NAY','DAILY MISSIONS')+'</h2><div id=missions></div><small>'+T('Đổi nhiệm vụ mới mỗi ngày','New missions every day')+'</small>')
 for(const m of d.list){
  const [id,goal,vi,en,reward]=MISSIONS.find(x=>x[0]===m.id),done=m.p>=goal
  const row=document.createElement('div');row.className='mission'+(done?' done':'')
  row.innerHTML='<b>'+T(vi,en)+'</b><i><span style="width:'+Math.min(100,100*m.p/goal)+'%"></span></i><small>'+Math.min(m.p,goal)+' / '+goal+'</small>'
  const b=document.createElement('button');b.textContent=m.claimed?'✓':done?T('Nhận ','Claim ')+reward+' 🪙':reward+' 🪙';b.disabled=!done||m.claimed
  b.onclick=()=>{m.claimed=true;profile.coins+=reward;save();home();missions()}
  row.append(b);$('missions').append(row)
 }
}
let campaign=true,wave=1,fleet=[],attacker=null,intermission=0,victory=false
import * as feel from './feedback.mjs?v=c62'
import * as sway from './sway.mjs?v=c58'
let muted=localStorage.photonMuted==='1',stats,droneSide=0
function cue(name,g,pan){if(!muted)feel.play(ac,name,g,pan,!online&&profile.kit.silencer,!online&&profile.kit.fast)}
function confirmHit(target){
 stats.hits++
 if(target.hit==='head'||target.hit==='core')stats.head++
 if(!target.hp)stats.kills++
 feel.struck(Date.now(),ax,ay,target.loss,!target.hp,target.hit==='head'||target.hit==='core');vfx.ring(ax,ay,!target.hp);vfx.sparks(ax,ay,target.hit==='head'||target.hit==='core'?'#ffe27a':'#ffffff',target.hit==='head'||target.hit==='core'?14:7)
 if(!target.hp&&mode==='drone')cue(horde?'death':'blast',0,(target.delta||0)/60)
 else cue(target.hp?'hit':'kill')
}
import {act,player,guns,kind,price,UPGRADES,upgradeCost,stats as gunStats} from './rules.mjs?v=c52'
import {weapon} from './gun.mjs'
const $=id=>document.getElementById(id),video=document.querySelector('video'),cv=document.querySelector('canvas'),ctx=cv.getContext('2d'),box=document.querySelector('article')
let en=localStorage.duelLang==='en',T=(v,e)=>en?e:v,sel=0,online=false,active=false,me,other,code='',key,rev=-1,start=0,offset=0,pose=null,seen=0,model,stream,loop,busy=false,fx=0,hurt=0,msg=0,w,h,ax,ay,score=0,ac,epoch=0,failures=0
import {viewModel} from './rig.mjs?v=162'
import * as vfx from './fx.mjs?v=c58'
import * as music from './music.mjs?v=c1'
import {draw as realGun,ready as realReady,load as realLoad,showcase,present as presentGun,unpresent,onReady,aiming,resetPose} from './fpv.mjs?v=c65'
realLoad()
import {fps} from './render.mjs'
let mode='range',zoom=1,held=false,slot=0,swapAt=0,empty=0,cache='',yaw=0,pitch=0,orient=null,bot,parts=[],streak=0,expiry=0,lootAt=0,lastFrame=0,raf,drag=null,locked=0,tilt=0,evade=0
const images=guns.map((_,i)=>{let a=new Image();a.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(weapon(i));return a})
const names=()=>({arm:T('Tay','Arm'),leg:T('Chân','Leg'),head:'HEADSHOT',body:T('Thân','Torso'),ammo:T('Đạn +24','Ammo +24'),heal:T('Máu +35','Health +35'),gun:T('Nhặt súng','Pick up'),ion:T('Đạn ion ×10','Ion ×10'),mod:T('Nâng cấp','Upgrade')})
let demo=0
function openAudio(){
 try{
 ac??=new AudioContext({latencyHint:'interactive'})
 if(ac.state!=='running')ac.resume().catch(()=>{})
 return feel.prepare(ac)
 }catch{return Promise.resolve(false)}
}
document.addEventListener('pointerdown',openAudio,{once:true,capture:true})
function cancelDemo(){demo++;feel.stopSounds()}
$('armory').onclick=shop
$('daily').onclick=missions
$('ranking').onclick=()=>board('drone')
function home(){
 $('armory').textContent=T('Kho súng','Armory')+' · '+profile.coins+' 🪙'
 $('ranking').textContent=T('🏆 Xếp hạng','🏆 Ranking');$('ranking').hidden=!serverOn
 {const d=today(),ready=d.list.filter(m=>!m.claimed&&m.p>=MISSIONS.find(x=>x[0]===m.id)[1]).length,left=d.list.filter(m=>!m.claimed).length;$('daily').textContent=T('Nhiệm vụ ngày','Daily missions')+(ready?' · '+ready+' 🎁':' · '+left+'/3')}
 cancelDemo()
 document.documentElement.lang=en?'en':'vi'
 $('lang').textContent=en?'EN / VI':'VI / EN'
 $('title').innerHTML=T('BẮN <em>ÁNH SÁNG</em>','PHOTON <em>DUEL</em>')
 $('art').innerHTML=weapon(sel);realArt();{let s=$('stall');if(!s){s=document.createElement('small');s.id='stall';$('note').after(s)}s.textContent=stallText()}
 $('name').textContent='▶ '+guns[sel][0]+T(' · Nghe thử',' · Listen')
 let [,n,d,l,b]=guns[sel]
 $('stats').textContent=T(n+' viên  •  Tay chân '+l+'  •  Thân '+b+'  •  Đầu 100',n+' rounds  •  Limbs '+l+'  •  Torso '+b+'  •  Head 100')
 for(let [id,v,e] of [['drone','◈   Săn 360°','◈   Hunt 360°'],['solo','◎   Tập bắn ngay','◎   Shooting range'],['create','＋ Tạo phòng','＋ Host duel'],['join','Vào phòng →','Join duel →'],['guide','Cách chơi','How to play'],window.PHOTON_STATIC?['note','Bản thử nghiệm: chơi đơn (Săn 360°, Tập bắn). Đấu online sẽ có sau.','Test build: single player (360° hunt, range). Online duels come later.']:['note','Đấu mạng cần camera. Chỉ chơi ở nơi trống, với người đồng ý tham gia.','Multiplayer requires a camera. Play in a clear space with a consenting partner.'],['getapp','⬇ Cài app','⬇ Get app'],['reload','Nạp đạn','Reload'],['fire','BẮN','FIRE']])$(id).textContent=T(v,e)
}
home();gifts();home()
$('name').onclick=async()=>{
 cancelDemo()
 const token=demo,g=sel
 const ready=await openAudio()
 if(token!==demo||active)return
 if(!ready){$('name').textContent=T('Thử lại âm thanh','Retry audio');return}
 const playAt=(ms,name)=>setTimeout(()=>{
 if(token===demo&&!active)feel.play(ac,name,g)
 },ms)
 for(let i=0;i<[2,5,1][kind(g)];i++)playAt(i*[400,180,0][kind(g)],'shot')
 playAt(1180,'reload')
}
$('lang').onclick=()=>{en=!en;localStorage.duelLang=en?'en':'vi';home()}
$('prev').onclick=()=>{sel=(sel+guns.length-1)%guns.length;home()}
$('next').onclick=()=>{sel=(sel+1)%guns.length;home()}
// Home screen: the real 3D gun turning slowly (SVG drawing until the models have loaded).
var artLoop=0
// Small picture of a real gun for the swap button.
const thumbs={}
function thumb(g){
 if(!realReady())return null
 if(!thumbs[g]){const c=document.createElement('canvas');c.width=240;c.height=120;showcase(c.getContext('2d'),240,120,g,0);thumbs[g]=c.toDataURL()}
 return thumbs[g]
}
function realArt(){
 cancelAnimationFrame(artLoop)
 onReady(()=>{
  const el=$('art');if($('home').hidden)return
  el.querySelector('svg')?.remove()
  const t0=performance.now()
  const tick=()=>{
   if($('home').hidden)return
   if(!$('panel').hidden||document.hidden){artLoop=requestAnimationFrame(tick);return}
   const age=performance.now()-t0
   if(age>20000)return
   presentGun(el,sel,0.5*Math.sin(age/2600),'real',80)
   artLoop=requestAnimationFrame(tick)
  }
  tick()
 })
}
function modal(html){tapGuard=performance.now()+350;cancelDemo();$('panel').hidden=false;box.innerHTML=html+'<button id="back">'+T('Quay lại','Back')+'</button>';$('back').onclick=leave}
// Back to the home screen even if part of the clean-up fails (it must never leave the player stuck).
// After the screen changes, ignore taps for a moment so one tap on Back can't also press the button that appears under the finger.
var tapGuard=0
addEventListener('click',e=>{if(performance.now()<tapGuard&&e.target.closest?.('button,a')){e.stopPropagation();e.preventDefault()}},true)
function leave(){tapGuard=performance.now()+600;$('panel').hidden=true;try{stop()}catch(e){console.warn('stop',e)}$('game').hidden=$('panel').hidden=true;$('home').hidden=false;try{home()}catch(e){console.warn('home',e)}}
function sound(f){try{openAudio();if(muted||!ac||f===420)return;let q=ac.createOscillator(),v=ac.createGain();q.connect(v).connect(ac.destination);q.frequency.value=f;q.frequency.exponentialRampToValueAtTime(65,ac.currentTime+.15);v.gain.value=.11;v.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.18);q.start();q.stop(ac.currentTime+.2)}catch{}}
function stop(){release();lowTold=false;outSince=0;deadAt=0;clearInterval(coopTimer);clearInterval(probeTimer);calibrating=false;coop=null;$('mates').hidden=true;$('game').hidden=$('panel').hidden=true;$('home').hidden=false;try{music.stop();vfx.clear()}catch{};cv.style.transform='';tracker=null;try{reel?.finish()}catch{};reel=null;if(ac)ac.clip=null;try{home()}catch(e){console.warn('home',e)};cancelDemo();detach();pauseAt=0;control='touch';window.removeEventListener('devicemotion',track);fireDrag=null;cancelAnimationFrame(raf);held=false;window.removeEventListener('deviceorientation',motion);video.style.transform='';epoch++;active=false;clearInterval(loop);stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;video.style.filter='';try{model?.close()}catch{};model=null;pose=null;$('game').hidden=$('panel').hidden=true;$('home').hidden=false;busy=false;code='';rev=-1;start=0;offset=0;failures=0;msg=fx=hurt=0;$('bang').textContent=''}
$('exit').onclick=()=>{
 release()
 popupHelp($('notice').textContent+' · '+$('foe').textContent+'<br>'+guns[me.g][0]+' · '+$('info').textContent+(online?'<br>'+T('Trận vẫn tiếp tục','Match remains live'):''))
 if(!online&&mode==='range')pauseAt=Date.now()
 if(mode==='drone'&&control!=='touch'){
 const level=document.createElement('button')
 level.textContent=T('Giữ máy ngang mắt • Căn lại độ cao','Point straight ahead • Reset horizon')
 level.onclick=()=>{
 if(control==='gyro'&&source==='pose'&&latest)verticalTrim=latest.el
 else if(control==='gyro')originRate.el=raw.el
 pitch=0
 $('resume').click()
 tell(T('Đã căn lại độ cao','Horizon reset'))
 }
 box.append(level)
 if(control==='gyro'&&stream){
 const alternate=document.createElement('button')
 alternate.textContent=T('Xoay bằng camera','Camera steering')
 alternate.onclick=()=>{detach();tracker=cameraTurn();control='camera';lastSample=performance.now();$('resume').click()}
 box.append(alternate)
 }
 }
 const audio=document.createElement('button')
 const label=()=>audio.textContent=muted?T('Âm thanh • Tắt','Sound • Off'):T('Âm thanh • Bật','Sound • On')
 label();audio.onclick=()=>{muted=!muted;if(muted){feel.stopSounds();music.stop()};localStorage.photonMuted=muted?'1':'0';label();sound(420)}
 box.append(audio)
 const quit=document.createElement('button')
 quit.textContent=T('Thoát trận','Leave match');quit.onclick=mode==='drone'&&reel?finish:stop;box.append(quit)
}
let toastAt=0,lowTold=false,outSince=0,viewTold=0,deadAt=0
function toast(s,kind=''){const el=$('toast');if(!el)return;el.textContent=s;el.className=kind;el.hidden=false;void el.offsetWidth;el.classList.add('in');clearTimeout(toastAt);toastAt=setTimeout(()=>{el.classList.remove('in');setTimeout(()=>{el.hidden=true},250)},1700)}
function tell(s){$('bang').textContent=s;msg=Date.now()+740}
function end(){let win=!!me.hp;stop();modal('<h2>'+T(win?'CHIẾN THẮNG':'THUA TRẬN',win?'VICTORY':'DEFEAT')+'</h2><p>'+me.hp+' HP  /  '+other.hp+' HP</p><button id=rematch class=primary>'+T('🔁 Tạo phòng đấu lại','🔁 New rematch room')+'</button>');$('rematch').onclick=()=>{size=2;duel(false)}}
const now=()=>Date.now()+offset
// AbortSignal.timeout is missing on older iPhones (iOS < 16): build the same signal by hand.
function timeout(ms){if(AbortSignal.timeout)return AbortSignal.timeout(ms);const c=new AbortController();setTimeout(()=>c.abort(),ms);return c.signal}
async function request(a,z){
 let id=epoch
 try{
 let res=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({a,z,key,code,size,target}),signal:timeout(6000)})
 let s=await res.json()
 if(id!==epoch)return
 if(s.error){if(s.error==='busy')return tell(T('Thử lại','Retry'));stop();modal(T('Phòng đầy, sai mã hoặc hết hạn.','Room full, invalid or expired.'));return}
 failures=0
 if(s.rev<rev)return
 if(me&&me.hp>s.me.hp){hurt=Date.now();cue('hurt')}
 if(s.size===2&&active&&other&&other.hp>s.other.hp){confirmHit(s.other);tell(names()[s.other.hit])}
 team=s.size>2?s:null
 if(!s.start&&$('waiting'))$('waiting').innerHTML=(team?(s.index%2?'B':'A')+' • '+teamName(s.index)+' • ':'')+'<span class=seats>'+Array.from({length:s.size},(_,i)=>'<i class="'+(i<s.count?'in':'')+'"></i>').join('')+'</span> '+s.count+'/'+s.size+(s.count<s.size?T(' • đợi người vào…',' • waiting…'):T(' • sắp bắt đầu!',' • starting!'))
 rev=s.rev;me=s.me;other=s.other;code=s.code
 if(!start&&s.start){$('panel').hidden=true;offset=s.now-Date.now()}
 start=s.start
 if(team){
 if(team.done){const [a,b]=team.points;stop();modal('<h2>A '+a+' — '+b+' B</h2><p>'+T('Kết thúc','Game over')+'</p>')}
 }else if(!me.hp||!other.hp)end()
 }catch{if(id!==epoch)return;if(!code||++failures>6){stop();modal(T('Mất kết nối. Hãy thử lại.','Connection lost. Please retry.'))}else tell(T('Đang kết nối…','Reconnecting…'))}
}
async function duel(join){expand();
 let id=++epoch
 team=null;target=-1;foes=[];foe=false;look=null;mode="duel";online=true;me=player();other=player();key=crypto.randomUUID();sound(420)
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
 if(!start){
  modal('<h2>'+T('Mã phòng','Room code')+'</h2><strong>'+code+'</strong><p id="waiting">'+(team?((team.index%2?'B':'A')+' • '+teamName(team.index)+' • '+team.count+'/'+team.size):T('Đợi bạn nhập mã trên máy thứ hai…','Waiting for the second device…'))+'</p><button class=primary id=invite>'+T('📨 Mời bạn vào phòng','📨 Invite a friend')+'</button><small id=invited></small>')
  // Share a link that opens the game with this room code filled in (Zalo, Messenger, SMS…)
  $('invite').onclick=async()=>{
   const link=location.origin+'/?room='+code,text=T('Vào bắn với mình! Mã phòng ','Join my laser match! Room code ')+code
   try{if(navigator.share){await navigator.share({title:'Bắn Ánh Sáng',text,url:link});return}}catch(e){if(e?.name==='AbortError')return}
   try{await navigator.clipboard.writeText(text+' • '+link);$('invited').textContent=T('Đã chép link, dán vào Zalo/Messenger để gửi bạn','Link copied, paste it to your friend')}
   catch{$('invited').textContent=link}
  }
 }
 begin()
 let pending=false;loop=setInterval(async()=>{if(!pending){pending=true;await request('poll');pending=false}},420)
 }catch{if(epoch===id){stop();modal(T('Không mở được camera hoặc mô hình AI. Cho phép camera, kiểm tra mạng và mở bằng Safari hoặc Chrome.','Camera or AI unavailable. Allow camera access, check your network and open in Safari or Chrome.'))}}
}
$('join').onclick=(e,pre='')=>{modal('<input inputmode="numeric" maxlength="6" placeholder="000000" value="'+pre+'"><button class="primary" id="go">'+T('Vào phòng','Join room')+'</button>');$('go').onclick=()=>{code=box.querySelector('input').value.trim();if(/^\d{6}$/.test(code))coopOk?coopEnter('join',0,code):duel(true);else box.querySelector('input').style.borderColor='coral'}}
$('create').onclick=host
$('guide').onclick=()=>modal('<h2>'+T('Điều khiển','Controls')+'</h2><p>'+T('Cầm dọc hoặc ngang. Có thể xoay máy giữa trận. Chạm bia để tập bắn. Cho phép chuyển động, xoay thử rồi săn drone theo mũi tên vàng. Bắn lõi sáng gây sát thương gấp đôi. Drone đỏ sắp bắn, nghiêng máy hoặc chạm NÉ. Đứng tại chỗ, tránh cầu thang và xe cộ.','Play upright or sideways. Rotate at any time. Tap targets to practice. Allow motion, test your turn and follow the amber arrow. Hit the glowing core for double damage. Tilt or tap DODGE when a drone turns red. Stay still away from stairs and traffic.')+'</p><p><b>'+T('Ngó nghiêng','Leaning')+'</b><br>'+T('Khi chơi 360° bằng camera, nghiêng điện thoại sang trái hoặc phải như ngó qua góc tường: súng nghiêng theo tay, quái vẫn đứng thẳng trên nền nhà. Nghiêng mạnh lúc có báo đỏ là né đòn.','In 360° camera mode, tilt the phone left or right as if peeking round a corner: the gun leans with you while enemies stay upright in the room. A strong tilt during a red warning dodges.')+'</p><p>'+T('Giữ BẮN với VECTOR. Giữ ⇄ để xem súng khi chơi đơn. Chạm ⇄ để chuyển, bấm NẠP để nạp đạn. Chạm vật phẩm hoặc ngắm 0,7 giây. Thùng súng thay khẩu đang cầm. Khi đấu mạng, chạm trực tiếp vào vật phẩm.','Hold ⇄ to inspect in solo play. Hold FIRE with VECTOR. Tap ⇄ to switch, tap LOAD to reload. Tap a crate or aim at it for 0.7s. A new gun replaces the active one. In multiplayer, tap the item.')+'</p><p>'+T('💣 Lựu đạn: bấm nút lựu đạn để rút chốt và ném về phía tâm ngắm, nổ lan trúng nhiều mục tiêu. Mỗi trận có 2 quả, cứ qua 2 đợt được thêm 1 (tối đa 3).','💣 Grenades: tap the grenade button to pull the pin and throw at the crosshair; the blast hits several targets. You start with 2 and earn 1 every 2 waves (3 at most).')+'</p><p>'+T('Đấu 1v1 bằng mã 6 số. AI ước lượng vùng trúng. Trúng đầu mất 100 máu.','Join a duel with six digits. AI estimates hit zones. Headshots deal 100.')+'</p><p><b>🤝 '+T('Cùng săn drone','Co-op hunt')+'</b><br>'+T('Tạo phòng → Cùng săn drone (2–4 người), gửi mã cho bạn. Cả đội qua từng đợt cùng nhau, boss có máu chung nên càng đông bắn càng nhanh. Ai gục thì đồng đội hạ 3 drone để cứu.','Host → Co-op hunt (2–4 players) and share the code. The team clears each wave together and bosses share one health bar. If you go down, teammates revive you with 3 kills.')+'</p><p><b>🎬 Clip</b><br>'+T('Bật “Quay clip khoảnh khắc” trước trận: game tự giữ đoạn ~12 giây hay nhất để bạn lưu hoặc đăng TikTok, Zalo.','Turn on the clip option before a hunt: the game keeps your best ~12 seconds to save or post.')+'</p><p><b>📌 '+T('Ghi đối thủ','Mark opponent')+'</b><br>'+T('Khi đông người, ngắm vào đối thủ rồi bấm 📌 một lần để game nhớ quần áo người đó. Tâm ngắm sẽ hiện ĐỐI THỦ (đỏ) hoặc KHÔNG PHẢI ĐỐI THỦ (xám, bắn không tính). Nhiều đối thủ thì ngắm từng người và bấm thêm. Giữ 📌 1 giây để xoá. Nên mặc áo khác màu nhau.','With other people around, aim at your opponent and tap 📌 once so the game remembers their clothes. The crosshair shows OPPONENT (red) or NOT A TARGET (grey, shots don\'t count). Tap again for each opponent. Hold 📌 for 1s to clear. Wear different coloured tops.')+'</p>')
const icon=path=>'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
const fireIcon=icon('M5 22L17 10L22 15L10 27ZM19 8Q23 3 29 3Q29 9 24 13ZM4 25L7 28M3 16L11 8M16 29L24 21')
const reloadIcon=icon('M26 12A11 11 0 1 0 26 21M26 4V12H18M14 13L16 10L18 13V21H14Z')
const scope=icon('M16 2V10M16 22V30M2 16H10M22 16H30M27 16A11 11 0 1 1 5 16A11 11 0 1 1 27 16M15 16H17')
import {focalWidth,project,wrap as angle,direction,gyroStep,dragStep,view} from './aim.mjs?v=120'
let nextPing=0,verticalTrim=0
const showControls=$('guide').onclick
$('guide').onclick=()=>{
 showControls()
 box.insertAdjacentHTML('beforeend','<details style="margin:10px 0;font-size:12px;opacity:.7"><summary>'+T('Tác giả mô hình 3D','3D model credits')+'</summary><a href="https://sketchfab.com/3d-models/fps-arms-9452ce4cddde4110a4fd73e555a8e412" target="_blank" rel="noopener" style="color:inherit">Fps arms, bumstrum (DJMaesen)</a> · <a href="https://sketchfab.com/3d-models/fps-ak-74m-animations-94be8385c402474cacd39bc096c6ca14" target="_blank" rel="noopener" style="color:inherit">FPS AK-74m</a>, <a href="https://sketchfab.com/3d-models/fps-pistol-animations-0d7a343dcb6f401197a73c91aee93f6d" target="_blank" rel="noopener" style="color:inherit">pistol</a>, <a href="https://sketchfab.com/3d-models/fps-animations-sniper-rifle-c15ae8393d824f5b929e3f69691cdd31" target="_blank" rel="noopener" style="color:inherit">sniper</a> &amp; <a href="https://sketchfab.com/3d-models/fps-arms-remington-shotgun-e68ef617fe8a48cca8610d016ffd5881" target="_blank" rel="noopener" style="color:inherit">Remington</a>, ccransh (870: tris09) · <a href="https://sketchfab.com/3d-models/m4a1-40d8ef818c7549a896371cbb1f64fec6" target="_blank" rel="noopener" style="color:inherit">M4A1, Firewarden</a> · <a href="https://sketchfab.com/3d-models/rpg-7-01c0fa7bb9e0439cac27264b3119a3fd" target="_blank" rel="noopener" style="color:inherit">RPG-7, Tactical_Gamer</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener" style="color:inherit">CC BY 4.0</a>, '+T('đã chỉnh sửa','modified')+'). CC0: LonesomeDucky, Rajil Jose Macatangay, Mateusz Sadek (Poly Haven). MIT: 3d-fps, Kwuang Tang.</details>')
 box.insertAdjacentHTML('beforeend','<small style="opacity:.45">v3.6.1</small>')
 const button=document.createElement('button')
 const label=T('♫ Nghe thử trận đấu','♫ Preview battle audio')
 button.textContent=label
 box.querySelector('h2').after(button)
 button.onclick=async()=>{
  cancelDemo()
  if(button.textContent!==label){button.textContent=label;return}
  button.textContent=T('■ Dừng nghe','■ Stop preview')
  const token=demo
  const ready=await openAudio()
  if(token!==demo||active)return
  if(!ready){button.textContent=label;tell(T('Không mở được âm thanh','Audio unavailable'));return}
  const at=(ms,fn)=>setTimeout(()=>{if(token===demo&&!active)fn()},ms)
  for(const [ms,id,pan] of [[0,'earth',-.5],[220,'groan',-.5],[780,'step',-.4],[1060,'step',-.2],[1310,'snarl',-.1],[1890,'claw',0],[2330,'shot',0],[3210,'reload',0],[5040,'bolt',.5],[5580,'burst',.15],[6430,'ram',-.3],[6990,'crash',0]])
   at(ms,()=>feel.play(ac,id,sel,pan))
  at(4250,()=>feel.engine(ac,.8,.25,0))
  at(5250,()=>feel.engine(ac,.25,.55,0))
  at(5990,()=>feel.engine(ac,-.45,.85,.35))
  at(6470,()=>feel.engine(ac,0,1,1))
  at(6990,feel.stopEngine)
  at(8600,()=>button.textContent=label)
 }
}
let control='touch',fireDrag=null,calibrating=false,reference=null,latest=null,gyroTime=0,raw={heading:0,el:0},originRate=null,travel=0,rateTravel=0,source='',probeTimer,lastSample=0,sequence=0,waiting=false,pauseAt=0
const installed=()=>navigator.standalone||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches
const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
const installHelp=()=>T('Trên iPhone, mở trang bằng Safari → Chia sẻ → Thêm vào Màn hình chính → bật Mở dưới dạng ứng dụng web. Mở lại từ biểu tượng Bắn Ánh Sáng.','On iPhone open in Safari → Share → Add to Home Screen → Open as Web App. Launch Bắn Ánh Sáng from its icon.')
async function expand(manual=false){
 if(document.fullscreenElement||document.webkitFullscreenElement||installed())return
 try{
 const el=document.documentElement,fn=el.requestFullscreen||el.webkitRequestFullscreen
 if(!fn)throw Error()
 if(el.requestFullscreen)await el.requestFullscreen({navigationUI:'hide'})
 else await fn.call(el)

 }catch{
 if(!manual)return
 const advice=ios()?installHelp():T('Hãy mở bằng trình duyệt ngoài rồi bấm ⛶.','Open in a standalone browser and tap ⛶.')
 if(active){$('hint').textContent=advice;popupHelp(advice)}
 else modal('<h2>'+T('Toàn màn hình','Full screen')+'</h2><p>'+advice+'</p>')
 }
}
function popupHelp(msg){
 feel.stopSounds()
 if(mode==='drone'){pauseAt=Date.now();release()}
 $('panel').hidden=false
 box.innerHTML='<p>'+msg+'</p><button id="resume">'+T('Tiếp tục','Resume')+'</button><small style="opacity:.5;font-size:11px">'+diagText()+'</small>'
 $('resume').onclick=()=>{
 if(pauseAt){lootAt=0;const dt=Date.now()-pauseAt;pushAt+=dt;throwAt+=dt;for(const g of flying)g.t+=dt;if(locked>pauseAt)locked+=dt;if(mode==='drone'){expiry+=dt;if(intermission)intermission+=dt;evade+=dt;for(const b of fleet){b.born+=dt;b.attack+=dt;if(b.recover)b.recover+=dt;for(const key of ["hitAt","pushAt","legAt","staggerAt","shovedAt"])if(b[key])b[key]+=dt}}pauseAt=0}
 $('panel').hidden=true
 }
}
$('install').onclick=()=>expand(true)
$('install').ariaLabel='Toàn màn hình / Full screen'
// Installable app (PWA): offline cache, Android install prompt, iPhone Add to Home Screen help.
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(e=>console.warn('sw',e))
let installEvt=null
const getapp=$('getapp')
if(getapp){
 getapp.hidden=installed()||!ios()
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;getapp.hidden=false})
 addEventListener('appinstalled',()=>{installEvt=null;getapp.hidden=true})
 getapp.onclick=async()=>{
  if(installEvt){installEvt.prompt();await installEvt.userChoice.catch(()=>0);installEvt=null;return}
  modal('<h2>'+T('Cài Bắn Ánh Sáng','Install Bắn Ánh Sáng')+'</h2><p>'+(ios()?installHelp():T('Mở bằng Chrome → menu ⋮ → Cài đặt ứng dụng (hoặc Thêm vào màn hình chính).','Open in Chrome → ⋮ menu → Install app (or Add to Home screen).'))+'</p>')
 }
}
// Static hosting (Làm Chơi project page): no room server, so online duels are hidden.
// Online rooms need the Làm Chơi room server (POST /api/room). Hidden until it answers.
// Opened from an invite link (?room=123456): show the join box with the code filled in.
const invite=new URLSearchParams(location.search).get('room')
if(invite&&/^\d{6}$/.test(invite)){history.replaceState(null,'',location.pathname);setTimeout(()=>$('join').onclick(null,invite),400)}
if(window.PHOTON_STATIC){
 $('create').parentElement.hidden=true
 fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"a":"ping"}'}).then(r=>r.ok?r.json():null).then(j=>{
  if(!j?.ok)return
  window.PHOTON_STATIC=0;serverOn=true;coopOk=!!j.coop;$('create').parentElement.hidden=false;home()
 }).catch(()=>{})
}
let rotatingUntil=0
let body={x:0,y:0,roll:0,bob:0,lean:0,tilt:0}
sway.listen()
// Over the camera, targets stand up with the real room: when the phone leans, they do not.
const worldTilt=()=>video.srcObject?body.tilt:0
function inWorld(draw){
 const a=worldTilt()
 if(!a)return draw()
 ctx.save();ctx.translate(w/2,h/2);ctx.rotate(a);ctx.translate(-w/2,-h/2)
 try{draw()}finally{ctx.restore()}
}
const bank=d=>innerHeight>innerWidth?d.side:d.roll
function motion(e){
 if(!calibrating&&(!active||control!=='gyro'||source!=='pose'))return
 const d=direction(e)
 if(!d)return
 latest=d
 if(calibrating){
 samples++
 reference??=d
 travel=Math.max(travel,Math.abs(angle(d.heading-reference.heading)))
 if(travel>=6)source='pose'
 return
 }
 const pos=view({...reference,el:verticalTrim},d)
 yaw=pos.yaw;pitch=pos.pitch;lastSample=performance.now()
 if(performance.now()<rotatingUntil)tilt=bank(d)
 else if(Math.abs(bank(d)-tilt)>.36&&attacker?.attack-Date.now()<=warningMs&&!pauseAt){dodge();tilt=bank(d)}
}
function track(e){
 if(!calibrating&&(!active||control!=='gyro'||source!=='rate'))return
 const t=performance.now(),dt=(t-gyroTime)/1000
 gyroTime=t
 if(!calibrating&&t<rotatingUntil)return
 const step=gyroStep(e.rotationRate,screen.orientation?.angle??window.orientation??(innerWidth>innerHeight?90:0),dt)
 if(!step)return
 if(Math.abs(step.yaw)>.004)raw.heading=angle(raw.heading+step.yaw)
 if(Math.abs(step.pitch)>.004)raw.el=Math.max(-80,Math.min(80,raw.el+step.pitch))
 if(calibrating){
 samples++
 rateTravel=Math.max(rateTravel,Math.abs(raw.heading))
 if(rateTravel>=7&&source!=='pose')source='rate'
 }else{
 const pos=view(originRate,raw)
 yaw=pos.yaw;pitch=pos.pitch;lastSample=t
 }
}
function detach(){
 clearInterval(probeTimer);calibrating=false
 window.removeEventListener('deviceorientation',motion)
 window.removeEventListener('devicemotion',track)
}
function pan(dx,dy){
 if(control==='gyro')return
 const step=dragStep(dx,dy,focalWidth(w,h),zoom)
 yaw=angle(yaw+step.yaw);pitch=Math.max(-75,Math.min(75,pitch+step.pitch))
}
function chooseControl(kind){
 if(kind==='gyro'&&!source)return
 clearInterval(probeTimer);calibrating=false;control=kind
 if(kind!=='gyro')detach()
 // Preserve heading calibration but never treat a downward camera as level.
 verticalTrim=0
 reference=latest;originRate={...raw,el:raw.el-(latest?.el??0)};tilt=latest?bank(latest):0;lastSample=performance.now()
 expand()
 solo('drone')
}
function calibrate(camera,permission,which){
 modal('<h2>'+T('Căn hướng ngắm','Aim setup')+'</h2><div id="sensor"></div><div id="meter"><div></div></div><p id="tip"></p><button class="primary" id="launch" hidden>'+T('Vào trận 360°','Start 360°')+'</button><button id="visual" class="primary" hidden>'+T('Xoay bằng camera','Camera steering')+'</button><div class="row"><button id="retry"></button><button id="manual">'+T('Chơi bằng tay','Touch mode')+'</button></div>')
 const since=Date.now()
 const denied=permission==='denied',unavailable=['missing','failed'].includes(permission)
 const next=which==='pose'?'rate':'pose'
 $('retry').textContent=next==='rate'?T('Bật con quay','Enable gyroscope'):T('Thử lại cảm biến','Retry sensors')
 function show(){
 const ready=!!source,deg=source==='pose'?travel:Math.max(travel,rateTravel)
 const waiting=Date.now()-since<2200&&!denied&&!unavailable
 $('launch').hidden=!ready
 $('visual').hidden=ready||!stream||waiting
 $('retry').hidden=ready
 $('sensor').textContent=(ready?'✓ '+T('Đã nhận xoay','Motion detected'):samples?T('Đã có tín hiệu','Receiving data'):waiting?T('Đang kết nối','Connecting'):denied?T('Quyền chuyển động bị từ chối','Motion permission denied'):T('Chưa có dữ liệu xoay','No rotation data'))+(samples?' · '+Math.round(deg)+'°':'')
 $('meter').firstChild.style.width=(ready?100:Math.min(99,deg/6*100))+'%'
 $('tip').textContent=ready?T('Hướng camera ngang tầm mắt rồi vào trận.','Face forward at eye level to start.'):samples||waiting?T('Cầm dọc hoặc ngang, hướng camera ra trước. Xoay người sang trái hoặc phải 15°.','Face forward in portrait or landscape. Turn your body 15° left or right.'):stream?T('Thử cảm biến bên dưới hoặc xoay bằng camera. Chọn nơi sáng, có đồ vật và xoay chậm.','Try the other sensor or camera steering. Turn slowly in a bright, detailed room.'):T('Cho phép chuyển động khi được hỏi. Nếu vẫn lỗi, mở liên kết trong Safari hoặc bật chế độ camera.','Allow motion when asked. Try Safari or camera mode if unavailable.')
 }
 show();probeTimer=setInterval(show,120)
 $('launch').onclick=()=>chooseControl('gyro')
 $('visual').onclick=()=>{tracker=cameraTurn();chooseControl('camera');tell(T('Xoay chậm • Kéo để chỉnh','Turn slowly • Drag to correct'))}
 $('manual').onclick=()=>chooseControl('touch')
 $('retry').onclick=()=>probe(camera,next)
}
async function probe(camera,which='pose'){
 detach()
 const id=++epoch
 samples=0;source='';reference=latest=null;travel=rateTravel=gyroTime=0;raw={heading:0,el:0}
 if(which==='pose'&&!window.DeviceOrientationEvent&&window.DeviceMotionEvent)which='rate'
 const pending=requestSensor(which==='pose'?window.DeviceOrientationEvent:window.DeviceMotionEvent)
 modal(T('Đang xin quyền chuyển động…','Requesting motion access…'))
 const permission=await pending
 if(id!==epoch)return
 if(camera&&!stream){
 try{
 modal(T('Đang mở camera…','Opening camera…'))
 const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
 if(id!==epoch){st.getTracks().forEach(t=>t.stop());return}
 stream=st;video.srcObject=st;await video.play()
 }catch{if(id===epoch){stop();modal('<p>'+T('Chưa mở được camera. Thử xoay trong cảnh giả lập.','Camera unavailable. Try the virtual arena.')+'</p><button id=virtual>360°</button>')}return}
 }
 if(id!==epoch)return
 calibrating=true;sway.listen()
 window.addEventListener('deviceorientation',motion)
 window.addEventListener('devicemotion',track)
 calibrate(camera,permission,which)
}
$('drone').onclick=()=>{chapter=Math.min(chapter,unlocked());campaign=true;horde=false;recording=supported()&&localStorage.photonClip!=='0';modal('<h2>'+T('Săn 360°','360° hunt')+'</h2><div class=row><button class=primary id=waves>'+T('Drone ×10','Drone ×10')+'</button><button id=zombies>Zombie</button><button id=quick>'+T('Nhanh • 90 giây','Sprint • 90s')+'</button></div><div class=chapters>'+CH.map((c,i)=>'<button id=ch'+(i+1)+(i+1===chapter?' class=primary':'')+(i+1>unlocked()?' disabled':'')+'>'+(i+1>unlocked()?'🔒 ':'')+T('Chương ','Ch. ')+(i+1)+'<small>'+T(c.vi,c.en)+'</small></button>').join('')+'</div><p>'+T('Đứng ở chỗ trống. Ngắm đầu Zombie hoặc lõi Drone để nhân đôi sát thương. Khi báo đỏ, bấm NÉ. Quay lưng vẫn trúng đòn.','Stay in a clear spot. Aim at heads or drone cores for double damage. Tap DODGE on red. Turning away does not stop attacks.')+'</p>'+(supported()?'<label><input type=checkbox id=capture'+(recording?' checked':'')+'> '+T('Quay clip khoảnh khắc hay nhất (lưu trên máy, chia sẻ được)','Save my best moment as a clip (on device, shareable)')+'</label>':'')+'<button class=primary id=ar>'+T('Camera + xoay 360°','Camera + 360°')+'</button><div class=row><button id=virtual>'+T('360° không camera','360° without camera')+'</button><button id=sim>'+T('Tập bằng tay','Touch practice')+'</button></div>'+(ios()&&!installed()?'<p>'+installHelp()+'</p>':''))
}
box.addEventListener('click',e=>{
 const chb=e.target.closest?.('[id^=ch]')
 if(chb&&/^ch\d$/.test(chb.id)&&!chb.disabled){chapter=+chb.id.slice(2);box.querySelectorAll('.chapters button').forEach(b=>b.classList.toggle('primary',b===chb))}
 if(['waves','quick','zombies'].includes(e.target.id)){
 campaign=e.target.id!=='quick';horde=e.target.id==='zombies';$('zombies').classList.toggle('primary',horde)
 $('waves').classList.toggle('primary',campaign&&!horde);$('quick').classList.toggle('primary',!campaign)
 }
 if($('capture')){recording=$('capture').checked;localStorage.photonClip=recording?'1':'0'}
 if(['sim','ar','virtual'].includes(e.target.id))lastPlay=e.target.id
 if(e.target.id==='again')e.target.id=lastPlay||'sim'
 if(e.target.id==='sim')chooseControl('touch')
 if(e.target.id==='ar'||e.target.id==='virtual')probe(e.target.id==='ar')
})
$('solo').onclick=()=>{expand();solo('range')}
let pushAt=-Infinity
function nearZombie(){
 if(!horde||online||mode!=='drone'||intermission||!me.hp)return null
 let best=null
 for(const b of fleet){
  if(!b.hp||b.behind||b.distance>3.1||b.rise<1||Math.abs(b.delta)>26||b.x<0||b.x>w||b.topY>h||b.foot.y<0)continue
  if(!best||b===attacker||best!==attacker&&b.distance<best.distance)best=b
 }
 return best
}
function shove(){
 const d=Date.now()
 if(!active||pauseAt||d-pushAt<2200||d<locked||now()<me.r)return
 const b=nearZombie()
 if(!b)return
 pushAt=d;inspectAt=0;release();setZoom(1);locked=d+310
 b.shovedAt=b.staggerAt=d;b.shove=b.boss?.85:b.giant?1.45:2.55
 if(b===attacker){
  b.attack=Infinity;b.recover=0;attacker=null
  $('dodge').hidden=true
 }
 $('push').hidden=true
 vfx.shake(4,110);vfx.vibrate(24);cue('step',0,0)
 tell(T('ĐẨY LÙI','PUSHED BACK'))
}
$('push').onpointerdown=e=>{e.preventDefault();shove()}
$('push').onclick=e=>{if(e.detail===0)shove()}
function dodge(){
 const t=Date.now()
 if(pauseAt||!dodgeStrike(attacker,t,evade))return
 evade=t+1100;tell(T('NÉ THÀNH CÔNG','EVADED'));sound(320)
}
function solo(type){
 team=null;mode=type;online=false;me=player();if(!has(sel))sel=owned()[0];me.g=sel;me.mods=profile.up||{};me.n=gunStats(sel,me.mods[sel]).cap;me.res=Math.max(24,me.n*2);me.pool=owned();{const b=backup(sel);me.spare=b===undefined?null:{g:b,n:gunStats(b,me.mods[b]).cap}}
 me.extra=profile.kit.mag?4:0;me.n+=me.extra;if(me.spare)me.spare.n+=me.extra;me.duration=feel.RELOAD[profile.kit.fast?1:0]
 other=player();start=Date.now();sound(420);begin()
}
function begin(){
 resetPose()
 lowDetail=false;slowWindows=0;diag.frames=0;diag.fpsAt=performance.now()
 throwAt=-Infinity;left3=0;flying=[];nades=mode==='drone'&&!online?2:0;$('nade').hidden=!nades;nadeLabel()
 pushAt=-Infinity;$('push').hidden=true;$('push').textContent=T('ĐẨY','PUSH')
 inspectAt=0;clearTimeout(inspectTimer);oldGun=me.g
 siteIndex=0;ground=pickup=null;earn=xp=0
 equip(online?{}:profile.kit);resetRack()
 cancelDemo()
 stats={shots:0,hits:0,kills:0,head:0};feel.reset();droneSide=0;fx=0

 strikeEffect=null;corpses=[];sequence=0;wave=1;fleet=[];attacker=null;intermission=0;victory=false;fireDrag=null;
 $('hint').classList.remove('danger')
 $('game').classList.toggle('hunt',mode==='drone');$('radar').hidden=mode!=='drone'
 $('game').classList.toggle('duel',online);$('full').hidden=online

 score=streak=slot=yaw=pitch=swapAt=empty=lootAt=evade=locked=0;cache='';orient=drag=null;parts=[];active=true;zoom=1
 if(mode==='drone')pitch=control==='gyro'?latest?.el??0:horde?-6:-1
 $('home').hidden=$('panel').hidden=true;$('game').hidden=false
 $('fire').innerHTML=fireIcon+T('BẮN','FIRE')
 $('exit').ariaLabel=T(online?'Menu':'Tạm dừng',online?'Menu':'Pause');$('full').ariaLabel=T('Toàn màn hình','Full screen')
 $('dodge').hidden=mode!=='drone'
 $('mark').hidden=!online;markLabel();$('game').classList.toggle('coop',!!coop)
 setZoom(1);resize()
 if(mode==='drone'&&recording){
 try{if(ac)ac.clip=ac.createMediaStreamDestination();reel=record(cv,video,ac?.clip)}catch{if(ac)ac.clip=null;recording=false;tell(T('Không thể quay','Cannot record'))}
 }
 vfx.clear();if(!muted&&!online){openAudio();music.start(ac,null)}
 {const tk=horde?'tipsZ':'tips';if(!online&&mode==='drone'&&!profile[tk]){profile[tk]=1;save();const tips=horde?[control==='touch'?T('Kéo màn hình để xoay, đưa zombie vào tâm ngắm','Drag to turn, put the zombie in the crosshair'):T('Xoay người, đưa zombie vào tâm ngắm','Turn around, put the zombie in the crosshair'),T('Bấm BẮN • nhắm vào đầu để x2 sát thương','Tap FIRE • aim at the head for 2× damage'),T('Áp sát bấm ĐẨY • Báo đỏ bấm NÉ','PUSH up close • DODGE on red')]:[T('Kéo màn hình để xoay, đưa drone vào tâm ngắm','Drag to turn, put the drone in the crosshair'),T('Bấm BẮN • nhắm vào lõi sáng để x2 sát thương','Tap FIRE • aim at the glowing core for 2× damage'),T('Thấy cảnh báo đỏ thì bấm NÉ','PUSH up close • DODGE on red')];tips.forEach((m,i)=>setTimeout(()=>{if(active)tell(m),msg=Date.now()+2600},300+i*3000))}}
 expiry=campaign?Infinity:Date.now()+90000;if(mode==="drone")spawn();lastFrame=Date.now();frame()
}
// At most one downgrade per match. Avoid oscillation and repeated GPU reallocations.
let lowDetail=false,slowWindows=0
function sampleFrames(n){
 diag.lastFrame=n
 if(pauseAt){diag.frames=0;diag.fpsAt=n;return}
 diag.frames++
 const span=n-diag.fpsAt
 if(span<1000)return
 diag.fps=Math.round(1000*diag.frames/span)
 diag.frames=0;diag.fpsAt=n
 if(mode!=='drone'||!horde||lowDetail)return
 slowWindows=diag.fps<28?slowWindows+1:0
 if(slowWindows>=2){lowDetail=true;resize()}
}
// Added to the iPhone home screen, the page is laid out one status bar short and leaves a dark strip
// below the game. 100lvh is the real screen there; everywhere else this is just innerHeight.
function fullHeight(){
 let tall=innerHeight
 if(navigator.standalone===true&&innerHeight>innerWidth){
  const probe=document.createElement('div');probe.style.cssText='position:fixed;top:0;height:100lvh;width:0;visibility:hidden'
  document.body.append(probe);const v=probe.offsetHeight;probe.remove()
  if(v>tall&&v-tall<90&&v<=screen.height)tall=v
 }
 document.documentElement.style.setProperty('--full',tall>innerHeight?tall+'px':'100%')
 return tall
}
function resize(){
 const changed=w&&((w>h)!==(innerWidth>innerHeight))
 if(active&&changed){
 release();fireDrag=crate=pose=null;lootAt=seen=0
 rotatingUntil=performance.now()+420
 if(control==='camera')tracker=cameraTurn()
 }
 w=innerWidth;h=fullHeight()
 // Limit transparent overlay bandwidth without reducing camera resolution.
 const k=mode==='drone'&&horde?Math.min(devicePixelRatio,lowDetail?1.15:1.75,Math.sqrt((lowDetail?540000:1050000)/(w*h))):Math.min(devicePixelRatio,2)
 cv.width=w*k;cv.height=h*k;ctx.setTransform(k,0,0,k,0,0);ax=w/2;ay=h/2}
window.addEventListener('resize',resize)
window.addEventListener('orientationchange',()=>{
 rotatingUntil=performance.now()+550
 if(active){release();fireDrag=null;setTimeout(resize,320)}
})
function setZoom(v){zoom=v;$('game').classList.toggle('ads',v>1);$('zoom').innerHTML=scope+v+'×';$('zoom').classList.toggle('on',v>1);video.style.transform='scale('+v+')';seen=0}
$('zoom').onclick=()=>setZoom(zoom===1?(!online&&profile.kit.scope?3:2):1)
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():expand(true)
$('dodge').onpointerdown=e=>{e.preventDefault();dodge()}
$('dodge').onclick=e=>{if(e.detail===0)dodge()}
let triggerAt=0,triggerTimer=0
function release(){held=false;drag=null;clearTimeout(triggerTimer);triggerTimer=0;clearTimeout(inspectTimer)}
function repeatFire(){
 clearTimeout(triggerTimer);triggerTimer=0
 if(!held||online||!active||pauseAt||document.hidden||!me.hp||!guns[me.g][5]||!me.n)return
 const t=now()
 burst(me,t,Math.max(triggerAt,me.r,locked,start),due=>{
  if(!held||intermission&&mode==='drone')return false
  const n=me.n
  action('fire',undefined,due) // local action is synchronous up to the network branch
  return me.n<n
 })
 if(held&&me.n&&guns[me.g][5])triggerTimer=setTimeout(repeatFire,Math.max(16,me.t-now(),me.r-now(),locked-Date.now()))
}
window.addEventListener('blur',release)
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)return
 cancelDemo()
 release()
 if(active&&mode==='drone'&&!pauseAt)popupHelp(T('Trận đấu tạm dừng','Match paused'))
})
$('fire').onpointerdown=e=>{e.preventDefault();$('fire').setPointerCapture(e.pointerId);fireDrag={x:e.clientX,y:e.clientY};held=true;triggerAt=now();action('fire');repeatFire()}
$('fire').onpointermove=e=>{
 if(held&&mode==='drone'&&fireDrag){
 pan(e.clientX-fireDrag.x,e.clientY-fireDrag.y)
 fireDrag={x:e.clientX,y:e.clientY}
 }}
for(let n of ['pointerup','pointercancel','lostpointercapture'])$('fire').addEventListener(n,()=>held=false)
$('reload').onclick=()=>action('load')
// A short tap still swaps. Hold to inspect, without spending ammo or
// interrupting a shot. Keep the original online controls.
let inspectAt=0,inspectTimer=0,inspected=false,oldGun=0
$('swap').onpointerdown=e=>{
 inspected=false;clearTimeout(inspectTimer)
 if(online)return
 $('swap').setPointerCapture(e.pointerId)
 inspectTimer=setTimeout(()=>{
  if(!active||pauseAt||held||Date.now()-pushAt<310||now()<me.r||Date.now()<locked)return
  inspected=true;setZoom(1);inspectAt=Date.now()
 },420)
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])
 $('swap').addEventListener(event,()=>clearTimeout(inspectTimer))
$('swap').oncontextmenu=e=>e.preventDefault()
$('swap').onclick=()=>{if(!inspected)action('swap');inspected=false}
// 📌 Save the person in the crosshair as an opponent. Hold to forget everyone saved.
function markLabel(){$('mark').innerHTML='📌 '+(foes.length?T('Đối thủ','Opponents')+' · '+foes.length:T('Ghi đối thủ','Mark opponent'))}
let markHold=0
$('mark').onpointerdown=()=>{markHold=setTimeout(()=>{markHold=0;foes=[];markLabel();tell(T('Đã xoá, ai cũng là mục tiêu','Cleared: anyone is a target'))},700)}
$('mark').onpointerup=$('mark').onpointercancel=()=>{if(markHold){clearTimeout(markHold);markHold=0;mark()}}
$('mark').onclick=e=>{if(e.detail===0)mark()}
function mark(){
 if(!look||performance.now()-lookAt>600){tell(T('Hướng tâm ngắm vào đối thủ','Aim at your opponent'));return}
 if(foes.some(f=>alike(f,look)>=.8)){tell(T('Người này đã được ghi','Already saved'));return}
 if(foes.length>=5)foes.shift()
 foes.push(look);foe=true;markLabel();vfx.vibrate(20);tell(T('✓ Đã ghi đối thủ ','✓ Opponent saved ')+foes.length)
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
async function action(a,z,shotAt){
 const why=!active?'inactive':!me.hp?'hp':pauseAt?'pause':busy?'busy':!start||now()<start?'start':now()<me.r?'reload':Date.now()<locked?'swap':''
 if(why){if(a==='fire')blocked(why,me.r-now());return}
 if(a==='fire'||a==='load'||a==='swap')inspectAt=0
 if(a==='fire'){
 if(mode==='drone'&&(intermission||victory||!bot?.hp)){blocked(intermission?'wave':victory?'won':'target',0);return}
 if(!me.n){cue('empty');return tell(me.res?T('Nạp đạn','Reload'):T('Nhặt đạn','Get ammo'))}
 if(now()<me.t)return
 z=mode==='drone'?(bot.aimed?(bot.core?'core':'body'):'miss'):zone();fx=Date.now();stats.shots++;feel.fired(fx,me.g,ax,ay);if(zoom===1){const k=[3,2,5,2,6,2,8][me.g]||3;vfx.shake(k,70+k*12);vfx.flash('#ffc070',.05+k*.006)}cue('shot',me.g);vfx.vibrate(9);if(me.g===6){vfx.boom(ax,ay,1.4,'#ffb347');vfx.vibrate([40,30,70])}
 }else if(a==='swap'){oldGun=me.g;swapAt=Date.now();locked=swapAt+420;held=false;cue("swap")}
 else if(a==='loot'&&now()<me.d)return
 else if(a==='load'){
 if(!me.res||me.n>=capacity())return
 lowTold=false;loadFrom={g:me.g,n:me.n}
 cue('reload',me.g)
 }else sound(560)
 let prev=me.g,priorHP=other.hp
 if(online){busy=true;await request(a,z);busy=false;if(!active)return}
 else if(act(me,other,a,z==='core'?'body':z,shotAt??now())&&a==='fire'){
 if(mode==='drone'&&z!=='miss'){
 const loss=Math.max(1,Math.round(damage(bot,other.loss)*(.88+Math.random()*.24)))
 // act clamps HP at zero, use the pre-shot value when applying armor.
 other.hp=Math.max(0,priorHP-loss);if(coop&&bot.boss)coop.dmg+=Math.min(loss,priorHP)
 if(horde){const crit=z==='core'||z==='head';react(bot,Date.now());vfx.sparks(ax,ay,'#5a0a0a',crit?16:9);vfx.sparks(ax,ay,'#2b1a12',6)}
 other.loss=loss;other.hit=z
 }
 if(a==='fire'){const mag=capacity();if(me.n>0&&me.n<=Math.ceil(mag*.25)&&!lowTold)lowTold=true}

 if(z!=='miss'){confirmHit(other);vfx.vibrate(other.hp?12:[25,20,40])
  if(!other.hp){vfx.shake(bot?.boss?12:5,bot?.boss?420:170);if(mode==='drone'&&(z==='core'||z==='head'))vfx.text(ax,ay-46,horde?'HEADSHOT!':'CRITICAL!','#ffde76')}}
 if(z==='miss')streak=0
 else if(mode==='drone'){
 streak++;stats.best=Math.max(stats.best||0,streak);let mult=streak>=10?5:streak>=6?3:streak>=3?2:1
 if(mult>1&&!other.hp)tell('×'+mult)
 if(!other.hp){
 fell(bot,mult);settle()
 }
 }else{if(z==='head'||!other.hp)tell(names()[z]);if(!other.hp){score++;other=player()}}
 }
 if(a==='swap'&&me.g!==prev){slot=1-slot;tell(guns[me.g][0])}
 if(a==='loot'){if(crate)pickup={...crate,b:now(),z};ground=null;lootAt=0;cue('swap');tell(z==='gun'?guns[me.g][0]:names()[z]);if(z==='ammo'){lowTold=false;toast(T('+1 BĂNG ĐẠN','+1 MAGAZINE'),'good')}else if(z==='heal')toast(T('+ MÁU','+ HEALTH'),'good');else if(z==='gun')toast(T('SÚNG MỚI: ','NEW GUN: ')+guns[me.g][0],'good');if(z==='gun'){oldGun=prev;swapAt=Date.now();inspectAt=0}}
 if(me.n===0&&!empty)empty=Date.now()
}
// A target went down: score, coins, loot and the wreck. settle() afterwards, once per shot or blast.
function fell(b,mult){
 score+=(b.boss?600:100)*mult
 award(b.boss?20:3,b.boss?50:10);vfx.text(b.x,b.y-30,'+'+(b.boss?20:3)+' 🪙','#ffd34d')
 reel?.mark((b.boss?15:3)+(b.core?2:0))
 if(now()>=me.d){
 const kind=b.boss?'mod':me.hp<55?'heal':['ammo','gun','ion','mod'][stats.kills%4]
 ground={a:angle(horde?b.base:yaw+b.delta-6),distance:horde?b.distance:5.5,kind}
 siteIndex++
 lootAt=0
 }
 if(horde){if(b.boss&&stats)stats.boss=(stats.boss||0)+1;corpses.push({b:{...b},t:Date.now(),yaw,pitch});cue('step',0,0)}
 else explode(b.x,b.y,!!b.boss)
 b.aimed=false
 if(attacker===b)attacker=null
}
// Next target, or the end of the wave.
function settle(){
 fleet=fleet.filter(b=>b.hp>0)
 if(fleet.length){bot=selectTarget(fleet);other=bot}
 else if(!campaign)spawn()
 else{
 award(5,15);held=false;intermission=Date.now()+1450;if(coop)coop.cleared=wave
 tell(wave===10?T('ĐÃ HẠ BOSS','BOSS DOWN'):T('QUA ĐỢT ','WAVE CLEAR ')+wave+'  +6 HP')
 if(wave<10){me.hp=Math.min(100,me.hp+6);me.res=Math.min(Math.max(72,capacity()*3),me.res+Math.max(8,Math.round(capacity()/3)))}
 if(wave<10&&wave%2===0&&nades<3){nades++;nadeLabel();toast(T('+1 LỰU ĐẠN','+1 GRENADE'),'good')}
 }
}
// ---------- Grenades (hunt modes) ----------
// One throw takes THROW ms; the grenade leaves the hand after RELEASE ms (the open hand in hands.mjs).
const THROW=1300,RELEASE=720,GROUND=3.6
let nades=0,throwAt=-Infinity,left3=0,flying=[]
const nadeIcon='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M14 11c6 0 9 4 9 9s-3 10-9 10-9-5-9-10 3-9 9-9z" fill="currentColor" stroke="none"/><path d="M11 10V6h6v3M17 6h4l5 11" /><circle cx="7" cy="5" r="2.8" stroke-width="1.8"/></svg>'
function nadeLabel(){$('nade').innerHTML=nadeIcon+'<b>'+nades+'</b>';$('nade').ariaLabel=T('Ném lựu đạn, còn ','Throw grenade, left: ')+nades;$('nade').classList.toggle('idle',!nades)}
function toss(){
 const d=Date.now()
 if(!active||online||mode!=='drone'||pauseAt||intermission||victory||!me.hp||d<locked||now()<me.r)return
 if(!nades){cue('empty');return tell(T('HẾT LỰU ĐẠN','NO GRENADES'))}
 nades--;nadeLabel();throwAt=d;left3=2;inspectAt=0;release();setZoom(1);locked=d+THROW;cue('swap')
}
$('nade').onpointerdown=e=>{e.preventDefault();toss()}
$('nade').onclick=e=>{if(e.detail===0)toss()}
// Where on screen the grenade is heading: it follows its target, or the spot it was thrown at.
function aimPoint(g){
 if(g.b&&g.b.hp>0&&!g.b.behind)g.a=angle(yaw+g.b.delta),horde?g.d=g.b.distance:(g.x=g.b.x,g.y=g.b.y,g.e=pitch,g.yaw=yaw)
 // At close range the feet are below the screen: burst in front of the target, still in view.
 if(horde){const p=floorPoint(g.a,g.d,yaw,pitch,w,h,1);p.y=Math.min(p.y,h*.74);return p}
 if(g.b&&g.b.hp>0&&!g.b.behind)return {x:g.b.x,y:g.b.y,behind:false}
 return project(g.a,g.e,yaw,pitch,w,h,1)
}
function grenades(d){
 const p=d-throwAt
 if(left3===2&&p>=RELEASE*.36){left3=1;cue('empty')}                     // the pin
 if(left3===1&&p>=RELEASE){
  left3=0
  // Help the throw towards whatever is nearest the crosshair; otherwise it lands straight ahead.
  let b=null,near=Math.min(w,h)*.55
  for(const f of fleet){const r=Math.hypot(f.x-w/2,f.y-h/2);if(f.hp>0&&!f.behind&&r<near&&!(horde&&f.rise<.6)){near=r;b=f}}
  const down=-pitch*Math.PI/180
  flying.push({b,t:d,a:yaw,e:pitch,d:Math.max(2.5,Math.min(7,down>.05?1.3/Math.tan(down):7)),spin:Math.random()*6})
  vfx.vibrate(15)
 }
 for(const g of flying){
  const to=aimPoint(g),u=(d-g.t)/(horde?620+45*g.d:640)
  if(u>=1){g.done=true;blast(g,to);continue}
  if(to.behind)continue
  const v=1-(1-u)*(1-.25*u),x=w*.47+(to.x-w*.47)*v,y=h*.5+(to.y-h*.5)*v-Math.min(w,h)*.55*u*(1-u),r=Math.min(w,h)*(.05*(1-u)**1.4+.0125)
  if(horde){const s=floorPoint(g.a,1+(g.d-1)*u,yaw,pitch,w,h,1);if(!s.behind){ctx.save();ctx.fillStyle='rgba(0,0,0,'+(.12+.3*u).toFixed(3)+')';ctx.beginPath();ctx.ellipse(s.x,s.y,r*1.1,r*.35,0,0,7);ctx.fill();ctx.restore()}}
  ctx.save();ctx.translate(x,y);ctx.rotate(g.spin+u*13)
  const l=ctx.createLinearGradient(-r,-r,r,r);l.addColorStop(0,'#8d9a55');l.addColorStop(.55,'#4d5a2a');l.addColorStop(1,'#262d14')
  ctx.fillStyle=l;ctx.beginPath();ctx.ellipse(0,0,r*.82,r,0,0,7);ctx.fill()
  ctx.fillStyle='#d9a52b';ctx.fillRect(-r*.7,-r*.62,r*1.4,r*.14)
  ctx.fillStyle='#a5a9ac';ctx.fillRect(-r*.26,-r*1.32,r*.52,r*.42);ctx.fillRect(r*.2,-r*1.28,r*.2,r*1.2);ctx.restore()
 }
 flying=flying.filter(g=>!g.done)
}
function blast(g,to){
 const at=to.behind?{x:w/2+(angle(g.a-yaw)>0?w:-w),y:h*.55}:to,R=Math.min(w,h)*.46
 const y=horde?at.y-12:at.y
 vfx.boom(at.x,y,1.6,'#ffb347');vfx.shake(15,560);vfx.vibrate([50,30,90]);cue('blast',0,Math.max(-1,Math.min(1,angle(g.a-yaw)/60)))
 if(!active||intermission||victory)return
 const t=Date.now(),down=[]
 for(const b of fleet){
  if(!(b.hp>0)||horde&&b.rise<.3)continue
  let far
  if(horde){const c=Math.cos(angle(b.base-g.a)*Math.PI/180);far=Math.sqrt(Math.max(0,b.distance**2+g.d**2-2*b.distance*g.d*c))/GROUND}
  else{if(b.behind)continue;far=Math.hypot(b.x-at.x,b.y-at.y)/R}
  if(far>=1)continue
  const prior=b.hp,loss=Math.round(100*(1-.6*far)*(1+.15*me.l)*(1+.12*(horde?0:chapter-1)))
  b.hp=Math.max(0,prior-loss);b.loss=loss;b.hit='body';b.core=false;if(coop&&b.boss)coop.dmg+=Math.min(loss,prior)
  stats.hits++;vfx.text(b.x,(horde?b.topY:b.y)-12,'−'+Math.min(loss,prior),'#ffb347')
  if(horde){b.part='chest';react(b,t);b.staggerAt=b.shovedAt=t;b.shove=b.boss?.4:b.giant?.9:1.6;vfx.sparks(b.x,b.y,'#5a0a0a',12)}
  // A close hit breaks off the attack it was winding up.
  if(b===attacker&&b.hp&&!b.boss){b.attack=Infinity;b.recover=0;attacker=null}
  if(!b.hp)down.push(b)
 }
 if(!down.length)return
 for(const b of down){stats.kills++;fell(b,down.length>2?3:down.length)}
 cue(horde?'death':'kill')
 if(down.length>1)toast(T('LỰU ĐẠN HẠ ','GRENADE ×')+down.length+(en?'':' MỤC TIÊU'),'good')
 settle()
}
function dist(x,y,a,b){let u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(y-a[1])*v)/(u*u+v*v||1)));return Math.hypot(x-a[0]-u*t,y-a[1]-v*t)}
function zone(){
 if(team&&!foes.length&&(target<0||target%2===team.index%2))return 'miss'
 if(!pose||online&&performance.now()-seen>500)return 'miss'
 if(online&&foes.length&&!foe)return 'miss'
 let {head,r,lines}=pose
 if(head&&Math.hypot(ax-head[0],ay-head[1])<=r)return 'head'
 for(let [a,b,d,z] of lines)if(dist(ax,ay,a,b)<=d)return z
 return 'miss'
}
function detect(){
 if(video.readyState<2||performance.now()-seen<85)return
 seen=performance.now()
 let all=model.detectForVideo(video,seen).landmarks;pose=null;target=-1;foe=false
 if(!all.length)return
 let k=zoom*Math.max(w/video.videoWidth,h/video.videoHeight),W=k*video.videoWidth,H=k*video.videoHeight
 // Two people in view: use the one nearest the crosshair.
 let pick=all.map(q=>q.map(a=>a.visibility>.55?[a.x*W+(w-W)/2,a.y*H+(h-H)/2]:null)).map((p,i)=>[p,all[i]]).filter(([p])=>p[11]&&p[12])
 if(!pick.length)return
 const near=([p])=>Math.hypot((p[11][0]+p[12][0])/2-ax,Math.max(0,Math.min((p[11][1]+p[12][1])/2,p[24]?.[1]??h)-ay))
 pick.sort((u,v)=>near(u)-near(v))
 let [p,raw]=pick[0]
 if(online){look=outfit(video,raw);lookAt=performance.now();foe=!!look&&foes.some(f=>alike(f,look)>=.58)}
 let mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],s=Math.max(16,Math.hypot(p[11][0]-p[12][0],p[11][1]-p[12][1])),shoulder=mid(p[11],p[12])
 let lines=[]
 for(let i of [11,12,13,14,23,24,25,26])if(p[i]&&p[i+2])lines.push([p[i],p[i+2],s*(i<20?.14:.19),i<20?'arm':'leg'])
 if(p[23]&&p[24])lines.push([mid(shoulder,mid(shoulder,mid(p[23],p[24]))),mid(p[23],p[24]),s*.42,'body'])
 else lines.push([shoulder,[shoulder[0],shoulder[1]+s*.45],s*.34,'body'])
 if(team)target=shirt(video,raw,team.size)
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
// Sniper scope: black surround, round lens with a thin crosshair and a little recoil wobble.
function scopeView(kick){
 const r=Math.min(w*.152,h*.32),x=w/2+kick*6,y=h/2+kick*10
 ctx.save();ctx.strokeStyle='#101417';ctx.lineWidth=6;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke()
 const g=ctx.createRadialGradient(x,y,r*.75,x,y,r);g.addColorStop(0,'#0000');g.addColorStop(1,'#000c');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
 ctx.strokeStyle='#000';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x+r,y);ctx.moveTo(x,y-r);ctx.lineTo(x,y+r);ctx.stroke()
 ctx.lineWidth=4;for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(x+s*r,y);ctx.lineTo(x+s*r*.35,y);ctx.moveTo(x,y+s*r);ctx.lineTo(x,y+s*r*.35);ctx.stroke()}
 ctx.fillStyle='#ff3b1a';ctx.beginPath();ctx.arc(x,y,1.8,0,7);ctx.fill();ctx.restore()
}
// ---- Diagnostics for "the game froze / fire does nothing" reports from phones ----
const diag={errors:[],blocks:[],restarts:0,frames:0,lastFrame:0,fps:0,fpsAt:0}
window.__diag=diag
addEventListener('error',e=>diag.errors.push((e.message||'error')+' @'+(e.filename||'').split('/').pop()+':'+e.lineno))
addEventListener('unhandledrejection',e=>diag.errors.push('promise: '+(e.reason?.message||e.reason)))
function blocked(why,left){
 const t=Date.now();diag.blocks=diag.blocks.filter(b=>t-b.t<2500);diag.blocks.push({t,why})
 // Normal short waits (reloading, switching gun, between waves) are not reported.
 const normal=(why==='reload'&&left<4000)||why==='swap'||why==='wave'||why==='won'
 if(!normal&&diag.blocks.filter(b=>b.why===why).length>=3){diag.last=why+' '+new Date().toLocaleTimeString();tell(T('Không bắn được: ','Cannot fire: ')+why)}
}
function screenName(){return active?'trận '+mode:!$('panel').hidden?'menu: '+(box.querySelector('h2')?.textContent||'').slice(0,24):'màn hình chính'}
{let last=performance.now();setInterval(()=>{const n=performance.now(),gap=n-last-500;last=n
 if(gap>1200&&!document.hidden){const r={s:Math.round(gap/100)/10,w:screenName(),v:'3.6.1',t:new Date().toLocaleTimeString().slice(0,5),fps:diag.fps,g3:realReady()?'ok':'off'};diag.stall=r;try{localStorage.photonStall=JSON.stringify(r)}catch{}}},500)}
function stallText(){try{const r=diag.stall||JSON.parse(localStorage.photonStall||'null');return r?'Đơ gần nhất: '+r.s+'s · '+r.w+' · '+r.t+' · 3D '+r.g3+' · '+r.v:''}catch{return ''}}
function diagText(){
 return (stallText()?stallText()+'<br>':'')+'v3.6.1 · fps '+diag.fps+' · 3D '+(realReady()?'ok':'off')+' · restarts '+diag.restarts+(diag.last?' · blocked '+diag.last:'')+(diag.errors.length?'<br>'+diag.errors.slice(-3).join('<br>'):'')
}
// Watchdog: if the game loop stopped while playing, start it again.
setInterval(()=>{if(active&&!pauseAt&&!document.hidden&&diag.lastFrame&&performance.now()-diag.lastFrame>1500){diag.restarts++;cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)}},1000)
let lastGrowl=0,lastFoot=0,corpses=[],lightAt=0,lightCtx
// Camera picture in a dark room: measure it every 1.5 s and lift brightness so targets stand out.
function autoLight(){
 if(!video.srcObject||video.readyState<2||performance.now()-lightAt<1500)return
 lightAt=performance.now()
 try{
  lightCtx??=document.createElement('canvas').getContext('2d',{willReadFrequently:true});lightCtx.canvas.width=16;lightCtx.canvas.height=9
  lightCtx.drawImage(video,0,0,16,9);const p=lightCtx.getImageData(0,0,16,9).data;let s=0
  for(let i=0;i<p.length;i+=4)s+=p[i]*.3+p[i+1]*.59+p[i+2]*.11
  const avg=s/(p.length/4),k=avg<35?2:avg<60?1.6:avg<85?1.25:1
  video.style.filter=k>1?'brightness('+k+') contrast(1.12) saturate(.9)':''
 }catch{}
}
function drawCorpses(){
 if(!horde||!corpses.length)return
 const now2=Date.now(),f=focalWidth(w,h)*.67*zoom/57.3;corpses=corpses.filter(k=>now2-k.t<1200)
 for(const k of corpses){ctx.save();ctx.translate(-angle(yaw-k.yaw)*f,(pitch-k.pitch)*f);corpse(ctx,k.b,now2-k.t);ctx.restore()}
}
function spawn(){
 if(horde)cue('earth')
 const t=Date.now()
 fleet=makeWave(wave,yaw,t,campaign?0:++sequence,campaign&&!horde?chapter:1)
 if(campaign&&!horde)for(const b of fleet)if(b.boss){b.vi=CH[chapter-1].boss;b.en=CH[chapter-1].bossEn}
 bot=fleet[0];other=bot;attacker=null;intermission=0;lootAt=0
 if(coop)for(const b of fleet)if(b.boss){coop.bossLife=b.life;b.life=b.hp=b.life*Math.max(1,coop.active||1)}
 if(horde)for(const [i,b] of fleet.entries()){
 b.variant=(wave-1+i)%4
 b.vi=b.boss?'Chúa dung nham':b.kind==='G'?'Quỷ đá':'Xác sống'
 b.en=b.boss?'Magma lord':b.kind==='G'?'Golem':'Zombie'
 b.period=b.boss?1940:wave<=2?2700:wave<=4?2200:1800;b.calm=wave<=2?7000:wave<=4?4000:2450 // early zombies give the player time
 }
 if(campaign){
 tell(T('ĐỢT ','WAVE ')+wave+' / 10  ·  '+(en?bot.en:bot.vi))
 if(bot.boss)cue('alert')
 music.setMood(fleet.some(b=>b.boss))
 }
}
function explode(x,y,big=false){
 if(big&&stats)stats.boss=(stats.boss||0)+1
 vfx.boom(x,y,big?2:1,big?'#ff6a3d':'#7ff6ff');vfx.vibrate(big?[60,40,90]:35)
 for(let i=0;i<32;i++)parts.push({x,y,v:Math.random()*6-3,u:Math.random()*6-3,b:Date.now()})

}
// ---------- Co-op drone hunt (Làm Chơi room server, kind 'coop') ----------
// Each phone fights its own drones; the server shares the team's wave, the boss health pool and rescues.
async function coopCall(a,extra={}){
 const res=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'coop',a,key,code,...extra}),signal:timeout(6000)})
 return res.json()
}
function coopName(){return profile.name||(coop?.index!=null?T('Người chơi ','Player ')+(coop.index+1):'')}
async function coopEnter(a,n,joinCode){
 expand();clearInterval(coopTimer);const id=++epoch
 key=crypto.randomUUID();code=joinCode||'';coop={dmg:0,cleared:0,saved:0,active:1,wave:1,ps:[],fails:0}
 modal(T('Đang vào phòng…','Joining room…'))
 let s
 try{s=await coopCall(a,{size:n,chapter:unlocked(),r:{name:coopName()}})}catch{s={error:'net'}}
 if(id!==epoch)return
 if(s.error==='duel'||(a==='join'&&!s.error&&!s.coop)){coop=null;return duel(true)}
 if(s.error||!s.coop){coop=null;return modal(s.error==='started'?T('Phòng đã bắt đầu chơi.','This room already started.'):s.error==='net'?T('Mất kết nối. Hãy thử lại.','Connection lost. Please retry.'):T('Phòng đầy, sai mã hoặc hết hạn.','Room full, invalid or expired.'))}
 code=s.code;coop.index=s.index;coop.size=s.size;coop.count=s.count;coop.ps=s.ps;coop.chapter=s.chapter;coopLobby();coopApply(s)
 coopTimer=setInterval(coopSync,1000)
}
function coopLobby(){
 if(!coop)return
 modal('<h2>🤝 '+T('Cùng săn drone','Co-op hunt')+'</h2><strong>'+code+'</strong><p id=cseats></p><input id=cname maxlength=18 placeholder="'+T('Tên của bạn','Your name')+'" value="'+(profile.name||'').replace(/["<>&]/g,'')+'"><button class=primary id=invite>'+T('📨 Mời bạn vào phòng','📨 Invite a friend')+'</button><small id=invited></small>'+(coop.index===0?'<button id=cgo disabled>▶ '+T('Bắt đầu','Start')+'</button>':'<p>'+T('Đợi chủ phòng bấm Bắt đầu…','Waiting for the host to start…')+'</p>'))
 $('invite').onclick=async()=>{
  const link=location.origin+'/?room='+code,text=T('Vào săn drone cùng mình! Mã phòng ','Hunt drones with me! Room code ')+code
  try{if(navigator.share){await navigator.share({title:'Bắn Ánh Sáng',text,url:link});return}}catch(e){if(e?.name==='AbortError')return}
  try{await navigator.clipboard.writeText(text+' • '+link);$('invited').textContent=T('Đã chép link, dán vào Zalo/Messenger để gửi bạn','Link copied, paste it to your friend')}
  catch{$('invited').textContent=link}
 }
 $('cname').onchange=()=>{const v=$('cname').value.trim().slice(0,18);if(v){profile.name=v;save()}}
 if($('cgo'))$('cgo').onclick=()=>coopCall('go').then(coopApply).catch(()=>{})
 coopSeats()
}
function coopSeats(){
 if(!$('cseats')||!coop)return
 $('cseats').innerHTML='<span class=seats>'+Array.from({length:coop.size},(_,i)=>'<i class="'+(i<coop.count?'in':'')+'"></i>').join('')+'</span> '+coop.count+'/'+coop.size+'<br>'+coop.ps.map(p=>p.name).join(' · ')+'<br><small>'+T('Chương ','Chapter ')+coop.chapter+' · '+T(CH[coop.chapter-1].vi,CH[coop.chapter-1].en)+'</small>'
 if($('cgo'))$('cgo').disabled=coop.count<2
}
function coopApply(s){
 if(!coop||!s?.coop)return
 const was=coop.start
 Object.assign(coop,{index:s.index,size:s.size,count:s.count,start:s.start,chapter:s.chapter,ps:s.ps,done:s.done,wave:s.wave})
 coop.active=Math.max(1,s.ps.filter(p=>p.on).length)
 if(!was&&s.start){
  // Everyone picks how to aim, then the hunt begins (wave 1 starts right away on each phone).
  chapter=s.chapter;campaign=true;horde=false;recording=false
  modal('<h2>'+T('Vào trận!','Let\'s go!')+'</h2><p>'+s.ps.map(p=>p.name).join(' · ')+'</p>'+(profile.name?'':'<input id=cname maxlength=18 placeholder="'+T('Tên của bạn (không bắt buộc)','Your name (optional)')+'">')+(supported()?'<label><input type=checkbox id=capture'+(localStorage.photonClip!=='0'?' checked':'')+'> '+T('Quay clip khoảnh khắc hay nhất','Save my best moment as a clip')+'</label>':'')+'<button class=primary id=ar>'+T('Camera + xoay 360°','Camera + 360°')+'</button><div class=row><button id=virtual>'+T('360° không camera','360° without camera')+'</button><button id=sim>'+T('Tập bằng tay','Touch practice')+'</button></div>')
  recording=!!$('capture')?.checked
  if($('cname'))$('cname').onchange=()=>{const v=$('cname').value.trim().slice(0,18);if(v){profile.name=v;save()}}
 }
 if(!active)coopSeats()
 if(active&&mode==='drone'){
  const mine=s.ps[s.index]
  if(!me.hp&&mine&&mine.saved>coop.saved){coop.saved=mine.saved;me.hp=50;tell(T('ĐỒNG ĐỘI ĐÃ CỨU BẠN!','A TEAMMATE REVIVED YOU!'));vfx.vibrate([30,30,60])}
  const boss=fleet.find(b=>b.boss)
  if(boss&&s.bossWave===wave&&s.bossMax){
   boss.life=s.bossMax;boss.hp=Math.max(0,Math.min(boss.hp,s.boss-coop.dmg))
   if(!boss.hp)coopBossDown(boss)
  }
 }
}
// The shared boss fell to a teammate's shot: finish it here too.
function coopBossDown(b){
 explode(b.x||w/2,b.y||h/3,true);score+=600;award(20,50);reel?.mark(15)
 fleet=fleet.filter(x=>x!==b);if(attacker===b)attacker=null
 if(fleet.length){bot=selectTarget(fleet);other=bot}
 else{award(5,15);held=false;intermission=Date.now()+1450;coop.cleared=wave;tell(T('CẢ ĐỘI HẠ BOSS!','TEAM DOWNED THE BOSS!'))}
}
async function coopSync(){
 if(!coop||coop.busy)return
 coop.busy=true
 const playing=active&&mode==='drone',sent=coop.dmg,boss=playing&&fleet.find(b=>b.boss)
 try{
  const s=await coopCall('poll',playing?{r:{name:coopName(),score,kills:stats.kills,cleared:coop.cleared,hp:me.hp,saved:coop.saved},dmg:sent,bossWave:boss?wave:0,bossLife:boss?coop.bossLife:0}:{r:{name:coopName()}})
  if(!coop)return
  if(s.error){if(s.error!=='busy'){stop();modal(T('Phòng đã đóng hoặc hết hạn.','The room closed or expired.'))}return}
  coop.dmg-=sent;coop.fails=0;coopApply(s);if(active)coopMates()
 }catch{if(coop&&++coop.fails>8){stop();modal(T('Mất kết nối. Hãy thử lại.','Connection lost. Please retry.'))}}
 finally{if(coop)coop.busy=false}
}
function coopMates(){
 const el=$('mates');if(!coop||!el)return
 el.hidden=false
 const total=coop.ps.reduce((t,p)=>t+p.score,0)
 el.innerHTML='<b>🤝 '+total+'</b>'+coop.ps.map((p,i)=>i===coop.index?'':'<span class="'+(p.down?'down':p.on?'':'off')+'">'+p.name+' '+(p.down?'💀':'❤'+p.hp)+' · '+p.score+'</span>').join('')
}
function coopResult(){
 const ps=[...coop.ps].map((p,i)=>({...p,me:i===coop.index})).sort((a,b)=>b.score-a.score),total=ps.reduce((t,p)=>t+p.score,0)
 return '<div class=teamres><p>🤝 '+T('Điểm cả đội ','Team score ')+'<b>'+total+'</b>'+(coop.done==='won'?' · '+T('Cả đội qua 10 đợt!','Team cleared all 10 waves!'):'')+'</p>'+ps.map((p,i)=>'<p'+(p.me?' class=me':'')+'>'+(i+1)+'. '+p.name+' — '+p.score+' · '+T('hạ ','kills ')+p.kills+'</p>').join('')+'</div>'
}
// ---------- Weekly ranking (Làm Chơi server: /api/scores) ----------
var lastPlay='',serverOn=false
const MODE_NAME={drone:['Chiến dịch','Campaign'],horde:['Zombie','Zombie'],quick:['Nhanh 90s','Sprint 90s']}
function playerKey(){if(!profile.key){profile.key=crypto.randomUUID();save()}return profile.key}
async function submitScore(points,lbMode){
 const el=$('rank');if(!el||!serverOn||!(points>0))return
 if(!profile.name){
  el.innerHTML='<p>'+T('Ghi tên lên bảng xếp hạng tuần:','Put your name on the weekly ranking:')+'</p><div class=row><input id=pname maxlength=18 placeholder="'+T('Tên của bạn','Your name')+'"><button id=pgo class=primary>'+T('Gửi điểm','Submit')+'</button></div>'
  $('pgo').onclick=()=>{const v=$('pname').value.trim();if(!v)return $('pname').focus();profile.name=v.slice(0,18);save();submitScore(points,lbMode)}
  return
 }
 el.innerHTML='<p>'+T('Đang gửi điểm…','Sending score…')+'</p>'
 try{
  const r=await fetch('/api/scores',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:playerKey(),name:profile.name,score:points,mode:lbMode})})
  const j=await r.json()
  if(!$('rank'))return
  $('rank').innerHTML=j.ok?'<p class=goal>🏆 '+T('Hạng ','Rank ')+'#'+j.rank+T(' tuần này',' this week')+' · '+T('điểm cao nhất ','best ')+j.best+'</p>':'<p>'+T('Chưa gửi được điểm, thử lại sau.','Could not send the score.')+'</p>'
 }catch{if($('rank'))$('rank').innerHTML=''}
}
async function board(lbMode='drone'){
 modal('<h2>🏆 '+T('XẾP HẠNG TUẦN','WEEKLY RANKING')+'</h2><div class=row id=lbtabs>'+Object.entries(MODE_NAME).map(([k,v])=>'<button data-m='+k+(k===lbMode?' class=primary':'')+'>'+T(v[0],v[1])+'</button>').join('')+'</div><ol id=lb><li>'+T('Đang tải…','Loading…')+'</li></ol><small id=lbinfo></small>')
 box.querySelectorAll('#lbtabs button').forEach(b=>b.onclick=()=>board(b.dataset.m))
 try{
  const j=await (await fetch('/api/scores?mode='+lbMode+'&key='+playerKey(),{cache:'no-store'})).json()
  if(!$('lb'))return
  const days=Math.max(0,Math.ceil((j.ends-Date.now())/86400e3))
  $('lb').innerHTML=j.top.length?j.top.map((r,i)=>'<li class="'+(j.me&&r.name===j.me.name&&r.score===j.me.score?'me':'')+'"><b>'+(['🥇','🥈','🥉'][i]||(i+1)+'.')+'</b> <span></span><i>'+r.score+'</i></li>').join(''):'<li class=empty>'+T('Tuần mới vừa bắt đầu — chưa có ai. Hãy là người đầu tiên!','New week — nobody yet. Be the first!')+'</li>'
  ;[...$('lb').querySelectorAll('li span')].forEach((sp,i)=>sp.textContent=j.top[i].name)
  $('lbinfo').textContent=(j.me?T('Bạn: hạng #','You: rank #')+j.me.rank+' · '+j.me.score+'  •  ':'')+T('Bảng mới sau ','Resets in ')+days+T(' ngày',' days')
 }catch{if($('lb'))$('lb').innerHTML='<li>'+T('Không tải được bảng xếp hạng.','Could not load the ranking.')+'</li>'}
}
// Share a picture of the result (Zalo, Messenger, Facebook…)
async function shareCard(r){
 const c=document.createElement('canvas');c.width=1080;c.height=1080;const g=c.getContext('2d')
 const bg=g.createLinearGradient(0,0,0,1080);bg.addColorStop(0,'#0b2540');bg.addColorStop(1,'#040a14');g.fillStyle=bg;g.fillRect(0,0,1080,1080)
 try{const art=$('art')?.querySelector('canvas');if(art)g.drawImage(art,140,560,800,800*art.height/art.width)}catch{}
 g.textAlign='center';g.fillStyle='#5febff';g.font='900 92px system-ui,sans-serif';g.fillText('BẮN ÁNH SÁNG',540,170)
 g.fillStyle='#fff';g.font='700 48px system-ui,sans-serif';g.fillText(r.victory?T('CHIẾN THẮNG 10/10','VICTORY 10/10'):r.mode==='drone'?T('Đợt ','Wave ')+r.wave+'/10':T(MODE_NAME[r.mode][0],MODE_NAME[r.mode][1]),540,260)
 g.fillStyle='#ffd34d';g.font='900 220px system-ui,sans-serif';g.fillText(r.score,540,480)
 g.fillStyle='#cfe8ff';g.font='600 42px system-ui,sans-serif';g.fillText(T('Hạ ','Kills ')+r.kills+(r.mode==='drone'?'  •  '+T('Chương ','Chapter ')+r.chapter:''),540,550)
 g.fillStyle='#fff';g.font='700 44px system-ui,sans-serif';g.fillText(T('Thử vượt điểm mình nhé: ','Beat my score: ')+location.host,540,1030)
 const blob=await new Promise(res=>c.toBlob(res,'image/png'))
 const file=new File([blob],'ban-anh-sang.png',{type:'image/png'}),text=T('Mình được ','I scored ')+r.score+T(' điểm Bắn Ánh Sáng! Chơi ở ',' in Bắn Ánh Sáng! Play at ')+location.origin
 try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],text});return}}catch(e){if(e?.name==='AbortError')return}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ban-anh-sang.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
// Results screen: show what the coins are for next.
function nextGoal(){
 const want=guns.map((g,i)=>[i,price[i]||0]).filter(([i,c])=>!has(i)&&c).sort((a,b)=>a[1]-b[1])[0]
 if(!want)return ''
 const [g,c]=want,left=c-profile.coins
 return '<p class=goal>'+(left>0?T('Còn ','Need ')+left+' 🪙 '+T('nữa để mua ','more for ')+guns[g][0]:'✅ '+T('Đủ xu mua ','You can buy ')+guns[g][0]+T(' trong Kho súng!',' in the Armory!'))+'</p>'
}
function finish(){
 const pending=reel?.finish();reel=null;const teamBox=coop?coopResult():''
 // Daily missions and chapter progress.
 progress('kills',stats.kills);progress('head',stats.head);progress('boss',stats.boss||0);progress('rounds',1)
 if(campaign&&!horde)progress('wave',victory?10:wave-1,true)
 if(stats.shots>=10)progress('acc',Math.round(100*stats.hits/stats.shots),true)
 progress('streak',stats.best||0,true)
 let unlockedNow=''
 if(victory&&campaign&&!horde){
  const bonus=100*chapter;award(bonus,100)
  if(chapter===unlocked()&&chapter<CH.length){profile.chapter=chapter+1;save();unlockedNow=T('Mở khóa chương ','Unlocked chapter ')+(chapter+1)+': '+T(CH[chapter].vi,CH[chapter].en)}
  unlockedNow='<p>'+T('Thưởng chương ','Chapter bonus ')+'+'+bonus+' 🪙'+(unlockedNow?'<br><b>'+unlockedNow+'</b>':'')+'</p>'
 }
 const record=horde?'hordeBest':campaign?'photonCampaignBest':'droneBest';const best=Math.max(score,Number(localStorage[record])||0);localStorage[record]=best;stop()
 modal('<h2>'+(victory?T('CHIẾN THẮNG • 10/10','VICTORY • 10/10'):campaign?T('Dừng ở đợt ','Reached wave ')+wave+'/10':T('Kết thúc','Round over'))+'</h2>'+(campaign&&!horde?'<small>'+T('Chương ','Chapter ')+chapter+' · '+T(CH[chapter-1].vi,CH[chapter-1].en)+'</small>':'')+'<strong>'+score+'</strong>'+teamBox+unlockedNow+nextGoal()+'<p>'+T('Hạ ','Kills ')+stats.kills+' · '+(horde?T('Trúng đầu ','Headshots '):T('Trúng lõi ','Core hits '))+stats.head+' · '+T('Chính xác ','Accuracy ')+Math.round(100*stats.hits/Math.max(1,stats.shots))+'% ('+stats.hits+'/'+stats.shots+')</p><p>'+T('Kỷ lục trên máy','Device best')+' • '+best+'</p><div>+'+earn+' 🪙　+'+xp+' XP　·　LV '+level()+'</div><div id=rank></div><div id=clip></div><div class=row><button id=again class=primary>'+T('🔁 Chơi lại','🔁 Play again')+'</button><button id=shareScore>'+T('📤 Chia sẻ','📤 Share')+'</button></div><button id=shopAfter>'+T('Kho súng','Armory')+'</button><button id=board2>'+T('🏆 Xếp hạng tuần','🏆 Weekly ranking')+'</button>')
 $('shopAfter').onclick=shop
 $('board2').onclick=()=>board(lbMode)
 const lbMode=horde?'horde':campaign?'drone':'quick',shot={score,wave,victory,chapter,kills:stats.kills,mode:lbMode}
 $('shareScore').onclick=()=>shareCard(shot)
 if(!teamBox)submitScore(score,lbMode)
 const el=$('clip');pending?.then(blob=>present(blob,el,T))
 recording=false
}
function ping(delta){
 if(muted||!ac||ac.state!=='running'||!ac.createStereoPanner)return
 const osc=ac.createOscillator(),gain=ac.createGain(),pan=ac.createStereoPanner()
 const at=ac.currentTime
 pan.pan.value=Math.max(-1,Math.min(1,delta/55))
 osc.frequency.value=470+230*(1-Math.abs(delta)/180)
 gain.gain.setValueAtTime(.001,at);gain.gain.linearRampToValueAtTime(.045,at+.015)
 gain.gain.exponentialRampToValueAtTime(.001,at+.16)
 osc.connect(gain).connect(pan).connect(ac.destination);osc.start();osc.stop(at+.18)
}
// Touch aiming on a phone is hard: when a drone is close to the crosshair, gently pull the view onto it.
function assist(){
 if(control!=='touch'||!bot||bot.behind||profile.assist===false)return
 const dx=bot.x-w/2,dy=bot.y-h/2,d=Math.hypot(dx,dy),r=Math.min(w,h)*.22
 if(d<3||d>r)return
 const f=focalWidth(w,h)*.67*zoom,k=.09*(1-d/r*.5)
 yaw=angle(yaw+Math.atan(dx/f)*180/Math.PI*k);pitch=Math.max(-75,Math.min(75,pitch+Math.atan(-dy/f)*180/Math.PI*k))
}
function drones(t){
 if(control==='camera'&&performance.now()>=rotatingUntil){
 const step=tracker(video,performance.now())
 if(step){
 yaw=angle(yaw+step.yaw);pitch=Math.max(-75,Math.min(75,pitch+step.pitch))
 lastSample=performance.now()
 }
 }
 if(!video.srcObject){
 let bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#071631');bg.addColorStop(.63,'#637ba1');bg.addColorStop(.76,'#ffb474');bg.addColorStop(1,'#121d35');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
 let horizon=h*.5+Math.tan(pitch*Math.PI/180)*focalWidth(w,h)*.67*zoom
 let sun=w*.7-angle(yaw)*w/90
 ctx.fillStyle='#ffdb9f';ctx.beginPath();ctx.arc(sun,horizon-h*.09,h*.10,0,7);ctx.fill()
 for(let layer=0;layer<2;layer++){
 let step=layer?56:32,off=yaw*w/90
 for(let i=Math.floor(off/step)-1;i<(w+off)/step+1;i++){
 let x=i*step-off,y=horizon+h*(-.2+layer*.1+Math.sin(i*11.36+layer)*.13)
 ctx.fillStyle=layer?'#0b192c':'#293958';ctx.fillRect(x,y,step-1,h*.4)
 ctx.fillStyle=layer?'#edbe7a88':'#bad7ff70'
 for(let j=0;j<4;j++)for(let l=0;l<6;l++)if((i*j+l)%3)ctx.fillRect(x+4+j*step/5,y+7+l*10,4,3)
 }}
 roof(ctx,w,h,yaw,pitch,zoom)
 }
 if(intermission){
 feel.stopEngine()
 $('hint').textContent='';$('dodge').hidden=true
 inWorld(()=>{drawCorpses();debris(t)});return
 }
 for(const b of fleet)(horde?walker:locate)(b,t,yaw,pitch,w,h,zoom)
 bot=selectTarget(fleet);other=bot
 assist()
 const missing=control==='gyro'&&performance.now()-lastSample>2000
 attacker=threat(fleet,attacker,t,missing,horde)
 let left=attacker?attacker.attack-t:Infinity
 const focus=left<=warningMs?attacker:bot
 const side=Math.max(-.82,Math.min(.82,focus.delta/62))
 if(horde){
  if(!focus.growled&&t-focus.born>250){
   focus.growled=true
   if(left>warningMs&&t-lastGrowl>1400){cue('groan',0,side);lastGrowl=t}
  }
  const stride=Math.floor(focus.step/2)
  if(focus.travel>0&&focus.travel<1&&stride!==focus.stride){
   focus.stride=stride
   if(t-lastFoot>165){cue('step',0,side);lastFoot=t}
  }
 }else if(!muted){
  const near=Math.min(1,focus.scale/(Math.min(h/430,w/(h>w?535:830))*focus.size*zoom)*1.45-.99)
  const dive=focus.strike==='ram'?Math.max(0,Math.min(1,1-left/warningMs)):0
  feel.engine(ac,side,focus.behind?.12:Math.max(0,near),dive)
 }
 if(left<=warningMs&&!attacker.warned){
 // A late frame must still leave time to respond.
 if(left<700){left=warningMs;attacker.attack=t+left}
 attacker.warned=true
 cue(horde?'snarl':'alert',0,Math.sign(attacker.delta)*.65)
 }
 if(left<=560&&!attacker.launched){
 attacker.launched=true
 if(!horde)cue(attacker.strike,0,Math.sign(attacker.delta)*.6)
 }
 if(left<=0){
 const hit=resolveStrike(attacker,me,t)
 if(hit?.loss){
 hurt=t;vfx.shake(11,380);vfx.flash('#ff2a2a',.28);vfx.vibrate([80,30,80]);droneSide=Math.max(-1,Math.min(1,attacker.delta/30));strikeEffect=hit.kind
 cue(horde?'claw':hit.kind==='bolt'?'burst':'crash',0,droneSide)
 navigator.vibrate?.(55)
 tell((horde?T('VẾT CÀO','SLASH'):hit.kind==='ram'?T('VA CHẠM','IMPACT'):T('TRÚNG ĐẠN','HIT'))+'  −'+hit.loss+' HP')
 }else tell(T('NÉ THÀNH CÔNG','EVADED'))
 fleet.push(fleet.splice(fleet.indexOf(attacker),1)[0])
 attacker=null;left=Infinity
 }
 $('radar').hidden=true;$('dodge').hidden=false;$('dodge').classList.toggle('idle',left>warningMs||!!attacker?.avoided)
const lean=worldTilt()
 inWorld(()=>{
 drawCorpses()
 for(const b of fleet.slice().sort((a,b)=>a.scale-b.scale)){
 const {x,y,behind,scale}=b
 if(behind||(lean?Math.hypot(x-w/2,y-h/2)>Math.hypot(w,h)/2+80*scale:x< -80*scale||x>w+80*scale||y< -65*scale||y>h+65*scale))continue
 const alert=b===attacker&&left<=warningMs&&!b.avoided
 if(horde)monster(ctx,b,t,alert)
 else drawShip(ctx,b,t,alert)
 {// Red marker above every target; orange lock ring on the one under the crosshair.
  const top=horde?b.topY-22:y-58*scale,s=Math.max(5,Math.min(10,8*scale+3))
  ctx.fillStyle=alert?'#ff2a10':'#ff3d2e';ctx.strokeStyle='#2a0500';ctx.lineWidth=1.5
  ctx.beginPath();ctx.moveTo(x-s,top-s*1.2);ctx.lineTo(x+s,top-s*1.2);ctx.lineTo(x,top);ctx.closePath();ctx.fill();ctx.stroke()
  if(b===bot&&b.aimed){
   const r=horde?b.tall*.14:Math.max(18,34*scale),cy=horde?b.topY+b.tall*(b.giant?.14:.12):y,spin=(Date.now()%26390)/420
   ctx.save();ctx.strokeStyle='#ffa53d';ctx.shadowColor='#ff8a1e';ctx.shadowBlur=10;ctx.lineWidth=2.5
   for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(x,cy,r,spin+i*2.094,spin+i*2.094+1.3);ctx.stroke()}
   ctx.lineWidth=1.2;ctx.globalAlpha=.6;ctx.beginPath();ctx.arc(x,cy,r*1.25,-spin,-spin+5.6);ctx.stroke();ctx.restore()
  }
 }
 if(!b.boss&&b.hp<b.life){
 const top=horde?b.topY-8:y-40*scale
 line([x-26,top],[x+26,top],5,'#061325')
 line([x-26,top],[x-26+52*b.hp/b.life,top],3,b.color)
 }
 }
 })
 // Danger vignette: the screen edges bleed red as zombies get close, pulsing like a heartbeat.
 if(horde){const near=Math.min(...fleet.map(b=>b.distance??9));const k=Math.max(0,Math.min(1,(3.4-near)/2))
  if(k>0){const beat=.75+.25*Math.max(0,Math.sin(Date.now()/150))**8,g=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.32,w/2,h/2,Math.max(w,h)*.75)
   g.addColorStop(0,'#ff000000');g.addColorStop(1,'rgba(150,0,0,'+(.5*k*beat).toFixed(3)+')');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}}
 if(left<=warningMs)inWorld(()=>incoming(ctx,attacker,left,w,h))
 const {delta,x,y,outside,behind}=bot
 {const n=Date.now();if(outside){if(!outSince)outSince=n;if(n-outSince>2600&&n-viewTold>9000){viewTold=n;toast(horde?T('GIỮ ZOMBIE TRONG KHUNG HÌNH','KEEP THE ZOMBIE IN VIEW'):T('GIỮ MỤC TIÊU TRONG KHUNG HÌNH','KEEP THE TARGET IN VIEW'))}}else outSince=0}
 if(outside){
 if(!missing&&t>nextPing){ping(delta);nextPing=t+1200}
 const a=behind?(delta>0?0:Math.PI):Math.atan2(y-ay,x-ax)+lean
 {const danger=attacker===bot,pulse=.75+.25*Math.sin(t/140),R=Math.min(w,h),ex=ax+Math.cos(a)*(w/2-R*.11),ey=ay+Math.sin(a)*(h/2-R*.2),s=R*.045*pulse+10
 ctx.save();ctx.translate(ex,ey);ctx.rotate(a);ctx.shadowColor=danger?'#ff3b2f':'#ffcf4a';ctx.shadowBlur=16;ctx.fillStyle=danger?'#ff5a3c':'#ffd564';ctx.strokeStyle='#1a0e04cc';ctx.lineWidth=3
 ctx.beginPath();ctx.moveTo(s,0);ctx.lineTo(-s*.65,-s*.72);ctx.lineTo(-s*.3,0);ctx.lineTo(-s*.65,s*.72);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()}
 }
 inWorld(()=>debris(t))
 $('dodge').disabled=t<evade;$('dodge').textContent=t<evade?Math.ceil((evade-t)/1000)+'s':T('NÉ','DODGE')
 let guide=''
 const degrees=Math.round(Math.abs(delta))
 if(outside){
 if(behind||degrees>15||Math.abs(x-ax)>w*.30&&Math.abs(y-ay)<h*.20)guide=(control!=='touch'?(delta>0?T('Xoay phải →','Turn right →'):T('← Xoay trái','← Turn left')):(delta>0?T('← Kéo trái','← Drag left'):T('Kéo phải →','Drag right →')))+'  '+degrees+'°'
 else if(control!=='touch')guide=y<ay?T('↑ Nâng máy','↑ Aim up'):T('↓ Hạ máy','↓ Aim down')
 else guide=y<ay?T('↓ Kéo xuống','↓ Drag down'):T('↑ Kéo lên','↑ Drag up')
 }
 if(control==='camera'&&performance.now()-lastSample>1500)guide=T('Hướng vào vật rõ nét hoặc kéo ngắm','Face a textured surface or drag to aim')
 $('hint').textContent=missing?(stream?T('Mất tín hiệu • Ⅱ → Xoay bằng camera','Signal lost • Ⅱ → Camera steering'):T('Chờ cảm biến • Xoay nhẹ máy','Waiting for motion • Turn slightly')):left<=warningMs&&!attacker.avoided?
 (attacker.behind?T('SAU LƯNG','BEHIND'):horde?T('CÀO','SLASH'):attacker.strike==='ram'?T('LAO TỚI','RAM'):T('ĐẠN TỚI','INCOMING'))+T(' • NÉ!',' • DODGE!'):guide
 $('hint').classList.toggle('danger',left<=warningMs&&!attacker.avoided)
}
function debris(t){
 vfx.draw(ctx,w,h)
 for(let p of parts){let k=(t-p.b)/16;ctx.fillStyle=k%2<1?'#fff7bd':'#ff9037';ctx.fillRect(p.x+k*p.v,p.y+k*p.u+k*k*.04,5,4)}
 parts=parts.filter(p=>t-p.b<560)
}
function supplies(t){
 crate=null
 if(t<me.d&&me.n+me.res===0&&!online)me.d=t
 if(t<me.d){$('loot').hidden=true;lootAt=0;return}
 const k=Math.max(0,Math.floor((t-start)/7500))

 const low=me.n+me.res<8
 let z=low?'ammo':ground?.kind||['mod','ammo','gun','ion','heal'][k%5]
 if(z==='heal'&&me.hp===100||z==='mod'&&me.l>=3)z='ammo'
 if(drop!==z)lootAt=0
 drop=z
 const pool=me.pool||[0,1,2],i=pool.indexOf(me.g),n1=pool[(i+1)%pool.length],g=n1===me.spare.g?pool[(i+2)%pool.length]:n1,label=z==='gun'?guns[g][0]:names()[z]
 $('loot').hidden=!online||t<me.r||!start||t<start
 if(online){
 $('loot').textContent='↓ '+label
 if(start&&t>=start&&me.hp){
 const x=w*.28,y=h*(h>w?.61:.81)
 crate={x,y:y-19};drawLoot(ctx,x,y,t,z,g,label,0,h)
 $('loot').hidden=true
 }
 return
 }
 let x=w*.28,y=h*(h>w?.61:.82),kScale=Math.min(1.45,Math.max(.8,h/390))
 if(mode==='drone'){
 if(!ground||low&&ground.kind!=='ammo'){
 ground=supplySite(yaw,siteIndex++,z)
 lootAt=0
 }
 const point=floorPoint(ground.a,ground.distance,yaw,pitch,w,h,zoom)
 x=point.x;y=point.y
 kScale=Math.max(.74,Math.min(1.65,Math.min(h,w*1.12)/390*5.4/ground.distance*zoom))
 if(point.behind||x<10||x>w-10||y<0||y>h+12){
 lootAt=0
 if(low&&(!me.n||!$('hint').textContent)&&!(attacker?.attack-t<1350)){
 const side=Math.abs(point.delta)>18||point.behind?(point.delta<0?' ←':' →'):y>h?' ↓':' ↑'
 $('hint').textContent=T('Băng đạn','Ammo')+side
 }
 return
 }
 }
 const cy=y-(z==='gun'||z==='ammo'?10:24)*kScale
 crate={x,y:cy}
 if(Math.hypot(x-ax,cy-ay)<34&&!held&&t>=me.r&&!(mode==='drone'&&bot?.aimed)){
 if(!lootAt)lootAt=t
 if(t-lootAt>=700){action('loot',drop);return}
 }else lootAt=0
 drawLoot(ctx,x,y,t,z,g,label,lootAt?(t-lootAt)/700:0,h,kScale)
}
// Quiet reminder under the crosshair, where the eye already is.
function ammoNote(d){
 ctx.save();ctx.font='700 11px system-ui,sans-serif';ctx.textAlign='center';ctx.letterSpacing='1px'
 ctx.globalAlpha=me.n?.85:.65+.35*Math.sin(d*.012);ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.55)';ctx.fillStyle=me.n?'#fff':'#ff5a4d'
 const s=me.n?T('SẮP HẾT ĐẠN','LOW AMMO'):T('HẾT ĐẠN','NO AMMO');ctx.strokeText(s,w/2,h/2+62);ctx.fillText(s,w/2,h/2+62);ctx.restore()
}
function capacity(){return gunStats(me.g,me.mods?.[me.g]).cap+(me.extra||0)}
let swapKey='',loadFrom=null
function hud(t){
 // The counter fills when the new magazine is in, not when the button is pressed.
 const rounds=t<me.r&&loadFrom?.g===me.g?loadFrom.n:me.n
 let key=[realReady(),me.hp,other.hp,me.n,me.g,me.spare.g,me.spare.n,me.res,me.l,me.b,slot,score,me.r>t].join(',')
 if(key!==cache){
 cache=key
 let bar=(n,p)=>p.hp+'<i><span style="height:'+p.hp+'%"></span></i>'
 $('you').innerHTML=bar(T('Bạn','You'),me)
 $('foe').innerHTML=mode==='drone'?T('Điểm','Score')+'  '+score:bar(online?T('Đối thủ','Rival'):T('Bia','Bot'),other)
 const cap=capacity()
 $('ammo').querySelector('b').textContent=rounds+'/'+cap
 $('ammo').querySelector('span').style.height=100*rounds/cap+'%'
 $('ammo').querySelector('small').textContent='+'+me.res
 const nextSwap=[me.spare.g,realReady(),en].join('/')
 if(swapKey!==nextSwap){
 swapKey=nextSwap
 $('swap').ariaLabel=T('Đổi sang ','Switch to ')+guns[me.spare.g][0]
 $('swap').innerHTML=(thumb(me.spare.g)?'<img src="'+thumb(me.spare.g)+'" alt="">':weapon(me.spare.g).replaceAll('id="','id="sp').replaceAll('url(#','url(#sp'))+'<small>⇄</small>'
 }
 $('info').textContent=(guns[me.g][5]?'AUTO':T('ĐƠN','SINGLE'))+'   •   LV '+(me.l+1)+'   •   ION '+me.b
 $('reload').disabled=t<me.r||!me.res||me.n===cap
 $('reload').innerHTML=reloadIcon+(t<me.r?'…':T('NẠP','LOAD'))
 }
 $('notice').textContent=online?(t<start?Math.ceil((start-t)/1000):code+' • '+(pose?T('Đã ngắm','Locked'):T('Tìm đối thủ','Find rival'))):mode==='range'?T('TẬP BẮN','RANGE')+'  •  '+score+' KO':campaign?T('ĐỢT ','WAVE ')+wave+'/10':(control==='gyro'?'360°':'DRONE')+' · '+Math.max(0,Math.ceil((expiry-Date.now())/1000))+'s'
 if(mode==='drone'){
 const info=campaign?T('ĐỢT ','WAVE ')+wave+'/10':Math.max(0,Math.ceil((expiry-Date.now())/1000))+'s'
 const label=intermission?'✓':bot.boss?(en?bot.en:bot.vi)+' '+bot.hp+' • '+T('Pha ','Phase ')+bot.progress: T('Còn ','Left ')+fleet.length
 const status=info+'  ·  '+label+'  ·  '+score
 if($('flight').textContent!==status){
 $('flight').textContent=status
 $('flight').classList.toggle('boss',!!bot.boss&&!intermission);$('flight').style.backgroundImage=bot.boss&&!intermission?'linear-gradient(90deg,'+bot.color+' 0 '+(100*bot.hp/bot.life)+'%,transparent 0)':'none'
 }
 }
 if(mode!=='drone')$('hint').textContent=!team&&t-start<4500?T('Giữ BẮN với VECTOR • Chạm ⇄ để đổi','Hold FIRE with VECTOR • Tap ⇄ to swap'):''
}
function cleanCtx(){
 // A drawing error can leave the canvas half-way through save(): undo any leftover state so the next frame is not dimmed.
 for(let i=0;i<16;i++)ctx.restore()
 const k=cv.width/Math.max(1,w);ctx.setTransform(k,0,0,k,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.shadowBlur=0;ctx.filter='none'
}
function frame(){
 if(!active)return
 try{cleanCtx();frameBody()}catch(e){console.warn('frame',e);frameErrors++;{const m='frame: '+(e?.message||e);if(!diag.errors.includes(m))diag.errors.push(m)}if(active){cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)}}
}
var frameErrors=0
function frameBody(){
 sampleFrames(performance.now())
 {const [sx,sy]=vfx.offset();cv.style.transform=sx||sy?`translate(${sx}px,${sy}px)`:''}
 if(pauseAt){raf=requestAnimationFrame(frame);return}
 let d=Date.now(),t=now()
 if(mode==='drone'){
 if(coop?.done){victory=coop.done==='won';return finish()}
 if(d>=expiry)return finish()
 if(!me.hp&&!coop){if(!deadAt){deadAt=d;vfx.vibrate([120,40,220]);cue('hurt');toast(T('BẠN ĐÃ GỤC','YOU ARE DOWN'),'warn')}if(d-deadAt>1200){deadAt=0;return finish()}}
 if(coop&&!me.hp&&d-(coop.told||0)>600){coop.told=d;tell(T('BẠN ĐÃ GỤC • đồng đội hạ 3 drone để cứu','YOU ARE DOWN • teammates need 3 kills'))}
 if(coop&&intermission&&d>=intermission&&coop.wave<=wave&&d-(coop.told||0)>600){coop.told=d;const ps=coop.ps||[];tell(T('Đợi đồng đội… ','Waiting for team… ')+ps.filter(p=>p.wave>=wave||p.down).length+'/'+ps.filter(p=>p.on).length)}
 if(intermission&&d>=intermission&&!(coop&&coop.wave<=wave)){
 if(wave===10){victory=true;return finish()}
 wave++;spawn()
 }
 }
 ctx.clearRect(0,0,w,h)
 body=sway.update(d,yaw,pitch,zoom)
 if(mode!=='range'){ax=w/2;ay=h/2}
 if(online){try{detect()}catch{stop();modal(T('AI bị gián đoạn. Hãy mở lại phòng.','AI stopped. Reopen the room.'));return}}
 else if(mode==='drone'){autoLight();drones(d)}
 else range()
 if(mode==='drone')inWorld(()=>grenades(d))
 const canPush=d-pushAt>=2200&&d>=locked&&t>=me.r&&!!nearZombie()
 if($('push').hidden===canPush)$('push').hidden=!canPush
 inWorld(()=>supplies(t))
 // Taps arrive in screen coordinates.
 if(crate&&worldTilt()){const a=worldTilt(),x=crate.x-w/2,y=crate.y-h/2;crate={x:w/2+x*Math.cos(a)-y*Math.sin(a),y:h/2+x*Math.sin(a)+y*Math.cos(a)}}
 if(pickup){
 const u=(t-pickup.b)/320
 if(u>=1)pickup=null
 else{ctx.save();ctx.globalAlpha=1-u;ring(pickup.x,pickup.y,18+u*24,'#bfffea',2);ctx.restore()}
 }
 if(held&&guns[me.g][5]&&me.n&&t>=me.t){
  if(online)action('fire')
  else if(!triggerTimer)repeatFire()
 }
 if(me.n)empty=0
 else if(empty&&me.res&&d-empty>1000)action('load')
 const f=feel.recoil(me.g,d-fx)*(!online&&profile.kit.grip?.65:1),load=Math.max(0,(me.r-t)/(me.duration||950)),swapProgress=Math.min(1,(d-swapAt)/420)
 const pushPhase=Math.min(1,Math.max(0,(d-pushAt)/310))
 const lower=pushPhase>.5&&pushPhase<1?Math.sin((pushPhase-.5)*Math.PI*2)**2*.38:0
 const sw=swapProgress<1?Math.sin(Math.PI*swapProgress)**2:lower
 const shown=swapProgress<.5?oldGun:me.g
 const inspect=zoom===1&&!load&&!sw&&d-inspectAt<1500?Math.min(1,1.35*Math.sin(Math.PI*(d-inspectAt)/1500)**2):0
 const swayX=body.x,swayY=body.y
 // Real 3D guns once loaded; aiming down sights shows only the sight ring.
 // Real 3D guns: at the hip, or raised to the eye when aiming (the gun's own sight is the reticle).
 const aim=realReady()?aiming():{ads:0},scoped=zoom>1&&!load&&!sw&&aim.kind==='scope'&&aim.ads>.92
 const thrust=pushPhase<.62?Math.sin(Math.PI*pushPhase/.62)**2:0
 const fallback=!realReady()&&(inspect>.001||thrust>.001)
 if(fallback){ctx.save();ctx.translate(w*(.5-.08*thrust),h*(.7-.13*thrust));ctx.rotate(-inspect*.38);ctx.translate(-w*(.5+.08*inspect),-h*(.7+.1*inspect))}
 let origin=realReady()?(scoped?[w/2,h/2]:realGun(ctx,w,h,shown,f*(zoom>1?.6:1),load,sw,d,zoom,ax,ay,swayX,swayY,inspect,thrust,lowDetail,body,d-fx,(d-throwAt)/THROW)):viewModel(ctx,w,h,shown,f,load,sw,d,zoom,ax,ay,swayX,swayY)
 if(fallback)ctx.restore()
 if(scoped)scopeView(f)
 if(!load&&!sw&&d-throwAt>THROW&&me.hp&&!intermission&&!victory){const low=me.n<=Math.ceil(capacity()*.25);if(low)ammoNote(d)}
 if(!origin){origin=[w*.55,h*.67]
 if(zoom===1||load)origin=fps(ctx,w,h,shown,Math.max(0,f),Math.sin(load*Math.PI),sw,d)
 else ring(w/2,h/2,h*.38,'#081421cc',7)}
 feel.effects(ctx,w,h,d,origin,zoom)
 // Laser sight: a thin green beam from the muzzle to the aim point, brighter near the gun.
 if(!online&&profile.kit.laser&&zoom===1&&!load&&!sw&&origin&&mode!=='range'){
  const [mx,my]=origin,lg=ctx.createLinearGradient(mx,my,ax,ay);lg.addColorStop(0,'rgba(120,255,140,.85)');lg.addColorStop(1,'rgba(120,255,140,.12)')
  ctx.save();ctx.lineCap='round';ctx.shadowColor='#5dff7a';ctx.shadowBlur=8;ctx.strokeStyle=lg;ctx.lineWidth=2.2
  ctx.beginPath();ctx.moveTo(mx,my);ctx.lineTo(ax,ay);ctx.stroke();ctx.shadowBlur=12;ctx.fillStyle='#9dffb0';ctx.beginPath();ctx.arc(ax,ay,2.2,0,7);ctx.fill();ctx.restore()
 }
 let c=(mode==='drone'?bot.aimed:zone()!=='miss')?'#70ffaf':'#fff'
 if(online&&foes.length&&pose&&performance.now()-seen<500){c=foe?(zone()!=='miss'?'#ff5a5a':'#ffb0b0'):'#8b98a8'
  ctx.font='900 13px Arial';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#000b';const tx=foe?T('ĐỐI THỦ','OPPONENT'):T('KHÔNG PHẢI ĐỐI THỦ','NOT A TARGET')
  ctx.strokeText(tx,ax,ay-30);ctx.fillStyle=c;ctx.fillText(tx,ax,ay-30);ctx.textAlign='start'}
 if(realReady()&&aim.ads>.85&&!load){if(aim.kind==='dot'){ctx.save();ctx.shadowColor='#ff2a10';ctx.shadowBlur=8;ctx.fillStyle='#ff3b1a';ctx.beginPath();ctx.arc(ax,ay,2.6,0,7);ctx.fill();ctx.restore()}else if(aim.kind==='low'){ring(ax,ay,5,'#081421cc',3);ring(ax,ay,5,c);ring(ax,ay,1.5,c)}else if(aim.kind!=='scope'){ctx.fillStyle=c;ctx.globalAlpha=.7;ctx.fillRect(ax-1,ay-1,2,2);ctx.globalAlpha=1}}
 else if(zoom>1&&!load){ring(ax,ay,3,'#081421cc',3);ring(ax,ay,2,c)}else{
 const bl=Math.max(0,1-(Date.now()-fx)/240)*9;ring(ax,ay,13+bl,'#00111a99',4);ring(ax,ay,13+bl,c);ring(ax,ay,2,c)
 for(let i=0;i<4;i++){let a=Math.cos(i*1.571),b=Math.sin(i*1.571);line([ax+a*(8+bl),ay+b*(8+bl)],[ax+a*(20+bl),ay+b*(20+bl)],2,c)}}
 if(load){ctx.beginPath();ctx.arc(ax,ay,27,-Math.PI/2,Math.PI*(1.5-2*load));ctx.strokeStyle='#ffcb44';ctx.lineWidth=4;ctx.stroke()}
 if(d-hurt<900||me.hp&&me.hp<35||deadAt){
  const low=me.hp&&me.hp<35?(35-me.hp)/35*(.55+.45*Math.max(0,Math.sin(d/170))**6):0,hit=d-hurt<900?(1-(d-hurt)/900)**1.5:0,dead=deadAt?Math.min(1,(d-deadAt)/500):0
  const k=Math.max(low*.8,hit),g=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*(.3-.15*k),w/2,h/2,Math.hypot(w,h)*.5)
  g.addColorStop(0,'rgba(200,0,0,'+(.6*dead).toFixed(3)+')');g.addColorStop(.55,'rgba(210,0,0,'+Math.min(.9,.12*k+.75*dead).toFixed(3)+')');g.addColorStop(1,'rgba(170,0,0,'+Math.min(.95,.85*k+.9*dead).toFixed(3)+')');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}
 if(d-hurt<340){
 const x=w*(.5+droneSide*.38)
 const burn=ctx.createRadialGradient(x,h*.5,h*.21,x,h*.5,Math.max(h*.65,w*.45))
 burn.addColorStop(0,'#ff301500');burn.addColorStop(1,'#f93312ba')
 ctx.save();ctx.globalAlpha=1-(d-hurt)/340;ctx.fillStyle=burn;ctx.fillRect(0,0,w,h);ctx.restore()
 }
 if(mode==='drone'&&strikeEffect&&d-hurt<470)impact(ctx,w,h,strikeEffect,d-hurt,droneSide)
 if(d>msg&&$('bang').textContent)$('bang').textContent=''
 hud(t)
 if(online&&team&&start){
 $('notice').textContent=t<start?Math.ceil((start-t)/1000):'A '+team.points[0]+' : '+team.points[1]+' B  ·  '+teamName(team.index)+'  ·  '+Math.ceil((start+420000-t)/1000)+'s'
 $('foe').textContent=(team.index%2?'B':'A')+' • '+teamName(team.index)
 $('hint').textContent=!me.hp?T('Hồi sinh ','Respawn ')+Math.max(0,Math.ceil((me.revive-t)/1000)):target<0?T('Tìm áo màu','Find shirt'):teamName(target)+(target%2===team.index%2?T(' • Đồng đội',' • Ally'):' ◎')
 }
 reel?.frame(d,zoom,score)
 raf=requestAnimationFrame(frame)
}
