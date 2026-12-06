import {LOCAL_IMAGE_PREFIX,localImageResponse} from './local-images.js';
import {cachedRangeResponse} from './range.js';
import {activeCache,prepareSnapshot} from './offline.js';
import {IMAGE_CACHE,IMAGE_PREFIX,environmentForPath} from './environments.js';
let preparing=false;
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{
  if(e.data?.type!=='prepare'||!e.ports[0])return;
  const port=e.ports[0];
  if(preparing){port.postMessage('Offline preparation already running.');return;}
  preparing=true;
  e.waitUntil((async()=>{
    try{
      await prepareSnapshot({storage:caches,origin:self.location.origin,fetcher:fetch.bind(self),cryptoApi:crypto,report:p=>port.postMessage(p)});
      port.postMessage('Offline assets cached and integrity verified. Keep a project backup.');
    }catch(err){port.postMessage('Offline preparation failed: '+err.message+'; previous complete cache retained.');}
    finally{preparing=false;port.close();}
  })());
});
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(url.origin!==self.location.origin)return;
  if(url.pathname.startsWith(LOCAL_IMAGE_PREFIX)){
    e.respondWith((async()=>{
      try{
        const item=await localImageResponse(e.request);
        if(!item?.response)return new Response('Import this preconfigured image first',{status:404});
        const {manifest:m,response}=item;
        if(e.request.method==='HEAD')return new Response(null,{status:200,headers:response.headers});
        const range=e.request.headers.get('range');
        return range?(await cachedRangeResponse(response,range)||new Response(null,{status:416,headers:{'Content-Range':'bytes */'+m.bytes}})):response;
      }catch{return new Response('Local image unavailable',{status:404});}
    })());return;
  }
  if(url.pathname.startsWith(IMAGE_PREFIX)){
    e.respondWith((async()=>{
      const env=environmentForPath(url.pathname);
      if(!env||url.search||!['GET','HEAD'].includes(e.request.method))return new Response('Unknown local image',{status:404});
      const cache=await caches.open(IMAGE_CACHE);
      const stored=await cache.match(url.href);
      if(!stored||stored.headers.get('X-Mightora-Image-SHA256')!==env.sha256||stored.headers.get('Content-Length')!==String(env.bytes))return new Response('Import this image first',{status:404});
      if(e.request.method==='HEAD')return new Response(null,{status:200,headers:stored.headers});
      const range=e.request.headers.get('range');
      return range?(await cachedRangeResponse(stored,range)||new Response(null,{status:416,headers:{'Content-Range':'bytes */'+env.bytes}})):stored;
    })());return;
  }
  if(e.request.method!=='GET')return;
  e.respondWith((async()=>{
    try{return await fetch(e.request);}
    catch(err){
      const cache=await activeCache(caches,self.location.origin);
      if(!cache)throw err;
      const range=e.request.headers.get('range');
      if(range){
        const response=await cachedRangeResponse(await cache.match(e.request.url),range);
        if(response)return response;
      }else{
        const cached=await cache.match(e.request);
        if(cached)return cached;
      }
      throw err;
    }
  })());
});
