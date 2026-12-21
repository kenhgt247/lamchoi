// PHOTON 4 · asset sources and licences in models/v4/CREDITS.md.
// Poses here are computed in the local space of the supplied two-unit rig.
// No third-party motion files or game scripts are loaded.
import * as T from './vendor/three.module.min.js'
import {GLTFLoader} from './vendor/GLTFLoader.js'
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js'
import {batch} from './surface.mjs?v=c54'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const sat=t=>Math.max(0,Math.min(1,t))
const ease=t=>{const x=sat(t);return x*x*(3-2*x)}
const point=o=>o.getWorldPosition(V())
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const files=['ak47','mp5a5-arms','m24-arms','p226-arms','shotgun','m4a1','mp5a5-arms']
const resources=new Set()
export function requestRig(index,original,fallback,done,before){
 const file=files[index]
 if(!file||resources.has(index))return
 resources.add(index)
 const url=new URL('./models/v4/'+file+'.glb',import.meta.url)
 loader.loadAsync(url.href).then(({scene})=>{before();done(prepareRig(scene,index,original,fallback))})
 .catch(e=>{
  console.warn('PHOTON: using built-in model',file,e)
  setTimeout(()=>resources.delete(index),30000)
 })
}
function optic(){
 const b=batch()
 const black=0x17191e,graphite=0x383c46
 b.box(black,0,139,-43,38,15,85,3)
 b.box(graphite,0,156,-43,28,23,46,3)
 b.tube(black,0,198,-43,32,86,'z','steel',32,true,40)
 for(const z of [-86,-66,-12,0]){
  b.ring(graphite,0,198,z,32,3.4)
  b.ring(black,0,198,z,29,2.1)
 }
 b.tube(graphite,0,233,-47,13,11,'y')
 b.tube(black,0,240,-47,11,4,'y')
 b.tube(graphite,-35,198,-47,11,13,'x')
 b.tube(0xe18a39,0,198,-6,28,.4,'z','glass')
 return b.build()
}
// Move the forearm to the separately controlled wrist. The elbow follows
// the wrist partway, preventing the cuff opening when the arm extends.
function limb(get,side,root){
 const upper=get('UpArm_'+side),lower=get('Forearm_'+side)
 const hand=get('IK_Hand_Cntrl_'+side),end=get('BoneTwist_01'+side+'_end')
 const local=o=>root.worldToLocal(point(o))
 const start=local(hand)
 const rest=[upper,lower,hand].map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone()])
 function reset(){
  for(const [o,p,q,s] of rest){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)}
 }
 function align(joint,tip,target){
  const v=joint.worldToLocal(point(tip)),w=joint.worldToLocal(root.localToWorld(target.clone()))
  const k=w.length()/Math.max(.0001,v.length())
  joint.quaternion.multiply(new T.Quaternion().setFromUnitVectors(v.normalize(),w.normalize()))
  if(joint===lower){
   joint.scale.y*=k
   joint.scale.x*=1.1; joint.scale.z*=1.1
  }
 }
 function move(to,roll=0){
  reset()
  // Keep the shoulders behind the near plane while the weapon turns.
  // The sleeve follows a camera-space elbow, independent of the wrist roll.
  const sign=side==='L'?-1:1
  const wrist=root.localToWorld(to.clone())
  const base=V(sign*.33,-.56,.08)
  const joint=wrist.clone().lerp(base,.45)
  joint.y-=.062; joint.x+=sign*.024
  upper.position.copy(upper.parent.worldToLocal(base))
  align(upper,lower,root.worldToLocal(joint.clone()))
  lower.position.copy(upper.worldToLocal(joint))
  align(lower,end,to)
  hand.position.copy(hand.parent.worldToLocal(root.localToWorld(to.clone())))
  if(roll)hand.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),roll))
 }
 return {hand,start,move,reset}
}
export function prepareRig(root,index,original,fallback){
 const file=files[index],get=n=>root.getObjectByName(n)
 const custom=file.endsWith('-arms')
 const obj=new T.Group(),rig=get('FPRig')
 const model=custom?fallback.obj:get('Gun_'+file)
 if(custom)get('Gun_'+file.split('-')[0]).removeFromParent()
 root.scale.setScalar(.5)
 const tip=get('MuzzleSocket')||get('MuzzleDeviceTip')
 root.updateMatrixWorld(true)
 const muzzle=custom?V(0,.05,0):point(tip)
 root.position.set(-muzzle.x,original.muzzle[1]-muzzle.y,.04-point(get('GripR')).z)
 if(custom){
  const grip=[null,[.037,.031],[.032,.041],[.031,.026],null,null,[.021,-.006]][index]
  root.position.set(0,0,0)
  const source=point(get('GripR'))
  root.position.set(0,grip[0],grip[1]).sub(source)
  model.updateMatrixWorld(true)
 }
 obj.add(root)
 const extras=['SpareMagazine','OpticMount','Suppressor','Foregrip']
 if(index===5){extras.push('RearIronSight');obj.add(optic())}
 for(const n of extras)get(n)?.removeFromParent()
 const adjusted=new Set()
 root.traverse(o=>{
  if(!o.isMesh)return
  if(adjusted.has(o.material))return
  adjusted.add(o.material)
  if(o.isSkinnedMesh)o.material.color.setRGB(.38,.45,.55)
  else if(index===5)o.material.color.setRGB(.38,.42,.49)
  o.frustumCulled=false
  if(/glass/i.test(o.material.name))o.visible=false
  if(o.material.metalness>0)o.material.metalness*=.62
 })
 root.updateMatrixWorld(true)
 const G=custom?original:{...original,muzzle:point(tip).toArray()}
 if(index===0)G.sight={...original.sight,rear:[0,.152,-.18],front:[0,.152,-.59]}
 if(index===4)G.sight={...original.sight,rear:[0,.13,-.02],front:[0,.12,-.6]}
 const left=limb(get,'L',root),right=limb(get,'R',root)
 if(custom&&index!==3){
  const target=V(...original.left.pos)
  if(index===6)target.add(V(0,.042,.026))
  if(index===1)target.add(V(0,.012,.013))
  left.home=root.worldToLocal(target)
 }
 const bolt=get('ChargingHandle'),pump=get('Pump')
 const boltRest=bolt?.position.clone(),pumpRest=pump?.position.clone()
 const mag=custom?fallback.mag?.clip:get('Magazine'),socket=mag?.parent
 const magAt=mag?.position.clone(),magRot=mag?.quaternion.clone(),magSize=mag?.scale.clone()
 const anchor=get('MagazineGripSocket')||get('MagazineGrip')
 const grasp=anchor?root.worldToLocal(point(anchor)).add(V(-.065,-.054,.079)):V()
 if(custom&&mag)grasp.copy(root.worldToLocal(V(-.052,index===3?-.082:-.05,fallback.mag.z+.046)))
 const spare=mag?.clone()
 const home=left.home||left.start
 let current=mag
 function dock(){
  if(!mag||current.parent===socket)return
  socket.add(current);current.position.copy(magAt);current.quaternion.copy(magRot);current.scale.copy(magSize)
 }
 function pose(load,kick,age){
  rig.visible=true
  right.move(right.start)
  const p=1-sat(load),step=(a,b)=>ease((p-a)/(b-a))
  const latch=step(.735,.81)-step(.81,.89)
  if(bolt)bolt.position.copy(boltRest).z+=.067*Math.max(0,kick,latch)
  if(pump){
   const rack=.158*(load?latch:ease((age-105)/126)-ease((age-250)/156))
   pump.position.copy(pumpRest).z+=rack
   const hand=left.start.clone()
   if(load)hand.lerp(V(-.075,-.1-.12*Math.sin(p*10)**2,.22),step(0,.23)-step(.56,.73))
   hand.z+=rack;left.move(hand)
   return
  }
  if(custom){
   const cycle=ease((age-105)/126)-ease((age-250)/156)
   const out=index===6?step(0,.30)-step(.45,.76):0
   fallback.action.position.z=index===3?.038*Math.max(0,kick):index===2?.068*(load?latch:cycle):-.16*out
   if(!mag){
    const target=index===6?V(-.056,.033,-.26-.1*out):V(-.063,.10-.14*Math.sin(p*Math.PI*1.4)**2,-.04)
    // Convert the grip from model coordinates, independent of camera pose.
    target.sub(root.position).divideScalar(.5)
    left.move(home.clone().lerp(target,step(0,.24)-step(.76,1)))
    return
   }
  }
  if(!mag)return
  if(!load){dock();left.move(home);return}
  const carrying=p>=.17&&p<.70
  if(!carrying)dock()
  if(carrying&&current===spare&&p<.46){
   current.removeFromParent();current=mag;dock()
  }
  if(carrying&&current.parent===socket){
   left.move(grasp)
   left.hand.attach(current)
  }
  if(carrying&&p>=.46&&current===mag){
   spare.position.copy(mag.position);spare.quaternion.copy(mag.quaternion);spare.scale.copy(mag.scale)
   mag.removeFromParent();left.hand.add(spare);current=spare
  }else if(p<.17&&current===spare){
   spare.removeFromParent();current=mag;dock()
  }
  const out=step(.27,.44)-step(.48,.60),down=step(.17,.32)-step(.54,.70)
  const hand=home.clone().lerp(grasp,step(0,.17)-step(.70,.83))
  hand.add(V(-.46*out,-.37*down+.09*out,.08*out))
  hand.lerp(V(-.097,grasp.y+.24,grasp.z+.12+.08*latch),step(.7,.79)-step(.82,1))
  left.move(hand,.32*out)
 }
 function menu(){
  dock();left.reset();rig.visible=false
  if(custom)fallback.action.position.z=0
  if(bolt)bolt.position.copy(boltRest)
  if(pump)pump.position.copy(pumpRest)
 }
 if(custom){obj.add(model);model.visible=true}
 const box=new T.Box3().setFromObject(model,true)
 obj.visible=false
 return {G,obj,box,pose,menu,rig,model,dock}
}
