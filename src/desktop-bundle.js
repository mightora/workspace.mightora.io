import {validateBundle,MAX_PACKAGE_BYTES,MAX_PACKAGES} from './desktop-packages.js';
// A data-only package container, not a portable app or executable HTML edition.
// Bytes: ASCII magic (8), uint32 LE manifest length, UTF-8 JSON, concatenated debs.
export const MAGIC='MWDEB001';
export const MAX_MANIFEST_BYTES=512*1024;
export async function readDesktopBundle(blob){
  if(!blob||!Number.isSafeInteger(blob.size)||blob.size<13||blob.size>MAX_PACKAGE_BYTES+MAX_MANIFEST_BYTES+12)throw Error('Invalid desktop bundle size');
  const header=await blob.slice(0,12).arrayBuffer();
  if(new TextDecoder().decode(header.slice(0,8))!==MAGIC)throw Error('Not a Mightora desktop bundle');
  const length=new DataView(header).getUint32(8,true);
  if(!length||length>MAX_MANIFEST_BYTES||12+length>=blob.size)throw Error('Invalid desktop bundle manifest length');
  let manifest;
  try{manifest=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await blob.slice(12,12+length).arrayBuffer()));}
  catch{throw Error('Invalid desktop bundle manifest');}
  if(manifest?.schema!==1||manifest.profile!=='debian-desktop'||manifest.architecture!=='arm64'||!Array.isArray(manifest.packages)||manifest.packages.length<1||manifest.packages.length>MAX_PACKAGES)throw Error('Unsupported desktop bundle');
  let offset=12+length;const files=[];
  for(const p of manifest.packages){
    if(typeof p?.name!=='string'||!Number.isSafeInteger(p.bytes)||p.bytes<=0||p.bytes>MAX_PACKAGE_BYTES||offset+p.bytes>blob.size)throw Error('Invalid desktop package offset');
    files.push(new File([blob.slice(offset,offset+p.bytes)],p.name,{type:'application/octet-stream'}));
    offset+=p.bytes;
  }
  if(offset!==blob.size)throw Error('Unexpected trailing bundle data');
  validateBundle(manifest,files);
  return {manifest,files};
}
