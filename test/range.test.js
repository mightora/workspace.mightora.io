import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRange,cachedRangeResponse} from '../src/range.js';

test('single byte range parses bounded, open-ended and suffix ranges',()=>{
  assert.deepEqual(parseRange('bytes=2-4',10),{start:2,end:4});
  assert.deepEqual(parseRange('bytes=2-',10),{start:2,end:9});
  assert.deepEqual(parseRange('bytes=-3',10),{start:7,end:9});
  assert.deepEqual(parseRange('bytes=0-999',10),{start:0,end:9});
  assert.deepEqual(parseRange('bytes=-999',10),{start:0,end:9});
});
test('rejects malformed, unsafe, multi-range and unsatisfiable ranges',()=>{
  for(const range of ['bytes=','bytes=-','bytes=1-2,4-6','items=1-2','bytes=9007199254740992-'])assert.equal(parseRange(range,10),null);
  for(const range of ['bytes=10-','bytes=5-4','bytes=-0'])assert.deepEqual(parseRange(range,10),{unsatisfiable:true});
  assert.deepEqual(parseRange('bytes=0-',0),{unsatisfiable:true});
});
test('cached range response has exact bytes and isolation headers',async()=>{
  const source=new Response(new Uint8Array([0,1,2,3,4,5]),{headers:{'Content-Type':'application/octet-stream','Content-Length':'6','Content-Encoding':'gzip','Cross-Origin-Resource-Policy':'same-origin'}});
  const result=await cachedRangeResponse(source,'bytes=1-3');
  assert.equal(result.status,206);
  assert.equal(result.headers.get('content-range'),'bytes 1-3/6');
  assert.equal(result.headers.get('content-length'),'3');
  assert.equal(result.headers.get('content-encoding'),null);
  assert.equal(result.headers.get('cross-origin-resource-policy'),'same-origin');
  assert.deepEqual([...new Uint8Array(await result.arrayBuffer())],[1,2,3]);
});
test('unsatisfiable range returns 416 and partial source is rejected',async()=>{
  const result=await cachedRangeResponse(new Response('abc'),'bytes=3-');
  assert.equal(result.status,416);
  assert.equal(result.headers.get('content-range'),'bytes */3');
  assert.equal(await cachedRangeResponse(new Response('a',{status:206}),'bytes=0-'),null);
  assert.equal(await cachedRangeResponse(undefined,'bytes=0-'),null);
});
