'use strict';
const SCOPE=self.registration.scope
const NAME='mimi-shell-'+new URL(SCOPE).pathname+'-'
const CURRENT=NAME+'ba976afa4118afcaca'
const FILES={"./":"3072f298f51a463e831288c4493d61d67ca9a7ec0d964010d3540c095894ce6a","apple-touch-icon.png":"716440659322c186cabb1642c7c2323ca3acea08c4a0afead423c0152e76a1bf","app.webmanifest":"51ccdce12a5afcdda1bf4517febc4b27553b57306cfdb8f2ab2e798082e8c960","apple.webmanifest":"54c444c316e79ea33c69c34e6b31621634e267b3c1f74456b1c0608ca26c40dd","icon-192.png":"3d62d42f869767c34293f4f810a34890e666092f88fd9a5341301d1caf9f00f3","icon-512.png":"ffc27a26e75a8a0ed3d3870ba4d785570a0f0d3a59a0e98bfe5ae20ee6659db2","maskable-512.png":"4446eb3a425e381f7fec97114c0f5b4cb16224f9c4c5884204112e6c54dbe91d","pack/core.bin?v=5a8af6ea9ac7":"5a8af6ea9ac78f7e475c351a231b1c2f1c4cf85fe02fae931a656493046626f4"}
const url=file=>new URL(file,SCOPE).href
const byURL=new Map(Object.keys(FILES).map(x=>[url(x),x]))
async function getFile(cache,name) {
  const path=url(name)
  const request=new Request(path,{cache:'reload',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
  const response=await fetch(request)
  if(!response.ok||response.status!==200)throw Error('offline shell unavailable')
  const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer())
  const sum=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
  if(sum!==FILES[name])throw Error('inconsistent release')
  await cache.put(path,response)
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CURRENT)
 const older=(await caches.keys()).filter(n=>n.startsWith(NAME)&&n!==CURRENT)
 const list=Object.keys(FILES)
 let next=0
 async function worker(){
  while(next<list.length){
   const name=list[next++]
   let copied=false
   for(const previous of older){
     const candidate=await caches.match(url(name),{cacheName:previous})
     if(!candidate)continue
     const digest=await crypto.subtle.digest('SHA-256',await candidate.clone().arrayBuffer())
     const sum=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
     if(sum===FILES[name]){await cache.put(url(name),candidate);copied=true;break}
   }
   if(!copied)await getFile(cache,name)
  }
 }
 await Promise.all([worker(),worker(),worker()])
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim()
 for(const name of await caches.keys())if(name.startsWith(NAME)&&name!==CURRENT)await caches.delete(name)
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||req.headers.has('Range'))return
 const target=new URL(req.url)
 target.hash=''
 if(req.mode==='navigate'&&(target.origin+target.pathname===SCOPE||target.origin+target.pathname===url('index.html'))){
  event.respondWith(serve('./',req));return
 }
 const id=byURL.get(target.href)
 if(id)event.respondWith(serve(id,req))
})
async function serve(id,req){
 const cache=await caches.open(CURRENT)
 const old=await cache.match(url(id),{ignoreVary:true})
 if(old)return old
 try{
  await getFile(cache,id)
  return (await cache.match(url(id),{ignoreVary:true}))||fetch(req)
 }catch{return fetch(req)}
}
