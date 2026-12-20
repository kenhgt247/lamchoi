// Bản sao luật bắn của game Bắn Ánh Sáng (games/ban-anh-sang-claude/rules.mjs). Sửa luật ở game thì chép lại file này.
// [name, magazine, ms between shots, limb dmg, body dmg, auto]
export const guns=[['AK-47',12,310,10,22],['VECTOR',24,180,7,15,'auto'],['MOSIN',8,520,15,35],['P38',15,230,7,14],['SHOTGUN 500',6,720,20,46]]
// Sound / recoil / procedural-model class of each gun (the original 3 designs).
export const kind=g=>[0,1,2,0,2][g]??0
export const price=[0,0,0,60,140]
export function player(){return {spare:{g:1,n:24},hp:100,g:0,n:12,res:24,l:0,b:0,t:0,r:0,d:0,last:0,hit:'',loss:0}}
export function act(p,o,a,z,t){
 let [,cap,delay,limb,body]=guns[p.g]
 cap+=p.extra||0
 if(t<p.r)return
 if(a==='swap'&&p.spare){
 const prev={g:p.g,n:p.n}
 Object.assign(p,p.spare);p.spare=prev;p.t=Math.max(p.t,t+330);return true}
 if(a==='loot'&&t>=p.d&&['ammo','mod','gun','ion','heal'].includes(z)){
 p.d=t+5500
 if(z==='gun'){const pool=p.pool||[0,1,2],i=pool.indexOf(p.g);p.g=pool[(i+1)%pool.length];if(p.g===p.spare?.g&&pool.length>2)p.g=pool[(i+2)%pool.length];p.n=guns[p.g][1]+(p.extra||0)}
 if(z==='heal')p.hp=Math.min(100,p.hp+35)
 if(z==='ammo')p.res+=24
 if(z==='mod')p.l=Math.min(3,p.l+1)
 if(z==='ion')p.b+=10
 return true}
 if(a==='load'&&p.res&&p.n<cap){let k=Math.min(p.res,cap-p.n);p.n+=k;p.res-=k;p.r=t+(p.duration||950);return true}
 if(a==='fire'&&p.n&&t>=p.t&&['head','body','arm','leg','miss'].includes(z)){
 p.t=t+delay;p.n--
 let dmg=z==='head'?100:z==='miss'?0:Math.round((z==='body'?body:limb)*(1+.15*p.l)*(p.b?1.4:1))
 if(p.b)p.b--
 if(dmg){o.hp=Math.max(0,o.hp-dmg);o.last=t;o.loss=dmg;o.hit=z}
 return true}
}
