// Realistic first-person view model: photo-textured guns held two-handed by gloved, skinned arms
// (pistol one-handed). Placement modelled on mobile FPS (Critical Ops / CS): gun low right, angled
// towards the crosshair, support hand under the handguard.
// Models: see models/CREDITS.md. Falls back to the procedural rig (rig.mjs) until loaded or on error.
// View space: camera at the origin looking down -z, metres. Weapon space: muzzle towards -z, up +y.
import * as THREE from './vendor/three.module.min.js'
import {dress} from './gloves.mjs?v=c57'
import {GLTFLoader} from './vendor/GLTFLoader.js'
import {muzzle as flashAt} from './fx.mjs?v=c58'

// Per gun: file, hip placement (view space, metres / radians), right-hand grip (weapon space).
// grip.pos = wrist, grip.fingers = direction of the straight fingers, grip.thumb = thumb side.
export const FP={
 shoulder:[0.2,-0.26,0.18],       // right shoulder in view space (arm root follows the gun)
 // Screen shape: a tall phone sees much more above and below than a wide one (same horizontal
 // framing), so each orientation moves the gun and the shoulder (metres, view space).
 // arm: direction the left forearm leaves the hand (armMag: while handling a magazine);
 // twist: rolls that forearm so the watch faces the player.
 portrait:{move:[0.03,-0.14,-0.2],shoulder:[0.02,-0.29,-0.05],size:.72,arm:[-.4,-.9,-.15],armMag:[-.6,-.78,.1],twist:2.1},
 landscape:{move:[0.13,-0.085,-0.21],shoulder:[0.17,-0.17,-0.05],size:.86,arm:[-.4,-.8,.3],armMag:[-.85,-.5,.3],twist:3.9},
 reachL:.82,                       // shorter left reach: elbow bends instead of a long straight arm
 lensP:1.15,                       // portrait viewmodel lens (x screen width)
 converge:6,                       // metres: where the barrel crosses the line of sight
 pole:[0.9,-1,0.5],               // elbow direction
 tint:[0.86,0.88,0.95],              // cool night grade
 guns:[
  {file:'rifle_ak',sight:{rear:[0,0.147,-0.14],front:[0,0.158,-0.49],relief:0.14,drop:0.03,kind:'low'},left:{pos:[-0.035,0.02,-0.26],fingers:[0.75,0.6,-0.25],thumb:[0,0.45,-0.9],curl:[80,85,85,90],thumbCurl:[5,15,15],thumbFold:15},muzzle:[0,0.1,-0.56],pos:[0.11,-0.15,-0.32],yaw:0.3,pitch:0.06,roll:-0.08,
   grip:{pos:[0.022,0.035,0.1],fingers:[0,-0.35,-0.94],thumb:[0,0.94,-0.35]},curl:[[30,45,35],70,75,80],thumbCurl:[10,25,25],thumbFold:35},
  {file:'smg',sight:{rear:[0,0.225,-0.07],front:[0,0.225,-0.19],relief:0.16,kind:'dot'},left:{pos:[-0.035,0.02,-0.2],fingers:[0.75,0.6,-0.25],thumb:[0,0.45,-0.9],curl:[80,85,85,90],thumbCurl:[5,15,15],thumbFold:15},muzzle:[0,0.1,-0.44],pos:[0.11,-0.15,-0.32],yaw:0.3,pitch:0.06,roll:-0.08,
   grip:{pos:[0.022,0.058,0.09],fingers:[0,-0.5,-0.87],thumb:[0,0.87,-0.5]},curl:[[30,45,35],70,75,80],thumbCurl:[10,25,25],thumbFold:35},
  {file:'sniper',sight:{rear:[0,0.133,-0.03],front:[0,0.133,-0.25],relief:0.09,kind:'scope'},left:{pos:[-0.035,0.02,-0.24],fingers:[0.75,0.6,-0.25],thumb:[0,0.45,-0.9],curl:[80,85,85,90],thumbCurl:[5,15,15],thumbFold:15},muzzle:[0,0.1,-0.75],pos:[0.11,-0.15,-0.32],yaw:0.3,pitch:0.06,roll:-0.08,
   grip:{pos:[0.022,0.04,0.1],fingers:[0,-0.4,-0.92],thumb:[0,0.92,-0.4]},curl:[[30,45,35],70,75,80],thumbCurl:[10,25,25],thumbFold:35},
  {file:'pistol',sight:{rear:[0,0.079,0.04],front:[0,0.083,-0.15],relief:0.2,kind:'iron'},muzzle:[0,0.072,-0.17],pos:[0.08,-0.1,-0.26],yaw:0.18,pitch:0.08,roll:-0.05,
   grip:{pos:[0.022,0.006,0.055],fingers:[0,-0.45,-0.89],thumb:[0,0.89,-0.45]},curl:[[30,45,35],70,75,80],thumbCurl:[10,25,25],thumbFold:35},
  {file:'shotgun',sight:{rear:[0,0.123,-0.02],front:[0,0.126,-0.6],relief:0.14,kind:'iron'},left:{pos:[-0.035,0.02,-0.27],fingers:[0.75,0.6,-0.25],thumb:[0,0.45,-0.9],curl:[80,85,85,90],thumbCurl:[5,15,15],thumbFold:15},muzzle:[0,0.104,-0.64],pos:[0.11,-0.15,-0.32],yaw:0.3,pitch:0.06,roll:-0.08,
   grip:{pos:[0.022,0.075,0.1],fingers:[0,-0.4,-0.92],thumb:[0,0.92,-0.4]},curl:[[30,45,35],70,75,80],thumbCurl:[10,25,25],thumbFold:35},
  {file:'rifle_m4',sight:{rear:[0,.198,0],front:[0,.198,-.11],relief:0.12,kind:'dot'},left:{pos:[-0.035,0.02,-0.21],fingers:[0.75,0.6,-0.25],thumb:[0,0.45,-0.9],curl:[80,85,85,90],thumbCurl:[5,15,15],thumbFold:15},muzzle:[0,0.1,-0.51],pos:[0.11,-0.15,-0.32],yaw:0.3,pitch:0.06,roll:-0.08,
   grip:{pos:[0.022,0.022,0.12],fingers:[0,-0.35,-0.94],thumb:[0,0.94,-0.35]},curl:[[30,45,35],70,75,80],thumbCurl:[10,25,25],thumbFold:35},
  {file:'rpg',sight:{rear:[-0.0095,0.158,0.12],front:[-0.0095,0.162,-0.17],relief:0.1,kind:'iron'},left:{pos:[-0.045,0.0,-0.15],fingers:[0.75,0.6,-0.25],thumb:[0,0.45,-0.9],curl:[80,85,85,90],thumbCurl:[5,15,15],thumbFold:15},muzzle:[0,0.1,-0.35],pos:[0.12,-0.15,-0.4],yaw:0.25,pitch:0.05,roll:-0.05,
   grip:{pos:[0.022,0.035,0.05],fingers:[0,-0.3,-0.95],thumb:[0,0.95,-0.3]},curl:[[30,45,35],70,75,80],thumbCurl:[10,25,25],thumbFold:35},
 ]
}

const base=new URL('./models/',import.meta.url)
let state='idle',renderer,scene,camera,arms,bones={},guns=[],holder,light,bind={}
const V=(a)=>new THREE.Vector3(...a),wp=b=>new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_m=new THREE.Matrix4(),_m2=new THREE.Matrix4()

export function ready(){return state==='ready'}
export function load(){
 if(state!=='idle')return
 state='loading'
 const L=new GLTFLoader()
 Promise.all(['arms_military',...FP.guns.map(g=>g.file)].map(f=>L.loadAsync(new URL(f+'.glb',base).href)))
 .then(([a,...gs])=>{setup(a,gs);warm();state='ready';_ready()})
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
 smg:[2916,-.166,[[0,1764]]],
 rifle_m4:[7413,-.076,[[4938,1863]]]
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
// The renderer also serves menu thumbnails. Always dock before handing it
// to another view, even when a reload was interrupted between two frames.
let carried=null
function dock(){
 if(!carried)return
 const {socket,clip}=carried
 socket.add(clip)
 clip.position.set(0,0,0);clip.quaternion.identity();clip.scale.setScalar(1)
 carried=null
}
function magazinePose(p,z){
 const pulse=(a,b)=>smooth((p-a)/(b-a))
 const down=pulse(.16,.31)-pulse(.55,.7)
 const left=pulse(.26,.43)-pulse(.48,.59)
 const turn=left*.36
 const base=V([-.052,-.045,z+.047])
 const wrist=base.clone().add(V([-.29*left,-.17*down+.06*left,.05*left]))
 return {base,wrist,turn,fresh:p>=.465,grasp:pulse(0,.16)-pulse(.7,.83)}
}
// Bind in the closed-hand pose, including when the first displayed frame
// falls halfway through removal. Once attached the hand is the only driver.
function carry(mag,pose){
 // Switch to a fresh instance at the outermost point of the wrist arc.
 if(pose.fresh&&!mag.fresh){
  const {clip,spare}=mag
  spare.position.copy(clip.position);spare.quaternion.copy(clip.quaternion);spare.scale.copy(clip.scale)
  clip.parent.add(spare);clip.removeFromParent()
  mag.clip=spare;mag.spare=clip;mag.fresh=true
 }
 if(carried===mag)return
 dock()
 const wrist=bones.WristL
 const socket=mag.socket
 socket.updateWorldMatrix(true,false)
 const grip=new THREE.Matrix4().makeRotationZ(pose.turn)
 grip.setPosition(pose.wrist.clone().sub(pose.base.clone().applyMatrix4(grip)))
 mag.clip.matrix.copy(wrist.matrixWorld).invert().multiply(socket.matrixWorld).multiply(grip)
 mag.clip.matrix.decompose(mag.clip.position,mag.clip.quaternion,mag.clip.scale)
 wrist.add(mag.clip)
 carried=mag
}
function redDot(root){
 // Transparent aperture. The centre is empty, so the camera remains visible.
 const body=new THREE.MeshStandardMaterial({color:0x282a30,metalness:.4,roughness:.48,side:THREE.DoubleSide})
 const tube=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,.084,36,1,true),body)
 tube.rotation.x=Math.PI/2;tube.position.set(0,.198,-.042);root.add(tube)
 const foot=new THREE.Mesh(new THREE.BoxGeometry(.033,.044,.055),body)
 foot.position.set(0,.146,-.042);root.add(foot)
 const rim=new THREE.Mesh(new THREE.TorusGeometry(.032,.0035,6,36),body)
 rim.position.set(0,.198,0);root.add(rim)
 const lens=new THREE.Mesh(new THREE.CircleGeometry(.029,32),new THREE.MeshBasicMaterial({color:0xffbb62,transparent:true,opacity:.06,depthWrite:false}))
 lens.position.set(0,.198,-.002);root.add(lens)
}
function setup(a,gs){
 const canvas=document.createElement('canvas')
 renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,premultipliedAlpha:true})
 renderer.outputColorSpace=THREE.SRGBColorSpace
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(state==='ready')state='lost'})
 canvas.addEventListener('webglcontextrestored',()=>{if(state==='lost')state='ready';showCache=null})
 scene=new THREE.Scene()
 camera=new THREE.PerspectiveCamera(60,1,0.01,10)
 scene.add(new THREE.HemisphereLight(0xdfe6f2,0x2a2f3a,1.4))
 light=new THREE.DirectionalLight(0xfff1dc,2.2);light.position.set(-0.6,1.2,0.5);scene.add(light)
 const rim=new THREE.DirectionalLight(0x6fd6ff,1.1);rim.position.set(0.8,0.2,-1);scene.add(rim)
 holder=new THREE.Group();scene.add(holder)
 guns=gs.map((g,i)=>{
  const o=g.scene,box=new THREE.Box3().setFromObject(o)
  o.traverse(m=>{if(m.isMesh){m.frustumCulled=false;grade(m.material)}})
  if(i===1)o.traverse(m=>{
   // The two glass surfaces in the bundled VECTOR share the sight axis.
   if(m.isMesh&&[11,48].includes(m.geometry.attributes.position.count)){
    m.material=m.material.clone()
    Object.assign(m.material,{transparent:true,opacity:.045,depthWrite:false,alphaTest:0})
   }
  })
  if(i===5)redDot(o)
  o.visible=false;holder.add(o)
  return {obj:o,box,mag:detachMagazine(o,FP.guns[i].file)}
 })
 arms=a.scene;scene.add(arms)
 arms.traverse(o=>{if(o.isBone)bones[o.name.replace('.','')]=o})
 dress(arms,bones)
 // Face the arms down -z (the model faces +z): its right arm then lies on +x.
 arms.rotation.y=Math.PI
 arms.updateMatrixWorld(true)
 // Hide the left arm: its skin collapses into the shoulder.
 bones.UpperArmL.scale.setScalar(1e-4)
 const S=wp(bones.UpperArmR),E=wp(bones.LowerArmR),W=wp(bones.WristR)
 bind={upper:S.distanceTo(E),lower:E.distanceTo(W)}
 for(const b of Object.values(bones)){b.userData.rest=b.quaternion.clone();b.userData.at=b.position.clone()}
}
// The model's gloves are grey-green cloth; repaint them as black tactical gloves (like most mobile
// FPS), keeping the stitching and knuckle detail. Glove area of the texture: bottom band, both sides.
function blackGloves(root){
 root.traverse(o=>{
  if(!o.isMesh||!o.material?.map?.image)return
  try{
   const map=o.material.map,img=map.image,W=img.width,H=img.height,cv=document.createElement('canvas')
   cv.width=W;cv.height=H;const c=cv.getContext('2d');c.drawImage(img,0,0)
   const y0=Math.floor(H*.7),d=c.getImageData(0,y0,W,H-y0),p=d.data
   for(let i=0;i<p.length;i+=4){
    const x=(i/4)%W/W,r=p[i],g=p[i+1],b=p[i+2]
    if(x>.39&&x<.61)continue            // boot
    if(r>g+20&&r>b+35)continue          // bare skin above the cuff
    const l=(r*.3+g*.59+b*.11)/255,v=8+Math.pow(l,1.4)*85
    p[i]=v;p[i+1]=v*1.02;p[i+2]=v*1.07
   }
   c.putImageData(d,0,y0)
   const t=new THREE.CanvasTexture(cv);t.flipY=map.flipY;t.colorSpace=map.colorSpace;t.wrapS=map.wrapS;t.wrapT=map.wrapT;t.anisotropy=4
   o.material.map=t;o.material.needsUpdate=true
  }catch(e){console.warn('gloves',e)}
 })
}
function grade(mat){
 for(const m of [mat].flat()){
  if(m.color)m.color.multiply(new THREE.Color(...FP.tint))
  if('metalness'in m)m.envMapIntensity=0.6
 }
}

// Turn bone b so that its world direction from -> to becomes dir (world).
function aim(b,from,to,dir){
 const cur=to.clone().sub(from).normalize()
 _q.setFromUnitVectors(cur,dir.clone().normalize())
 const world=b.getWorldQuaternion(new THREE.Quaternion())
 const parent=b.parent.getWorldQuaternion(new THREE.Quaternion())
 b.quaternion.copy(parent.invert().multiply(_q.multiply(world)))
 b.updateMatrixWorld(true)
}
function frame(a,b){
 const x=a.clone().normalize(),z=new THREE.Vector3().crossVectors(x,b).normalize(),y=new THREE.Vector3().crossVectors(z,x)
 return new THREE.Matrix4().makeBasis(x,y,z)
}
function rotateWorld(b,q){
 const world=b.getWorldQuaternion(new THREE.Quaternion()),parent=b.parent.getWorldQuaternion(new THREE.Quaternion())
 b.quaternion.copy(parent.invert().multiply(q.clone().multiply(world)));b.updateMatrixWorld(true)
}

function place(hide,O){
 for(const b of Object.values(bones)){b.quaternion.copy(b.userData.rest);b.position.copy(b.userData.at);b.scale.setScalar(1)}
 arms.position.set(0,0,0);arms.updateMatrixWorld(true)
 const sh=wp(bones.UpperArmR),want=V(FP.shoulder).add(V(O.shoulder)).add(hide)
 arms.position.add(want.sub(sh));arms.updateMatrixWorld(true)
}
// Two-bone IK to the wrist target, then the hand turned to the grip frame and the fingers curled.
function reach(s,H,gripW,fingersW,thumbW){
 const k=s==='R'?1:-1,bone=n=>bones[n+s]
 const S=wp(bone('UpperArm')),a=bind.upper,b=bind.lower
 let T=gripW.clone(),d=T.clone().sub(S),len=d.length()
 if(len>a+b-1e-3){d.setLength(a+b-1e-3);T=S.clone().add(d);len=d.length()}
 d.normalize()
 const cos=(a*a+len*len-b*b)/(2*a*len),sin=Math.sqrt(Math.max(0,1-cos*cos))
 const pole=V(FP.pole).multiply(new THREE.Vector3(k,1,1)).normalize(),side=pole.clone().sub(d.clone().multiplyScalar(pole.dot(d))).normalize()
 const E=S.clone().add(d.clone().multiplyScalar(cos*a)).add(side.multiplyScalar(sin*a))
 aim(bone('UpperArm'),wp(bone('UpperArm')),wp(bone('LowerArm')),E.clone().sub(S))
 aim(bone('LowerArm'),wp(bone('LowerArm')),wp(bone('Wrist')),T.clone().sub(E))
 if(s==='L'&&twistL)rotateWorld(bone('LowerArm'),new THREE.Quaternion().setFromAxisAngle(T.clone().sub(E).normalize(),twistL))
 // Hand frame: fingers (wrist -> middle knuckle) and thumb side (pinky -> index knuckle).
 const W=wp(bone('Wrist')),f0=wp(bone('Middle1')).sub(W),t0=wp(bone('Index1')).sub(wp(bone('Pinky1')))
 _q2.setFromRotationMatrix(frame(fingersW,thumbW).multiply(frame(f0,t0).transpose()))
 rotateWorld(bone('Wrist'),_q2)
 // Curl the fingers towards the palm around the knuckle line, the thumb across the palm.
 const across=wp(bone('Index1')).sub(wp(bone('Pinky1'))).normalize(),r=Math.PI/180
 ;['Index','Middle','Ring','Pinky'].forEach((f,i)=>{
  const c=[H.curl[i]].flat()
  for(let j=1;j<=3;j++){const bn=bone(f+j);if(bn)rotateWorld(bn,new THREE.Quaternion().setFromAxisAngle(across,-k*c[Math.min(j-1,c.length-1)]*r))}
 })
 const palm=new THREE.Vector3().crossVectors(across,wp(bone('Middle1')).sub(wp(bone('Wrist')))).normalize()
 rotateWorld(bone('Thumb1'),new THREE.Quaternion().setFromAxisAngle(palm,k*H.thumbFold*r))
 for(let j=1;j<=3;j++)rotateWorld(bone('Thumb'+j),new THREE.Quaternion().setFromAxisAngle(across,-k*H.thumbCurl[j-1]*r))
}

// Slide an arm's shoulder towards its target when the hand could not otherwise reach it.
function slide(U,T,k){
 const S=wp(U),gap=T.clone().sub(S),max=(bind.upper+bind.lower)*k
 if(gap.length()<=max)return
 U.parent.updateMatrixWorld(true);U.position.copy(U.parent.worldToLocal(S.add(gap.setLength(gap.length()-max))));U.updateMatrixWorld(true)
}
let twistL=0                         // rolls the forearm so the watch faces the player
function placeShoulder(U,at){U.parent.updateMatrixWorld(true);U.position.copy(U.parent.worldToLocal(at.clone()));U.updateMatrixWorld(true)}
// Aim down sights: 0 = hip, 1 = looking through the gun's own sight (eased over ~0.18 s).
let ads=0,adsTime=0
export function resetPose(){dock();ads=adsTime=0}
export function aiming(){return {ads,kind:adsKind}}
let adsKind='iron'
const sat=x=>Math.min(1,Math.max(0,x)),smooth=x=>sat(x)**2*(3-2*sat(x))
const STILL={roll:0,bob:0,lean:0}
// Same signature as rig.viewModel. Returns the muzzle point on screen, or null when not ready.
export function draw(ctx,w,h,g,kick,load,sw,time,zoom,ax=w/2,ay=h/2,sx=0,sy=0,inspect=0,shove=0,lowDetail=false,body=STILL){
 if(state!=='ready'){if(state==='idle')load();return null}
 try{return drawReal(ctx,w,h,g,kick,load,sw,time,zoom,ax,ay,sx,sy,inspect,shove,lowDetail,body)}catch(e){console.warn('fpv',e);return null}
}
function drawReal(ctx,w,h,g,kick,load,sw,time,zoom,ax,ay,sx,sy,inspect,shove,lowDetail,body){
 if(!(w>1&&h>1))return null
 if(!FP.guns[g])g=0
 const G=FP.guns[g],gun=guns[g]
 const scale=Math.min(devicePixelRatio||1,1080/w,1080/h,Math.sqrt((lowDetail?320000:650000)/(w*h)))
 const W=Math.round(w*scale),H=Math.round(h*scale)
 if(renderer.domElement.width!==W||renderer.domElement.height!==H)renderer.setSize(W,H,false)
 renderer.setViewport(0,0,W,H);showCache=null;if(renderer.domElement.parentNode)renderer.domElement.remove()
 // Viewmodel lens: a tall phone gets a longer lens so arms are not stretched by a 100°+ vertical view.
 const f=(h>w?w*(FP.lensP||.78):Math.min(h*1.01,w*.78))*(1+ads*((G.sight?.lens||1)-1))
 camera.fov=2*Math.atan(h/2/f)*180/Math.PI;camera.aspect=w/h;camera.updateProjectionMatrix()
 guns.forEach(o=>o.obj.visible=o===gun)
 // Motion: breathe, recoil (kick 0..1), reload (load 1..0), swap (sw 0..1), aim sway.
 const p=1-sat(load),dip=load>0?smooth(p/.2)-smooth((p-.75)/.25):0
 const b=Math.sin(time*.0021),c=Math.sin(time*.0013)
 const O=h>w?FP.portrait:FP.landscape
 const portrait=h>w
 // Offsets follow FP.guns order, calibrated at 390 × 844 and 844 × 390.
 const idleDrop=portrait
  ? 0
  : 0
 const actionPose=Math.max(inspect,dip,shove)
 const latch=smooth((p-.74)/.055)-smooth((p-.795)/.065)
 holder.position.set(
  O.move[0]+G.pos[0]+c*.0025+sx*.45-Math.sin(body.lean)*.028-inspect*(portrait?.10:.21)-shove*.13-dip*(portrait?-.008+.135*smooth((p-.48)/.22):.145),
  O.move[1]+G.pos[1]+b*.003-idleDrop*(1-actionPose)+dip*(portrait?.19:.17)-sw*.38-sy*.4+body.bob-Math.abs(body.lean)*.012+inspect*(portrait?.215:.19)+shove*.12-latch*.013,
  O.move[2]+G.pos[2]+kick*.042-shove*.14+dip*.043+inspect*(portrait?-.09:.03))
 // The barrel points at a spot on the line of sight (FP.converge metres ahead), so on screen the
 // barrel, the laser and the crosshair line up. G.yaw/G.pitch only fine-tune when FP.converge is 0.
 let yawA=G.yaw,pitchA=G.pitch
 const rz0=G.roll+c*.009-body.roll*(1-smooth(ads)),size0=O.size||1
 if(FP.converge){
  // Solve in YXZ order, including the rolled bore offset above the grip.
  const P=holder.position,dz=FP.converge+P.z,up=G.muzzle[1]*size0
  const span=Math.hypot(P.x,dz)
  yawA=Math.atan2(P.x,dz)-Math.asin(up*Math.sin(rz0)/span)
  const depth=P.x*Math.sin(yawA)+dz*Math.cos(yawA)
  pitchA=Math.atan2(-P.y,depth)-Math.asin(up*Math.cos(rz0)/Math.hypot(P.y,depth))
 }
 let rx=pitchA+kick*.07+dip*.22-sw*.52,ry=yawA+dip*.58+inspect*1.38+shove*.24
 let rz=rz0-dip*.26+inspect*.11,size=size0*(portrait?1-.22*inspect:1)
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
 const toW=v=>holder.localToWorld(v.clone()),o=toW(new THREE.Vector3())
 const dir=v=>toW(V(v)).sub(o)
 place(new THREE.Vector3(),O)
 const grip=toW(V(G.grip.pos))
 slide(bones.UpperArmR,grip,FP.slideR||.96)
 reach('R',G,grip,dir(G.grip.fingers),dir(G.grip.thumb))
 if(FP.thick)for(const n of ['LowerArmR','LowerArmL','UpperArmR']){const b=bones[n];if(b&&b.scale.x>.01)b.scale.set(FP.thick,1,FP.thick)}
 if(FP.thick&&FP.fixHand)for(const n of ['WristR','WristL']){const b=bones[n];if(b)b.scale.set(1/FP.thick,1,1/FP.thick)}
 const inHand=gun.mag&&load>0&&p>=.16&&p<.7
 if(!inHand||carried!==gun.mag)dock()
 if(gun.mag&&(!inHand||p<.465))gun.mag.fresh=false
 if(G.left){
  const H=V(G.left.pos),fingers=V(G.left.fingers),thumb=V(G.left.thumb)
  let pose
  if(load>0&&gun.mag){
   pose=magazinePose(p,gun.mag.z)
   const k=pose.grasp
   H.lerp(pose.wrist,k)
   const twist=new THREE.Quaternion().setFromAxisAngle(V([0,0,1]),pose.turn)
   fingers.lerp(V([.69,.04,-.72]).applyQuaternion(twist),k)
   thumb.lerp(V([0,1,0]).applyQuaternion(twist),k)
   // Follow through at the receiver and settle back under the handguard.
   const slap=smooth((p-.7)/.09)-smooth((p-.82)/.18)
   H.lerp(V([-.053,.063,.015+.066*latch]),slap)
  }else if(load>0){
   const k=smooth(p/.2)-smooth((p-.7)/.3)
   H.lerp(V([-.04,-.03-.09*Math.sin(p*Math.PI),-.05]),k)
  }
  const T=toW(H)
  twistL=O.twist||0
  if(O.arm){
   // The forearm runs from the hand straight off the nearest edge, elbow tucked, instead of
   // stretching back to a far shoulder. It swings out to the side while handling a magazine.
   const away=V(O.arm).lerp(V(O.armMag||O.arm),pose?pose.grasp:0).normalize()
   placeShoulder(bones.UpperArmL,T.clone().addScaledVector(away,(bind.upper+bind.lower)*.95))
  }else slide(bones.UpperArmL,T,G.left.reach||FP.reachL||.88)
  reach('L',G.left,T,dir(fingers.toArray()),dir(thumb.toArray()))
  if(inHand)carry(gun.mag,pose)
 }
 else bones.UpperArmL.scale.setScalar(1e-4)
 if(FP.cam){camera.position.set(...FP.cam);camera.lookAt(grip)}else{camera.position.set(0,0,0);camera.rotation.set(0,0,body.roll*(.45+.35*smooth(ads)))}
 renderer.render(scene,camera)
 const dx=h>w?-w*.0:0,dy=0
 ctx.drawImage(renderer.domElement,dx,dy,w,h)
 const mz=holder.localToWorld(V(G.muzzle)).project(camera)
 const x=(mz.x+1)/2*w+dx,y=(1-mz.y)/2*h+dy
 if(kick>.25){
  const back=holder.localToWorld(V(G.muzzle).add(new THREE.Vector3(0,0,.2))).project(camera)
  const bx=(back.x+1)/2*w+dx,by=(1-back.y)/2*h+dy
  flashAt(ctx,x,y,Math.min(w,h)*.16*kick,Math.min(1,kick*1.2),Math.atan2(y-by,x-bx))
 }
 if(globalThis.FPDEBUG){const gp=grip.clone().project(camera);ctx.fillStyle='lime';ctx.fillRect((gp.x+1)/2*w-4,(1-gp.y)/2*h-4,8,8)}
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
 guns.forEach(o=>o.obj.visible=o===gun);arms.visible=false
 const keep={p:holder.position.clone(),r:holder.rotation.clone(),s:holder.scale.x}
 holder.scale.setScalar(1);holder.position.set(0,0,0);holder.rotation.set(0.06*Math.sin(angle*1.7),angle,0.04);holder.updateMatrixWorld(true)
 const w=r.width,h=r.height,cam=new THREE.PerspectiveCamera(26,w/h,.01,20),dist=Math.max(size.z*h/w,size.y)*(w/h>1.7?2.7:2.15),cc=holder.localToWorld(center.clone())
 cam.position.set(cc.x-dist,cc.y+dist*.1,cc.z);cam.lookAt(cc)
 renderer.render(scene,cam)
 holder.position.copy(keep.p);holder.rotation.copy(keep.r);holder.scale.setScalar(keep.s);arms.visible=true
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
 guns.forEach(o=>o.obj.visible=o===gun);arms.visible=false
 const keep={p:holder.position.clone(),r:holder.rotation.clone(),s:holder.scale.x}
 holder.scale.setScalar(1);holder.position.set(0,0,0);holder.rotation.set(0.06*Math.sin(angle*1.7),angle,0.04)
 holder.updateMatrixWorld(true)
 const cam=new THREE.PerspectiveCamera(26,w/h,.01,20),dist=Math.max(size.z*h/w,size.y)*(w/h>1.7?2.7:2.15),c=holder.localToWorld(center.clone())
 cam.position.set(c.x-dist,c.y+dist*.1,c.z);cam.lookAt(c)
 renderer.clear();renderer.render(scene,cam)
 ctx.clearRect(0,0,w,h);ctx.drawImage(renderer.domElement,0,BUF[1]-vh,vw,vh,0,0,w,h)
 renderer.setViewport(0,0,BUF[0],BUF[1])
 holder.position.copy(keep.p);holder.rotation.copy(keep.r);holder.scale.setScalar(keep.s);arms.visible=true
 showCache={w,h,g,vh,ctx,at:now}
 return true
}
