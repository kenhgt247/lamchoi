// Gloved arms for the first-person guns. Meshes, rigs and closed-hand poses: see models/CREDITS.md.
// Each rig is a pair of arms already gripping a gun; here they are fitted to our guns, the wrists are
// driven by the reload / inspect motion and the forearms follow.
import * as T from './vendor/three.module.min.js'
import {batch} from './surface.mjs?v=c57'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const sat=t=>Math.max(0,Math.min(1,t)),ease=t=>{const x=sat(t);return x*x*(3-2*x)}
const point=o=>o.getWorldPosition(V())

// Per gun: rig file, does the rig bring its own gun, where the right hand's grip sits on ours
// (y, z) and a nudge for the left hand (weapon space, metres).
export const RIGS=[
 {file:'arms_rifle',grip:[.06,.03],left:[0,.045,-.005],bolt:[.075,.12,-.02]},
 {file:'arms_rifle',grip:[.092,.008],left:[0,-.02,-.02],bolt:[.075,.13,-.02]},
 {file:'arms_bolt',grip:[.054,.04],left:[0,.012,0],bolt:[.065,.11,.08]},
 {file:'arms_pistol',grip:[.036,.022]},
 {file:'r870_rig',own:'Gun_shotgun',yaw:-.021},
 {file:'m4a1_rig',own:'Gun_m4a1',bolt:[.055,.145,.1]},
 {file:'arms_rifle',grip:[.054,-.012],left:[.006,.075,0]},
]
export const LOOK={wrist:.87,roll:.25,reach:4.8,bend:.8,lum:0.034,cut:[.0,.6,.69],
 gear:{glove:[.026,.027,.031],skin:[.43,.235,.15],cuff:[.036,.042,.031],sleeve:[.05,.058,.043],panel:[.42,.1,.018]},
 watch:{at:.034,size:.79,turn:.85}}
// Grenade throw, view space: [time, wrist position, wrist turn (x,y,z radians)] for each hand.
export const THROW={armL:[-.45,-.75,.5],armR:[.55,-.7,.45],
 left:[[0,[-.12,-.42,-.36],[0,0,0]],[.2,[-.085,-.15,-.42],[0,0,0]],[.38,[-.085,-.145,-.42],[0,0,0]],[.54,[-.2,-.1,-.3],[.5,0,.3]],[.69,[-.02,.0,-.58],[-.5,0,0]],[.8,[.03,-.06,-.56],[-.9,0,0]],[1,[-.02,-.5,-.4],[-.6,0,0]]],
 right:[[0,[.16,-.44,-.34],[0,0,0]],[.2,[.048,-.13,-.40],[0,0,0]],[.27,[.044,-.13,-.40],[0,0,0]],[.38,[.2,-.12,-.32],[0,0,-.4]],[.52,[.34,-.42,-.25],[0,0,-.4]],[1,[.34,-.5,-.25],[0,0,0]]]}
let sleeve=null                       // one material (and texture set) shared by all rigs

function optic(){
 const b=batch(),black=0x17191e,graphite=0x383c46
 b.box(black,0,139,-43,38,15,85,3)
 b.box(graphite,0,156,-43,28,23,46,3)
 b.tube(black,0,198,-43,32,86,'z','steel',32,true,40)
 for(const z of [-86,-66,-12,0]){b.ring(graphite,0,198,z,32,3.4);b.ring(black,0,198,z,29,2.1)}
 b.tube(graphite,0,233,-47,13,11,'y');b.tube(black,0,240,-47,11,4,'y');b.tube(graphite,-35,198,-47,11,13,'x')
 b.tube(0xe18a39,0,198,-6,28,.4,'z','glass')
 return b.build()
}
// Wrist watch built around the x axis (towards the elbow), dial on +y. Millimetres in, metres out.
function watch(){
 const b=batch(),dial=43
 b.tube(0x15181e,0,0,0,39.5,21,'x','poly',39.5,true,30)
 for(let i=0;i<20;i++){const a=i*Math.PI/10;b.box(0x363841,0,40*Math.cos(a),40*Math.sin(a),24,4,8,1,[a])}
 b.tube(0x52565c,0,dial-2,0,25,11,'y')
 b.ring(0x202129,0,dial+4,0,22,3,'y')
 b.tube(0x10161c,0,dial+4,0,20,2,'y')
 for(let i=0;i<12;i++){const a=i*Math.PI/6;b.box(i%3?0xc4c4bc:0xffb144,16.5*Math.cos(a),dial+5.5,16.5*Math.sin(a),i%3?3:5,1,1.8,0,[0,-a])}
 b.box(0xf2efe4,4,dial+6,4,14,1,2,0,[0,-.78]);b.box(0xf6a340,-3,dial+7,3,11,1,2,0,[0,.62])
 b.tube(0x878990,0,dial-1,-26,4,6)
 return b.build()
}
// Keep a wrist within what a real one does: `away` (hand to elbow) may not leave the line of the hand
// by more than `most` radians.
function relaxed(points,away,most){
 const line=points.clone().negate(),a=line.angleTo(away)
 if(a<=most)return away
 return line.applyAxisAngle(V().crossVectors(line,away).normalize(),most).normalize()
}
// Open-hand rotation of every finger joint, read from the skin's own rest pose.
function openPose(skin){
 const out=new Map(),{bones,boneInverses}=skin.skeleton,at=new Map(bones.map((b,i)=>[b,i])),m=new T.Matrix4(),p=V(),q=new T.Quaternion(),k=V()
 bones.forEach((b,i)=>{const j=at.get(b.parent);if(j===undefined)return
  m.copy(boneInverses[i]).invert().premultiply(boneInverses[j]).decompose(p,q,k);out.set(b,q.clone())})
 return out
}
// Distance of every vertex from the wrist towards the elbow (0 = wrist, 1 = elbow), so the shader can
// dress the arm: glove, bare wrist, cuff, sleeve.
function dress(skin){
 const g=skin.geometry;if(g.attributes.aArm)return
 const {bones,boneInverses}=skin.skeleton,where=n=>{const i=bones.findIndex(b=>b.name.replace(/\W/g,'')===n);return V().setFromMatrixPosition(boneInverses[i].clone().invert())}
 const arms=['L','R'].map(d=>{const w=where('IK_Hand_Cntrl_'+d),e=where('Forearm_'+d).sub(w);return [w,e,e.lengthSq()]})
 const side=bones.map(b=>/_R|R$/.test(b.name.replace(/[^A-Za-z_]/g,''))?1:0)
 const digit=bones.map(b=>/^Bone_/.test(b.name)&&!/0(04|08|12|16)$/.test(b.name)?1:0)
 const pos=g.attributes.position,J=g.attributes.skinIndex,W=g.attributes.skinWeight,out=new Float32Array(pos.count),face=new Float32Array(pos.count*2),v=V(),back=skin.bindMatrix.clone().invert(),bare=[]
 // Back of the hand: square to the plane of the wrist and the first and last knuckles.
 const palms=['L','R'].map((d,n)=>{const w=where('IK_Hand_Cntrl_'+d),a=where('Bone_'+d+'005').sub(w),b=where('Bone_'+d+'017').sub(w),up=V().crossVectors(a,b).normalize().multiplyScalar(n?1:-1);return [w,up,b.clone().sub(a).normalize(),a.clone().add(b).multiplyScalar(.5),a.length()]})
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i).applyMatrix4(skin.bindMatrix)
  let r=0,finger=0;for(let k=0;k<4;k++)finger+=W.getComponent(i,k)*digit[J.getComponent(i,k)],r+=W.getComponent(i,k)*side[J.getComponent(i,k)]
  const [w,e,l]=arms[r>.5?1:0];const n=r>.5?1:0,[pw,up,across,mid,size]=palms[n],q=v.clone().sub(pw).sub(mid.clone().multiplyScalar(.5))
  face[2*i]=finger>.45?-1:q.dot(up)/size;face[2*i+1]=q.dot(across)/size
  const along=v.clone().sub(w).dot(e)/l
  out[i]=finger>.3?-.2:along
  if(finger<.3&&along>0&&along<LOOK.cut[1]+.04)bare.push([i,n,along])
 }
 // Rolled-up sleeve: the forearm was modelled as loose cloth. Slim it and iron the folds out: each ring
 // of skin takes the average radius of its neighbourhood, with matching normals.
 const N=g.attributes.normal,slot=(n,t)=>n*40+Math.min(39,Math.floor(t*40)),sum=new Float32Array(80),count=new Float32Array(80),axis=V(),q=V()
 const ray=(i,n,t)=>{const [w,e]=arms[n];axis.copy(w).addScaledVector(e,t);return v.fromBufferAttribute(pos,i).applyMatrix4(skin.bindMatrix).sub(axis)}
 for(const [i,n,t] of bare){const k=slot(n,t);sum[k]+=ray(i,n,t).length();count[k]++}
 const radius=(n,t)=>{let a=0,b=0;for(let k=-6;k<=6;k++){const u=t*40+k;if(u<0||u>=40)continue;const c=n*40+Math.floor(u),z=1-Math.abs(k)/7;if(count[c]){a+=sum[c]/count[c]*z;b+=z}}return a/(b||1)}
 for(const [i,n,t] of bare){
  const k=ease((t-.02)/.08)*(1-ease((t-LOOK.cut[1])/.04)),r=ray(i,n,t),len=r.length()||1
  r.divideScalar(len);q.fromBufferAttribute(N,i).transformDirection(skin.bindMatrix).lerp(r,.85*k).normalize().transformDirection(back);N.setXYZ(i,q.x,q.y,q.z)
  r.multiplyScalar(len+(radius(n,t)*.77-len)*k*.85).add(axis).applyMatrix4(back);pos.setXYZ(i,r.x,r.y,r.z)
 }
 g.setAttribute('aFace',new T.BufferAttribute(face,2));g.setAttribute('aArm',new T.BufferAttribute(out,1))
}
// Hand grenade of our own design (millimetres in, metres out), standing on y, 62 mm across.
function grenade(){
 const b=batch(),olive=0x55602f,dark=0x3b4322,steel=0x8b8f94
 const turn=[[-40,16],[-33,25],[-20,31],[0,33],[18,30],[30,22],[36,15]]
 for(let i=1;i<turn.length;i++){const [y0,r0]=turn[i-1],[y1,r1]=turn[i];b.tube(i%2?olive:dark,0,(y0+y1)/2,0,r0,y1-y0,'y','poly',r1,false,24)}
 b.ring(0xd9a52b,0,24,0,27.5,1.6,'y')
 b.tube(steel,0,42,0,11,14,'y');b.box(steel,0,50,2,18,7,24,2)
 b.box(0x9fa3a8,0,40,24,13,3,26,1,[.9]);b.box(0x9fa3a8,0,8,36,13,48,3,1,[-.1])
 return b.build()
}
function pin(){
 const b=batch();b.ring(0xd0d3d6,0,0,0,13,1.7);b.tube(0xd0d3d6,22,0,0,1.5,20,'x');return b.build()
}
// One arm. The hand keeps its closed pose; the forearm leaves the wrist along `away` (view space)
// at its natural length, so it never stretches.
function limb(get,side,root,open){
 const upper=get('UpArm_'+side),lower=get('Forearm_'+side),hand=get('IK_Hand_Cntrl_'+side),end=get('BoneTwist_01'+side+'_end')
 const local=o=>root.worldToLocal(point(o)),start=local(hand)
 const clav=upper.parent
 const rest=[clav,upper,lower,hand].map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone()])
 const digits=[];hand.traverse(o=>{if(/^Bone_[LR]/.test(o.name)&&open.has(o))digits.push([o,o.quaternion.clone(),open.get(o)])})
 const fore=local(lower).distanceTo(local(end)),arm=local(upper).distanceTo(local(lower))
 function reset(){for(const [o,p,q,s] of rest){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)}}
 function align(joint,tip,target){
  joint.updateWorldMatrix(true,true)
  const v=joint.worldToLocal(point(tip)),w=joint.worldToLocal(target.clone())
  joint.quaternion.multiply(new T.Quaternion().setFromUnitVectors(v.normalize(),w.normalize()));joint.updateWorldMatrix(false,true)
 }
 // loose: 0 = closed round the gun, 1 = open hand. pull: the index finger alone (trigger).
 function fingers(loose=0,pull=0){
  for(const [o,shut,flat] of digits){
   o.quaternion.slerpQuaternions(shut,flat,loose)
   if(pull&&/^Bone_[LR]\.?00[56]/.test(o.name))o.quaternion.slerpQuaternions(shut,flat,-pull)
  }
 }
 function move(to,away,roll=0,turnBy=null,spin=null){
  reset();root.updateWorldMatrix(true,false)
  const wrist=root.localToWorld(to.clone()),k=root.getWorldScale(V()).x
  const elbow=wrist.clone().addScaledVector(away,fore*k),back=away.clone().add(V(0,-.25,LOOK.bend)).normalize(),shoulder=elbow.clone().addScaledVector(back,arm*k*LOOK.reach)
  // The upper arm runs back past the edge of the picture, so the sleeve never ends in mid-air.
  // The collar bone goes behind the shoulder, so no cloth is stretched back to the body.
  clav.position.copy(clav.parent.worldToLocal(shoulder.clone().addScaledVector(back,arm*k*.5)));clav.updateWorldMatrix(false,true)
  upper.position.copy(clav.worldToLocal(shoulder.clone()));align(upper,lower,elbow)
  lower.position.copy(upper.worldToLocal(elbow.clone()));align(lower,end,wrist)
  // Roll the upper arm with the forearm, or the sleeve wrings at the elbow.
  const turn=lower.getWorldQuaternion(new T.Quaternion()),bent=turn.clone().multiply(rest[2][2].clone().invert())
  upper.quaternion.copy(clav.getWorldQuaternion(new T.Quaternion()).invert().multiply(bent));align(upper,lower,elbow)
  lower.position.copy(upper.worldToLocal(elbow.clone()))
  lower.quaternion.copy(upper.getWorldQuaternion(new T.Quaternion()).invert().multiply(turn));lower.updateWorldMatrix(false,true)
  hand.position.copy(hand.parent.worldToLocal(wrist.clone()))
  if(turnBy)hand.quaternion.premultiply(turnBy)
  if(spin){const q=hand.parent.getWorldQuaternion(new T.Quaternion());hand.quaternion.premultiply(q.clone().invert().multiply(spin).multiply(q))}
  if(roll)hand.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),roll))
  return {wrist,k}
 }
 // Which way the closed hand points (wrist to knuckles), in the rig's own space.
 const knuckles=V();{let n=0;hand.traverse(o=>{if(/^Bone_[LR]\.?0(05|09|13|17)$/.test(o.name)){knuckles.add(local(o));n++}});knuckles.divideScalar(n||1).sub(start).normalize()}
 return {hand,start,move,reset,fingers,knuckles}
}
// gun: {obj,mag} for our own model, or null when the rig brings one. Returns the finished view model.
export function fit(root,index,base,gun){
 const R=RIGS[index],get=n=>root.getObjectByName(n),custom=!R.own
 const obj=new T.Group(),model=custom?gun.obj:get(R.own)
 root.scale.setScalar(.5);root.updateMatrixWorld(true)
 if(R.yaw){root.rotation.y=R.yaw;root.updateMatrixWorld(true)}
 const tip=get('MuzzleSocket')||get('MuzzleDeviceTip')
 if(custom){const g=point(get('GripR'));root.position.set(0,R.grip[0],R.grip[1]).sub(g)}   // read before moving
 else{const m=point(tip);root.position.set(-m.x,base.muzzle[1]-m.y,.04-point(get('GripR')).z)}
 obj.add(root)
 for(const n of ['SpareMagazine','OpticMount','Suppressor','Foregrip',...(index===5?['RearIronSight']:[])])get(n)?.removeFromParent()
 if(index===5){model.parent.updateMatrixWorld(true);const o=optic(),k=.62;o.scale.setScalar(k);o.position.set(0,.139*(1-k),-.043*(1-k));obj.add(o)}   // compact sight
 const seen=new Set(),skins=[]
 root.traverse(o=>{
  if(!o.isMesh)return
  o.frustumCulled=false
  if(o.isSkinnedMesh){
   dress(o)
   if(!sleeve){sleeve=o.material;sleeve.color.setRGB(1,1,1);sleeve.roughness=.95;sleeve.metalness=0
    // The texture gives the folds; the colours are ours. Lights keep each cloth its own colour (else
    // the blue rim light shows as a patch in elbow creases).
    sleeve.onBeforeCompile=c=>{
     c.uniforms.uGear={value:Object.values(LOOK.gear).map(a=>new T.Color().setRGB(...a))}
     c.vertexShader='attribute float aArm;attribute vec2 aFace;varying float vArm;varying vec2 vFace;\n'+c.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvArm=aArm;vFace=aFace;')
     c.fragmentShader='varying float vArm;varying vec2 vFace;uniform vec3 uGear[5];float bareSkin;\n'+c.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      {float lum=clamp(dot(diffuseColor.rgb,vec3(.3333))/${LOOK.lum},.6,1.55),e=fwidth(vArm)+.002;
      float a=smoothstep(${LOOK.cut[0].toFixed(3)}-e,${LOOK.cut[0].toFixed(3)}+e,vArm),b=smoothstep(${LOOK.cut[1].toFixed(3)}-e,${LOOK.cut[1].toFixed(3)}+e,vArm),c=smoothstep(${LOOK.cut[2].toFixed(3)}-e,${LOOK.cut[2].toFixed(3)}+e,vArm);
      // Glove: a padded colour panel on the back of the hand, a seam round it, a strap at the wrist.
      vec2 p=vFace-vec2(0.,.0);float w=fwidth(p.y)+.01,box=max(abs(p.y)-.42,max(-.30-vArm,vArm+.075)*3.2);
      float up=smoothstep(.02,.1,p.x),panel=(1.-smoothstep(-w,w,box))*up,seam=(1.-smoothstep(.03,.06,abs(box)))*up;
      float strap=smoothstep(-.045-e,-.045+e,vArm);
      vec3 glove=mix(uGear[0]*lum,uGear[4]*mix(1.,lum,.8),panel)*(1.-.75*seam);glove=mix(glove,uGear[0]*.55*lum,strap);
      bareSkin=a*(1.-b);
      vec3 skin=uGear[1]*mix(1.,lum,.16)*(1.-.32*exp(-abs(vArm-${LOOK.cut[1].toFixed(3)})*22.))*(1.-.3*exp(-abs(vArm-${LOOK.cut[0].toFixed(3)})*60.));
      diffuseColor.rgb=mix(mix(mix(glove,skin,a),uGear[2]*lum,b),uGear[3]*lum,c);}`)
     .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,bareSkin*.85));')
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.62,bareSkin);')
     .replace('#include <opaque_fragment>','outgoingLight=max(outgoingLight,diffuseColor.rgb*.42);outgoingLight=mix(outgoingLight,diffuseColor.rgb*dot(outgoingLight,vec3(.33))/max(.02,dot(diffuseColor.rgb,vec3(.33))),.8);\n#include <opaque_fragment>')}}
   else if(o.material!==sleeve){o.material.map?.dispose();o.material.normalMap?.dispose();o.material=sleeve}
   skins.push(o);return
  }
  if(seen.has(o.material))return
  seen.add(o.material)
  if(index===5)o.material.color.setRGB(.95,.98,1.05)
  if(/glass/i.test(o.material.name))o.visible=false
  if(o.material.metalness>0)o.material.metalness*=.62
 })
 root.updateMatrixWorld(true)
 const G=custom?base:{...base,muzzle:point(tip).toArray()}
 const flat=openPose(skins[0]),left=limb(get,'L',root,flat),right=limb(get,'R',root,flat)
 if(custom&&index!==3)left.home=root.worldToLocal(V(...base.left.pos).add(V(...R.left)))
 const bolt=get('ChargingHandle'),pump=get('Pump'),boltRest=bolt?.position.clone(),pumpRest=pump?.position.clone()
 const mag=custom?gun.mag?.clip:get('Magazine'),socket=mag?.parent
 const magAt=mag?.position.clone(),magRot=mag?.quaternion.clone(),magSize=mag?.scale.clone()
 const anchor=get('MagazineGripSocket')||get('MagazineGrip')
 const grasp=anchor?root.worldToLocal(point(anchor)).add(V(-.065,-.054,.079)):V()
 if(custom&&mag)grasp.copy(root.worldToLocal(V(-.052,-.05,gun.mag.z+.046)))
 const spare=mag?.clone(),home=left.home||left.start
 let current=mag
 function dock(){
  if(!mag||current.parent===socket&&current===mag)return
  current.removeFromParent();current=mag
  socket.add(mag);mag.position.copy(magAt);mag.quaternion.copy(magRot);mag.scale.copy(magSize)
 }
 const wrist=watch();obj.add(wrist)
 const knuckleA=get('Bone_L005')||get('Bone_L.005'),knuckleB=get('Bone_L017')||get('Bone_L.017')
 const _m=new T.Matrix4()
 function wear(at,away,free=1){
  // The dial sits on the back of the wrist, wherever the hand turns it: on a left hand under the
  // fore-end that is outwards, to the left, so the player mostly sees the strap.
  const L=LOOK.watch,x=away.clone(),w=point(left.hand)
  const up=V().crossVectors(point(knuckleA).sub(w),point(knuckleB).sub(w)).negate()
  up.addScaledVector(x,-up.dot(x)).normalize()
  up.applyAxisAngle(x,L.turn)
  if(free<1){   // holding the gun: square to its left side
   const side=V(-1,-.12,0).transformDirection(obj.matrixWorld);side.addScaledVector(x,-side.dot(x)).normalize()
   up.multiplyScalar(free).addScaledVector(side,1-free).normalize()
  }
  const z=V().crossVectors(x,up),p=at.wrist.clone().addScaledVector(away,L.at*at.k*2)
  _m.makeBasis(x,up,z).setPosition(p).premultiply(obj.matrixWorld.clone().invert())
  _m.decompose(wrist.position,wrist.quaternion,wrist.scale);wrist.scale.setScalar(L.size)
 }
 // load 1..0 while reloading, kick 0..1, age = ms since the shot; armL/armR = forearm directions;
 // sw 0..1 while the gun is lowered to change guns.
 // Reload with a magazine: old one out, new one in, a tap, then the right hand works the bolt.
 function pose(load,kick,age,armL,armMag,armR,sw=0){
  restore()
  root.visible=true;for(const s of skins)s.visible=true;wrist.visible=true
  const p=1-sat(load),step=(a,b)=>ease((p-a)/(b-a))
  const reach=load&&R.bolt?step(.64,.74)-step(.86,.97):0,latch=load?step(.755,.80)-step(.815,.835):0
  {
   const to=right.start.clone()
   if(reach){const h=root.worldToLocal(obj.localToWorld(V(...R.bolt).add(V(0,0,.07*latch))));to.lerp(h,reach).add(V(.12,.1,.02).multiplyScalar(4*reach*(1-reach)))}
   const line=right.knuckles.clone().transformDirection(root.matrixWorld)
   right.move(to,relaxed(line,armR.clone().lerp(V(.75,-.5,.45),reach).normalize(),LOOK.wrist+(index===2?.35:0)+.5*reach),0,reach?new T.Quaternion().setFromEuler(new T.Euler(...(R.wrist||[0,0,0]).map(a=>a*reach))):null)
   right.fingers(reach?.55*(4*reach*(1-reach))+.12*reach:0,Math.min(1,kick*1.4)*.25)
  }
  const cycle=ease((age-105)/126)-ease((age-250)/156)
  const go=(to,k=0,roll=0,loose=0)=>{
   let d=armL.clone().lerp(armMag,k).normalize(),spin=null
   const late=sat(sw*1.6)
   to=to.clone()
   if(index!==3){
    // The hand turns round the fore-end to meet the forearm, as a real grip does, before the wrist bends.
    const line=left.knuckles.clone().transformDirection(root.matrixWorld),bore=V(0,0,1).transformDirection(obj.matrixWorld)
    let best=9,turn=0
    for(let a=-LOOK.roll;a<=LOOK.roll+.01;a+=.05){const b=line.clone().applyAxisAngle(bore,a).negate().angleTo(d)+Math.abs(a)*.25;if(b<best){best=b;turn=a}}
    turn*=1-k
    const c=root.worldToLocal(obj.localToWorld(V(0,G.muzzle[1]-.015,0)));c.z=to.z
    to.sub(c).applyAxisAngle(V(0,0,1),turn).add(c)
    spin=new T.Quaternion().setFromAxisAngle(bore,turn)
    d=relaxed(line.applyAxisAngle(bore,turn),d,LOOK.wrist+.35*k)
   }
   if(late)to.add(V(-.12,-.34,.2).multiplyScalar(late))      // the support hand arrives last
   wear(left.move(to,d,roll,null,spin),d,k);left.fingers(Math.max(loose,late*.7))
  }
  if(bolt)bolt.position.copy(boltRest).z+=.067*Math.max(0,kick,latch)
  if(pump){
   // Pump action: the support hand racks the fore-end after each shot, and feeds shells to reload.
   const l=step(.80,.86)-step(.88,.94),rack=.158*(load?l:cycle),k=step(0,.12)-step(.64,.76),hand=left.start.clone()
   const feed=.5-.5*Math.cos(sat((p-.1)/.56)*Math.PI*6)                 // three shells
   pump.position.copy(pumpRest).z+=rack
   if(load)hand.lerp(V(-.075,-.24+.15*feed,.22),k)
   hand.z+=rack;go(hand,k,0,k*.22*(1-feed));return
  }
  if(!mag){
   // The pistol is a one-hand gun: the left hand only comes up to load it.
   const away=index===3?V(-.3,-.75,.3):V()
   if(!load){go(home.clone().add(away));return}
   const out=step(0,.30)-step(.45,.76),k=step(0,.2)-step(R.bolt?.5:.76,R.bolt?.64:1)
   const target=index===6?V(-.05,.05,-.15-.07*out):V(-.063,.10-.14*Math.sin(p*Math.PI*2.2)**2,-.04)
   if(index===3)target.set(-.04,-.09-.09*Math.sin(p*Math.PI)**2,.05)
   go(home.clone().add(away).lerp(target.sub(root.position).divideScalar(.5),k),k,0,.6*4*k*(1-k));return
  }
  if(!load){dock();go(home);return}
  const carrying=p>=.13&&p<.52
  if(!carrying)dock()
  if(carrying&&current===spare&&p<.33)dock()
  if(carrying&&current.parent===socket){go(grasp,1);left.hand.attach(current)}
  if(carrying&&p>=.33&&current===mag){
   spare.position.copy(mag.position);spare.quaternion.copy(mag.quaternion);spare.scale.copy(mag.scale)
   mag.removeFromParent();left.hand.add(spare);current=spare
  }
  // out: away from the gun, down: below the well. In slowly, then a firm push home and a tap.
  const out=step(.19,.31)-step(.35,.46),down=step(.13,.24)-.72*step(.38,.47)-.28*step(.485,.52),k=step(0,.12)-step(.58,.68)
  const tap=step(.525,.55)-step(.55,.575)
  const hand=home.clone().lerp(grasp,k)
  hand.add(V(-.5*out,-1.5*down-.09*tap-.12*out,.1*out))
  const free=(step(0,.05)-step(.09,.125))+(step(.525,.55)-step(.62,.68))
  go(hand,k,.32*out,.6*free)
 }
 // Throwing a grenade with the gun out of the way. The group stands still in front of the eye (view
 // space, metres). q 0..1: raise, pull the pin, wind up, throw (open hand at .69), follow through.
 const metal=[];if(index===5){root.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh)metal.push([o,o.visible])});obj.children.forEach(o=>{if(o!==root&&o!==wrist)metal.push([o,true])})}
 let bomb=null,loop=null
 if(index===5){
  const heart=(l,re)=>{const c=V();let n=0;l.hand.traverse(o=>{if(re.test(o.name)){c.add(point(o));n++}});return c.divideScalar(n||1)}
  bomb=grenade();bomb.scale.setScalar(1.12);bomb.position.copy(heart(left,/^Bone_L\.?0(05|06|09|10|13|14|21|22)$/));obj.add(bomb);obj.updateMatrixWorld(true);left.hand.attach(bomb)
  loop=pin();loop.scale.setScalar(1.3);loop.position.copy(heart(right,/^Bone_R\.?0(06|22)$/));obj.add(loop);obj.updateMatrixWorld(true);right.hand.attach(loop)
  bomb.visible=loop.visible=false
 }
 let thrown=false
 function restore(){if(!thrown)return;thrown=false;bomb.visible=loop.visible=false;right.reset();for(const [o,v] of metal)o.visible=v}
 function toss(q,tall){
  if(!bomb)return
  dock();thrown=true;root.visible=true;wrist.visible=true
  for(const s of skins)s.visible=true
  for(const [o] of metal)o.visible=false
  const K=THROW,mix=(k,t)=>{let i=0;while(i<k.length-2&&t>k[i+1][0])i++;const [a,...x]=k[i],[b,...y]=k[i+1],e=ease((t-a)/(b-a));return x.map((v,j)=>v.map((n,m)=>n+(y[j][m]-n)*e))}
  const at=(arm,s,k)=>{const [p,r]=mix(k,q),near=1/obj.getWorldScale(V()).x,to=root.worldToLocal(obj.localToWorld(V(...p).multiplyScalar(near)));if(tall){to.y-=.12;const s=root.worldToLocal(obj.localToWorld(V(0,...p.slice(1)).multiplyScalar(near)));to.x=s.x+(to.x-s.x)*.72}
   const spin=new T.Quaternion().setFromEuler(new T.Euler(...r,'YXZ'))
   return arm.move(to,s,0,null,spin)}
  const al=V(...K.armL).normalize(),ar=V(...K.armR).normalize()
  wear(at(left,al,K.left),al);at(right,ar,K.right)
  left.fingers(ease((q-.64)/.06)*.95-ease((q-.85)/.12)*.4);right.fingers(0)
  bomb.visible=q<.69;loop.visible=q>.26
 }
 // Gun alone, for the menu.
 function menu(){
  restore()
  dock();for(const s of skins)s.visible=false;wrist.visible=false
  if(bolt)bolt.position.copy(boltRest)
  if(pump)pump.position.copy(pumpRest)
 }
 if(custom){obj.add(model);model.visible=true}
 obj.updateMatrixWorld(true)
 const box=new T.Box3().setFromObject(model,true);if(index===5)box.max.y=Math.max(box.max.y,.245)
 obj.visible=false
 return {G,obj,box,pose,menu,dock,root,toss}
}
