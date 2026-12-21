import {wrap,project,patrol,focalWidth} from './aim.mjs?v=120'
// Wave plans are deterministic so a player can learn the flanking patterns.
const plans=['S','SS','SA','SGA','B','ASA','GSG','AASG','AGAG','X']
const types={
 S:[38,12,1980,.92,1.12,9,'#45edff','Trinh sát','Scout'],
 A:[58,15,1740,1.06,.79,12,'#ff9343','Tấn công','Striker'],
 G:[85,18,2150,1.23,.49,6,'#93a6ff','Hộ vệ','Guard'],
 B:[310,20,1940,1.91,.58,8,'#ffcb56','BOSS • ATLAS','BOSS • ATLAS'],
 X:[520,22,1840,2.2,.67,10,'#ff60aa','BOSS • ECLIPSE','BOSS • ECLIPSE']
}
// chapter 1..5 makes every wave tougher: more armour, harder hits, faster attacks.
export function makeWave(level,yaw,now,quick=0,chapter=1){
 const ch=Math.max(0,chapter-1)
 const plan=quick?'S':plans[level-1]
 return Array.from(plan,(kind,i)=>{
 const [life,damage,period,size,speed,arc,color,vi,en]=types[kind]
 const base=quick?patrol(quick-1,yaw,now).base:wrap(yaw+[0,level===2?31:level%2?24:56,-87,161][i]*(level%2?1:-1))
 const hp=Math.round((quick&&quick>8?65:life)*(1+.35*ch))
 const ease=quick?1:level<=2?2.1:level<=4?1.35:1 // early waves attack less often
 return {kind,life:hp,hp,damage:Math.round(damage*(1+.15*ch)*(!quick&&level<=2&&!ch?.75:1)),period:Math.round(period*(1-.06*ch)*ease),size,speed,arc:level===1&&i===0?6:arc,color,vi,en,
 boss:kind==='B'||kind==='X',base,born:now,sign:i%2?-1:1,phase:i*1.8,height:quick?[5,12,8,15,6][(quick-1)%5]:'BX'.includes(kind)?9:level===1?5:[8,14,5,11][i],
 attack:Infinity,visible:false,warned:false,hit:false,core:false,progress:1}
 })
}
export function locate(b,t,yaw,pitch,w,h,zoom){
 const age=(t-b.born)*.001
 b.progress=b.boss?(b.hp<=b.life/3?3:b.hp<=b.life*2/3?2:1):1
 const phase=age*b.speed*1.6+b.phase
 const surge=(.5-.5*Math.cos(phase*1.54))**2
 // Anchored to the horizon, independent of the player's current aim.
 const a=wrap(b.base+b.sign*b.arc*Math.sin(phase))
 const lift=Math.sin(age*(b.boss?.66:.89)+b.phase)*.75+Math.sin(age*.49+b.phase)*.25
 const e0=Math.max(2,Math.min(18,b.height+lift*(b.boss?4:b.kind==='A'?7:b.height<=5?3:5)))
 // Keep drones in the sky on every screen shape: map the 2..18° flight band onto the part of
 // the view between just above the horizon and near the top (tall phones see far more sky).
 const f=focalWidth(w,h)*.67,lo=Math.atan(h*.09/f)/rad,hi=Math.atan(h*.33/f)/rad
 const e=lo+(e0-2)/16*(hi-lo)
 let {x,y,delta,behind}=project(a,e,yaw,pitch,w,h,zoom)
 const dive=rush(b,t)
 if(dive&&!behind){
 // Lunge at the player's face (just above the crosshair), not down into the ground.
 x+=(w/2-x)*dive*.86;y+=(h*.4-y)*dive*.86
 }
 const scale=(1+dive*(b.boss?1.5:2.6))*Math.min(h/430,w/(h>w?535:830))*b.size*(1+surge*(b.kind==='A'?.8:b.boss?.21:.36))*Math.min(zoom,b.boss?1.32:2)
 const outside=behind||x<w*.18||x>w*.8||y<h*.24||y>h*.70
 const dx=(w/2-x)/scale,dy=(h/2-y)/scale
 const bank=b.sign*Math.cos(phase)*.18
 const localX=dx*cos(bank)+dy*sin(bank),localY=dy*cos(bank)-dx*sin(bank)
 const tilt=.09*sin(t/510),depth=29*cos(bank*1.1),k=340/(340-depth*cos(tilt))
 const coreX=29*sin(bank*1.1)*k,coreY=-depth*sin(tilt)*k
 const exposed=b.boss?(age%4.2<2.7):b.kind!=='G'||age%4.5<2.5
 Object.assign(b,{elevation:e,x,y,delta,behind,outside,exposed,scale,bank,
 aimed:!behind&&(Math.hypot(localX/32,localY/25)<=1||(Math.abs(localX)>30&&Math.hypot((Math.abs(localX)-49)/20,(b.boss?Math.abs(localY)-19:localY+11)/17)<1)),
 core:!behind&&exposed&&Math.hypot(localX-coreX,localY-coreY)<12})
 return b
}
export function selectTarget(fleet){
 const rank=b=>b.behind?200+Math.abs(b.delta):b.aimed?(b.core?-4:-2):b.outside?100+Math.abs(b.delta):Math.abs(b.delta)/3
 return fleet.reduce((a,b)=>rank(b)<rank(a)?b:a)
}
// One committed strike at a time. Turning away does not reset its clock.
export const warningMs=1050
export function threat(fleet,current,t,missing,horde=false){
 if(missing){
 if(current){current.attack=Infinity;current.warned=false}
 return null
 }
 if(current&&current.hp>0&&fleet.includes(current))return current
 const b=fleet.find(v=>v.hp>0&&!v.outside&&!v.turns)||fleet.find(v=>v.hp>0)
 if(!b)return null
 const count=b.turns||0
 b.strike=horde?'claw':(count+(b.kind==='A'?1:0))%2?'ram':'bolt'
 const delay=Math.max(1460,b.period-(b.progress-1)*150-(fleet.length-1)*85)
 // First strike of a drone comes after a calm moment so the player can find it and shoot first.
 b.attack=Math.max(t+(!count?Math.max(3000,Math.min(b.period,4200)):delay),horde?b.born+(b.calm||2450):0)
 b.warned=b.launched=b.avoided=false
 b.turns=count+1
 return b
}
export function dodgeStrike(b,t,cooldown){
 if(!b?.hp||b.avoided||b.attack-t>warningMs||t>b.attack||t<cooldown)return false
 b.avoided=true
 return true
}
export function resolveStrike(b,me,t){
 if(!b?.hp||!Number.isFinite(b.attack)||t<b.attack)return null
 const loss=b.avoided?0:Math.min(me.hp,b.damage+(b.strike==='bolt'?0:5))
 me.hp-=loss
 b.attack=Infinity;b.recover=t
 return {loss,kind:b.strike}
}
export function rush(b,t){
 if(b.strike==='bolt')return 0
 const left=b.attack-t
 if(left>=0&&left<500)return (1-left/500)**2
 return Math.max(0,1-(t-(b.recover??-1000))/340)**2
}
export function damage(b,loss){
 if(b.core)return loss*2
 return b.exposed?loss:Math.ceil(loss*.5)
}
// Perspective projection of the hull, four articulated nacelles and blade assemblies.
const TAU=Math.PI*2, {cos,sin}=Math, rad=Math.PI/180
const metal='#637890',dark='#162337',ivory='#d0dfe9',ink='#091221'
const meshes=new Map()
function mesh(kind){
 let faces=[]
 function section(x,y,z,r,h,d,color,n=8){
 const ring=(Z,k)=>Array.from({length:n},(_,i)=>[x+r*k*cos(TAU*(i+.5)/n),y+h*k*sin(TAU*(i+.5)/n),Z])
 let a=ring(z-d,.73)
 for(const [dz,k,tone] of [[-.54,1,dark],[.52,1,color],[1,.74,color]]){
 const b=ring(z+dz*d,k)
 for(let i=0;i<n;i++){let j=(i+1)%n;faces.push([[a[i],a[j],b[j],b[i]],tone,Math.round(-sin((i+1)*TAU/n)*34+(dz===1?17:-20))])}
 a=b
 }
 faces.push([a,color,0])
 }
 const boss='BX'.includes(kind),coat=kind==='S'?ivory:kind==='A'?'#db6740':kind==='G'?metal:kind==='B'?'#d2a361':'#795b96'
 for(const s of [-1,1]){
 for(const j of boss?[-1,1]:[-1]){
 const Y=j*(boss?19:12)
 section(34*s,Y*.67,-4,21,5,5,metal,6)
 section(49*s,Y,0,10,11,10,dark)
 section(49*s,Y,10,7,7,2,'light')
 section(49*s,Y,12,4,4,2,ink)
 }
 section(23*s,3,1,10,17,14,coat,6)
 section(24*s,8,15,3,5,2,'light',4)
 if(kind==='G'||boss){
 section(34*s,4,3,6,24,9,coat,6)
 section(34*s,4,13,2,13,1,'light',4)
 }
 }
 section(0,0,0,28,24,20,dark)
 section(0,-14,8,23,10,13,coat)
 section(0,12,11,21,10,11,coat)
 section(0,0,20,18,18,6,metal,12)
 section(0,0,26,15,15,3,ink,12)
 return faces
}
const palette=new Map()
function shade(hex,amount){
 const id=hex+amount
 if(!palette.has(id)){
 const v=parseInt(hex.slice(1),16)
 palette.set(id,'rgb('+[(v>>16)+amount,((v>>8)&255)+amount,(v&255)+amount].join(',')+')')
 }
 return palette.get(id)
}
export function drawShip(c,b,t,alert){
 if(!meshes.has(b.kind))meshes.set(b.kind,mesh(b.kind))
 const light=alert?'#ff422e':b.color,bank=b.bank,ang=bank*1.1,tilt=.09*sin(t/510)
 const ca=cos(ang),sa=sin(ang),ct=cos(tilt),st=sin(tilt)
 function point([x,y,z]){
 const X=x*ca+z*sa,Z=z*ca-x*sa,Y=y*ct-Z*st,D=Z*ct+y*st,k=340/(340-D)
 return [X*k,Y*k,D]
 }
 c.save();c.translate(b.x,b.y);c.scale(b.scale,b.scale);c.rotate(bank)
 let polys=meshes.get(b.kind).map(([verts,color,tone])=>{
 const p=verts.map(point)
 return [p,color==='light'?light:shade(color,tone),p.reduce((a,v)=>a+v[2],0)/p.length]
 })
 for(const s of [-1,1])for(const side of b.boss?[-1,1]:[-1]){
 let x=49*s,y=side*(b.boss?19:12)-9
 for(let i=0;i<14;i++){
 const a=TAU*i/14,d=TAU*(i+1)/14
 const p=[[a,22],[d,22],[d,18],[a,18]].map(([v,r])=>point([x+r*cos(v),y+sin(v)*r*.32,r*sin(v)]))
 polys.push([p,i%4===0?light:dark,20*sin(a)])
 }
 for(let i=0;i<3;i++){
 let a=i*TAU/3+t*.034*s
 const p=[[a,1],[a,18],[a+.25,18],[a+.7,1]].map(([v,r])=>point([x+r*cos(v),y+sin(v)*r*.32,r*sin(v)]))
 polys.push([p,'#daf7ffbe',8*sin(a)])
 }
 }
 polys.sort((a,b)=>a[2]-b[2])
 for(const [p,color] of polys){
 c.fillStyle=color;c.beginPath()
 for(const v of p)c.lineTo(v[0],v[1])
 c.closePath();c.fill()
 }
 const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
 if(b.boss){
 for(let i=0;i<b.progress;i++){
 const a=(i-(b.progress-1)/2)*10
 circle(a,-31,3.3,ink);circle(a,-31,2.3,light)
 }
 }
 const lens=point([0,0,29])
 c.save();c.translate(lens[0],lens[1])
 const beam=b.exposed?light:'#5885af'
 c.shadowBlur=10*b.scale;c.shadowColor=beam;circle(0,0,11,beam);c.shadowBlur=0
 circle(0,0,8,ink);circle(0,0,5.8+sin(t/110),beam);circle(-1,-1,2.8,'#fff')
 if(!b.exposed){
 c.fillStyle='#152943';c.fillRect(-7,-7,14,14)
 c.strokeStyle='#b2e7ff';c.lineWidth=1.8;c.strokeRect(-6,-2,12,9)
 c.beginPath();c.arc(0,-2,4,Math.PI,TAU);c.stroke()
 }
 c.restore()
 if(!b.exposed||b.boss){
 c.strokeStyle=b.exposed?light:'#9bdaff';c.lineWidth=1.8
 for(let i=0;i<6;i++){const a=i*TAU/6+t*.001;c.beginPath();c.arc(0,0,36,a,a+.68);c.stroke()}
 if(!b.exposed)circle(0,0,35,'#76bcff33')
 }
 c.restore()
}
