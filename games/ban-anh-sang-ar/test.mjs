import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {play} from './game.mjs'
const d=new DatabaseSync(':memory:')
d.exec(readFileSync('drizzle/0000_talented_wendigo.sql','utf8'))
const db={prepare(sql){const q=d.prepare(sql);return {bind(...v){return {first:()=>q.get(...v),run:()=>({meta:q.run(...v)})}}}}}
let t=Date.now(),code
Date.now=()=>t
const keys=Array.from({length:3},()=>crypto.randomUUID())
async function run(i,a,z){return (await play({json:async()=>({key:keys[i],a,z,code})},db)).json()}
code=(await run(0,'new')).code
assert.equal(code.length,6)
await run(1,'join')
assert.equal((await run(2,'join')).error,'full')
assert.equal((await run(0,'fire','head')).other.hp,100)
t+=4000
assert.equal((await run(0,'fire','leg')).other.hp,90)
assert.equal((await run(1,'poll')).me.hp,90)
assert.equal((await run(0,'fire','arm')).other.hp,90)
t+=500
assert.equal((await run(0,'fire','body')).other.hp,68)
assert.equal((await run(0,'load')).me.n,12)
t+=1100
assert.equal((await run(1,'loot','gun')).me.g,2)
assert.equal((await run(1,'fire','head')).other.hp,0)
assert.equal((await run(0,'poll')).me.hp,0)
console.log('Room tests passed')
import {player,act} from './public/rules.mjs'
let p=player(),o=player()
act(p,o,'fire','miss',500)
act(p,o,'swap',null,1000)
assert.equal(p.n,24)
act(p,o,'swap',null,1500)
assert.equal(p.n,11)
act(p,o,'loot','gun',2000)
assert.equal(p.g,2)
assert.equal(p.spare.g,1)
assert.equal(act(p,o,'loot','ammo',2200),undefined)
p.hp=80
act(p,o,'loot','heal',8000)
assert.equal(p.hp,100)
console.log('Inventory passed')
import {direction,gyroStep,dragStep,target,wrap} from './public/aim.mjs'
for(let side of [90,-90]){
 const r=direction({alpha:0,beta:0,gamma:-side})
 const q=direction({alpha:330,beta:0,gamma:-side})
 assert.ok(Math.abs(wrap(q.heading-r.heading)-30)<.001)
 assert.ok(Math.abs(gyroStep({beta:-side,gamma:0},side,.1).yaw-9)<.001)
}
for(const zoom of [1,2]){
 const step=dragStep(-250,-50,800,zoom)
 assert.equal(step.yaw*800*zoom/90,250)
 assert.equal(step.pitch*800*zoom/90,-50)
 for(let i=0;i<500;i++){
 const b=target(178,10,zoom,false)
 assert.ok(Math.abs(wrap(b.a-178))*zoom<=17.01)
 assert.ok(Math.abs(b.b-10)*zoom<=2.01)
 }}
console.log('Both landscape rotations, touch drag, zoom and spawn passed')
