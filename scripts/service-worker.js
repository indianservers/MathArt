const CACHE='mathverse-__CACHE_VERSION__'
const FILES=__PRECACHE__
const ASSETS=new Set(FILES)
async function cacheAssets(client){
 const cache=await caches.open(CACHE)
 let completed=0
 for(let i=0;i<FILES.length;i+=14){
  await Promise.all(FILES.slice(i,i+14).map(async path=>{
   if(!await cache.match(path))await cache.add(new Request(path,{cache:'reload'}))
   completed++
  }))
  client?.postMessage({type:'cache-progress',completed,total:FILES.length})
 }
}
self.addEventListener('install',event=>{
 event.waitUntil(self.clients.matchAll({includeUncontrolled:true}).then(async clients=>{
  await cacheAssets({postMessage:value=>clients.forEach(client=>client.postMessage(value))})
 }))
})
self.addEventListener('message',event=>{
 if(event.data==='activate-update')self.skipWaiting()
 if(event.data==='cache-status')event.waitUntil(caches.open(CACHE).then(c=>c.keys()).then(keys=>event.source?.postMessage({type:'cache-progress',completed:keys.filter(key=>ASSETS.has(new URL(key.url).pathname)).length,total:FILES.length})))
 if(event.data==='repair-cache')event.waitUntil(cacheAssets(event.source).catch(()=>event.source?.postMessage({type:'cache-error'})))
})
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(name=>name.startsWith('mathverse-')&&name!==CACHE).map(name=>caches.delete(name)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||!['http:','https:'].includes(url.protocol)||url.origin!==self.location.origin)return
 const path=url.pathname
 if(event.request.mode==='navigate'){
  const page=(path.replace(/\/+$/,'')||'')+'/index.html'
  event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(page))??(await cache.match('/index.html'))??fetch(event.request)))
 }else if(ASSETS.has(path))event.respondWith(caches.open(CACHE).then(cache=>cache.match(path)).then(hit=>hit??fetch(event.request)))
})
