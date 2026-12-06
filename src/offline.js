// A snapshot becomes visible to offline readers only after every file is verified.
export const META_CACHE='mightora-workspace-offline-meta-v2';
export const SNAPSHOT_PREFIX='mightora-workspace-offline-v2-';
export const LEGACY_CACHE='workspace-v1';
const pointerKey='/__mightora_offline_active_v2__';
export function validateManifest(m){
  if(!m||m.schema!==2||!Array.isArray(m.assets)||m.assets.length>10000||!m.assets.length||!/^[a-f0-9]{64}$/.test(m.version))throw Error('Invalid offline manifest');
  const seen=new Set();
  for(const a of m.assets){
    if(!a||typeof a.path!=='string'||!/^\/[A-Za-z0-9_.@+ /-]+$/.test(a.path)||a.path.slice(1).split('/').some(p=>!p||p==='.'||p==='..')||seen.has(a.path)||!Number.isSafeInteger(a.bytes)||a.bytes<0||!/^[a-f0-9]{64}$/.test(a.sha256))throw Error('Invalid offline asset entry');
    seen.add(a.path);
  }
  if(!seen.has('/index.html')||!seen.has('/app.js')||!seen.has('/runtime/web.mjs'))throw Error('Incomplete offline manifest');
  return m;
}
export async function readPointer(storage,origin){
  const response=await (await storage.open(META_CACHE)).match(new URL(pointerKey,origin).href);
  if(!response)return null;
  const value=await response.json();
  if(typeof value.active!=='string'||!value.active.startsWith(SNAPSHOT_PREFIX))throw Error('Invalid offline snapshot pointer');
  return value;
}
export async function activeCache(storage,origin){
  const pointer=await readPointer(storage,origin);
  const name=pointer?.active||LEGACY_CACHE;
  return await storage.has(name)?storage.open(name):null;
}
export async function prepareSnapshot({storage,origin,fetcher,cryptoApi,report=()=>{}}){
  const response=await fetcher(new URL('/offline-manifest.json',origin).href,{cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('Offline manifest unavailable: '+response.status);
  const manifest=validateManifest(await response.json());
  const previous=await readPointer(storage,origin);
  const name=SNAPSHOT_PREFIX+manifest.version+'-'+cryptoApi.randomUUID();
  const cache=await storage.open(name);
  let committed=false;
  try{
    let done=0;
    const total=manifest.assets.reduce((n,a)=>n+a.bytes,0);
    report({type:'progress',done,total});
    for(const asset of manifest.assets){
      const url=new URL(asset.path,origin).href;
      const res=await fetcher(url,{cache:'no-store',redirect:'error'});
      if(res.status!==200)throw Error(asset.path+' returned '+res.status);
      const bytes=await res.clone().arrayBuffer();
      if(bytes.byteLength!==asset.bytes)throw Error('Size mismatch: '+asset.path);
      const hash=Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
      if(hash!==asset.sha256)throw Error('Integrity mismatch: '+asset.path);
      if(asset.path==='/index.html')await cache.put(new URL('/',origin).href,res.clone());
      await cache.put(url,res);
      done+=asset.bytes;
      report({type:'progress',done,total});
    }
    const meta=await storage.open(META_CACHE);
    await meta.put(new URL(pointerKey,origin).href,new Response(JSON.stringify({active:name,previous:previous?.active||null,version:manifest.version}),{headers:{'Content-Type':'application/json'}}));
    committed=true;
    // Keep the previous complete snapshot and legacy cache; only discard older managed snapshots.
    try{for(const key of await storage.keys())if(key.startsWith(SNAPSHOT_PREFIX)&&key!==name&&key!==previous?.active)await storage.delete(key);}catch(error){console.warn('Offline cache cleanup failed',error);}
    return manifest.version;
  }finally{
    if(!committed)try{await storage.delete(name);}catch(error){console.warn('Incomplete offline cache cleanup failed',error);}
  }
}
