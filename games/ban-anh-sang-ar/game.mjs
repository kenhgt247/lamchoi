import {player,act} from './public/rules.mjs'
export async function play(req,db){
 const fail=e=>Response.json({error:e},{status:400})
 let {a,z,code,key,size,target}=await req.json().catch(()=>({}))||{}
 if(typeof key!=='string'||!/^[-a-f0-9]{36}$/.test(key))return fail('key')
 const now=Date.now()
 if(a==='new'){
 size=[4,6].includes(size)?size:2
 code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)
 await db.prepare('delete from rooms where expires < ?').bind(now).run()
 let result=await db.prepare('insert or ignore into rooms values(?,?,0,?)').bind(code,JSON.stringify({keys:[key],size,points:[0,0],ps:Array.from({length:size},player),start:0}),now+1200000).run()
 if(!result.meta.changes)return fail('busy')
 a='poll'
 }
 if(typeof code!=='string'||!/^\d{6}$/.test(code))return fail('room')
 for(let attempt=0;attempt<5;attempt++){
 let row=await db.prepare('select * from rooms where code=? and expires>?').bind(code,now).first()
 if(!row)return fail('room')
 let s=JSON.parse(row.data),i=s.keys.indexOf(key),change=false
 const n=s.size||2
 if(i<0&&a==='join'&&s.keys.length<n){
 i=s.keys.push(key)-1
 if(s.keys.length===n)s.start=now+3200
 change=true
 }
 if(i<0)return fail('full')
 const me=s.ps[i],team=n>2
 const valid=Number.isInteger(target)&&target>=0&&target<n&&target%2!==i%2
 const other=s.ps[team&&valid?target:1-i%2]
 const limit=n===4?15:20
 const done=()=>team&&s.start>0&&(Math.max(...s.points)>=limit||now>=s.start+420000)
 if(team&&s.start&&now>=s.start&&!done()){
 for(const p of s.ps)if(!p.hp&&now>=p.revive){Object.assign(p,player(),{revive:0});change=true}
 if(me.hp){
 const zone=a==='fire'&&(!valid||!other.hp)?'miss':z
 if(act(me,other,a,zone,now)){
 change=true
 if(a==='fire'&&zone!=='miss'&&!other.hp){other.revive=now+5000;s.points[i%2]++}
 }
 }
 }else if(!team)
 if(s.start&&now>=s.start&&me.hp&&other.hp)change=act(me,other,a,z,now)
 if(change){
 let r=await db.prepare('update rooms set data=?,rev=rev+1 where code=? and rev=?').bind(JSON.stringify(s),code,row.rev).run()
 if(!r.meta.changes)continue
 }
 return Response.json({size:n,index:i,count:s.keys.length,points:s.points,done:done(),me,other,code,start:s.start,now,rev:row.rev+(change?1:0)})
 }
 return fail('busy')
}
