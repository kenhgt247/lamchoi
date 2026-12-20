function shape(c,color,...pts){
 c.fillStyle=color;c.beginPath()
 for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
 c.closePath();c.fill()
}
import {kind} from './rules.mjs'
export function fps(c,w,h,g,kick,load,sw,clock){
 g=kind(g)
 const accent=['#62faff','#ffb640','#d79cff'][g],s=Math.min(h/440,w/850)
 const x=w*.562,y=h*.635+Math.sin(clock/410)*2
 c.save();c.translate(x,y+sw*120*s+kick*9*s);c.scale(s,s);c.rotate(-.095*kick+.34*load)
 const P=(...args)=>shape(c,...args)
 const metal=c.createLinearGradient(0,0,160,130)
 ;['#d2e4ef','#6d8297','#2b3648','#eefaff','#658194'].forEach((v,i)=>metal.addColorStop(i/4,v))
 // Barrel, housing, top rail and cooling fins, in first-person perspective
 P('#060b15',-19,-5,21,-10,177,77,228,195,98,200,-15,43)
 P(metal,-17,-4,16,-9,161,70,86,96)
 P('#172538',-17,-4,86,96,110,185,-16,39)
 for(let i=0;i<7;i++){
 let a=i*7;P('#080e18',-11+a,-2+a*.9,19+a*1.34,-6+a*.72,24+a*1.34,-3+a*.72,-7+a,3+a*.9)
 }
 P(accent,-13,13,70,94,69,99,-13,18)
 P('#070b12',26,55,89,36,193,102,228,203,91,215,38,122)
 P(metal,28,55,88,39,179,98,96,125)
 P('#192433',28,55,95,125,113,201,41,121)
 P('#303e50',95,125,179,98,211,191,114,210)
 for(let i=0;i<5;i++){let a=i*9;P('#050b14',39+a,79+a,44+a,84+a,51+a,112+a,46+a,107+a)}
 P(accent,96,125,181,99,183,104,98,132)
 P('#091523',109,138,173,119,179,144,115,164)
 c.fillStyle=accent;c.font='bold 13px monospace';c.save();c.translate(120,154);c.rotate(-.29);c.fillText(['N-12','V-24','O-X'][g],0,0);c.restore()
 if(g===2){
 c.save();c.translate(90,54);c.rotate(-.28)
 for(let i=45;i>=0;i-=3){c.fillStyle=i%2?'#394858':'#101626';c.beginPath();c.arc(-i,-i,28+i*-.13,0,7);c.fill()}
 for(let [r,col] of [[28,metal],[24,'#071523'],[20,'#333257'],[16,'#0d1a2c']]){c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,7);c.fill()}
 c.fillStyle=accent;c.fillRect(-2,-2,4,4);c.restore()
 }else{
 const dx=g?13:0
 P('#0a111c',43,65,35-dx,26,42-dx,12,83+dx,5,97+dx,15,106+dx,58,94,63,86+dx,19,46-dx,26,55,65)
 P('#60edff35',46-dx,26,86+dx,19,94,59,55,65)
 P(metal,35-dx,26,42-dx,12,83+dx,5,90+dx,10,46-dx,19)
 c.fillStyle=accent;c.fillRect(66,38,5,5)
 }
 if(load){c.translate(-load*42,load*36);P('#0b101b',11,100,54,117,70,238,20,215);P(metal,11,100,54,117,55,129,12,113)}
 if(kick){c.globalAlpha=kick;c.shadowColor=accent;c.shadowBlur=24;P(accent,-6,5,-50,-34,-14,-22,-14,-62,6,-19,22,-29,11,-5);P('white',-4,3,-22,-30,6,-7)}
 c.restore();return [x,y]
}
export function drone(c,x,y,s,t,alert){
 c.save();c.translate(x,y);c.scale(s,s);c.rotate(Math.sin(t/280)*.09)
 const P=(...args)=>shape(c,...args),glow=alert?'#ff5636':'#49ebff'
 for(let sign of [-1,1]){
 c.save();c.scale(sign,1)
 P('#0c1423',10,-6,50,-22,54,-10,20,10)
 P('#768b9b',15,-7,49,-23,51,-20,17,-1)
 c.fillStyle='#101b2c';c.fillRect(42,-30,14,20)
 c.fillStyle=glow;c.fillRect(42,-18,14,3)
 c.beginPath();c.ellipse(49,-30,27,5,0,0,7);c.fillStyle='#e0fcff55';c.fill()
 let a=Math.cos(t*.073)*27
 c.strokeStyle='#eefaff';c.lineWidth=2;c.beginPath();c.moveTo(49-a,-32);c.lineTo(49+a,-28);c.stroke()
 c.restore()
 }
 P('#080f1c',-32,-6,-16,-19,16,-19,32,-6,22,17,0,25,-22,17)
 P('#dfedf8',-32,-6,-16,-19,16,-19,32,-6,13,-8,0,0,-13,-8)
 P('#6987a3',-30,-3,-16,0,-8,18,-21,13)
 P('#324461',30,-3,16,0,8,18,21,13)
 c.shadowColor=glow;c.shadowBlur=16
 for(let [r,col] of [[10,glow],[6,'#0a1c2d'],[4,'white']]){c.fillStyle=col;c.beginPath();c.arc(0,6,r,0,7);c.fill()}
 c.restore()
}
