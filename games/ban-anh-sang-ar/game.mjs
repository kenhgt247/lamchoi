import {player,act} from './public/rules.mjs'
export async function play(req,db){
 const fail=e=>Response.json({error:e},{status:400})
 let {a,z,code,key}=await req.json().catch(()=>({}))||{}
 if(typeof key!=='string'||!/^[-a-f0-9]{36}$/.test(key))return fail('key')
 const now=Date.now()
 if(a==='new'){
 code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)
 await db.prepare('delete from rooms where expires < ?').bind(now).run()
 let result=await db.prepare('insert or ignore into rooms values(?,?,0,?)').bind(code,JSON.stringify({keys:[key],ps:[player(),player()],start:0}),now+1200000).run()
 if(!result.meta.changes)return fail('busy')
 a='poll'
 }
 if(typeof code!=='string'||!/^\d{6}$/.test(code))return fail('room')
 for(let attempt=0;attempt<5;attempt++){
 let row=await db.prepare('select * from rooms where code=? and expires>?').bind(code,now).first()
 if(!row)return fail('room')
 let s=JSON.parse(row.data),i=s.keys.indexOf(key),change=false
 if(i<0&&a==='join'&&s.keys.length===1){s.keys.push(key);i=1;s.start=now+3200;change=true}
 if(i<0)return fail('full')
 const me=s.ps[i],other=s.ps[1-i]
 if(s.start&&now>=s.start&&me.hp&&other.hp)change=act(me,other,a,z,now)
 if(change){
 let r=await db.prepare('update rooms set data=?,rev=rev+1 where code=? and rev=?').bind(JSON.stringify(s),code,row.rev).run()
 if(!r.meta.changes)continue
 }
 return Response.json({me,other,code,start:s.start,now,rev:row.rev+(change?1:0)})
 }
 return fail('busy')
}
