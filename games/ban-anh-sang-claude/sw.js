// Offline cache for Bắn Ánh Sáng. Bump VERSION when files change.
const VERSION='bas-c60'
const CORE=['/cadence.mjs','/','/aim.mjs','/arena.css','/duel.mjs','/feedback.mjs','/field.mjs','/fpv.mjs','/fx.mjs','/gun.mjs','/hands.mjs','/highlight.mjs','/icons/apple-touch-icon.png','/icons/favicon-32.png','/icons/icon-192.png','/icons/icon-512.png','/icons/icon.svg','/manifest.webmanifest','/models/arms_basecolor.webp','/models/arms_bolt.glb','/models/arms_normal.webp','/models/arms_pistol.glb','/models/arms_rifle.glb','/models/m4a1_rig.glb','/models/pistol.glb','/models/r870_rig.glb','/models/rifle_ak.glb','/models/rpg.glb','/models/smg.glb','/models/sniper.glb','/music.mjs','/recordings.mjs','/render.mjs','/rig.mjs','/rules.mjs','/surface.mjs','/swarm.mjs','/sway.mjs','/teams.mjs','/terrain.mjs','/turn.mjs','/vendor/BufferGeometryUtils.js','/vendor/GLTFLoader.js','/vendor/meshopt_decoder.module.js','/vendor/three.core.min.js','/vendor/three.module.min.js']
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))})
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))})
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url)
 if(r.method!=='GET'||u.origin!==location.origin)return
 // Pages: network first so updates arrive, cache when offline. Files: cache first.
 if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{const c=res.clone();caches.open(VERSION).then(x=>x.put('/',c));return res}).catch(()=>caches.match('/')));return}
 // Exact URL first (files carry ?v= so a new release is fetched fresh); any version only when offline.
 e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(VERSION).then(x=>x.put(r,c))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}))))
})
