// [name, magazine, ms between shots, limb dmg, body dmg, auto]
export const guns=[['AK-47',30,300,8,18],['VECTOR',24,180,7,15,'auto'],['MOSIN',8,520,15,35],['P38',15,190,9,20],['SHOTGUN 500',6,720,20,46],['M4A1',30,150,8,17,'auto'],['RPG-7',2,1300,60,110]]
// Sound / recoil / procedural-model class of each gun (the original 3 designs).
export const kind=g=>[0,1,2,0,2,1,2][g]??0
export const price=[0,0,0,60,140,260,420]
// Per-gun upgrades bought in the armory (solo only): damage, magazine, fire rate. Level 0..5.
export const UPGRADES=[['dmg','Sát thương','Damage',.12],['mag','Băng đạn','Magazine',.2],['rate','Tốc độ bắn','Fire rate',.07]]
export const upgradeCost=(g,lv)=>Math.round((25+(price[g]||40)*.25)*(lv+1)*(1+lv*.35))
export function stats(g,up={}){
 const [,cap,delay,limb,body]=guns[g]
 return {cap:cap+Math.ceil(cap*.2*(up.mag||0)),delay:Math.round(delay*(1-.07*(up.rate||0))),limb:Math.round(limb*(1+.12*(up.dmg||0))),body:Math.round(body*(1+.12*(up.dmg||0)))}
}
export function player(){return {spare:{g:1,n:24},hp:100,g:0,n:12,res:24,l:0,b:0,t:0,r:0,d:0,last:0,hit:'',loss:0}}
export function act(p,o,a,z,t){
 let {cap,delay,limb,body}=stats(p.g,p.mods?.[p.g])
 cap+=p.extra||0
 if(t<p.r)return
 if(a==='swap'&&p.spare){
 const prev={g:p.g,n:p.n}
 Object.assign(p,p.spare);p.spare=prev;p.t=Math.max(p.t,t+330);return true}
 if(a==='loot'&&t>=p.d&&['ammo','mod','gun','ion','heal'].includes(z)){
 p.d=t+5500
 if(z==='gun'){const pool=p.pool||[0,1,2],i=pool.indexOf(p.g);p.g=pool[(i+1)%pool.length];if(p.g===p.spare?.g&&pool.length>2)p.g=pool[(i+2)%pool.length];p.n=stats(p.g,p.mods?.[p.g]).cap+(p.extra||0)}
 if(z==='heal')p.hp=Math.min(100,p.hp+35)
 if(z==='ammo')p.res+=Math.max(24,cap)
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
