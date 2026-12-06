import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {readDesktopBundle} from '../src/desktop-bundle.js';
import {verifyBundle} from '../src/desktop-packages.js';
const bytes=new TextEncoder().encode('data');
const entry={name:'sample_1_arm64.deb',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
const manifest={schema:1,profile:'debian-desktop',architecture:'arm64',packages:[entry]};
function bundle(m=manifest,data=bytes,magic='MWDEB001'){
  const json=new TextEncoder().encode(JSON.stringify(m));
  const h=new Uint8Array(12);h.set(new TextEncoder().encode(magic));new DataView(h.buffer).setUint32(8,json.length,true);
  return new Blob([h,json,data]);
}
test('reads a single data bundle and verifies its extracted package bytes',async()=>{
  const b=await readDesktopBundle(bundle());
  assert.deepEqual(b.manifest,manifest);assert.equal(b.files[0].name,entry.name);
  const tree=await verifyBundle(b.manifest,b.files,()=>{},webcrypto);
  assert.deepEqual(tree[entry.name],bytes);
});
test('rejects corrupt headers, paths, sizes, architecture and trailing data',async()=>{
  await assert.rejects(readDesktopBundle(bundle(manifest,bytes,'NOTVALID')));
  await assert.rejects(readDesktopBundle(bundle({...manifest,architecture:'amd64'})));
  await assert.rejects(readDesktopBundle(bundle({...manifest,packages:[{...entry,name:'../x.deb'}]})));
  await assert.rejects(readDesktopBundle(bundle({...manifest,packages:[{...entry,bytes:3}]})),/trailing/);
  await assert.rejects(readDesktopBundle(bundle({...manifest,packages:[{...entry,bytes:5}]})),/offset/);
  const b=await readDesktopBundle(bundle(manifest,new Uint8Array([1,2,3,4])));
  await assert.rejects(verifyBundle(b.manifest,b.files,()=>{},webcrypto),/SHA-256/);
});
