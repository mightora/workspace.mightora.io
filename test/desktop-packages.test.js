import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,createHash} from 'node:crypto';
import {validateBundle,verifyBundle,installDesktopPackages,MAX_PACKAGE_BYTES} from '../src/desktop-packages.js';
const file=new File(['package bytes'],'sample_1_arm64.deb');
const entry={name:file.name,bytes:file.size,sha256:createHash('sha256').update('package bytes').digest('hex')};
const manifest={schema:1,profile:'debian-desktop',architecture:'arm64',packages:[entry]};
test('validates exact package list and verifies actual bytes',async()=>{
  assert.equal(validateBundle(manifest,[file]).length,1);
  const tree=await verifyBundle(manifest,[file],()=>{},webcrypto);
  assert.equal(new TextDecoder().decode(tree[file.name]),'package bytes');
  await assert.rejects(verifyBundle(manifest,[new File(['invalid bytes'],file.name)],()=>{},webcrypto),/SHA-256/);
});
test('rejects wrong architecture, traversal, duplicate, oversized and mismatched bundles',()=>{
  assert.throws(()=>validateBundle({...manifest,architecture:'amd64'},[file]));
  assert.throws(()=>validateBundle({...manifest,packages:[{...entry,name:'../escape.deb'}]},[file]));
  assert.throws(()=>validateBundle({...manifest,packages:[entry,entry]},[file,file]));
  assert.throws(()=>validateBundle({...manifest,packages:[{...entry,bytes:MAX_PACKAGE_BYTES+1}]},[{name:file.name,size:MAX_PACKAGE_BYTES+1}]),/exceeds/);
  assert.throws(()=>validateBundle(manifest,[new File(['x'],file.name)]));
});
test('installs only in guest with explicit local sources and always unmounts',async()=>{
  const calls=[];let unmounted=false,synced=false;
  const vm={exec:async(file,args,options)=>{calls.push({file,args,options});return {exitCode:0,stdout:'',stderr:''};},mount:async(path,tree,options)=>{assert.equal(options.readOnly,true);return {unmount:async()=>{unmounted=true;}};},sync:async()=>{synced=true;}};
  await installDesktopPackages(vm,{[file.name]:new Uint8Array(1)});
  assert.equal(calls[1].file,'apt-get');assert.equal(calls[1].options.user,'root');assert.ok(calls[1].args.includes('Dir::Etc::sourcelist=/dev/null'));assert.ok(calls[1].args.includes('/mnt/mightora-desktop-bundle/'+file.name));
  assert.ok(unmounted&&synced);
  await assert.rejects(installDesktopPackages(vm,{'../bad.deb':new Uint8Array(1)}),/Invalid package/);
});
