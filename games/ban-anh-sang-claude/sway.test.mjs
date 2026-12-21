import test from 'node:test'
import assert from 'node:assert/strict'
import {tiltOf,update} from './sway.mjs'
const near=(a,b,e=.02)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
test('upright phone is level in every orientation',()=>{
 near(tiltOf(90,0,0),0)
 // Landscape, top of the phone to the left (angle 90): gamma -90 puts the right edge up.
 near(tiltOf(0,-90,90),0);near(tiltOf(0,90,270),0)
})
test('leaning the phone rotates the world the other way',()=>{
 // Portrait, held upright, right edge raised 30 degrees (rolled counter-clockwise).
 const r=Math.PI/6,b=Math.asin(Math.cos(r))/Math.PI*180
 near(tiltOf(b,-90,0),r)
})
test('no direction when the camera faces the floor',()=>assert.equal(tiltOf(0,0,0),null))
test('a turn swings the gun, overshoots and settles',()=>{
 let t=1000,yaw=0,s,min=0,max=0
 for(let i=0;i<20;i++){yaw+=4;s=update(t+=16,yaw,0,1)}
 assert.ok(s.x<-.02)
 for(let i=0;i<140;i++){s=update(t+=16,yaw,0,1);max=Math.max(max,s.x)}
 assert.ok(max>.001,'overshoot '+max);near(s.x,0,.001);near(s.roll,0,.002)
})
test('frame rate does not change where it ends up',()=>{
 const run=ms=>{let t=1e6*ms,yaw=0,s;for(let k=0;k<600/ms;k++){yaw+=.1*ms;s=update(t+=ms,yaw,0,1)}return s.x}
 near(run(16),run(33),.008)
})
