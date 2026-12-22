// Realistic first-person view model: photo-textured guns held two-handed by gloved, skinned arms
// (pistol one-handed). Placement modelled on mobile FPS (Critical Ops / CS): gun low right, angled
// towards the crosshair, support hand under the handguard.
// Models: see models/CREDITS.md. Falls back to the procedural rig (rig.mjs) until loaded or on error.
// View space: camera at the origin looking down -z, metres. Weapon space: muzzle towards -z, up +y.
import * as THREE from './vendor/three.module.min.js'
import {fit,RIGS} from './hands.mjs?v=c65'
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js'
import {GLTFLoader} from './vendor/GLTFLoader.js'
import {muzzle as flashAt} from './fx.mjs?v=c58'

// Per gun: file, sight line, left-hand spot and muzzle (weapon space), hip placement (view space,
// metres / radians). The hands themselves: hands.mjs.
export const FP={
 // Screen shape: a tall phone sees much more above and below than a wide one (same horizontal
 // framing), so each orientation moves the gun (metres, view space).
 // move: shouldered beside the camera, sights just below it, so the stock runs back past the lens.
 // act: held further out to reload, inspect or push.
 // arm / armR: direction the left / right forearm leaves the hand (armMag: left, while handling a
 // magazine).
 portrait:{move:[-0.04,-0.051,0.08],act:[0.03,-0.14,-0.2],size:.55,actSize:.55,arm:[.2,-.55,.8],armMag:[-.42,-.6,.68],armR:[.2,-.6,.75]},
 landscape:{move:[-0.05,0.042,0.12],act:[0.13,-0.085,-0.21],size:.5,actSize:.65,arm:[-.4,-.8,.3],armMag:[-.85,-.5,.3],armR:[.35,-.7,.6]},
 lensP:1.15,                       // portrait viewmodel lens (x screen width)
 converge:6,                       // metres: where the barrel crosses the line of sight
 tint:[0.86,0.88,0.95],              // cool night grade
 guns:[
  {file:'rifle_ak',sight:{rear:[0,0.147,-0.14],front:[0,0.158,-0.49],relief:0.14,drop:0.03,kind:'low'},left:{pos:[-0.035,0.02,-0.26]},muzzle:[0,0.1,-0.56],pos:[0.11,-0.15,-0.32],yaw:0.3,pitch:0.06,roll:0},
  {file:'smg',sight:{rear:[0,0.225,-0.07],front:[0,0.225,-0.19],relief:0.16,kind:'dot'},left:{pos:[-0.035,0.02,-0.2]},muzzle:[0,0.1,-0.44],pos:[0.12,-0.18,-0.39],yaw:0.3,pitch:0.06,roll:0},
  {file:'sniper',sight:{rear:[0,0.133,-0.03],front:[0,0.133,-0.25],relief:0.09,kind:'scope'},left:{pos:[-0.035,0.02,-0.24]},muzzle:[0,0.1,-0.75],pos:[0.11,-0.15,-0.32],yaw:0.3,pitch:0.06,roll:0},
  {file:'pistol',sight:{rear:[0,0.079,0.04],front:[0,0.083,-0.15],relief:0.2,kind:'iron'},muzzle:[0,0.072,-0.17],pos:[0.1,-0.12,-0.43],yaw:0.18,pitch:0.08,roll:-0.05},
  {file:'shotgun',sight:{rear:[0,0.13,-0.02],front:[0,0.12,-0.6],relief:0.3,kind:'iron'},left:{pos:[-0.035,0.02,-0.27]},muzzle:[0,0.104,-0.64],pos:[0.11,-0.15,-0.32],yaw:0.3,pitch:0.06,roll:0},
  {file:'rifle_m4',sight:{rear:[0,.1756,-.016],front:[0,.1756,-.085],relief:0.125,kind:'dot'},left:{pos:[-0.035,0.02,-0.21]},muzzle:[0,0.1,-0.51],pos:[0.11,-0.15,-0.32],yaw:0.3,pitch:0.06,roll:0},
  {file:'rpg',sight:{rear:[-0.0095,0.158,0.12],front:[-0.0095,0.162,-0.17],relief:0.1,kind:'iron'},left:{pos:[-0.045,0.0,-0.15]},muzzle:[0,0.1,-0.35],pos:[0.12,-0.15,-0.4],yaw:0.25,pitch:0.05,roll:-0.05},
 ]
}

const base=new URL('./models/',import.meta.url)
let state='idle',renderer,scene,camera,guns=[],holder,light,flare
const V=(a)=>new THREE.Vector3(...a)

export function ready(){return state==='ready'}
export function load(){
 if(state!=='idle')return
 state='loading'
 const L=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),get=f=>L.loadAsync(new URL(f+'.glb',base).href)
 // The rifle arms serve three guns; the M4 and the shotgun come with theirs.
 const files=[...new Set(RIGS.map(r=>r.file))]
 Promise.all([Promise.all(files.map(get)),Promise.all(FP.guns.map((g,i)=>RIGS[i].own?null:get(g.file)))])
 .then(([a,gs])=>{setup(new Map(files.map((f,i)=>[f,a[i]])),gs);warm();state='ready';_ready()})
 .catch(e=>{console.warn('FP models unavailable',e);state='failed'})
}

function warm(){
 try{
  scene.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))for(const k of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap'])if(m[k])renderer.initTexture(m[k])})
  const was=guns.map(g=>g.obj.visible);guns.forEach(g=>g.obj.visible=true)
  renderer.compile(scene,new THREE.PerspectiveCamera(50,1,.01,20))
  guns.forEach((g,i)=>g.obj.visible=was[i])
 }catch(e){console.warn('warm',e)}
}
// Disconnected magazine triangles in the bundled GLBs (index offsets/counts).
// Split once, sharing vertex buffers/materials. Ignore a replaced asset.
const magazines={
 rifle_ak:[15966,-.108,[[11247,222],[11622,3],[12318,222],[12687,3]]],
 smg:[2916,-.166,[[0,1764]]]
}
function detachMagazine(root,file){
 const spec=magazines[file]
 if(!spec)return
 const [count,z,ranges]=spec
 let mesh
 root.traverse(m=>{if(m.isMesh&&m.geometry.index?.count===count)mesh=m})
 if(!mesh)return
 const geo=mesh.geometry,idx=geo.index.array,body=[],mag=[]
 for(let i=0;i<count;i++){
  const part=ranges.some(([start,n])=>i>=start&&i<start+n)?mag:body
  part.push(idx[i])
 }
 const piece=new THREE.BufferGeometry()
 for(const [name,attr] of Object.entries(geo.attributes))piece.setAttribute(name,attr)
 piece.setIndex(mag);geo.setIndex(body)
 const clip=new THREE.Mesh(piece,mesh.material)
 clip.frustumCulled=false;mesh.add(clip)
 return {clip,spare:clip.clone(),z,socket:mesh}
}
// The renderer also serves menu thumbnails: put the magazine back before handing it to another
// view, even when a reload was interrupted between two frames.
const dock=()=>guns.forEach(g=>g.dock())
// Copy of a skinned rig: clone the nodes, then bind each skin to the cloned bones.
function cloneRig(src){
 const out=src.clone(true),a=[],b=[]
 src.traverse(o=>a.push(o));out.traverse(o=>b.push(o))
 const twin=new Map(a.map((o,i)=>[o,b[i]]))
 a.forEach((o,i)=>{if(o.isSkinnedMesh)b[i].bind(new THREE.Skeleton(o.skeleton.bones.map(x=>twin.get(x)),o.skeleton.boneInverses),o.bindMatrix)})
 return out
}
// Something for the metal to reflect: a pale sky, a warm sun on the left, a dark ground.
function surroundings(){
 const world=new THREE.Scene(),pm=new THREE.PMREMGenerator(renderer)
 const patch=(c,k,x,y,z,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);world.add(m)}
 const dome=new THREE.Mesh(new THREE.SphereGeometry(20,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,
  vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 p;void main(){float h=p.y;vec3 sky=mix(vec3(.75,.78,.82),vec3(.3,.38,.5),smoothstep(0.,.9,h)),ground=mix(vec3(.2,.17,.14),vec3(.05,.045,.04),smoothstep(0.,-.6,h));gl_FragColor=vec4(mix(ground,sky,smoothstep(-.04,.05,h)),1.);}'}))
 world.add(dome)
 patch(0xffdcae,9,-9,9,3,5,5);patch(0xdfe9ff,2.2,8,7,-6,7,3);patch(0xffffff,1.6,-3,12,-6,10,2)
 const rt=pm.fromScene(world,.03,.1,50);scene.environment=rt.texture;scene.environmentIntensity=.75
 world.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});pm.dispose()
}
function setup(rigs,gs){
 const canvas=document.createElement('canvas')
 renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,premultipliedAlpha:true})
 renderer.outputColorSpace=THREE.SRGBColorSpace
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(state==='ready')state='lost'})
 canvas.addEventListener('webglcontextrestored',()=>{if(state==='lost'){state='ready';surroundings()};showCache=null})
 scene=new THREE.Scene()
 surroundings()
 camera=new THREE.PerspectiveCamera(60,1,0.01,10)
 scene.add(new THREE.HemisphereLight(0xdfe6f2,0x2a2f3a,.75))
 light=new THREE.DirectionalLight(0xffe6c4,3);light.position.set(-1,1.1,0.45);scene.add(light)
 const rim=new THREE.DirectionalLight(0x8fd0ee,.75);rim.position.set(0.8,0.2,-1);scene.add(rim)
 holder=new THREE.Group();scene.add(holder)
 // The shot lights up the gun and the hands for a moment.
 flare=new THREE.PointLight(0xffb45e,0,1.6,1.6);scene.add(flare)
 // Copies first: fitting changes the rig.
 const taken=new Set(),pairs=RIGS.map(({file})=>{const src=rigs.get(file).scene,again=taken.has(file);taken.add(file);return again?cloneRig(src):src})
 guns=gs.map((g,i)=>{
  const hands=pairs[i]
  if(!g){const v=fit(hands,i,FP.guns[i]);holder.add(v.obj);return v}
  const o=g.scene
  o.traverse(m=>{if(m.isMesh){m.frustumCulled=false;grade(m.material)}})
  // The AK steel is nearly black seen from behind: lift it so its edges read.
  if(i===0)o.traverse(m=>{if(m.isMesh)for(const t of [m.material].flat()){if(t.color)t.color.multiplyScalar(1.7)}})
  if(i===1)o.traverse(m=>{
   // The two glass surfaces in the bundled VECTOR share the sight axis.
   if(m.isMesh&&[11,48].includes(m.geometry.attributes.position.count)){
    m.material=m.material.clone()
    Object.assign(m.material,{transparent:true,opacity:.045,depthWrite:false,alphaTest:0})
   }
  })
  const v=fit(hands,i,FP.guns[i],{obj:o,mag:detachMagazine(o,FP.guns[i].file)})
  holder.add(v.obj);return v
 })
}
function grade(mat){
 for(const m of [mat].flat()){
  if(m.color)m.color.multiply(new THREE.Color(...FP.tint))
  if('metalness'in m)m.envMapIntensity=0.6
 }
}

// Aim down sights: 0 = hip, 1 = looking through the gun's own sight (eased over ~0.18 s).
let ads=0,adsTime=0
export function resetPose(){dock();ads=adsTime=0}
export function aiming(){return {ads,kind:adsKind}}
let adsKind='iron'
const sat=x=>Math.min(1,Math.max(0,x)),smooth=x=>sat(x)**2*(3-2*sat(x))
const STILL={roll:0,bob:0,lean:0}
// Same signature as rig.viewModel. Returns the muzzle point on screen, or null when not ready.
export function draw(ctx,w,h,g,kick,load,sw,time,zoom,ax=w/2,ay=h/2,sx=0,sy=0,inspect=0,shove=0,lowDetail=false,body=STILL,age=Infinity,toss=-1){
 if(state!=='ready'){if(state==='idle')load();return null}
 try{return drawReal(ctx,w,h,g,kick,load,sw,time,zoom,ax,ay,sx,sy,inspect,shove,lowDetail,body,age,toss)}catch(e){console.warn('fpv',e);return null}
}
// Part of the throw (0..1) in which the hands are on their own.
const TOSS=[.14,.74]
function throwing(q,ctx,w,h,body){
 ads=0;guns.forEach((o,i)=>o.obj.visible=i===5)
 holder.position.set(0,body.bob,0);holder.rotation.set(0,0,-body.roll*.6);holder.scale.setScalar(.7);holder.updateMatrixWorld(true)
 guns[5].toss(q,h>w)
 if(FP.cam){camera.position.set(...FP.cam);camera.lookAt(V(FP.at))}else{camera.position.set(0,0,0);camera.rotation.set(0,0,body.roll*.45)}
 renderer.render(scene,camera);ctx.drawImage(renderer.domElement,0,0,w,h)
 return [w*.5,h*.5]
}
function drawReal(ctx,w,h,g,kick,load,sw,time,zoom,ax,ay,sx,sy,inspect,shove,lowDetail,body,age,toss){
 if(!(w>1&&h>1))return null
 if(!FP.guns[g])g=0
 const gun=guns[g],G=gun.G
 const scale=Math.min(devicePixelRatio||1,1080/w,1080/h,Math.sqrt((lowDetail?320000:650000)/(w*h)))
 const W=Math.round(w*scale),H=Math.round(h*scale)
 if(renderer.domElement.width!==W||renderer.domElement.height!==H)renderer.setSize(W,H,false)
 renderer.setViewport(0,0,W,H);showCache=null;if(renderer.domElement.parentNode)renderer.domElement.remove()
 // Viewmodel lens: a tall phone gets a longer lens so arms are not stretched by a 100°+ vertical view.
 const far=(h>w?FP.portrait:FP.landscape).lens||1
 const f=(h>w?w*(FP.lensP||.78):Math.min(h*1.01,w*.78))*(1+ads*((G.sight?.lens||1)-1))*(1+(far-1)*(1-smooth(ads)))
 camera.fov=2*Math.atan(h/2/f)*180/Math.PI;camera.aspect=w/h;camera.updateProjectionMatrix()
 guns.forEach(o=>o.obj.visible=o===gun)
 // Grenade: the gun drops out of view, both hands do the throw, the gun comes back up.
 if(toss>=0&&toss<1){
  if(toss>=TOSS[0]&&toss<TOSS[1])return throwing((toss-TOSS[0])/(TOSS[1]-TOSS[0]),ctx,w,h,body)
  sw=Math.max(sw,toss<TOSS[0]?smooth(toss/TOSS[0]):1-smooth((toss-TOSS[1])/(1-TOSS[1])));zoom=1
 }
 // Motion: breathe, recoil (kick 0..1), reload (load 1..0), swap (sw 0..1), aim sway.
 const p=1-sat(load),works=!!RIGS[g].bolt,dip=load>0?smooth(p/.14)-smooth(works?(p-.56)/.12:(p-.78)/.22):0
 // Second half of a reload: the gun swings the other way up, for the right hand on the bolt.
 const rack=load>0&&works?smooth((p-.56)/.14)-smooth((p-.86)/.14):0,pulse=(a,k)=>load>0&&p>a?Math.exp(-(p-a)*k)*Math.min(1,(p-a)*90):0
 const seat=pulse(.515,28)+.7*pulse(.545,34),snap=pulse(.825,30)
 const b=Math.sin(time*.0021),c=Math.sin(time*.0013)
 const O=h>w?FP.portrait:FP.landscape
 const portrait=h>w
 // Offsets follow FP.guns order, calibrated at 390 × 844 and 844 × 390.
 const idleDrop=portrait
  ? 0
  : 0
 const actionPose=Math.max(inspect,dip,shove)
 const act=smooth(Math.max(inspect,dip,shove,rack)),at=O.move.map((v,i)=>v+(O.act[i]-v)*act)
 holder.position.set(
  at[0]+G.pos[0]+c*.0015+sx*.26-Math.sin(body.lean)*.016-inspect*(portrait?.10:.21)-shove*.13-dip*(portrait?-.008:.145)-rack*(portrait?.055:.12),
  at[1]+G.pos[1]+b*.0018-idleDrop*(1-actionPose)+dip*(portrait?.19:.17)-sw*.38-sy*.24+body.bob*.6-Math.abs(body.lean)*.007+inspect*(portrait?.215:.19)+shove*.12+seat*.014-snap*.01+rack*(portrait?.11:.09),
  at[2]+G.pos[2]+kick*.026-shove*.14+dip*.043+snap*-.012+rack*.02+inspect*(portrait?-.09:.03))
 // The barrel points at a spot on the line of sight (FP.converge metres ahead), so on screen the
 // barrel, the laser and the crosshair line up. G.yaw/G.pitch only fine-tune when FP.converge is 0.
 let yawA=G.yaw,pitchA=G.pitch
 const rz0=G.roll+c*.009-body.roll*(1-smooth(ads)),size0=O.size+(O.actSize-O.size)*act
 if(FP.converge){
  // Solve in YXZ order, including the rolled bore offset above the grip.
  const P=holder.position,dz=FP.converge+P.z,up=G.muzzle[1]*size0
  const span=Math.hypot(P.x,dz)
  yawA=Math.atan2(P.x,dz)-Math.asin(up*Math.sin(rz0)/span)
  const depth=P.x*Math.sin(yawA)+dz*Math.cos(yawA)
  pitchA=Math.atan2(-P.y,depth)-Math.asin(up*Math.cos(rz0)/Math.hypot(P.y,depth))
 }
 let rx=pitchA+kick*.07+dip*.22-sw*.52+rack*.3+seat*.05-snap*.04,ry=yawA+dip*.58-rack*.02+inspect*1.38+shove*.24
 let rz=rz0-dip*.26+rack*.42+inspect*.11,size=size0*(portrait?1-.22*inspect:1)
 // Aiming down sights: the rear sight sits on the line of sight `relief` metres from the eye and
 // the sight line is levelled, so the front sight / red dot / scope lands on the crosshair.
 const dt=Math.min(100,Math.max(0,time-(adsTime||time)));adsTime=time
 const want=zoom>1&&!load&&!sw&&!shove&&G.sight?1:0;ads+=(want-ads)*(1-Math.exp(-dt/49));if(Math.abs(want-ads)<.002)ads=want
 adsKind=G.sight?.kind||'iron'
 if(ads>0&&G.sight){
  const S=G.sight,e=Math.atan2(S.front[1]-S.rear[1],S.rear[2]-S.front[2]),k=smooth(ads)
  const R=V(S.rear).applyEuler(new THREE.Euler(-e,0,0,'YXZ'))
  const ax_=-R.x+sx*.01,ay_=-R.y-(S.drop||0)+b*.0006-dip*.02-sy*.01,az_=-S.relief*(S.kind==='iron'||S.kind==='low'?1:h>w?1.7:1.45)-R.z+kick*.018
  holder.position.lerp(new THREE.Vector3(ax_,ay_,az_),k)
  rx+=(-e+kick*.025-sy*.2-rx)*k;ry+=(-sx*.2-ry)*k;rz+=(0-rz)*k;size+=(1-size)*k
 }
 // The barrel trails a turn; raising the gun to the eye swings it up through a short arc.
 const arc=Math.sin(Math.PI*smooth(ads))*(ads<1?1:0),hip=1-smooth(ads)
 rx-=sy*.9*hip;ry-=sx*1.1*hip;rz+=arc*.13;holder.position.y-=arc*.012
 holder.rotation.set(rx,ry,rz,'YXZ')
 holder.scale.setScalar(size)
 holder.updateMatrixWorld(true)
 // Forearms leave the wrists towards the nearest edge of the screen, in view space.
 gun.pose(load,kick,age,V(O.arm),V(O.armMag),V(O.armR),sw)
 if(FP.cam){camera.position.set(...FP.cam);camera.lookAt(holder.localToWorld(V(FP.at||[0,0,0])))}else{camera.position.set(0,0,0);camera.rotation.set(0,0,body.roll*(.45+.35*smooth(ads)))}
 flare.position.copy(holder.localToWorld(V(G.muzzle).add(new THREE.Vector3(-.05,.09,.1))));flare.intensity=load||sw?0:1.1*sat(kick)**1.5
 renderer.render(scene,camera);flare.intensity=0
 const dx=h>w?-w*.0:0,dy=0
 ctx.drawImage(renderer.domElement,dx,dy,w,h)
 const mz=holder.localToWorld(V(G.muzzle)).project(camera)
 const x=(mz.x+1)/2*w+dx,y=(1-mz.y)/2*h+dy
 if(kick>.25){
  const back=holder.localToWorld(V(G.muzzle).add(new THREE.Vector3(0,0,.2))).project(camera)
  const bx=(back.x+1)/2*w+dx,by=(1-back.y)/2*h+dy
  flashAt(ctx,x,y,Math.min(w,h)*.16*kick,Math.min(1,kick*1.2),Math.atan2(y-by,x-bx))
 }
 return [x,y]
}

// Menu / armory turntable: the gun alone, seen from the side, turning slowly.
const listeners=[]
export function onReady(f){if(state==='ready')f();else{listeners.push(f);load()}}
const _ready=()=>{for(const f of listeners.splice(0))try{f()}catch{}}
// Menu turntable shown by putting the WebGL canvas itself into the page (no slow copy into a 2D
// canvas). Only one place at a time: the home picture or the armory.
let presented=0
export function present(el,g,angle,cls='',every=40){
 if(state!=='ready')return false
 const c=renderer.domElement
 if(c.parentNode!==el){el.append(c);c.className=cls;c.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'}
 const now=performance.now()
 if(now-presented<every)return true
 presented=now
 const r=el.getBoundingClientRect();if(r.width<2||r.height<2)return true
 const k=Math.min(1.5,devicePixelRatio||1),W=Math.round(r.width*k),H=Math.round(r.height*k)
 if(c.width!==W||c.height!==H)renderer.setSize(W,H,false)
 renderer.setViewport(0,0,W,H);showCache=null
 const gun=guns[g]||guns[0],box=gun.box,size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3())
 dock()
 guns.forEach(o=>o.obj.visible=o===gun);gun.menu()
 const keep={p:holder.position.clone(),r:holder.rotation.clone(),s:holder.scale.x}
 holder.scale.setScalar(1);holder.position.set(0,0,0);holder.rotation.set(0.06*Math.sin(angle*1.7),angle,0.04);holder.updateMatrixWorld(true)
 const w=r.width,h=r.height,cam=new THREE.PerspectiveCamera(26,w/h,.01,20),dist=Math.max(size.z*h/w,size.y)*(w/h>1.7?2.7:2.15),cc=holder.localToWorld(center.clone())
 cam.position.set(cc.x-dist,cc.y+dist*.1,cc.z);cam.lookAt(cc)
 renderer.render(scene,cam)
 holder.position.copy(keep.p);holder.rotation.copy(keep.r);holder.scale.setScalar(keep.s)
 return true
}
// Take the canvas back out of the page (the game copies it into its own canvas instead).
export function unpresent(){const c=renderer?.domElement;if(c?.parentNode)c.remove()}
let lastShow=0,showCache=null
const BUF=[900,720]
export function showcase(ctx,w,h,g,angle){
 if(state!=='ready')return false
 if(!(w>1&&h>1))return true
 const now=performance.now()
 // Copying a WebGL picture into a 2D canvas is the slow part on phones, so between redraws
 // the target canvas simply keeps its last picture (~20 fps turntable).
 if(showCache&&showCache.ctx===ctx&&now-showCache.at<50&&showCache.w===w&&showCache.h===h&&showCache.g===g)return true
 lastShow=now
 const gun=guns[g]||guns[0],box=gun.box,size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3())
 // One fixed drawing buffer for every menu picture (home and armory): resizing a WebGL canvas
 // every frame stalls iPhones. The picture is drawn into the bottom-left part of it.
 if(renderer.domElement.width!==BUF[0]||renderer.domElement.height!==BUF[1])renderer.setSize(BUF[0],BUF[1],false)
 const vw=BUF[0],vh=Math.min(BUF[1],Math.round(BUF[0]*h/w))
 renderer.setViewport(0,0,vw,vh)
 dock()
 guns.forEach(o=>o.obj.visible=o===gun);gun.menu()
 const keep={p:holder.position.clone(),r:holder.rotation.clone(),s:holder.scale.x}
 holder.scale.setScalar(1);holder.position.set(0,0,0);holder.rotation.set(0.06*Math.sin(angle*1.7),angle,0.04)
 holder.updateMatrixWorld(true)
 const cam=new THREE.PerspectiveCamera(26,w/h,.01,20),dist=Math.max(size.z*h/w,size.y)*(w/h>1.7?2.7:2.15),c=holder.localToWorld(center.clone())
 cam.position.set(c.x-dist,c.y+dist*.1,c.z);cam.lookAt(c)
 renderer.clear();renderer.render(scene,cam)
 ctx.clearRect(0,0,w,h);ctx.drawImage(renderer.domElement,0,BUF[1]-vh,vw,vh,0,0,w,h)
 renderer.setViewport(0,0,BUF[0],BUF[1])
 holder.position.copy(keep.p);holder.rotation.copy(keep.r);holder.scale.setScalar(keep.s)
 showCache={w,h,g,vh,ctx,at:now}
 return true
}
