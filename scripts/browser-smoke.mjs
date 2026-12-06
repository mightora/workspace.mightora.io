import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('dist');
const types = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.wasm':'application/wasm', '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2', '.ttf':'font/ttf' };
const server = createServer(async (req,res) => {
  try {
    const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file = resolve(root, '.'+(path==='/'?'/index.html':path));
    if (!file.startsWith(root+sep)) { res.writeHead(403).end(); return; }
    const info = await stat(file);
    if (!info.isFile()) { res.writeHead(404).end(); return; }
    const headers = {
      'Content-Type':types[extname(file)] || 'application/octet-stream',
      'Cross-Origin-Opener-Policy':'same-origin',
      'Cross-Origin-Embedder-Policy':'require-corp',
      'Cross-Origin-Resource-Policy':'same-origin',
      'Cache-Control':'no-cache',
      'Accept-Ranges':'bytes'
    };
    let start=0,end=info.size-1,status=200;
    if(req.headers.range) {
      const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      if(!match || Number(match[1])>=info.size || (match[2] && Number(match[2])<Number(match[1]))) {
        res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end(); return;
      }
      start=Number(match[1]); end=match[2]?Math.min(end,Number(match[2])):end;
      status=206; headers['Content-Range']='bytes '+start+'-'+end+'/'+info.size;
    }
    headers['Content-Length']=Math.max(0,end-start+1);
    res.writeHead(status,headers);
    if(req.method==='HEAD'||info.size===0)res.end();
    else createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
  } catch { if(!res.headersSent)res.writeHead(404);res.end(); }
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const origin='http://127.0.0.1:'+server.address().port;
let browser,context,page;
const diagnostics=[];
const external=[];
try {
  browser=await chromium.launch({headless:true});
  console.log('Chromium '+browser.version());
  context=await browser.newContext();
  context.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))external.push(r.url());});
  page=await context.newPage();
  page.on('pageerror',e=>diagnostics.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')diagnostics.push(m.text());});
  page.on('requestfailed',r=>diagnostics.push(r.url()+': '+r.failure()?.errorText));
  await page.goto(origin,{waitUntil:'load',timeout:60000});
  assert.equal(await page.evaluate(()=>crossOriginIsolated),true,'COOP/COEP isolation');
  const support=await page.evaluate(async()=> (await import('/runtime/web.mjs')).checkSupport());
  assert.equal(support.ok,true,JSON.stringify(support));
  await page.locator('#monaco-host').waitFor({state:'visible',timeout:60000});
  await page.locator('#terminal .xterm').waitFor({state:'visible'});
  const boot=async()=>{
    await page.locator('#boot').click();
    await page.waitForFunction(()=>/Linux running locally|Boot failed:|Linux exited:/.test(document.querySelector('#status').textContent),{},{timeout:120000});
    assert.equal(await page.locator('#status').textContent(),'Linux running locally');
  };
  const exec=(file,args,options={})=>page.evaluate(async({file,args,options})=>(await import('/app.js')).getMachine().exec(file,args,options),{file,args,options});
  const stop=async()=>{
    await page.locator('#stop').click();
    await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Linux exited:'),{},{timeout:60000});
    assert.equal(await page.locator('#boot').isEnabled(),true);
  };
  await boot();
  const uname=await exec('uname',['-s']);
  assert.equal(uname.exitCode,0); assert.equal(uname.stdout.trim(),'Linux');
  const script=await exec('sh',['-s'],{input:'printf "MIGHTORA_STDOUT\\n"; printf "MIGHTORA_STDERR\\n" >&2; exit 7\n'});
  assert.equal(script.exitCode,7);
  assert.match(script.stdout,/MIGHTORA_STDOUT/); assert.match(script.stderr,/MIGHTORA_STDERR/);
  console.log('PASS actual Linux uname, stdin, stdout, stderr, exit status');
  await page.locator('#input').fill("printf 'MIGHTORA_%s\\n' 'TERMINAL_OK'");
  await page.locator('#send').click();
  await page.waitForFunction(()=>document.querySelector('#terminal .xterm-rows')?.textContent.includes('MIGHTORA_TERMINAL_OK'),{},{timeout:30000});
  await page.locator('#run-file').click();
  await page.waitForFunction(()=>document.querySelector('#ide-status').textContent==='Exited with code 0',{},{timeout:60000});
  assert.match(await page.locator('#output').textContent(),/Hello from Mightora Workspace/);
  assert.equal((await exec('sh',['-c','printf "%s" "persistent-smoke" > /data/mightora-smoke.txt'])).exitCode,0);
  await stop();
  await page.reload({waitUntil:'load'});
  await boot();
  assert.equal((await exec('cat',['/data/mightora-smoke.txt'])).stdout,'persistent-smoke');
  await stop();
  console.log('PASS interactive terminal, project staging, shutdown and OPFS persistence across reload');
  if(process.argv.includes('--offline')){
    await page.locator('#offline').click();
    await page.waitForFunction(()=>/Offline assets cached|Offline preparation failed/.test(document.querySelector('#status').textContent),{},{timeout:240000});
    assert.match(await page.locator('#status').textContent(),/^Offline assets cached/);
    const full=await page.evaluate(async()=>Array.from(new Uint8Array(await (await fetch('/icon.svg')).arrayBuffer()).slice(0,8)));
    await page.close();
    await context.setOffline(true);
    page=await context.newPage();
    await page.goto(origin,{waitUntil:'load',timeout:60000});
    const range=await page.evaluate(async()=>{const res=await fetch('/icon.svg',{headers:{Range:'bytes=0-7'}});return {status:res.status,header:res.headers.get('content-range'),bytes:Array.from(new Uint8Array(await res.arrayBuffer()))};});
    assert.equal(range.status,206);assert.match(range.header,/^bytes 0-7\//);assert.deepEqual(range.bytes,full);
    console.log('PASS cached offline byte range');
    await boot();
    assert.equal((await exec('cat',['/data/mightora-smoke.txt'])).stdout,'persistent-smoke');
    assert.equal((await exec('uname',['-s'])).stdout.trim(),'Linux');
    await stop();
    console.log('PASS cached disconnected boot and disk persistence (same browser context)');
  }
  assert.deepEqual(external,[],'Unexpected external HTTP requests');
} catch(error) {
  console.error('Browser diagnostics:',diagnostics.slice(-50));
  if(page&&!page.isClosed()) console.error('UI status:',await page.locator('#status').textContent({timeout:2000}).catch(()=>'(unavailable)'),'IDE:',await page.locator('#ide-status').textContent({timeout:2000}).catch(()=>'(unavailable)'));
  throw error;
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
