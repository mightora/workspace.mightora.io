import test from 'node:test';
import assert from 'node:assert/strict';
import {createRelay} from '../worker/package-relay.mjs';
const base='https://workspace.mightora.io/desktop-packages/';
const p={name:'sample_1_arm64.deb',bytes:4,sha256:'a'.repeat(64),upstream:'https://deb.debian.org/debian/pool/main/s/sample/sample_1_arm64.deb'};
const manifest={packages:[p]};
test('relay denies arbitrary URLs and disabled package distribution',async()=>{
  let calls=0;const relay=createRelay(manifest,{fetcher:async()=>{calls++;throw Error('unexpected');}});
  for(const path of ['https://example.com/desktop-packages/'+p.name,base+'?url=https://example.com',base+'unknown.deb',base+'%2e%2e%2f'+p.name])assert.equal((await relay.fetch(new Request(path))).status,404);
  assert.equal((await relay.fetch(new Request(base+p.name))).status,503);
  assert.equal((await relay.fetch(new Request(base+p.name,{method:'POST'}))).status,405);
  assert.equal(calls,0);
  assert.equal((await (await relay.fetch(new Request(base+'status'))).json()).enabled,false);
});
test('relay streams only exact pinned packages and does not forward credentials',async()=>{
  const relay=createRelay(manifest,{enabled:true,fetcher:async(url,options)=>{
    assert.equal(url,p.upstream);assert.equal(options.redirect,'manual');assert.equal(options.headers.Cookie,undefined);assert.equal(options.headers.Authorization,undefined);
    return new Response('data',{headers:{'Content-Length':'4','Set-Cookie':'secret=x'}});
  }});
  const result=await relay.fetch(new Request(base+p.name,{headers:{Cookie:'x=y',Authorization:'Bearer x'}}));
  assert.equal(result.status,200);assert.equal(await result.text(),'data');assert.equal(result.headers.get('Set-Cookie'),null);
  assert.equal(result.headers.get('X-Mightora-Package-SHA256'),p.sha256);
});
test('relay denies unsafe redirects and wrong sizes',async()=>{
  for(const upstream of [new Response(null,{status:302,headers:{Location:'https://example.com/a.deb'}}),new Response('data',{headers:{'Content-Length':'5'}})]){
    const relay=createRelay(manifest,{enabled:true,fetcher:async()=>upstream});
    assert.equal((await relay.fetch(new Request(base+p.name))).status,502);
  }
  assert.throws(()=>createRelay({packages:[{...p,upstream:'https://example.com/a.deb'}]}));
});
