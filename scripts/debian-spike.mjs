import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {cp,stat,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {fetchDistro} from 'unkernel/node';
import {chromium} from 'playwright';

// CI-only experiment; fetchDistro validates the pinned release's image
// size and SHA-256. Do not publish this image with GitHub Pages.
const image=await fetchDistro('debian');
const info=await stat(image);
console.log('Verified Debian release image bytes:',info.size);
await cp(image,'dist/probe-debian.erofs');
await writeFile('dist/probe.html','<!doctype html><title>Local Debian experiment</title>');
const root=resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.json':'application/json'};
let ranges=0;
const server=createServer(async(req,res)=>{
  try{
    const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}
    const info=await stat(path);
    if(!info.isFile()){res.writeHead(404).end();return;}
    let start=0,end=info.size-1,status=200;
    const headers={'Content-Type':types[extname(path)]||'application/octet-stream','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'same-origin','Accept-Ranges':'bytes','Cache-Control':'no-store'};
    if(req.headers.range){
      const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      if(!match||Number(match[1])>=info.size){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return;}
      start=Number(match[1]);end=match[2]?Math.min(end,Number(match[2])):end;
      if(end<start){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return;}
      status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+info.size;
      if(path.endsWith('/probe-debian.erofs'))ranges++;
    }
    headers['Content-Length']=Math.max(0,end-start+1);
    res.writeHead(status,headers);
    if(req.method==='HEAD'||!info.size)res.end();
    else createReadStream(path,{start,end}).on('error',()=>res.destroy()).pipe(res);
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const profile=await mkdtemp(resolve(tmpdir(),'mightora-debian-probe-'));
let context;
const external=[];
try{
  context=await chromium.launchPersistentContext(profile,{headless:true});
  context.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))external.push(r.url());});
  const page=await context.newPage();
  page.on('console',m=>console.log('Browser:',m.text()));
  page.on('pageerror',e=>console.error('Browser error:',e.message));
  await page.goto(origin+'/probe.html');
  assert.equal(await page.evaluate(()=>crossOriginIsolated),true);
  const boot=()=>page.evaluate(async()=>{
    const {createKernel}=await import('/runtime/web.mjs');
    window.machine=await createKernel({worker:true,cpus:2,memoryMiB:512,distro:'/probe-debian.erofs',disks:[{kind:'data',template:'bundled',backend:'opfs'}]});
    window.machine.onOutput(()=>{});
    return window.machine.exec('cat',['/etc/os-release']);
  });
  const run=(file,args,options={})=>page.evaluate(async({file,args,options})=>window.machine.exec(file,args,options),{file,args,options});
  const stop=()=>page.evaluate(async()=>{const vm=window.machine;await vm.sync();await vm.stop();});
  const os=await boot();
  assert.equal(os.exitCode,0);assert.match(os.stdout,/ID=debian/);console.log(os.stdout);
  const arch=await run('dpkg',['--print-architecture']);assert.equal(arch.exitCode,0);assert.equal(arch.stdout.trim(),'arm64');
  const apt=await run('apt-get',['--version']);assert.equal(apt.exitCode,0);console.log(apt.stdout.split('\n')[0]);
  const tools=await run('sh',['-c','for x in bash vi nano python3 node git sqlite3 gcc; do printf "%s: " "$x"; command -v "$x" || true; done']);
  console.log('Tool discovery (path presence only, not proof of installed runtime):\n'+tools.stdout);
  const saved=await run('sh',['-c','mkdir -p /data/workspace && printf "%s" debian-persistent > /data/workspace/probe.txt && sync'],{user:'root'});
  assert.equal(saved.exitCode,0,saved.stderr);
  await stop();
  await page.reload();
  assert.match((await boot()).stdout,/ID=debian/);
  const restored=await run('cat',['/data/workspace/probe.txt']);assert.equal(restored.exitCode,0);assert.equal(restored.stdout,'debian-persistent');
  await stop();
  assert.ok(ranges>0,'image loaded through range requests');
  assert.deepEqual(external,[],'No external browser HTTP requests observed');
  console.log('PASS Debian ARM64, apt, actual browser boot, persistent data disk, same-origin ranges, guest network not configured');
}finally{
  await context?.close();
  await rm(profile,{recursive:true,force:true});
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
}
