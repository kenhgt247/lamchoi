// Model-space dimensions are in mm. Batch all fixed details by finish, including
// coloured fasteners and edge highlights. Only moving parts get their own groups.
import * as T from './vendor/three.module.min.js'
import {mergeGeometries} from './vendor/BufferGeometryUtils.js'
const finishes=new Map()
function finish(name){
 if(finishes.has(name))return finishes.get(name)
 const wood=name==='wood',cloth=name==='cloth'||name==='camo',camo=name==='camo',metal=name==='steel'
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:metal?.39:cloth?.91:.63,metalness:metal?.54:.03})
 if(name==='glass')Object.assign(mat,{transparent:true,opacity:.085,depthWrite:false,side:T.DoubleSide})
 else{
  // Small repeating albedo/roughness tiles, shared by all models.
  const n=128,p=new Uint8Array(n*n*4),tau=2*Math.PI/n
  let seed=531
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   seed=Math.imul(1664525,seed)+1013904223|0
   const i=(x+n*y)*4,u=x*tau,v=y*tau,r=seed/2147483648
   const grain=wood?42*Math.sin(17*u+2*Math.sin(v)+Math.sin(4*u+v))+18*Math.sin(39*u+3*Math.cos(v)):
    cloth?23*Math.sin(32*u)*Math.sin(32*v)+9*Math.sin(8*v):4*Math.sin(40*v)
   let a=Math.min(255,211+grain+r*(cloth?21:12))
   if(camo){
    // Woodland blotches: a few wrapped octaves, banded into 3 tones, with weave on top.
    const f=Math.sin(2*u+1.3*Math.sin(v))+Math.sin(3*v+.9*Math.cos(2*u))+.6*Math.sin(5*u-4*v+1)+.4*Math.sin(7*v+3*u)
    a=(f>1.1?125:f>-.2?178:f>-1.3?212:245)+9*Math.sin(32*u)*Math.sin(32*v)+r*10
   }
   p[i]=p[i+1]=p[i+2]=a;p[i+3]=255
  }
  const tex=new T.DataTexture(p,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true
  mat.map=mat.roughnessMap=tex
 }
 finishes.set(name,mat)
 return mat
}
export function batch(){
 const buckets=new Map()
 function add(g,color,x,y,z,rot=[],type='steel'){
  const p=g.attributes.position,colors=new Float32Array(p.count*3),c=new T.Color(color)
  for(let i=0;i<p.count;i++)c.toArray(colors,3*i)
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  g.rotateX(rot[0]||0);g.rotateY(rot[1]||0);g.rotateZ(rot[2]||0)
  g.translate(x,y,z);g.scale(.001,.001,.001)
  if(!buckets.has(type))buckets.set(type,[])
  buckets.get(type).push(g)
  return g
 }
 function box(c,x,y,z,w,h,d,r=0,rot=[],type){
  // Chamfer the silhouette, including the normals, for narrow edge reflections.
  const k=r?3:1,g=new T.BoxGeometry(w,h,d,k,k,k)
  if(r){
   const p=g.attributes.position,n=g.attributes.normal
   const v=new T.Vector3(),q=v.clone(),half=new T.Vector3(w,h,d).multiplyScalar(.5)
   r=Math.min(r,half.x*.95,half.y*.95,half.z*.95)
   const b=half.clone().addScalar(-r),a=b.clone().negate()
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    for(const key of ['x','y','z'])if(Math.abs(v[key])<half[key]*.9)v[key]=Math.sign(v[key])*b[key]
    q.copy(v).clamp(a,b);v.sub(q)
    if(v.lengthSq()<1e-10)v.fromBufferAttribute(n,i)
    v.normalize();n.setXYZ(i,v.x,v.y,v.z);q.addScaledVector(v,r);p.setXYZ(i,q.x,q.y,q.z)
   }
  }
  return add(g,c,x,y,z,rot,type)
 }
 function tube(c,x,y,z,r,d,axis='z',type='steel',end=r,open=false,steps=20){
  return add(new T.CylinderGeometry(end,r,d,steps,1,open),c,x,y,z,axis==='z'?[Math.PI/2]:axis==='x'?[0,0,-Math.PI/2]:[],type)
 }
 function ring(c,x,y,z,r,t,axis='z'){
  add(new T.TorusGeometry(r,t,6,24),c,x,y,z,axis==='y'?[Math.PI/2]:axis==='x'?[0,Math.PI/2]:[])
 }
 function build(){
  const root=new T.Group()
  for(const [name,gs] of buckets){
   const m=new T.Mesh(mergeGeometries(gs),finish(name))
   m.frustumCulled=false;root.add(m)
  }
  buckets.clear()
  return root
 }
 return {add,box,tube,ring,build}
}
