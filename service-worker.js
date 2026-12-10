'use strict';

importScripts('./offline-assets.js');

const scope = new URL(self.registration.scope);
const scopePrefix = 'classroom-shell:' + scope.href + ':';
const cacheName = scopePrefix + CLASSROOM_OFFLINE.version;
const entries = new Map(Object.entries(CLASSROOM_OFFLINE.assets)
  .map(([path,digest])=>[new URL(path,scope).href,digest]));

async function verifiedResponse(url,expected) {
  const response=await fetch(url,{cache:'no-store',redirect:'error'});
  if (!response.ok) throw Error('Could not fetch '+url);
  const hash=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  const actual=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
  if (actual!==expected) throw Error('Classroom release file is out of sync: '+url);
  return response;
}
async function installRelease() {
  const cache=await caches.open(cacheName);
  try {
    const files=await Promise.all([...entries].map(async ([url,digest])=>[url,await verifiedResponse(url,digest)]));
    await Promise.all(files.map(([url,response])=>cache.put(url,response)));
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}

self.addEventListener('install',event=>event.waitUntil(installRelease()));
// The default waiting phase protects the active version until its clients
// close. No skipWaiting or automatic reload is used.
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for (const key of await caches.keys()) {
    if (key.startsWith(scopePrefix)&&key!==cacheName) await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
  const request=event.request;
  if (request.method!=='GET') return;
  const url=new URL(request.url);
  if (url.origin!==scope.origin) return;
  const isShellPath=url.pathname===scope.pathname||url.pathname===scope.pathname+'index.html';
  const key=request.mode==='navigate'&&isShellPath?scope.href:url.href;
  if (!entries.has(key)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(key);
    if (cached) return cached;
    try {
      const response=await verifiedResponse(key,entries.get(key));
      await cache.put(key,response.clone());
      return response;
    } catch {
      return new Response('Classroom offline files are unavailable. Reconnect and reopen Classroom.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
});
