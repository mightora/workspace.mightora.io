import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {LOCAL_PROFILES,validateLocalManifest,localImagePath,localDiskName,readLocalImageBundle,importLocalImage,storedLocalManifest,localImageResponse} from '../src/local-images.js';
const image=Buffer.alloc(4096);
image.writeUInt32LE(0xe0f5e1e2,1024);
const m={schema:1,profile:'mightora-web',recipeVersion:'2026.12.06.1',architecture:'arm64',format:'erofs',bytes:image.length,sha256:createHash('sha256').update(image).digest('hex')};
function bundle(manifest=m,body=image){const json=Buffer.from(JSON.stringify(manifest));const header=Buffer.alloc(12);header.write('MWIMG001');header.writeUInt32LE(json.length,8);return new Blob([header,json,body]);}
function memoryCache(){const entries=new Map();return {open:async()=>({match:async key=>entries.get(key)?.clone(),put:async(key,value)=>entries.set(key,value.clone())})};}
test('profile image import validates header, format, digest and exact length',async()=>{
  assert.deepEqual((await readLocalImageBundle(bundle(),webcrypto)).manifest,m);
  await assert.rejects(readLocalImageBundle(bundle({...m,profile:'../../bad'}),webcrypto),/manifest/);
  await assert.rejects(readLocalImageBundle(bundle({...m,sha256:'0'.repeat(64)}),webcrypto),/SHA-256/);
  await assert.rejects(readLocalImageBundle(bundle(m,Buffer.alloc(4096)),webcrypto),/EROFS/);
  await assert.rejects(readLocalImageBundle(bundle(m,Buffer.alloc(4097)),webcrypto),/size/);
  assert.throws(()=>validateLocalManifest({...m,bytes:2**40}));
});
test('separate profile and version disk identities; no arbitrary URL/resource settings',()=>{
  const variants=Object.keys(LOCAL_PROFILES).map(profile=>({...m,profile}));
  assert.equal(new Set(variants.map(localDiskName)).size,4);
  assert.equal(new Set(variants.map(localImagePath)).size,4);
  assert.notEqual(localDiskName(m),localDiskName({...m,sha256:'a'.repeat(64)}));
  assert.deepEqual(validateLocalManifest({...m,url:'https://bad.example',disk:'kwdata',memoryMiB:1}),m);
});
test('local cache pointer, strict path, refusal to replace existing image',async()=>{
  const storage=memoryCache(),origin='https://workspace.test';
  await importLocalImage(bundle(),()=>{},storage,origin,webcrypto);
  assert.deepEqual(await storedLocalManifest(m.profile,storage,origin),m);
  const request=new Request(origin+localImagePath(m));
  assert.equal((await localImageResponse(request,storage,origin)).manifest.sha256,m.sha256);
  assert.equal(await localImageResponse(new Request(origin+localImagePath(m)+'?x=1'),storage,origin),null);
  const other=Buffer.from(image);other[4000]=1;
  const altered={...m,sha256:createHash('sha256').update(other).digest('hex')};
  await assert.rejects(importLocalImage(bundle(altered,other),()=>{},storage,origin,webcrypto),/preserved/);
  assert.deepEqual(await storedLocalManifest(m.profile,storage,origin),m);
});
