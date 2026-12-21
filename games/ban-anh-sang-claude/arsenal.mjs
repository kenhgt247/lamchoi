// PHOTON · original view models. Anchor = grip frame used by fpv.mjs.
import * as T from './vendor/three.module.min.js'
import {batch} from './surface.mjs?v=c54'
const steel=0x454853,edge=0x757781,black=0x191b22,rubber=0x262831,grey=0x343740,
 walnut=0x804129,amber=0xffb04c,olive=0x606246,brass=0xc39a59
function magazine(ak,vector){
 const m=batch(),z=vector?-166:ak?-108:-76
 const segments=ak?9:1
 for(let i=0;i<segments;i++){
  const t=(i+.5)/segments,a=ak?.66*t:.09
  const y=ak?49-300*Math.sin(a):vector?-56:-48
  const c=z-(ak?300*(1-Math.cos(a)):8),l=ak?24:vector?189:197,d=vector?36:68
  m.box(ak?grey:steel,0,y,c,vector?28:32,l,d,2,[a])
  for(let j=-1;j<=1;j++)m.box(black,0,y-Math.sin(a)*j*d*.25,c+Math.cos(a)*j*d*.25,33,l,4,0,[a])
  if(i===segments-1){
   const h=l/2
   m.box(black,0,y-h*Math.cos(a),c-h*Math.sin(a),37,9,d+5,2,[a])
  }
 }
 m.tube(brass,0,51,z,5,vector?23:48)
 m.tube(0xdf8540,0,51,z-(vector?12:25),1,12,'z','steel',5)
 const clip=m.build()
 return {z:z/1000,clip,spare:clip.clone()}
}
function pistolMagazine(){
 const m=batch()
 m.box(black,0,-2,25,21,125,31,2,[-.21])
 m.box(steel,0,-66,39,34,7,43,2,[-.21])
 m.tube(brass,0,61,12,4,21)
 const clip=m.build()
 return {clip,spare:clip.clone(),z:.025}
}
export function weapon(id){
 const [ak,vector,mosin,pistol,pump,m4,rpg]=Array.from({length:7},(_,i)=>id===i)
 const {box,tube,ring,build}=batch()
 const finish=(c,x,y,z,w,h,d,r=3,rot=[])=>box(c,x,y,z,w,h,d,r,rot,c===walnut?'wood':'poly')
 const barrel=[-560,-440,-750,-170,-640,-510,-350][id]
 const rail=(y,z,n)=>{
  box(black,0,y,z,25,7,n*11,1)
  for(let i=0;i<n;i++)box(steel,0,y+5,z+(i-(n-1)/2)*11,30,6,7,1)
 }
 function optic(h,rear,len,r){
  // Open bore with a transparent amber lens and concentric bevels.
  const z=rear-len/2
  tube(grey,0,h,z,r,len,'z','steel',r,true,32)
  const inner=tube(black,0,h,z,r-3,len,'z','steel',r-3,true,32)
  const indices=inner.index.array
  for(let i=0;i<indices.length;i+=3){
   const j=indices[i];indices[i]=indices[i+1];indices[i+1]=j
  }
  inner.computeVertexNormals()
  for(const end of [rear,rear-len]){
   ring(black,0,h,end,r-1,3);ring(edge,0,h,end-2,r+1,.9)
  }
  tube(amber,0,h,rear-5,r-3,.5,'z','glass')
  for(const dz of [-len*.27,len*.27]){
   ring(steel,0,h,z+dz,r,2.7)
   box(grey,0,(h-r+130)/2,z+dz,31,Math.max(10,h-r-127),17,2)
  }
  tube(black,0,h+r+3,z,13,12,'y')
  for(let i=0;i<12;i++)box(grey,0,h+r+7,z,27,7,3,0,[0,i*Math.PI/12])
  tube(steel,-r-3,h,z,11,12,'x');tube(black,-r-10,h,z,8,3,'x')
 }
 function post(z,y){
  box(steel,0,(y+95)/2,z,9,y-101,12,1)
  for(const s of [-1,1])box(grey,10*s,y-10,z,4,19,9,1)
  box(edge,0,y-6,z,2,11,3)
 }
 const moving=batch()
 // Pistol grip, finger grooves, trigger and guard.
 const handle=pistol?24:rpg?-6:m4?52:vector?31:41
 finish(pistol?walnut:rubber,0,2,handle,37,116,48,7,[-.21])
 for(let i=0;i<10;i++)box(black,0,-40+i*8,handle+9-i*1.7,38,2,40,0,[-.21])
 box(black,0,-53,handle+12,39,7,50,2,[-.21])
 box(steel,0,14,handle-45,13,5,61,2)
 box(steel,0,34,handle-72,13,42,6,2,[-.16])
 box(black,0,38,handle-42,8,30,7,2,[.25])
 if(pistol){
  box(grey,0,49,-17,34,20,163,4)
  tube(steel,0,72,-105,10,130)
  moving.box(steel,0,72,-12,36,31,201,4)
  moving.box(black,0,86,-8,13,4,165,1)
  for(let i=0;i<10;i++)moving.box(black,0,71,38+i*4,37,21,2,0,[.22])
  for(const s of [-1,1])moving.box(black,7*s,92,55,6,11,13,1)
  moving.box(edge,0,93,-104,3,8,5)
  tube(black,0,72,barrel,8,3);ring(edge,0,72,barrel,9,1)
  tube(black,0,59,91,10,20,'x')
 }else if(rpg){
  tube(olive,0,100,44,40,604)
  tube(grey,0,100,391,39,104,'z','steel',77,true)
  ring(edge,0,100,442,77,4)
  for(const z of [-234,-160,-27,54,223,333])ring(grey,0,100,z,40,5)
  tube(walnut,0,100,139,44,148,'z','wood')
  for(let i=0;i<12;i++)tube(black,44*Math.cos(i*.524),100+44*Math.sin(i*.524),138,1.5,149)
  moving.tube(olive,0,100,-283,61,70,'z','poly',34)
  moving.tube(olive,0,100,-333,7,40,'z','poly',61)
  moving.ring(brass,0,100,-313,57,2)
  finish(rubber,0,14,-158,35,116,38,6)
  box(grey,-20,161,91,20,70,25,3)
  ring(black,-10,205,110,16,3);box(edge,-10,169,-170,4,63,6)
 }else{
  // Receivers, ejection ports and controls.
  const width=vector?54:mosin?39:47
  box(grey,0,81,-14,width,mosin?48:66,vector?278:215,5)
  tube(steel,0,104,-17,width*.42,223)
  for(const s of [-1,1]){
   const x=s*width/2
   box(black,x,91,-36,3,22,91,2)
   box(steel,x+s*2,86,-36,3,9,87,1)
   tube(edge,x,77,-36,2,94)
   for(const z of [-105,-87,14,67]){
    tube(black,x,64,z,4,5,'x');tube(edge,x+2*s,64,z,2,3,'x')
   }
   tube(black,x,87,42,9,6,'x')
   box(steel,x+4*s,82,50,5,8,28,2,[.41])
   box(amber,x+s*3,101,47,2,3,3)
  }
  const timber=mosin||ak
  if(timber||pump){
   finish(timber?walnut:rubber,0,68,167,42,58,190,12,[.15])
   finish(timber?walnut:rubber,0,37,298,49,103,172,14,[.19])
   finish(black,0,23,384,51,112,16,5,[.07])
   tube(black,0,53,318,5,51,'x')
  }else{
   tube(steel,0,96,196,19,224)
   for(let i=0;i<5;i++)ring(black,0,96,110+i*7,20,2)
   finish(rubber,0,94,284,48,48,167,8)
   finish(grey,0,56,310,31,32,135,4,[.51])
   finish(black,0,56,371,49,137,24,6,[-.06])
   for(let i=0;i<11;i++)box(steel,0,1+i*11,384,43,3,3)
   box(black,0,60,243,32,12,67,3)
  }
  tube(steel,0,100,(barrel-100)/2,pump?16:11,-barrel-100)
  tube(black,0,100,barrel+24,16,48)
  for(let i=0;i<4;i++)ring(steel,0,100,barrel+7+10*i,16,1.3)
  if(ak||m4||vector){
   box(steel,0,54,vector?-166:ak?-108:-76,42,41,vector?48:84,4,vector?[.12]:[])
   if(vector){
    finish(rubber,0,54,-116,57,139,67,7,[-.25])
    for(let i=0;i<4;i++)box(steel,0,22+i*11,-122+i*3,58,4,44)
    finish(black,0,93,-234,60,71,141,7)
    rail(137,-97,32);optic(225,-70,87,30)
   }else if(ak){
    finish(walnut,0,87,-236,55,63,227,11)
    tube(grey,0,121,-337,12,158)
    for(const z of [-337,-139])box(black,0,94,z,57,74,12,3)
    for(let i=0;i<5;i++)box(black,0,107,-175-i*29,56,7,17,2)
   }else{
    tube(black,0,97,-238,34,238,'z','poly')
    for(let i=0;i<21;i++)ring(grey,0,97,-132-i*10.6,34,3.4)
    rail(132,-140,36)
    for(let i=0;i<10;i++)box(black,0,113,-147-i*20,66,9,14,2)
    // Side rails, rear charging handle and front taper.
    tube(steel,0,97,-361,29,15)
    box(black,0,118,90,68,10,15,3)
    for(const sign of [-1,1]){
     box(steel,sign*32,96,-234,8,17,189,2)
     for(let i=0;i<15;i++)box(grey,sign*37,96,-149-i*12,5,21,6,1)
     box(steel,sign*19,102,-83,13,22,52,4)
     tube(edge,sign*25,98,-95,4,4,'x')
    }
    optic(198,0,84,31)
   }
   if(!vector)post(ak?-490:-379,ak?158:164)
  }else if(mosin){
   finish(walnut,0,63,-294,52,57,422,11)
   for(const z of [-471,-258])box(black,0,78,z,55,79,13,3)
   optic(182,15,242,32)
   moving.tube(steel,39,103,53,5,59,'x');moving.tube(black,69,103,53,11,18,'x')
   post(-650,139)
  }else{
   tube(black,0,56,-330,15,447)
   moving.tube(rubber,0,55,-269,33,181,'z','poly')
   for(let i=0;i<14;i++)moving.ring(grey,0,55,-349+i*12,33,3)
   box(steel,0,119,-348,9,5,530)
   tube(brass,0,125,-603,3,5,'y')
  }
 }
 const obj=build(),action=moving.build()
 obj.add(action)
 const mag=pistol?pistolMagazine():ak||vector||m4?magazine(ak,vector):null
 if(mag){mag.socket=obj;obj.add(mag.clip)}
 const box3=new T.Box3().setFromObject(obj)
 obj.visible=false
 return {obj,action,mag,box:box3}
}
