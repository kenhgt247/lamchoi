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
 {file:'arms_rifle',grip:[.06,.03],left:[0,.045,-.005]},
 {file:'arms_rifle',grip:[.092,.008],left:[0,-.02,-.02]},
 {file:'arms_bolt',grip:[.054,.04],left:[0,.012,0]},
 {file:'arms_pistol',grip:[.036,.022]},
 {file:'r870_rig',own:'Gun_shotgun',yaw:-.021},
 {file:'m4a1_rig',own:'Gun_m4a1'},
 {file:'arms_rifle',grip:[.054,-.012],left:[.006,.075,0]},
]
export const LOOK={reach:3,bend:.8,arms:[1.5,1.52,1.45],watch:{at:.034,size:.92,face:[-.45,.62,.64]}}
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
// One arm. The hand keeps its closed pose; the forearm leaves the wrist along `away` (view space)
// at its natural length, so it never stretches.
function limb(get,side,root){
 const upper=get('UpArm_'+side),lower=get('Forearm_'+side),hand=get('IK_Hand_Cntrl_'+side),end=get('BoneTwist_01'+side+'_end')
 const local=o=>root.worldToLocal(point(o)),start=local(hand)
 const clav=upper.parent
 const rest=[clav,upper,lower,hand].map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone()])
 const fore=local(lower).distanceTo(local(end)),arm=local(upper).distanceTo(local(lower))
 function reset(){for(const [o,p,q,s] of rest){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)}}
 function align(joint,tip,target){
  joint.updateWorldMatrix(true,true)
  const v=joint.worldToLocal(point(tip)),w=joint.worldToLocal(target.clone())
  joint.quaternion.multiply(new T.Quaternion().setFromUnitVectors(v.normalize(),w.normalize()));joint.updateWorldMatrix(false,true)
 }
 function move(to,away,roll=0){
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
  if(roll)hand.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),roll))
  return {wrist,k}
 }
 return {hand,start,move,reset}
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
 if(index===5)model.parent.updateMatrixWorld(true),obj.add(optic())
 const seen=new Set(),skins=[]
 root.traverse(o=>{
  if(!o.isMesh)return
  o.frustumCulled=false
  if(o.isSkinnedMesh){
   if(!sleeve){sleeve=o.material;sleeve.color.setRGB(...LOOK.arms);sleeve.roughness=.95;sleeve.metalness=0
    // Cloth stays cloth-coloured: the blue rim light only brightens it (else it shows as a patch in elbow creases).
    sleeve.onBeforeCompile=c=>{c.fragmentShader=c.fragmentShader.replace('#include <opaque_fragment>',
     'outgoingLight=max(outgoingLight,diffuseColor.rgb*.42);outgoingLight=mix(outgoingLight,diffuseColor.rgb*dot(outgoingLight,vec3(.33))/max(.02,dot(diffuseColor.rgb,vec3(.33))),.9);\n#include <opaque_fragment>')}}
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
 const left=limb(get,'L',root),right=limb(get,'R',root)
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
 const _m=new T.Matrix4()
 function wear(at,away){
  // Dial on the back of the wrist: a fixed side of the gun, squared to the forearm.
  const L=LOOK.watch,up=V(...L.face).applyQuaternion(obj.getWorldQuaternion(new T.Quaternion())),x=away.clone()
  up.addScaledVector(x,-up.dot(x)).normalize()
  const z=V().crossVectors(x,up),p=at.wrist.clone().addScaledVector(away,L.at*at.k*2)
  _m.makeBasis(x,up,z).setPosition(p).premultiply(obj.matrixWorld.clone().invert())
  _m.decompose(wrist.position,wrist.quaternion,wrist.scale);wrist.scale.setScalar(L.size)
 }
 // load 1..0 while reloading, kick 0..1, age = ms since the shot; armL/armR = forearm directions.
 function pose(load,kick,age,armL,armMag,armR){
  root.visible=true;for(const s of skins)s.visible=true;wrist.visible=true
  right.move(right.start,armR)
  const p=1-sat(load),step=(a,b)=>ease((p-a)/(b-a)),latch=step(.735,.81)-step(.81,.89)
  const cycle=ease((age-105)/126)-ease((age-250)/156)
  const go=(to,k=0,roll=0)=>{const d=armL.clone().lerp(armMag,k).normalize();wear(left.move(to,d,roll),d)}
  if(bolt)bolt.position.copy(boltRest).z+=.067*Math.max(0,kick,latch)
  if(pump){
   // Pump action: the support hand racks the fore-end after each shot, and feeds shells to reload.
   const rack=.158*(load?latch:cycle),k=step(0,.23)-step(.56,.73),hand=left.start.clone()
   pump.position.copy(pumpRest).z+=rack
   if(load)hand.lerp(V(-.075,-.1-.12*Math.sin(p*10)**2,.22),k)
   hand.z+=rack;go(hand,k);return
  }
  if(!mag){
   if(!load){go(home);return}
   const out=step(0,.30)-step(.45,.76),k=step(0,.24)-step(.76,1)
   const target=index===6?V(-.05,.05,-.15-.07*out):V(-.063,.10-.14*Math.sin(p*Math.PI*1.4)**2,-.04)
   if(index===3)target.set(-.04,-.09-.09*Math.sin(p*Math.PI)**2,.05)
   go(home.clone().lerp(target.sub(root.position).divideScalar(.5),k),k);return
  }
  if(!load){dock();go(home);return}
  const carrying=p>=.17&&p<.70
  if(!carrying)dock()
  if(carrying&&current===spare&&p<.46)dock()
  if(carrying&&current.parent===socket){go(grasp,1);left.hand.attach(current)}
  if(carrying&&p>=.46&&current===mag){
   spare.position.copy(mag.position);spare.quaternion.copy(mag.quaternion);spare.scale.copy(mag.scale)
   mag.removeFromParent();left.hand.add(spare);current=spare
  }
  const out=step(.27,.44)-step(.48,.60),down=step(.17,.32)-step(.54,.70),k=step(0,.17)-step(.70,.83)
  const hand=home.clone().lerp(grasp,k)
  hand.add(V(-.46*out,-.37*down+.09*out,.08*out))
  hand.lerp(V(-.097,grasp.y+.24,grasp.z+.12+.08*latch),step(.7,.79)-step(.82,1))
  go(hand,k,.32*out)
 }
 // Gun alone, for the menu.
 function menu(){
  dock();for(const s of skins)s.visible=false;wrist.visible=false
  if(bolt)bolt.position.copy(boltRest)
  if(pump)pump.position.copy(pumpRest)
 }
 if(custom){obj.add(model);model.visible=true}
 obj.updateMatrixWorld(true)
 const box=new T.Box3().setFromObject(model,true);if(index===5)box.max.y=Math.max(box.max.y,.245)
 obj.visible=false
 return {G,obj,box,pose,menu,dock,root}
}
