// Run with node --test models.test.mjs. Geometry only, no GPU required.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {weapon} from './arsenal.mjs?v=c54'
import {dress} from './gloves.mjs?v=c54'
import {GLTFLoader} from './vendor/GLTFLoader.js'
import {Vector3} from './vendor/three.module.min.js'
import {guns} from './rules.mjs'

test('Bảy mẫu súng có kích thước hữu hạn, đúng nhóm bộ phận chuyển động',()=>{
 assert.equal(guns.length,7)
 for(let id=0;id<guns.length;id++){
  const {obj,action,mag,box}=weapon(id)
  assert(box.getSize(new Vector3()).toArray().every(v=>Number.isFinite(v)&&v>0))
  assert.equal(!!mag,[0,1,3,5].includes(id))
  assert.equal(action.children.length>0,[2,3,4,6].includes(id))
  if(mag){
   assert.equal(mag.clip.parent,obj)
   assert.equal(mag.spare.parent,null)
   assert.equal(mag.spare.children[0].geometry,mag.clip.children[0].geometry)
  }
  obj.traverse(o=>{
   if(!o.isMesh)return
   assert(o.material.isMeshStandardMaterial)
   for(const attr of Object.values(o.geometry.attributes))assert(attr.array.every(Number.isFinite))
   assert(o.geometry.index.array.every(i=>i<o.geometry.attributes.position.count))
  })
 }
})
test('Găng mới bám xương bàn tay và cử động cùng các ngón',async()=>{
 const data=await readFile(new URL('./models/arms_military.glb',import.meta.url))
 // The rig is read from the GLB. Its bundled colour image is discarded by dress().
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:1,height:1})
 try{
  const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
  const bones={}
  scene.traverse(o=>{if(o.isBone)bones[o.name.replace('.','')]=o})
  dress(scene,bones)
  scene.updateMatrixWorld(true)
  const glove=scene.children.find(o=>o.isSkinnedMesh&&o.material.roughness>.8)
  for(const side of ['L','R']){
   const finger=bones['Index1'+side]
   const index=glove.skeleton.bones.indexOf(finger)
   const vertex=glove.geometry.attributes.skinIndex.array.findIndex((v,i)=>i%4===0&&v===index)/4
   assert(vertex>=0)
   const before=glove.getVertexPosition(vertex,new Vector3())
   finger.rotateZ(.7);scene.updateMatrixWorld(true)
   assert(before.distanceTo(glove.getVertexPosition(vertex,new Vector3()))>.001)
  }
 }finally{delete globalThis.self;delete globalThis.createImageBitmap}
})
