// Data-only trusted local EROFS imports. Never fetch these paths from the network.
export const LOCAL_IMAGE_CACHE='mightora-local-preconfigured-images-v1';
export const LOCAL_IMAGE_PREFIX='/__local_linux_image__/preconfigured/';
export const IMAGE_MAGIC='MWIMG001';
export const MAX_IMAGE_BYTES=1024*1024*1024;
const MAX_MANIFEST=512*1024;
export const LOCAL_PROFILES=Object.freeze({
  'debian-desktop':Object.freeze({label:'Debian Desktop',memoryMiB:2048,diskBytes:8*1024**3}),
  'mightora-web':Object.freeze({label:'Mightora Web Development',memoryMiB:2048,diskBytes:8*1024**3}),
  'microsoft-development':Object.freeze({label:'Microsoft Development',memoryMiB:3072,diskBytes:12*1024**3}),
  infrastructure:Object.freeze({label:'Infrastructure',memoryMiB:2048,diskBytes:8*1024**3})
});
export function validateLocalManifest(m){
  if(m?.schema!==1||m.architecture!=='arm64'||m.format!=='erofs'||!Object.hasOwn(LOCAL_PROFILES,m.profile)||!(/^\d{4}\.\d{2}\.\d{2}\.\d{1,4}$/).test(m.recipeVersion||'')||!Number.isSafeInteger(m.bytes)||m.bytes<4096||m.bytes>MAX_IMAGE_BYTES||!/^[a-f0-9]{64}$/.test(m.sha256||''))throw Error('Invalid preconfigured Linux image manifest');
  // Only retain checked fields; never take URLs, filesystem names or resource settings from an import.
  return {schema:1,profile:m.profile,recipeVersion:m.recipeVersion,architecture:'arm64',format:'erofs',bytes:m.bytes,sha256:m.sha256};
}
export function localImagePath(m){const p=validateLocalManifest(m);return LOCAL_IMAGE_PREFIX+p.profile+'/'+p.sha256+'.erofs';}
export function localDiskName(m){const p=validateLocalManifest(m);return 'mightora-image-'+p.profile+'-'+p.sha256;}
function pointer(profile){
  if(!Object.hasOwn(LOCAL_PROFILES,profile))throw Error('Unknown preconfigured profile');
  return LOCAL_IMAGE_PREFIX+profile+'/manifest.json';
}
const href=(path,origin)=>new URL(path,origin).href;
export async function readLocalImageBundle(blob,cryptoApi=crypto){
  if(!blob||!Number.isSafeInteger(blob.size)||blob.size<4108||blob.size>MAX_IMAGE_BYTES+MAX_MANIFEST+12)throw Error('Invalid preconfigured image bundle size');
  const header=await blob.slice(0,12).arrayBuffer();
  if(new TextDecoder().decode(header.slice(0,8))!==IMAGE_MAGIC)throw Error('Not a Mightora preconfigured image bundle');
  const length=new DataView(header).getUint32(8,true);
  if(!length||length>MAX_MANIFEST||12+length>=blob.size)throw Error('Invalid image manifest length');
  let parsed;
  try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await blob.slice(12,12+length).arrayBuffer()));}
  catch{throw Error('Invalid image manifest JSON');}
  const manifest=validateLocalManifest(parsed),image=blob.slice(12+length);
  if(image.size!==manifest.bytes)throw Error('Preconfigured image size mismatch');
  if(new DataView(await image.slice(1024,1028).arrayBuffer()).getUint32(0,true)!==0xe0f5e1e2)throw Error('The bundle does not contain an EROFS filesystem');
  const hash=Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',await image.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==manifest.sha256)throw Error('Preconfigured image SHA-256 mismatch');
  return {manifest,image};
}
export async function storedLocalManifest(profile,storage=caches,origin=location.origin){
  const cache=await storage.open(LOCAL_IMAGE_CACHE),response=await cache.match(href(pointer(profile),origin));
  if(!response)return null;
  const m=validateLocalManifest(await response.json());
  if(m.profile!==profile)throw Error('Stored image profile mismatch');
  const image=await cache.match(href(localImagePath(m),origin));
  if(!image||image.headers.get('X-Mightora-Image-SHA256')!==m.sha256||image.headers.get('Content-Length')!==String(m.bytes))return null;
  return m;
}
export async function importLocalImage(blob,report=()=>{},storage=caches,origin=location.origin,cryptoApi=crypto){
  report('Verifying the complete local image; large images may take a moment…');
  const {manifest:m,image}=await readLocalImageBundle(blob,cryptoApi);
  const cache=await storage.open(LOCAL_IMAGE_CACHE);
  const existing=await cache.match(href(pointer(m.profile),origin));
  if(existing){
    const previous=validateLocalManifest(await existing.json());
    if(previous.sha256!==m.sha256)throw Error('A different image version is already assigned to this profile. Existing data has been preserved.');
  }
  report('Storing verified Linux image locally…');
  const key=href(localImagePath(m),origin);
  await cache.put(key,new Response(image,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(m.bytes),'Accept-Ranges':'bytes','Cross-Origin-Resource-Policy':'same-origin','Cache-Control':'no-store','X-Mightora-Image-SHA256':m.sha256}}));
  // Publish only after storing the complete image. Never modify OPFS disks here.
  await cache.put(href(pointer(m.profile),origin),new Response(JSON.stringify(m),{headers:{'Content-Type':'application/json'}}));
  return m;
}
export async function localImageResponse(request,storage=caches,origin=location.origin){
  const url=new URL(request.url);
  const match=/^\/__local_linux_image__\/preconfigured\/([a-z-]+)\/([a-f0-9]{64})\.erofs$/.exec(url.pathname);
  if(url.origin!==origin||url.search||!match||!Object.hasOwn(LOCAL_PROFILES,match[1])||!['GET','HEAD'].includes(request.method))return null;
  const m=await storedLocalManifest(match[1],storage,origin);
  if(!m||m.sha256!==match[2])return null;
  const cache=await storage.open(LOCAL_IMAGE_CACHE);
  return {manifest:m,response:await cache.match(url.href)};
}
