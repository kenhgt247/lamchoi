// Photon view models. Local axes: right, up, towards the player. Units in cm.
const {sin,cos,PI,hypot}=Math, tau=PI*2
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i])
const mul=(a,s)=>a.map(v=>v*s),unit=a=>mul(a,1/(hypot(...a)||1))
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
function turn([x,y,z],a,b,c){
 let u=x*cos(c)-y*sin(c),v=x*sin(c)+y*cos(c)
 let h=v*cos(a)-z*sin(a),d=v*sin(a)+z*cos(a)
 return [u*cos(b)+d*sin(b),h,d*cos(b)-u*sin(b)]
}
let kit={}
export function equip(next){
 if(JSON.stringify(next)===JSON.stringify(kit))return
 kit={...next}
 render?.reset?.()
 cache.clear()
 meshes.length=0
}
import {kind} from './rules.mjs'
export function model(g,display=false){
 g=kind(g)
 let buf=[],part=0
 const steel=0x414341, black=0x191c1c,edge=0x657585,rubber=0x262926,
 paint=[0,0xf5bb44,0x406148,0x21cfec][kit.skin]||[0xc4ac88,0x596352,0x576371][g], trim=[0x897153,0x998566,0x846646][g],
 light=[0x4cfaff,0xffad37,0xbe8aff][g],cloth=0x30363e
 function vertex(p,n,col,mat){
 buf.push(...p,...n,(col>>16)/255,((col>>8)&255)/255,(col&255)/255,mat,part)
 }
 function quad(a,b,c,d,col,mat,ns){
 let n=unit(cross(sub(b,a),sub(d,a)))
 const q=[a,b,c,d]
 for(let i of [0,1,2,0,2,3])vertex(q[i],ns?ns[i]:n,col,mat)
 }
 function box(x,y,z,w,h,l,col,r=.12,mat=0,roll=0){
 r=Math.min(r,w*.46,h*.46,l*.46)
 let p=[x,y,z],a=w/2,b=h/2,c=l/2
 function loop(k,t){
 let u=a-t,v=b-t,s=r-t*.6
 return [[u-s,v],[-u+s,v],[-u,v-s],[-u,-v+s],[-u+s,-v],[u-s,-v],[u,-v+s],[u,v-s]].map(([X,Y])=>add(p,turn([X,Y,k],0,0,roll)))
 }
 let prev
 for(let [k,t] of [[-c,r],[-c+r,0],[c-r,0],[c,r]]){
 let cur=loop(k,t)
 for(let i=0;i<8;i++){
 let j=(i+1)%8
 if(prev)quad(prev[i],prev[j],cur[j],cur[i],col,mat)
 if(t)quad(cur[i],cur[j],[x,y,z+k],[x,y,z+k],col,mat)
 }
 prev=cur
 }
 }
 // Rounded stitched panels, fingers, optics and arm sections share a swept profile.
 function tube(a,b,r,s,col,mat=0,count=16,cap=true){
 let axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.92?[1,0,0]:[0,1,0])),v=cross(axis,u)
 let radial=i=>add(mul(u,cos(i*tau/count)),mul(v,sin(i*tau/count)))
 for(let i=0;i<count;i++){
 let n=radial(i),m=radial(i+1),p=add(a,mul(n,r)),q=add(a,mul(m,r)),t=add(b,mul(m,s)),o=add(b,mul(n,s))
 quad(p,q,t,o,col,mat,[n,m,m,n])
 if(cap){quad(q,p,a,a,col,mat);quad(o,t,b,b,col,mat)}
 }
 }
 function pad(p,size,col,mat=1,rot=0){
 let pt=(i,j)=>{
 let t=i*tau/12,k=PI*(j/8-.5),d=[cos(t)*cos(k),sin(k),sin(t)*cos(k)]
 return [add(p,turn(d.map((x,h)=>x*size[h]),0,0,rot)),turn(unit(d.map((x,h)=>x/size[h])),0,0,rot)]
 }
 for(let i=0;i<12;i++)for(let j=0;j<8;j++){
 let pts=[pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1)]
 quad(...pts.map(a=>a[0]),col,mat,pts.map(a=>a[1]))
 }
 }
 const cyl=(z,l,r,col,y=0,x=0,mat=0)=>tube([x,y,z],[x,y,z+l],r,r,col,mat,24)
 const ring=(z,l,r,col,y=8)=>tube([0,y,z],[0,y,z+l],r,r,col,0,36,false)
 const front=[-27,-42,-49][g],end=g===0?12:19
 cyl(front-7,10,1.52,black)
 for(let k=0;k<4;k++)cyl(front-7+k*1.15,.7,1.71,k===1?trim:steel)
 cyl(front-2,1,1.64,light,0,0,2)
 // Fore-end and inset cooling slots
 box(0,-.45,(front-8)/2,5.4,6.5,-8-front,paint,1.18)
 for(let i=front+2;i<-9;i+=3.1){
 box(-2.69,.4,i,.22,1.08,2.3,black,.1)
 box(-2.82,.27,i,.09,.18,1.7,trim,.03)
 box(0,2.84,i,3.75,.41,2.15,trim,.16)
 }
 box(0,-1,3,6.6,8,22,trim,1)
 box(0,1.25,3,6.9,4.25,22.4,paint,.74)
 box(0,-2.5,7,5.6,4,end*1.23,black,.55)
 box(0,-1.2,end-2,5.9,6.6,10,steel,.82)
 box(0,-1,end+1,6.3,5.9,6.7,paint,.95)
 // Recessed bolt face, replaceable rubber butt pad and dovetailed cheek rest
 const rear=end+4.36
 box(0,-1,rear,5.4,5.17,.43,steel,.21)
 box(0,-1,rear+.23,4.98,4.7,.36,black,.17)
 for(let i=-3;i<=3;i++)box(0,-1+i*.54,rear+.43,3.27,.27,.24,0x373936,.1,1)
 for(let sign of [-1,1]){
  for(let y of [-2.67,.67]){
   cyl(rear+.36,.23,.29,edge,y,sign*2.01)
   tube([sign*2.01,y,rear+.58],[sign*2.01,y,rear+.61],.17,.17,black,0,6)
  }
  box(sign*2.6,1.68,end+1,.54,.43,5.32,trim,.19)
 }
 box(0,1.77,end+1.01,4.6,.48,5.72,black,.19)
 for(let j=0;j<6;j++)box(0,2,end-1.14+j*.82,4.43,.24,.44,g?trim:steel,.1,1)
 if(g){
  box(0,-.14,15.7,6.22,2.83,3.21,black,.34)
  box(-3.11,-1.3,19.93,.23,2.55,4.88,trim,.1)
  for(let k=0;k<4;k++)box(-3.26,-1.26,18.49+k*.91,.11,1.57,.44,black,.05)
 }
 for(let i=0;i<7;i++)box(-3.47,1,5+i*1.06,.33,2.7,.51,trim,.13)
 box(-3.41,-.2,-1,.19,1.12,8.3,black,.09)
 box(-3.53,-.12,-1,.09,.49,6.6,steel,.04)
 for(let i=0;i<4;i++)box(-3.61,-.12,-3.6+i*.76,.08,.29,.49,trim,.035)
 for(let i=0;i<3;i++)cyl(1+i*.7, .39,1.38,steel,6.4,-3.58)
 cyl(2.83,.18,1.16,black,6.4,-3.58)
 cyl(3.02,.09,.74,trim,6.4,-3.58)
 for(let j=0;j<12;j++){
  const a=j*PI/6
  box(-3.58+1.33*cos(a),6.4+1.33*sin(a),1.85,.21,.33,1.86,black,.08,0,a)
 }
 box(-3.58,6.4,3.14,.19,1,.14,black,.06,0,.65)
 for(let z of [-6,3,12]){
 tube([-3.37,-1.75,z],[-3.7,-1.75,z],.67,.55,steel)
 tube([-3.7,-1.75,z],[-3.73,-1.75,z],.29,.29,black,0,6)
 }
 // Separate sliding carrier and machined rail
 part=1
 box(0,3.28,2,4.7,.57,24,black,.22)
 for(let i=-10;i<14;i+=1.45)box(0,3.73,i,4.22,.6,.93,i>10?trim:steel,.21)
 box(0,3.45,14.55,6.2,.9,1.6,steel,.22)
 for(let x of [-2,2])box(x,3.48,15.4,.54,.36,.24,light,.06,2)
 part=0
 box(0,4.3,-1,5.7,1.3,7.1,black,.3)
 if(g===2||kit.scope){
 for(let i=0;i<6;i++)ring(-11+i*.19,16.5-i*.16,3.65-i*.15,i===0?trim:black)
 for(let z of [-10,-9,1,2,3,4,5])ring(z,.56,3.83,steel)
 for(let k=0;k<3;k++)tube([0,8,5.51+k*.1],[0,8,5.61+k*.1],3.84-k*.43,3.41-k*.43,k===1?trim:black,0,40,false)
 tube([0,11,-2],[0,12.8,-2],1.54,1.44,black)
 tube([-3,8,-2],[-4.6,8,-2],1.34,1.3,steel)
 }else{
 let a=g?3.28:2.65
 for(let sign of [-1,1]){
 box(sign*a,7.55,-1,.42,5.97,1.35,trim,.15)
 box(sign*(a-.51),10.64,-1,.44,1.92,1.35,trim,.15,0,sign*.76)
 box(sign*a,6.32,-.29,.32,.7,.16,light,.06,2)
 }
 box(0,11.23,-1,a*2-1.7,.45,1.35,trim,.15)
 box(0,5.01,-1,2*a+.55,.91,4,steel,.21)
 tube([-a,6.2,-1],[-a-1.25,6.2,-1],1.12,.94,black)
 }
 for(let sign of [-1,1]){
 for(let i of [0,1,2])box(sign*2.38,2.94,8.9+i*1.44,.48,.55,1.05,trim,.1)
 box(sign*2.8,2.81,1.3,.69,.65,5.4,trim,.14)
 box(sign*2.85,3.19,1.6,.28,.14,3.5,light,.04,2)
 cyl(2.53,.21,.29,edge,4.3,sign*2.18)
 }
 for(let i=0;i<5;i++)box(-3.4,-1.3,5+i*1.31,.2,.42,.72,black,.07)
 box(0,3.85,11.45,3.9,.76,3.76,trim,.3)
 box(0,4.22,11.55,3.28,.15,2.83,black,.07)
 for(let i=-1;i<=1;i++)box(i*.73,4.32,11.6,.32,.11,1.8,light,.04,2)
 if(kit.silencer){
 cyl(front-17,12,2.1,black)
 for(let j=0;j<7;j++)cyl(front-16+j*1.6,.6,2.18,j===5?trim:steel)
 }
 if(kit.grip)box(0,-8,-23,3.3,11,4,black,.5)
 box(0,-9,9,4.4,11,5,black,.6)
 if(display&&g!==0){
 box(0,-1,25,4,5,12,steel,.4)
 box(0,-2,32,5.6,9,7,paint,.8)
 box(0,-3,36,5.7,11,1,rubber,.3)
 }
 // Tapered combat jacket. Offset folds follow the forearm instead of rigid rings.
 function sleeve(wrist,elbow,side){
  const line=sub(elbow,wrist),axis=unit(line),across=unit(cross(axis,[0,0,1])),up=cross(axis,across)
  const center=d=>add(wrist,mul(axis,d))
  const band=(d,l,r,s,c,m=1)=>tube(center(d),center(d+l),r,s,c,m,20)
  band(-1.8,6.3,3.55,4.23,0x23272d)
  band(1.1,3.5,3.99,4.48,black)
  band(1.18,.21,4.08,4.11,0x484e56)
  band(3.81,.17,4.46,4.5,0x424950)
  band(4.34,2.1,4.6,5.1,0x30343b)
  band(4.6,1.33,4.83,5.13,0x1f2328)
  const rows=[]
  for(let j=0;j<=36;j++){
   const t=j/36,d=6+(hypot(...line)-6)*t,loop=[]
   for(let i=0;i<24;i++){
    const a=tau*i/24,q=sin(1.36*d+1.75*cos(a*2+d*.17)+sin(a*3-d*.44))
    const r=5.11+t*2.76+.35*sin(a*5+d*.17)+.37*q*(.96-t*.48)
    const dir=add(mul(across,cos(a)),mul(up,sin(a)))
    loop.push(add(center(d),mul(dir,r)))
   }
   rows.push(loop)
  }
  const normals=rows.map((row,j)=>row.map((p,i)=>{
   const tangent=sub(row[(i+1)%24],row[(i+23)%24])
   const length=sub(rows[Math.min(36,j+1)][i],rows[Math.max(0,j-1)][i])
   return unit(cross(tangent,length))
  }))
  for(let j=1;j<rows.length;j++)for(let i=0;i<24;i++){
   const k=(i+1)%24,prev=rows[j-1],loop=rows[j],n=normals[j-1],m=normals[j]
   quad(prev[i],prev[k],loop[k],loop[i],i===5||i===18?0x21262c:cloth,1,[n[i],n[k],m[k],m[i]])
  }
  // Fastening tab, webbing and stitched edge
  let p=add(center(2.55),mul(up,-4.05))
  const [x,y,z]=p,a=side*.68
  box(x,y,z,4.5,2.65,.87,0x191c1b,.36,1,a)
  box(x,y,z+.46,3.81,2.02,.3,0x393e45,.12,1,a)
  for(let i=-2;i<=2;i++)box(x+i*.57*cos(a),y+i*.57*sin(a),z+.67,.22,1.47,.19,rubber,.07,1,a)
 }
 if(!display){
 // Palm on the pistol grip, finger pads curl back around the front strap.
 sleeve([2,-9.5,11],[25,-35,36],1)
 pad([1.5,-8.15,10.2],[4.4,4.32,4.18],0x24282e,1,.42)
 for(let i=0;i<3;i++){
  let y=-6.04-i*1.64
  pad([-2.18,y,7.6],[1.93,1.06,3.34],0x32373f,1,-.19)
  pad([-3.48,y,8.4],[.79,.8,1.54],0x242524)
  pad([-2.57,y,10.43],[1.22,.8,1.18],0x363b42)
 }
 pad([-.54,-7.2,12.61],[3.04,3.56,1.48],0x2c3238,1,.63)
 pad([-.76,-7.32,13.23],[2.65,2.85,1.04],rubber,1,.63)
 for(let i=-1;i<=1;i++)box(-.82+i*.82,-7.25+i*.68,14.22,.61,2.38,.27,0x41484f,.13,1,.67)
 pad([-3.27,-5.22,10.51],[1.33,1.59,3.54],0x353b43,1,-.37)
 tube([-3.69,-4.89,10.68],[-3.65,-3.22,5.23],1.14,.98,0x282d32,1)
 pad([-3.65,-3.22,5.23],[1,1,1.23],0x282922)
 }
 // Energy cell
 part=2
 box(0,-10,-4,4.6,13,6.65,steel,.64)
 for(let i=0;i<5;i++)box(0,-7-i*1.8,-4,4.95,.54,6.9,black,.22)
 box(0,-16.4,-4,5.27,1.35,7.36,trim,.34)
 box(-2.5,-10,-4,.18,7,1,light,.08,2)
 if(kit.mag){
 box(0,-19,-4,5.2,5.4,7,steel,.45)
 box(0,-21,-4,5.4,1.3,7.3,paint,.23)
 }
 if(display)return new Float32Array(buf)
 // Left support arm, cuff, palm, four bent fingers, thumb and protective seams
 // Continuous glove silhouette. Each section follows the hand from cuff to fingertips.
 const shell=0x292e35,leather=0x191e24,welt=0x454b51
 function contour(rows,color){
  const loops=rows.map(([x,y,z,w,h,bank])=>Array.from({length:24},(_,i)=>{
   const a=tau*i/24
   return add([x,y,z],turn([w*cos(a),h*sin(a),0],0,0,bank))
  }))
  const normals=loops.map((row,j)=>row.map((_,i)=>unit(cross(
    sub(row[(i+1)%24],row[(i+23)%24]),
    sub(loops[Math.min(loops.length-1,j+1)][i],loops[Math.max(0,j-1)][i])))))
  for(let j=1;j<loops.length;j++)for(let i=0;i<24;i++){
   const a=loops[j-1],b=loops[j],n=normals[j-1],m=normals[j],k=(i+1)%24
   quad(a[i],a[k],b[k],b[i],color,1,[n[i],n[k],m[k],m[i]])
  }
 }
 part=4
 sleeve([-5.6,-7,-16],[-44,-36,22],-1)
 part=3
 contour([
  [-7,-9,-12,.12,.12,-.5],[-6.5,-8.7,-13,3.46,3.2,-.5],
  [-5.9,-7.4,-15,3.94,3.72,-.48],[-5.3,-6.12,-16.8,4.2,3.89,-.44],
  [-4.85,-5.26,-18.8,4.37,3.64,-.32],[-4.25,-4.9,-21.2,4.26,3.33,-.18],
  [-3.9,-4.54,-23,3.5,2.86,-.1],[-3.45,-4.68,-24.4,2.3,1.85,0],
  [-3.32,-4.6,-25,.05,.05,0]],shell)
 // Dorsal gusset with an inset stitched edge.
 pad([-6.83,-5.35,-14.46],[2.48,1.91,.79],leather,1,-.44)
 pad([-6.87,-5.3,-14.03],[2.12,1.56,.48],0x323840,1,-.44)
 for(let k=0;k<14;k++){
  const stitch=a=>add([-6.85,-5.32,-13.94],turn([2.1*cos(a),1.58*sin(a),0],0,0,-.44))
  tube(stitch(k*tau/14),stitch((k+.6)*tau/14),.05,.05,0x575b5e,1,5)
 }
 // Folded fingers and side reinforcement on the palm.
 for(let i=0;i<4;i++){
  const z=-23.55+i*2.06,y=-4.55-i*.19
  pad([-.85,y,z],[4.05,1.21,1.03],leather,1,.19)
  pad([2.98,y+1.44,z],[1.05,2.46-i*.16,1.01],shell,1,-.18)
  pad([-6.84-i*.39,y-.13,z],[1.07,1.74,.99],0x24292e,1,-.28)
 }
 // Thumb tracks the side of the fore-end. Low profile joint and reinforced tip.
 contour([
  [-5.85,-5.32,-14.5,.03,.03,0],[-5.79,-4.6,-15.3,1.78,1.42,.42],
  [-5.52,-3.36,-16.53,2.28,2.3,.59],[-4.9,-1.8,-18.37,2.03,2.24,.45],
  [-4.52,-.67,-19.83,1.83,1.83,.25],[-4.22,-.23,-21.43,1.59,1.65,.1],
  [-4.1,.08,-22.8,1.64,1.56,0],[-4,.36,-24.37,1.37,1.47,0],
  [-3.9,.46,-25.22,1.12,1.13,0],[-3.9,.45,-25.85,.05,.05,0]],leather)
 pad([-6.27,-2.23,-17.92],[.92,1.84,1.65],shell,1,-.49)
 pad([-5.14,.32,-22.95],[.69,1.05,1.71],0x34393f,1,-.16)
 for(let i=0;i<12;i++){
  let z=-16.6-i*.59,x=-7.61+i*.174,y=-3.87+3.34*sin(i*.143)
  tube([x,y,z],[x+.095,y+.15,z-.32],.052,.052,welt,1,5)
 }
 return new Float32Array(buf)
}
const vertexSource=`
attribute vec3 aP,aN,aC;
attribute float aM,aPart;
uniform mat4 pose[5];
uniform vec2 lens,shift;
varying vec3 norm,pos,base,local;
varying float material;
void main(){
 mat4 t=pose[0];
 if(aPart>3.5)t=pose[4];else if(aPart>2.5)t=pose[3];else if(aPart>1.5)t=pose[2];else if(aPart>.5)t=pose[1];
 pos=(t*vec4(aP,1.)).xyz;
 local=aP;
 norm=mat3(t)*aN;
 base=aC;
 material=aM;
 gl_Position=vec4(pos.xy*lens-shift*pos.z,-1.01*pos.z-3.,-pos.z);
}`
const fragmentSource=`
precision highp float;
varying vec3 norm,pos,base,local;
varying float material;
uniform float flash;
void main(){
 vec3 n=normalize(norm),eye=normalize(-pos);
 if(dot(n,eye)<0.)n=-n;
 vec3 l=normalize(vec3(-.52,.83,.19));
 float key=max(dot(n,l),0.);
 float rim=pow(1.-max(0.,dot(n,eye)),3.);
 vec3 h=normalize(l+eye);
 float metal=1.-step(.5,material);
 float spec=pow(max(dot(h,n),0.),mix(8.,35.,metal));
 vec3 ref=reflect(-eye,n);
 float stripe=smoothstep(.82,.92,abs(ref.x*.6+ref.y*.8));
 vec3 color=base*(vec3(.44,.47,.54)+key*vec3(.79,.76,.68));
 color+=vec3(.85,.93,1.)*(rim*.16+spec*(.09+.29*metal)+stripe*.11*metal);
 float noise=fract(sin(dot(floor(local*20.),vec3(12.9898,78.233,35.22)))*43758.54);
 color+=(noise-.5)*(.058-.023*metal);
 if(material>.5){
  float weave=sin(dot(local,vec3(21.,32.,8.)))*sin(dot(local,vec3(-26.,15.,13.)));
  color+=.023*weave;
  float patternValue=sin(local.x*1.45+sin(local.y*2.))+cos(local.z*1.34+local.y)+sin(local.z*2.+local.x);
  if(local.y < -11.)color*=.92+.09*smoothstep(-.3,.1,patternValue)+.07*smoothstep(1.4,1.8,patternValue);
  float shade=smoothstep(2.7,8.,abs(local.x));
  color*=.7+.3*shade;
  color+=vec3(.055,.063,.076)*rim;
 }else{
  float wear=smoothstep(.72,.96,abs(n.y))*.08+rim*.13;
  color+=vec3(1.,.91,.72)*wear*(.4+noise);
  color*=.77+.23*smoothstep(1.,3.6,abs(local.x)+abs(local.y-3.));
 }
 // Cool night grade with a cyan edge so the gun sits in the scene instead of on top of it.
 if(material<1.5){color*=vec3(.8,.85,.97);color+=vec3(.08,.3,.42)*rim*.4;}
 color+=vec3(.13,.57,.83)*flash*smoothstep(5.,36.,-local.z);
 if(material>1.5)color=base*1.23;
 gl_FragColor=vec4(color,1.);
}`
const sat=x=>Math.min(1,Math.max(0,x)),smooth=x=>sat(x)**2*(3-2*sat(x))
const axes=[[1,0,0],[0,1,0],[0,0,1]]
// Hip-fire placement of the gun and hands. Units: cm and radians.
// Landscape keeps the original framing. Portrait phones get a smaller, lower,
// flatter gun so it sits in the bottom-right corner and leaves the buttons clear.
export const VIEW={
 landscape:{x:12.5,y:-13.4,z:-49,yaw:.205,pitch:.123,roll:.045,breathe:1},
 portrait:{x:12,y:-17,z:-40,yaw:.3,pitch:.2,roll:.08,breathe:1,tuck:1}
}
export function positions(g,kick,load,sw,time,ads,sx=0,sy=0,portrait=false){
 g=kind(g)
 const V=portrait?VIEW.portrait:VIEW.landscape,hip=1-ads,b=V.breathe
 const p=1-sat(load),take=smooth(p/.25),back=smooth((p-.68)/.32)
 const lift=take-back,drop=smooth((p-.19)/.23)-smooth((p-.48)/.23)
 const reach=drop*(smooth((p-.36)/.17)*10-6)
 const roll=sx*1.3+(V.roll+sin(time*.0011)*.012*b)*hip-.81*lift+.24*sw
 const yaw=-sx+(V.yaw+sin(time*.0009)*.008*b)*hip-.33*lift
 const pitch=-sy+(V.pitch+sin(time*.00245)*.01*b)*hip+kick*[.094,.047,.12][g]+.12*lift-.46*sw
 const offset=[(V.x+sin(time*.00165)*.35*b)*hip+3*lift,
 (V.y+sin(time*.00245)*.45*b)*hip-8*ads+5*lift-31*sw,
 V.z*hip-51*ads+kick*2.7-6*lift]
 function matrix(x,y,z,a=0){
 const m=axes.flatMap(v=>[...turn(turn(v,0,0,a),pitch,yaw,roll),0])
 return [...m,...add(offset,turn([x,y,z],pitch,yaw,roll)),1]
 }
 const slide=kick*3.7+2.7*sin(PI*smooth((p-.73)/.2))
 const hand=take-smooth((p-.76)/.24)
 const shift=[hand*1.7+reach,-hand*6-drop*24,hand*15+drop*5]
 const wrist=[-5.6,-7,-16],arm=.72*lift-.2*drop
 const pivot=add(shift,sub(turn(wrist,0,0,-.2*drop),turn(wrist,0,0,arm)))
 // tuck: hide the support hand below the frame while idle; it rises in for reloads.
 const tuck=(V.tuck||0)*hip*(1-smooth(lift/.35)),away=[-20*tuck,-120*tuck,-30*tuck]
 return [...matrix(0,0,0),...matrix(0,0,slide),
 ...matrix(reach,-drop*24,drop*5,-.2*drop),
 ...matrix(...add(shift,away),-.2*drop),...matrix(...add(pivot,away),arm)]
}
function makeRig(){
 const surface=document.createElement('canvas')
 const gl=surface.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true})
 if(!gl)return null
 const program=gl.createProgram()
 for(let [kind,src] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
 let s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
 gl.attachShader(program,s);gl.deleteShader(s)
 }
 surface.addEventListener('webglcontextlost',e=>{e.preventDefault()});surface.addEventListener('webglcontextrestored',()=>{render=undefined})
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST)
 const offset=gl.getUniformLocation(program,'shift')
 const pose=gl.getUniformLocation(program,'pose[0]'),lens=gl.getUniformLocation(program,'lens'),flash=gl.getUniformLocation(program,'flash')
 const layout=[['aP',3,0],['aN',3,3],['aC',3,6],['aM',1,9],['aPart',1,10]].map(([key,size,start])=>[gl.getAttribLocation(program,key),size,4*start])
 const models=[]
 let ads=0,last=0
 const draw=(ctx,w,h,g,kick,load,sw,time,zoom,ax=w/2,ay=h/2,sx=0,sy=0)=>{
 g=kind(g)
 if(gl.isContextLost())return null
 const scale=Math.min(devicePixelRatio||1,1240/w,1160/h)
 const W=Math.round(w*scale),H=Math.round(h*scale)
 if(surface.width!==W||surface.height!==H){surface.width=W;surface.height=H;gl.viewport(0,0,W,H)}
 if(!models[g]){
 const verts=model(g),vbo=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW)
 models[g]={vbo,count:verts.length/11}
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,models[g].vbo)
 for(let [i,size,start] of layout){
 gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,44,start)
 }
 const aim=zoom>1&&!load&&!sw?1:0
 ads+=(aim-ads)*(1-Math.exp(-Math.max(0,time-last)/52));last=time
 let m=positions(g,kick,load,sw,time,ads,sx,sy,h>w),f=Math.min(h*1.01,w*.78)*(1+ads*.5)
 const dx=(ax-w/2)*ads-(h>w?w*.082*(1-ads):0),dy=(ay-h/2)*ads+(h>w?h*.118*(1-ads):0)
 gl.uniform2f(offset,2*dx/w,-2*dy/h)
 gl.uniformMatrix4fv(pose,false,m)
 gl.uniform2f(lens,2*f/w,2*f/h);gl.uniform1f(flash,kick*kick)
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,models[g].count)
 ctx.drawImage(surface,0,0,w,h)
 const z=[-34,-49,-56][g],depth=-m[14]-z*m[10]
 let x=w/2+dx+f*(m[12]+z*m[8])/depth,y=h/2+dy-f*(m[13]+z*m[9])/depth
 if(kick>.32){
 const r=h*.105*kick,glow=ctx.createRadialGradient(x,y,0,x,y,r)
 glow.addColorStop(0,'#ffffff');glow.addColorStop(.22,'#aaffff');glow.addColorStop(1,'#22cfff00')
 ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,r*2,r*2)
 }
 return [x,y]
 }
 draw.reset=()=>{for(const obj of models)if(obj)gl.deleteBuffer(obj.vbo);models.length=0}
 return draw
}
let render
export function viewModel(...args){
 try{if(render===undefined)render=makeRig();return render?.(...args)??cpu(...args)}
 catch(e){console.warn('Using canvas view model',e);render=null}
}
// Software depth buffer for browsers with hardware acceleration unavailable.
// Cache discrete poses, not camera frames. Store only the lower centre of the view.
export function raster(mesh,m,ads,H=430,aspect=1.6,portrait=false){
 const W=Math.round(H*aspect),f=H*(!portrait?(m.length===48?1.11:1.01):Math.min(1.11,aspect*.78))*(1+ads*.5),top=Math.floor(.27*H)
 const pixels=new Uint8ClampedArray(W*(H-top)*4),depth=new Float32Array(pixels.length/4)
 const v=new Float32Array(18)
 for(let i=0;i<mesh.length;i+=33){
 let t=mesh[i+10]*16
 for(let j=0;j<3;j++){
 let q=i+j*11,b=j*6,x=mesh[q],y=mesh[q+1],z=mesh[q+2]
 const X=x*m[t]+y*m[t+4]+z*m[t+8]+m[t+12],Y=x*m[t+1]+y*m[t+5]+z*m[t+9]+m[t+13],Z=-(x*m[t+2]+y*m[t+6]+z*m[t+10]+m[t+14])
 v[b]=W/2+f*X/Z-(portrait?W*.082*(1-ads):0);v[b+1]=H/2-f*Y/Z-top+(portrait?H*.118*(1-ads):0);v[b+2]=1/Z
 x=mesh[q+3];y=mesh[q+4];z=mesh[q+5]
 let a=x*m[t]+y*m[t+4]+z*m[t+8],c=x*m[t+1]+y*m[t+5]+z*m[t+9],d=x*m[t+2]+y*m[t+6]+z*m[t+10]
 let eye=(-X*a-Y*c+Z*d)/Math.sqrt(X*X+Y*Y+Z*Z)
 if(eye<0){a=-a;c=-c;d=-d}
 let light=.46+.81*Math.max(0,-.52*a+.83*c+.19*d)
 let rim=36*(1-Math.abs(eye))**3+Math.pow(Math.max(0,-.337*a+.538*c+.77*d),24)*(mesh[i+9]?22:78)
 if(mesh[i+9]>1){light=1.23;rim=0}
 const night=mesh[i+9]>1?[1,1,1]:[.8,.85,.97]
 v[b+3]=mesh[i+6]*255*light*night[0]+rim*.85
 v[b+4]=mesh[i+7]*255*light*night[1]+rim+2
 v[b+5]=mesh[i+8]*255*light*night[2]+rim*1.1+6
 }
 let x0=v[0],y0=v[1],x1=v[6],y1=v[7],x2=v[12],y2=v[13]
 let det=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
 if(Math.abs(det)<.001)continue
 const left=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),right=Math.min(W-1,Math.max(x0,x1,x2))
 const end=Math.min(H-top-1,Math.max(y0,y1,y2))
 for(let y=Math.max(0,Math.ceil(Math.min(y0,y1,y2)));y<=end;y++){
 for(let x=left;x<=right;x++){
 let a=((x-x0)*(y2-y0)-(y-y0)*(x2-x0))/det,b=((y-y0)*(x1-x0)-(x-x0)*(y1-y0))/det,c=1-a-b
 if(a<-.00001||b<-.00001||c<-.00001)continue
 let k=y*W+x,z=c*v[2]+a*v[8]+b*v[14]
 if(z<=depth[k])continue
 depth[k]=z
 const grain=((Math.imul(k,2654435761)>>>28)-8)*.52
 for(let u=0;u<3;u++)pixels[4*k+u]=v[3+u]*c+v[9+u]*a+v[15+u]*b+grain
 pixels[4*k+3]=255
 }
 }
 }
 return {W,H,top,pixels}
}
const cache=new Map(),meshes=[]
let aimLevel=0,stamp=0
function cpu(ctx,w,h,g,kick,load,sw,time,zoom,ax,ay,sx=0,sy=0){
 g=kind(g)
 const aim=zoom>1&&!load&&!sw?1:0
 aimLevel+=(aim-aimLevel)*(1-Math.exp(-Math.max(0,time-stamp)/55));stamp=time
 const ads=Math.round(aimLevel*5)/5
 const K=Math.round(kick*4)/4,L=Math.round(load*16)/16,S=Math.round(sw*6)/6
 const aspect=h>w?Math.round(w/h*100)/100:1.6
 const key=[g,K,L,S,ads,aspect].join('/')
 const m=positions(g,K,L,S,0,ads,0,0,h>w)
 let entry=cache.get(key)
 if(!entry){
 const {W,H,top,pixels}=raster(meshes[g]??=model(g),m,ads,h>w?760:430,aspect,h>w)
 const img=document.createElement('canvas')
 img.width=W;img.height=H-top
 img.getContext('2d').putImageData(new ImageData(pixels,W,H-top),0,0)
 entry={img,W,H,top}
 if(cache.size>=22)cache.delete(cache.keys().next().value)
 cache.set(key,entry)
 }
 const {img,W,H,top}=entry
 const s=h/H
 const dx=(ax-w/2)*ads-(h>w?w*.082*(1-ads):0)+sx*h,dy=(ay-h/2)*ads+(h>w?h*.118*(1-ads):0)+sy*h+sin(time*.00245)*1.7*(1-ads)
 const x=w/2+dx,y=h/2+dy
 ctx.drawImage(img,x-W*s/2+(h>w?w*.082*(1-ads):0),y+(top-H/2)*s-(h>w?h*.118*(1-ads):0),W*s,(H-top)*s+2+Math.max(0,-dy))
 const z=[-34,-49,-56][g],f=(h>w?w*.78:H*1.01*s)*(1+ads*.5)/(-m[14]-z*m[10])
 return [x+f*(m[12]+z*m[8]),y-f*(m[13]+z*m[9])]
}
