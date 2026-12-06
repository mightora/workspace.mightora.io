import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,createHash} from 'node:crypto';
import {validateManifest,prepareSnapshot,readPointer,activeCache,SNAPSHOT_PREFIX} from '../src/offline.js';
const origin='https://workspace.test';
function fixture(){
  const files=new Map([['/index.html','index'],['/app.js','app'],['/runtime/web.mjs','runtime']]);
  const manifest={schema:2,version:'a'.repeat(64),assets:[...files].map(([path,content])=>({path,bytes:Buffer.byteLength(content),sha256:createHash('sha256').update(content).digest('hex')}))};
  const stores=new Map();
  let quota=false,corrupt=false;
  const storage={
    async open(name){if(!stores.has(name))stores.set(name,new Map());const map=stores.get(name);return {async match(key){return map.get(key)?.clone();},async put(key,response){if(quota&&name.startsWith(SNAPSHOT_PREFIX))throw new DOMException('Full','QuotaExceededError');map.set(key,response.clone());}};},
    async has(name){return stores.has(name);},async keys(){return [...stores.keys()];},async delete(name){return stores.delete(name);}
  };
  const fetcher=async url=>{const path=new URL(url).pathname;if(path==='/offline-manifest.json')return Response.json(manifest);return new Response(corrupt&&path==='/app.js'?'bad':files.get(path));};
  return {manifest,storage,prepare:()=>prepareSnapshot({storage,origin,fetcher,cryptoApi:webcrypto}),corrupt:()=>{corrupt=true;},quota:()=>{quota=true;}};
}
test('reject unsafe paths, missing required assets and duplicate entries',()=>{
  const {manifest}=fixture();
  assert.equal(validateManifest(manifest),manifest);
  for(const path of ['//elsewhere.test/a','/../a','/a/./b','/a%2fb','/a?x=1'])assert.throws(()=>validateManifest({...manifest,assets:[...manifest.assets,{...manifest.assets[0],path}]}));
  assert.throws(()=>validateManifest({...manifest,assets:[manifest.assets[0]]}));
  assert.throws(()=>validateManifest({...manifest,assets:[...manifest.assets,manifest.assets[0]]}));
});
test('commits complete cache and root alias only after integrity verification',async()=>{
  const f=fixture();await f.prepare();
  const pointer=await readPointer(f.storage,origin);
  assert.equal(pointer.version,f.manifest.version);
  const cache=await activeCache(f.storage,origin);
  assert.equal(await (await cache.match(origin+'/')).text(),'index');
  assert.equal(await (await cache.match(origin+'/app.js')).text(),'app');
});
for(const kind of ['corrupt','quota'])test(kind+' refresh failure preserves previous snapshot',async()=>{
  const f=fixture();await f.prepare();const before=await readPointer(f.storage,origin);
  f[kind]();await assert.rejects(f.prepare());
  assert.deepEqual(await readPointer(f.storage,origin),before);
  assert.equal((await f.storage.keys()).filter(k=>k.startsWith(SNAPSHOT_PREFIX)).length,1);
  assert.equal(await (await (await activeCache(f.storage,origin)).match(origin+'/app.js')).text(),'app');
});
