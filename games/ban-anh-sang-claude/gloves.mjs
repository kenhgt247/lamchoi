// New sleeves and gloves fitted to the existing Rocketbox joint hierarchy.
// Rounded sections follow the local +X axis of each phalanx and forearm.
import * as T from './vendor/three.module.min.js'
import {mergeGeometries} from './vendor/BufferGeometryUtils.js'
import {batch} from './surface.mjs?v=c56'
const carbon=0x282831,pad=0x383943,thread=0x717177,olive=0x6b6a48
function section(b,c,rows,fold=0,n=16,kind='cloth'){
 const pos=[],uv=[],idx=[]
 for(let i=0;i<rows.length;i++){
  const [x,r,d=r,dy=0,dz=0]=rows[i]
  for(let j=0;j<=n;j++){
   const a=j*2*Math.PI/n,k=i*(n+1)+j
   const w=fold*Math.sin(a*5+x*.042)*Math.cos(a*2-x*.061)
   pos.push(x+fold*1.6*Math.sin(a*2+x*.026),dy+(r+w)*Math.cos(a),dz+(d+w)*Math.sin(a))
   uv.push(j/n*2,x/80)
   if(i&&j)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 b.add(g,c,0,0,0,[],kind)
 if(fold){
  // Slightly darken the troughs and the gathering at the cuff.
  const color=g.attributes.color
  for(let i=0;i<color.count;i++){
   const row=Math.floor(i/(n+1)),a=2*Math.PI*(i%(n+1))/n
   const stitch=Math.abs(Math.cos(a))<.06
   const k=(stitch?.58:1)*(.88+.16*Math.sin(row*1.5+Math.cos(3*a))+.07*Math.sin(7*a+row*.3))
   color.setXYZ(i,k*color.getX(i),k*color.getY(i),k*color.getZ(i))
  }
 }
}
function watch(b){
 const x=219,y=41
 section(b,0x1b1e25,[[201,34],[204,40],[233,41],[236,34]])
 for(let i=0;i<20;i++){
  const a=i*Math.PI/10
  b.box(0x363841,x,40*Math.cos(a),40*Math.sin(a),28,4,8,1,[a])
 }
 b.tube(0x52565c,x,y,0,27,11,'y')
 b.ring(0x202129,x,47,0,24,3,'y')
 b.tube(0x10161c,x,47,0,22,2,'y')
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6
  b.box(i%3?0xadada7:0xffb144,x+18*Math.cos(a),48.5,18*Math.sin(a),i%3?3:5,1,1.8,0,[0,-a])
 }
 b.box(0xf2efe4,x+5,49,5,16,1,2,0,[0,-.78])
 b.box(0xf6a340,x-4,50,3,12,1,2,0,[0,.62])
 b.tube(0x878990,x,43,-27,4,6)
}
export function dress(root,bones){
 root.updateMatrixWorld(true)
 const list=Object.values(bones),parts=new Map()
 // Keep only the joint transforms. No original hand triangles are drawn.
 const retired=[]
 root.traverse(o=>{if(o.isMesh)retired.push(o)})
 for(const o of retired){o.removeFromParent();o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}
 function fit(name,b){
  const joint=bones[name],index=list.indexOf(joint)
  for(const mesh of b.build().children){
   const g=mesh.geometry
   if(name==='LowerArmL')g.rotateX(2.65)
   g.applyMatrix4(joint.matrixWorld)
   const n=g.attributes.position.count
   const joints=new Uint16Array(n*4),weights=new Float32Array(n*4)
   for(let i=0;i<n;i++){joints[4*i]=index;weights[4*i]=1}
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
   g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
   if(!parts.has(mesh.material))parts.set(mesh.material,[])
   parts.get(mesh.material).push(g)
  }
 }
 for(const side of ['L','R']){
  const s=side==='L'?1:-1
  const upper=batch(),arm=batch(),hand=batch()
  section(upper,olive,[[-120,0],[-91,75],[0,86],[145,82],[211,77],[256,69],[281,68],[306,54],[323,0]],4,16,'camo')
  fit('UpperArm'+side,upper)
  const rows=[[-47,0],[-34,50],[-13,65]]
  for(let i=0;i<24;i++)rows.push([i*8,68-i*.84+2.7*Math.sin(i*1.37+i*i*.06),62-i*.72+2.5*Math.cos(i*1.18)])
  section(arm,olive,rows,3,28,'camo')
  section(arm,0x504d36,[[168,48],[174,54],[182,51],[193,51],[201,45],[201,32]],1)
  section(arm,carbon,[[175,36],[199,38],[221,39],[251,37],[268,36],[284,30],[298,0]])
  section(arm,pad,[[239,36],[241,39],[258,39],[261,36]])
  if(s===1)watch(arm)
  fit('LowerArm'+side,arm)
  section(hand,carbon,[[-27,0],[-20,22,31],[-6,31,37],[9,30,38],[29,29,43,-2,3*s],[54,26,48,-2,6*s],[76,22,48,0,8*s],[90,18,42,1,6*s],[99,10,34,0,2*s],[102,0,0]])
  hand.box(pad,49,23,4*s,49,10,54,5,[0,0,-.105],'cloth')
  for(let j=-1;j<=1;j++)hand.box(carbon,49,28,j*12+4*s,31,2,4,0,[0,0,-.105],'cloth')
  for(const z of [-19,26])for(let j=0;j<8;j++)hand.box(thread,30+j*5,30-j*.5,z*s,3,1,1,0,[],'cloth')
  for(const [name,r,len] of [['Thumb',15,25],['Index',12,23],['Middle',12,24],['Ring',11,22],['Pinky',10,19]]){
   const joint=bones[name+'1'+side].position
   if(name!=='Thumb')hand.box(pad,joint.x*1000-9,17+joint.y*780,joint.z*1000,24,15,18,6,[0,0,-.26],'cloth')
   for(let i=1;i<=3;i++){
    const finger=batch(),l=i===3?len:bones[name+(i+1)+side].position.x*1000,t=r*(1.05-i*.055)
    section(finger,carbon,[[-t,0],[-t*.72,t*.76],[0,t],[l*.42,t*1.02],[l*.72,t*.95],[l-3,t*.81],[l,t*.87],[l+t*.56,t*.63],[l+t*.82,0]],0,10)
    section(finger,pad,[[2,t],[4,t+1],[l*.58,t+.6],[l*.65,t*.94]],0,10)
    fit(name+i+side,finger)
   }
  }
  fit('Wrist'+side,hand)
 }
 const skeleton=new T.Skeleton(list)
 for(const [material,gs] of parts){
  const mesh=new T.SkinnedMesh(mergeGeometries(gs),material)
  root.add(mesh);mesh.bind(skeleton);mesh.frustumCulled=false
 }
}
