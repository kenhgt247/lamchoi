// Explosions, sparks, smoke, shockwaves, screen flash and shake. Canvas 2D, screen space.
const parts=[],waves=[]
let flashAt=0,flashColor='#fff',shakeAt=0,shakePower=0
const rnd=(a,b)=>a+Math.random()*(b-a)

// size: 1 = drone, 2 = boss. color: accent of the target.
export function boom(x,y,size=1,color='#7ff6ff'){
 const t=performance.now(),n=Math.round(26*size)
 for(let i=0;i<n;i++){const a=rnd(0,6.283),v=rnd(.15,.62)*size
  parts.push({k:'spark',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-.08,t,life:rnd(420,820),c:Math.random()<.35?color:Math.random()<.5?'#fff3b0':'#ff9b3d',w:rnd(1.6,3.2)})}
 for(let i=0;i<Math.round(10*size);i++){const a=rnd(0,6.283),v=rnd(.02,.09)*size
  parts.push({k:'smoke',x:x+rnd(-8,8),y:y+rnd(-8,8),vx:Math.cos(a)*v,vy:Math.sin(a)*v-.03,t:t+rnd(40,160),life:rnd(900,1500),r:rnd(14,26)*size})}
 for(let i=0;i<Math.round(7*size);i++){const a=rnd(0,6.283),v=rnd(.12,.3)*size
  parts.push({k:'chunk',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-.2,t,life:rnd(700,1100),s:rnd(3,7)*size,r:rnd(0,6),vr:rnd(-.02,.02)})}
 parts.push({k:'fire',x,y,t,life:520*size,r:70*size})
 for(let i=0;i<5*size;i++)parts.push({k:'fire',x:x+rnd(-26,26)*size,y:y+rnd(-22,22)*size,t:t+rnd(20,140),life:rnd(380,620)*size,r:rnd(26,44)*size})
 waves.push({x,y,t,life:420,r:90*size,c:color})
 flash(size>1?'#ffd9a0':'#ffffff',size>1?.45:.22)
 shake(size>1?14:7,size>1?520:260)
}
// Floating text (coins, combo) that rises and fades.
export function text(x,y,str,color='#fff'){parts.push({k:'text',x,y,t:performance.now(),life:900,s:str,c:color})}
export function sparks(x,y,color='#fff3b0',n=8){
 const t=performance.now()
 for(let i=0;i<n;i++){const a=rnd(0,6.283),v=rnd(.1,.35)
  parts.push({k:'spark',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t,life:rnd(160,320),c:color,w:rnd(1.2,2)})}
}
export function flash(color,strength){flashAt=performance.now();flashColor=color;flash.s=strength}
export function shake(power,ms=260){shakeAt=performance.now()+ms;shakePower=Math.max(shakePower*(shakeAt>performance.now()?1:0),power);shake.ms=ms}
// Orange lock-on burst where a shot lands (two rings, like a hit marker).
export function ring(x,y,big=false){const t=performance.now();waves.push({x,y,t,life:big?380:260,r:big?70:42,c:'#ffa53d'},{x,y,t:t+50,life:big?320:220,r:big?44:26,c:'#fff1c2'})}
export function vibrate(pattern){try{navigator.vibrate?.(pattern)}catch{}}
export function clear(){parts.length=waves.length=0;shakePower=0}

// Current shake offset in px.
export function offset(){
 const left=shakeAt-performance.now()
 if(left<=0){shakePower=0;return [0,0]}
 const k=shakePower*left/(shake.ms||260)
 return [rnd(-k,k),rnd(-k,k)]
}

export function draw(c,w,h){
 const t=performance.now(),A=v=>Math.max(0,Math.min(1,v)).toFixed(3)
 c.save()
 for(let i=parts.length;i--;)if(t-parts[i].t>parts[i].life)parts.splice(i,1)
 for(const kind of ['smoke','chunk','fire','spark','text'])for(const p of parts){
  if(p.k!==kind)continue
  const age=t-p.t
  if(age<0)continue
  const u=age/p.life
  if(p.k==='spark'){
   const x=p.x+p.vx*age,y=p.y+p.vy*age+.00035*age*age
   c.globalAlpha=1-u;c.strokeStyle=p.c;c.lineWidth=p.w;c.lineCap='round'
   c.beginPath();c.moveTo(x,y);c.lineTo(x-p.vx*28,y-(p.vy+.0007*age)*28);c.stroke()
  }else if(p.k==='smoke'){
   const x=p.x+p.vx*age,y=p.y+p.vy*age,r=p.r*(1+u*1.6)
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,`rgba(52,54,62,${A(.55*(1-u))})`);g.addColorStop(1,'rgba(40,44,52,0)')
   c.globalAlpha=1;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }else if(p.k==='chunk'){
   const x=p.x+p.vx*age,y=p.y+p.vy*age+.0006*age*age
   c.globalAlpha=1-u*u;c.save();c.translate(x,y);c.rotate(p.r+p.vr*age)
   c.fillStyle='#2b3038';c.fillRect(-p.s/2,-p.s/2,p.s,p.s*.6);c.fillStyle='#ffb25a';c.fillRect(-p.s/2,-p.s/2,p.s*.4,p.s*.25);c.restore()
  }else if(p.k==='text'){
   c.globalAlpha=1-u*u;c.fillStyle=p.c;c.font='800 '+Math.round(Math.min(w,h)*.05)+'px system-ui,sans-serif';c.textAlign='center'
   c.shadowColor='#000';c.shadowBlur=6;c.fillText(p.s,p.x,p.y-u*60);c.shadowBlur=0
  }else if(p.k==='fire'){
   const r=p.r*(.45+Math.sqrt(u)*.9)
   const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
   g.addColorStop(0,`rgba(255,255,235,${A(1-u)})`);g.addColorStop(.25,`rgba(255,214,110,${A(.95*(1-u))})`)
   g.addColorStop(.55,`rgba(255,110,30,${A(.6*(1-u))})`);g.addColorStop(1,'rgba(120,30,5,0)')
   c.globalAlpha=1;c.globalCompositeOperation='lighter';c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2);c.globalCompositeOperation='source-over'
  }
 }
 for(let i=waves.length;i--;){
  const s=waves[i],u=(t-s.t)/s.life
  if(u>1){waves.splice(i,1);continue}
  c.globalAlpha=(1-u)*.8;c.strokeStyle=s.c;c.lineWidth=4*(1-u)+1
  c.beginPath();c.arc(s.x,s.y,s.r*Math.sqrt(u),0,6.283);c.stroke()
 }
 const f=(t-flashAt)/160
 if(f<1&&flash.s){c.globalAlpha=flash.s*(1-f);c.fillStyle=flashColor;c.fillRect(-w-h,-w-h,3*(w+h),3*(w+h))}
 c.restore()
}

// Star-shaped muzzle flash at x,y; power 0..1, angle of the barrel on screen.
export function muzzle(c,x,y,r,power,angle=-.9){
 if(power<=0)return
 c.save();c.translate(x,y);c.rotate(angle);c.globalCompositeOperation='lighter'
 const g=c.createRadialGradient(0,0,0,0,0,r)
 const P=Math.min(1,power).toFixed(3);if(P==='0.000'){c.restore();return}
 g.addColorStop(0,`rgba(255,255,240,${P})`);g.addColorStop(.3,`rgba(255,210,120,${(.85*P).toFixed(3)})`);g.addColorStop(1,'rgba(255,120,30,0)')
 c.fillStyle=g;c.beginPath()
 const n=7,seed=Math.floor(performance.now()/33)
 for(let i=0;i<n*2;i++){
  const a=i/(n*2)*6.283,len=(i%2?.28:(.65+((seed*7+i*13)%10)/22))*r*(i===0?1.7:1)
  c.lineTo(Math.cos(a)*len,Math.sin(a)*len)
 }
 c.closePath();c.fill()
 c.restore()
}
