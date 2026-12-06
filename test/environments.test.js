import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,createHash} from 'node:crypto';
import {ENVIRONMENTS,environment,imagePath,environmentForPath,verifyImage} from '../src/environments.js';
test('each environment uses an independent disk and legacy disk is preserved',()=>{
  assert.equal(environment('essential').disk,'kwdata');
  assert.equal(new Set(Object.values(ENVIRONMENTS).map(e=>e.disk)).size,4);
  assert.equal(environment('desktop').diskBytes,8*1024*1024*1024);
  assert.equal(imagePath(environment('desktop')),imagePath(environment('debian')));
  assert.throws(()=>environment('__proto__'));
  assert.throws(()=>imagePath(environment('essential')));
  for(const id of ['alpine','debian'])assert.equal(environmentForPath(imagePath(environment(id))).id,id);
  assert.equal(environmentForPath('/__local_linux_image__/bad'),undefined);
});
test('image import rejects mismatched size and hash before storage',async()=>{
  const file=new Blob(['valid image bytes']);
  const env={label:'test',bytes:file.size,sha256:createHash('sha256').update('valid image bytes').digest('hex')};
  await verifyImage(file,env,webcrypto);
  await assert.rejects(verifyImage(new Blob(['x']),env,webcrypto),/size/);
  await assert.rejects(verifyImage(new Blob(['bad!! image bytes']),env,webcrypto),/SHA-256/);
});
