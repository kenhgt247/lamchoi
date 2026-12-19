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
