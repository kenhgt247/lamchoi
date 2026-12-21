// Run with node --test combat.test.mjs. No browser or third-party packages.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {burst} from './cadence.mjs?v=c51'
import {player,act,stats} from './rules.mjs?v=c52'
import {makeWave} from './swarm.mjs?v=c52'
import {walker,react} from './terrain.mjs?v=c47'

for(const g of [1,5])for(const rate of [0,5]){
 test('Nhịp liên thanh 30 giây, súng '+g+', cấp '+rate,()=>{
  for(const fps of [3,5,15,30,60,120]){
   const p={...player(),g,n:1000,mods:{[g]:{rate}}}
   for(let i=0;i<=fps*30;i++){
    burst(p,i*1000/fps,0,t=>act(p,{},'fire','miss',t))
   }
   assert.equal(1000-p.n,1+Math.floor(30000/stats(g,{rate}).delay))
  }
 })
}
test('Không bắn bù trước lúc nhấn, khi hết đạn hoặc đang nạp',()=>{
 const p={...player(),g:1,n:2}
 const fire=t=>act(p,{},'fire','miss',t)
 assert.equal(burst(p,9000,9000,fire),1)
 assert.equal(burst(p,11000,9000,fire),1)
 assert.equal(p.n,0)
 act(p,{},'load',null,11000)
 assert.equal(burst(p,11400,p.r,fire),0)
 assert.equal(burst(p,p.r,p.r,fire),1)
})
const walk=(b,t)=>walker(b,t,0,-6,390,844,1)
test('Cùng đợt có nhịp bước, dáng và tốc độ riêng',()=>{
 const [a,b]=makeWave(2,0,0)
 b.variant=1
 walk(a,1400);walk(b,1400)
 for(const key of ['step','lean','travel'])assert.notEqual(a[key],b[key])
})
test('Trúng chân làm khuỵu và chậm, vai xoay, liên tiếp loạng choạng, ngực lùi',()=>{
 const [a]=makeWave(1,0,0)
 const hit=part=>{const b={...a,part,hitSide:1};react(b,1000);return walk(b,1250)}
 const leg=hit('leg'),normal=walk({...a},1250),shoulder=hit('shoulder')
 assert(leg.tall<normal.tall&&leg.step<normal.step)
 assert(shoulder.squeeze<1&&shoulder.lean>normal.lean)
 assert(hit('chest').distance>normal.distance)
 react(shoulder,1260);assert.equal(shoulder.staggerAt,1260)
})
test('Đẩy lùi có thời hạn và không trừ máu',()=>{
 const [a]=makeWave(1,0,0)
 const b={...a,shovedAt:4000,shove:2.55}
 assert(walk(b,4000).distance>walk(a,4000).distance+2)
 assert.equal(walk(b,5500).distance,walk(a,5500).distance)
 assert.equal(a.hp,b.hp)
})
