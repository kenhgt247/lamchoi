// node --test field-rig.test.mjs · real compressed meshes and joint matrices.
// Node lacks browser image decoding. Check the texture bytes and stub only bitmaps.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from './vendor/GLTFLoader.js'
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js'
import {Vector3} from './vendor/three.module.min.js'
import {prepareRig} from './field-rig.mjs?v=c55'
import {weapon} from './arsenal.mjs?v=c54'
import {FP} from './fpv.mjs?v=c55'

test('PHOTON 4 · nạp đủ bảy bộ tay, đổi súng và nạp đạn',async t=>{
 const base=new URL('./models/v4/',import.meta.url)
 const old={fetch:globalThis.fetch,self:globalThis.self,createImageBitmap:globalThis.createImageBitmap}
 t.after(()=>Object.assign(globalThis,old))
 globalThis.self=globalThis
 globalThis.fetch=async(url,...args)=>String(url).startsWith('arms_')
  ?new Response(await readFile(new URL(url,base))):old.fetch(url,...args)
 globalThis.createImageBitmap=async blob=>{
  const data=Buffer.from(await blob.arrayBuffer())
  assert.equal(data.toString('ascii',8,12),'WEBP')
  return {width:1,height:1}
 }
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const files=['ak47','mp5a5-arms','m24-arms','p226-arms','shotgun','m4a1','mp5a5-arms']
 for(const [i,file] of files.entries()){
  const bytes=await readFile(new URL(file+'.glb',base))
  const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
  const rig=prepareRig(scene,i,FP.guns[i],weapon(i))
  const glove=rig.rig.getObjectByName('FPArms')
  assert(glove.material.map&&glove.material.normalMap)
  assert(rig.box.getSize(new Vector3()).length()>.1)
  rig.obj.visible=true
  rig.obj.position.set(.12,-.23,-.6)
  rig.obj.rotation.set(.17,.62,-.14)
  rig.obj.scale.setScalar(.82)
  const left=rig.rig.getObjectByName('IK_Hand_Cntrl_L')
  const end=rig.rig.getObjectByName('BoneTwist_01L_end')
  const hasClip=[0,1,3,5].includes(i)
  let held
  for(let step=0;step<=100;step++){
   rig.pose(1-step/100,0,Infinity)
   rig.obj.updateMatrixWorld(true)
   assert(end.getWorldPosition(new Vector3()).distanceTo(left.getWorldPosition(new Vector3()))<.001,file+' wrist '+step)
   const item=left.children.find(o=>!o.isBone)
   if(hasClip&&step>=18&&step<70){
    assert(item)
    held??=item.matrix.clone()
    assert(held.equals(item.matrix))
   }else if(step<16||step>70)assert(!item)
   assert(glove.getVertexPosition(step*13,new Vector3()).toArray().every(Number.isFinite))
  }
  rig.pose(.55,0,Infinity)
  rig.menu()
  assert(!left.children.some(o=>!o.isBone))
  assert(!rig.rig.visible)
  rig.pose(0,.85,40)
  assert(rig.rig.visible)
  assert(rig.G.muzzle.every(Number.isFinite))
 }
})
