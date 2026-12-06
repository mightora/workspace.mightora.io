import {cachedRangeResponse} from './range.js';
const CACHE='workspace-v1';
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{
  if(e.data?.type!=='prepare')return;
  e.waitUntil((async()=>{
    const port=e.ports[0];
    try{
      const cache=await caches.open(CACHE);
      const r=await fetch('/assets.json',{cache:'no-store'});
      if(!r.ok)throw Error('Asset manifest unavailable');
      const paths=await r.json();
      for(const p of paths){
        const url=new URL(p,self.location.origin);
        if(url.origin!==self.location.origin)throw Error('Invalid asset origin');
        await cache.add(url.href);
      }
      await cache.add('/');
      port.postMessage('Offline assets cached. Disconnected boot not yet verified.');
    }catch(err){port.postMessage('Offline preparation failed: '+err.message);}
  })());
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
  e.respondWith((async()=>{
    try{return await fetch(e.request);}
    catch(err){
      const cache=await caches.open(CACHE);
      const range=e.request.headers.get('range');
      if(range){
        const cached=await cache.match(e.request.url);
        const response=await cachedRangeResponse(cached,range);
        if(response)return response;
      }else{
        const cached=await cache.match(e.request);
        if(cached)return cached;
      }
      throw err;
    }
  })());
});
