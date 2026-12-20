const prefix='hintgate@'+self.registration.scope+'#'
const cacheName=prefix+'__HASH__'
const files=__FILES__
self.addEventListener('install',event=>event.waitUntil((async()=>{
  await (await caches.open(cacheName)).addAll(files)
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())
    if(name.startsWith(prefix)&&name!==cacheName) await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  if(event.request.method==='GET'&&event.request.url.startsWith(self.registration.scope))
    event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(event.request,{ignoreSearch:true}))||fetch(event.request)))
})
