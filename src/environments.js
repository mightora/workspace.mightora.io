import {LOCAL_PROFILES,storedLocalManifest,localImagePath,localDiskName} from './local-images.js';
// Pinned SDK release image identities, obtained with fetchDistro() in CI.
// Imported images are not redistributed by Mightora or included in the PWA build.
export const IMAGE_CACHE='mightora-local-distro-images-v1';
export const IMAGE_PREFIX='/__local_linux_image__/';
export const RELEASE='https://github.com/pithings/unkernel/releases/tag/v0.3.0-261202-b033dc7';
const UPSTREAM='https://mirror.unkernel.dev/github/pithings/unkernel/releases/download/v0.3.0-261202-b033dc7/';
const DEBIAN_IMAGE={bytes:77791232,sha256:'3287d779063081d036e1e616ef0b41c601736ad46ad778ad048644a26eaa7450'};
export const ENVIRONMENTS=Object.freeze({
  essential:Object.freeze({id:'essential',label:'Linux Essential (BusyBox)',memoryMiB:256,disk:'kwdata'}),
  alpine:Object.freeze({id:'alpine',label:'Alpine Linux',memoryMiB:384,disk:'mightora-alpine',imageFile:'alpine.erofs',bytes:4046848,sha256:'2826402c876e22d1ac0fa07d9324eb66273234aaaf8e81b8b8521db517e3c395'}),
  debian:Object.freeze({id:'debian',label:'Debian 13 (Trixie)',memoryMiB:512,disk:'mightora-debian',imageFile:'debian.erofs',...DEBIAN_IMAGE}),
  desktop:Object.freeze({id:'desktop',label:'Debian Desktop (Xfce + VSCodium setup)',memoryMiB:2048,disk:'mightora-debian-desktop',diskBytes:8*1024*1024*1024,imageFile:'debian.erofs',...DEBIAN_IMAGE}),
  ...Object.fromEntries(Object.entries(LOCAL_PROFILES).map(([id,p])=>['image-'+id,Object.freeze({id:'image-'+id,localProfile:id,...p,disk:'mightora-image-'+id})]))
});
export function environment(id){if(!Object.hasOwn(ENVIRONMENTS,id))throw Error('Unknown Linux environment');return ENVIRONMENTS[id];}
export function isGraphical(id){return id==='desktop'||Boolean(ENVIRONMENTS[id]?.localProfile);}
export function imagePath(env){if(!env.sha256)throw Error('The Essential environment is already bundled');return IMAGE_PREFIX+env.sha256+'.erofs';}
export function environmentForPath(path){return Object.values(ENVIRONMENTS).find(env=>env.sha256&&imagePath(env)===path);}
export async function verifyImage(file,env,cryptoApi=crypto){
  if(!env.sha256||file.size!==env.bytes)throw Error('Image size does not match the pinned '+env.label+' release.');
  const hash=Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!==env.sha256)throw Error('Image SHA-256 does not match the pinned release.');
}
export async function importImage(file,id){
  const env=environment(id);if(env.localProfile)throw Error('Use Import preconfigured environment for this profile');await verifyImage(file,env);
  const cache=await caches.open(IMAGE_CACHE);
  await cache.put(new URL(imagePath(env),location.origin).href,new Response(file,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(file.size),'Accept-Ranges':'bytes','Cross-Origin-Resource-Policy':'same-origin','Cache-Control':'no-store','X-Mightora-Image-SHA256':env.sha256}}));
}
export async function imageAvailable(id){
  const env=environment(id);if(env.localProfile)return Boolean(await storedLocalManifest(env.localProfile));if(!env.sha256)return true;
  const cache=await caches.open(IMAGE_CACHE);
  const res=await cache.match(new URL(imagePath(env),location.origin).href);
  return res?.headers.get('X-Mightora-Image-SHA256')===env.sha256&&res.headers.get('Content-Length')===String(env.bytes);
}
export async function ensureImage(id,report=()=>{}){
  const env=environment(id);
  if(await imageAvailable(id))return;
  if(env.localProfile)throw Error('Import a trusted locally built .mwimage for '+env.label+' first.');
  if(!env.imageFile)throw Error('No image download available');
  report('Downloading '+env.label+' from the pinned Unkernel mirror…');
  const response=await fetch(UPSTREAM+env.imageFile,{credentials:'omit',signal:AbortSignal.timeout(180000)});
  if(!response.ok)throw Error('Linux download returned HTTP '+response.status);
  const blob=await response.blob();
  report('Verifying Linux image…');
  await importImage(blob,id);
}
export async function bootOptions(id){
  const env=environment(id);
  if(!await imageAvailable(id))throw Error('Import the verified '+env.label+' image before starting.');
  const options={memoryMiB:env.memoryMiB,disks:[{kind:'data',template:'bundled',backend:'opfs',name:env.disk,...(env.diskBytes?{size:env.diskBytes}:{})}],display:{width:1024,height:768}};
  if(env.localProfile){
    const m=await storedLocalManifest(env.localProfile);if(!m)throw Error('Import the verified preconfigured image first');
    options.disks[0].name=localDiskName(m);
    const url=new URL(localImagePath(m),location.origin).href;
    const res=await fetch(url,{method:'HEAD',cache:'no-store'});
    if(!res.ok||res.headers.get('X-Mightora-Image-SHA256')!==m.sha256)throw Error('Local image service is not ready. Reload the app and try again.');
    options.distro=url;
  }else if(env.sha256){
    const url=new URL(imagePath(env),location.origin).href;
    const res=await fetch(url,{method:'HEAD',cache:'no-store'});
    if(!res.ok||res.headers.get('X-Mightora-Image-SHA256')!==env.sha256)throw Error('Local image service is not ready. Reload the app and try again.');
    options.distro=url;
  }
  return options;
}
