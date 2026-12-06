import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, sep, extname } from 'node:path';
import { chromium } from 'playwright';
import {fetchDistro} from 'unkernel/node';

const root = resolve('dist');
const types = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.wasm':'application/wasm', '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2', '.ttf':'font/ttf' };
let failAsset=false, requestCount=0;
const server = createServer(async (req,res) => {
  requestCount++;
  if(failAsset&&new URL(req.url,'http://localhost').pathname==='/icon.svg'){res.writeHead(503).end();return;}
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
let context,page;
const profile=await mkdtemp(resolve(tmpdir(),'mightora-browser-'));
const diagnostics=[];
const external=[];
try {
  context=await chromium.launchPersistentContext(profile,{headless:true});
  console.log('Chromium '+(await context.pages()[0].evaluate(()=>navigator.userAgent)));
  context.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))external.push(r.url());});
  page=await context.newPage();
  page.on('pageerror',e=>diagnostics.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')diagnostics.push(m.text());});
  page.on('requestfailed',r=>diagnostics.push(r.url()+': '+r.failure()?.errorText));
  await page.goto(origin,{waitUntil:'load',timeout:60000});
  assert.equal(await page.evaluate(()=>crossOriginIsolated),true,'COOP/COEP isolation');
  const support=await page.evaluate(async()=> (await import('/runtime/web.mjs')).checkSupport());
  assert.equal(support.ok,true,JSON.stringify(support));
  assert.equal(await page.locator('#legacy').getAttribute('open'),null,'legacy projects collapsed by default');
  assert.ok(await page.locator('#workspace').evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector('#legacy'))&Node.DOCUMENT_POSITION_FOLLOWING)));
  assert.equal(await page.locator('#advanced-workspaces').getAttribute('open'),null);
  assert.equal(await page.locator('#workspace').isVisible(),false);
  assert.equal(await page.locator('#desktop').isVisible(),false);
  await page.locator('[data-workspace=image-mightora-web]').click();
  assert.match(await page.locator('#setup-message').textContent(),/Public downloads are not available/);
  await page.locator('#setup-cancel').click();
  await page.locator('#advanced-workspaces > summary').click();
  await page.locator('#legacy > summary').click();
  await page.locator('#monaco-host').waitFor({state:'visible',timeout:60000});
  await page.locator('#terminal .xterm').waitFor({state:'attached'});
  let firstBoot=true;
  const boot=async()=>{
    if(firstBoot&&await page.locator('#environment').inputValue()==='essential')await page.locator('[data-workspace=essential]').click();else await page.locator('#boot').click();
    firstBoot=false;
    await page.waitForFunction(()=>/Linux running locally|Boot failed:|Linux exited:/.test(document.querySelector('#status').textContent),{},{timeout:120000});
    assert.equal(await page.locator('#status').textContent(),'Linux running locally');
  };
  const exec=(file,args,options={})=>page.evaluate(async({file,args,options})=>(await import('/app.js')).getMachine().exec(file,args,options),{file,args,options});
  const stop=async()=>{
    await page.locator('#stop').click();
    await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Linux exited:'),{},{timeout:60000});
    assert.equal(await page.locator('#boot').isEnabled(),true);
  };
  if(process.argv.includes('--upstream-images')){
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    assert.equal(await page.locator('#launch-desktop').isVisible(),false,'public launcher must remain gated without packages');
    for(const id of ['alpine','debian']){
      await page.locator('#environment').selectOption(id);
      assert.match(await page.locator('#environment-status').textContent(),/Checking|Linux|Debian/);
      await boot();
      assert.match((await exec('cat',['/etc/os-release'])).stdout,new RegExp('ID='+id));
      assert.equal((await exec('sh',['-c','printf "%s" "$1" > /data/workspace/automatic-image.txt','sh',id])).exitCode,0);
      assert.equal(await page.locator('#linux-display').isVisible(),false,'inactive graphics should not show a blank canvas');
      await stop();
    }
    assert.ok(external.some(u=>u.endsWith('/alpine.erofs'))&&external.some(u=>u.endsWith('/debian.erofs')),'actual upstream requests');
    const downloads=external.length;
    await page.locator('#offline').click();
    await page.waitForFunction(()=>/Offline assets cached|Offline preparation failed/.test(document.querySelector('#status').textContent),{},{timeout:240000});
    assert.match(await page.locator('#status').textContent(),/^Offline assets cached/);
    await context.close();
    await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
    const beforeColdBoot=requestCount;
    context=await chromium.launchPersistentContext(profile,{headless:true,offline:true});
    context.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))external.push(r.url());});
    page=await context.newPage();await page.goto(origin,{waitUntil:'load',timeout:60000});await page.locator('#advanced-workspaces > summary').click();
    for(const id of ['alpine','debian']){
      await page.locator('#environment').selectOption(id);await boot();
      assert.equal((await exec('cat',['/data/workspace/automatic-image.txt'])).stdout,id);await stop();
    }
    assert.equal(external.length,downloads,'no further upstream requests after cold restart');
    assert.equal(requestCount,beforeColdBoot);
    console.log('PASS real automatic first-launch downloads of Alpine and Debian and cold offline restart without manual import');
  }else if(process.argv.includes('--preconfigured-image')){
    const config=JSON.parse(await readFile('images/profiles.json','utf8'));
    const id=process.env.MIGHTORA_IMAGE_PROFILE,profileSpec=config.profiles[id];
    assert.ok(profileSpec);
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await page.locator('#preconfigured-setup > summary').click();
    await page.locator('#preconfigured-file').setInputFiles(process.env.MIGHTORA_IMAGE_BUNDLE);
    await page.waitForFunction(()=>/Image verified and stored|Import failed/.test(document.querySelector('#preconfigured-status').textContent),{},{timeout:180000});
    assert.match(await page.locator('#preconfigured-status').textContent(),/^Image verified and stored/);
    assert.equal(await page.locator('#environment').inputValue(),'image-'+id);
    const launch=async()=>{
      await page.locator('#boot').click();
      await page.waitForFunction(()=>/Linux running locally|Boot failed:/.test(document.querySelector('#status').textContent),{},{timeout:240000});
      assert.equal(await page.locator('#status').textContent(),'Linux running locally');
      await page.locator('#xfce-display canvas').waitFor({state:'visible'});
    };
    await launch();
    assert.equal((await exec('uname',['-m'])).stdout.trim(),'aarch64');
    assert.match((await exec('cat',['/usr/share/mightora-image/recipe'])).stdout,new RegExp('^'+id+'-'));
    for(const [command,...args] of profileSpec.checks){
      const r=await exec(command,args);
      assert.equal(r.exitCode,0,command+': '+r.stderr);
      console.log(command+' '+(r.stdout||r.stderr).slice(0,250));
    }
    if(id==='mightora-web'){
      assert.equal((await exec('/usr/bin/node',['-e','console.log(6*7)'])).stdout.trim(),'42');
      assert.equal((await exec('python3',['-c','print(6*7)'])).stdout.trim(),'42');
      assert.equal((await exec('sqlite3',[':memory:','select 6*7;'])).stdout.trim(),'42');
    }
    if(id==='microsoft-development'){
      const r=await exec('sh',['-c','set -eu; export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1; mkdir -p /tmp/mw-dotnet-empty /tmp/mw-dotnet; cd /tmp/mw-dotnet; /usr/bin/dotnet new console --no-restore; /usr/bin/dotnet restore --source /tmp/mw-dotnet-empty; /usr/bin/dotnet run --no-restore']);
      assert.equal(r.exitCode,0,r.stderr);assert.match(r.stdout,/Hello, World!/);
    }
    if(id==='infrastructure'){
      const r=await exec('ansible',['localhost','-i','localhost,','-c','local','-m','ping']);
      assert.equal(r.exitCode,0,r.stderr);assert.match(r.stdout,/pong/);
    }
    await page.locator('#launch-ide').click();
    let ide;
    for(let i=0;i<90;i++){
      ide=await exec('xwininfo',['-root','-tree'],{env:{DISPLAY:':1'}});
      if(/VSCodium|Visual Studio Code|Code - OSS/i.test(ide.stdout))break;
      await new Promise(r=>setTimeout(r,1000));
    }
    assert.match(ide.stdout,/VSCodium|Visual Studio Code|Code - OSS/i);
    await exec('sh',['-c','printf "%s" "$1" > /data/workspace/preconfigured-proof.txt','sh',id]);
    await stop();
    await page.locator('#offline').click();
    await page.waitForFunction(()=>/Offline assets cached|Offline preparation failed/.test(document.querySelector('#status').textContent),{},{timeout:240000});
    assert.match(await page.locator('#status').textContent(),/^Offline assets cached/);
    await context.close();
    await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
    const beforeColdBoot=requestCount;
    context=await chromium.launchPersistentContext(profile,{headless:true,offline:true});
    context.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))external.push(r.url());});
    await context.setOffline(true);page=await context.newPage();
    await page.goto(origin,{waitUntil:'load',timeout:60000});await page.locator('#advanced-workspaces > summary').click();
    await page.locator('#environment').selectOption('image-'+id);
    await launch();
    assert.equal((await exec('cat',['/data/workspace/preconfigured-proof.txt'])).stdout,id);
    assert.equal((await exec('codium',['--version'])).exitCode,0);
    await stop();
    assert.equal(requestCount,beforeColdBoot);
    assert.deepEqual(external,[]);
    console.log('PASS genuine preconfigured image '+id+', tools, native IDE, persistent disk and disconnected restart');
  }else if(process.argv.includes('--desktop')||process.argv.includes('--local-desktop')){
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    if(process.argv.includes('--local-desktop')){
      assert.equal(await page.locator('#launch-desktop').isVisible(),false);
      await page.locator('#local-desktop-setup > summary').click();
      await page.locator('#desktop-bundle-file').setInputFiles(process.env.MIGHTORA_LOCAL_BUNDLE);
      await page.waitForFunction(()=>document.querySelector('#desktop-import-status').textContent.includes('Bundle selected.'),{},{timeout:30000});
    }
    await page.locator('#launch-desktop').waitFor({state:'visible',timeout:30000});
    // Use actual verified upstream bytes, intercepted only for this isolated CI
    // test; upstream CORS was separately verified in Chromium.
    const image=await fetchDistro('debian');
    await page.route('https://mirror.unkernel.dev/github/pithings/unkernel/releases/download/v0.3.0-261202-b033dc7/debian.erofs',route=>route.fulfill({path:image,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/octet-stream'}}));
    await page.locator('#launch-desktop').click();
    await page.waitForFunction(()=>/Linux running locally|Boot failed:/.test(document.querySelector('#status').textContent),{},{timeout:900000});
    assert.equal(await page.locator('#status').textContent(),'Linux running locally');
    const canvas=page.locator('#xfce-display canvas');
    await canvas.waitFor({state:'visible'});
    await page.waitForFunction(()=>{
      const c=document.querySelector('#xfce-display canvas');if(!c||c.width!==1024||c.height!==768)return false;
      const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();
      for(let i=0;i<d.length;i+=128){colors.add(d[i]+','+d[i+1]+','+d[i+2]);if(colors.size>20)return true;}return false;
    },{},{timeout:60000});
    await page.locator('#launch-ide').click();
    let ide;
    for(let i=0;i<90;i++){
      ide=await exec('xwininfo',['-root','-tree'],{env:{DISPLAY:':1'}});
      if(/VSCodium|Visual Studio Code|Code - OSS/i.test(ide.stdout))break;
      await new Promise(r=>setTimeout(r,1000));
    }
    assert.match(ide.stdout,/VSCodium|Visual Studio Code|Code - OSS/i);
    console.log('PASS actual Workspace launch button provisions Xfce and opens native IDE window');
    await exec('sh',['-c','printf "%s" desktop-persist > /data/workspace/desktop-proof.txt']);
    await page.locator('#desktop-stop').click();
    await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Linux exited:'),{},{timeout:60000});
    await page.locator('#offline').click();
    await page.waitForFunction(()=>/Offline assets cached|Offline preparation failed/.test(document.querySelector('#status').textContent),{},{timeout:240000});
    assert.match(await page.locator('#status').textContent(),/^Offline assets cached/);
    await context.close();
    await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
    const beforeColdBoot=requestCount;
    context=await chromium.launchPersistentContext(profile,{headless:true,offline:true});
    context.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))external.push(r.url());});
    await context.setOffline(true);page=await context.newPage();
    await page.goto(origin,{waitUntil:'load',timeout:60000});await page.locator('#advanced-workspaces > summary').click();
    await page.locator('#launch-desktop').waitFor({state:'visible',timeout:30000});
    await page.locator('#launch-desktop').click();
    await page.waitForFunction(()=>/Linux running locally|Boot failed:/.test(document.querySelector('#status').textContent),{},{timeout:180000});
    assert.equal(await page.locator('#status').textContent(),'Linux running locally');
    assert.equal((await exec('cat',['/data/workspace/desktop-proof.txt'])).stdout,'desktop-persist');
    assert.match((await exec('codium',['--version'])).stdout,/1\.126\.04524/);
    await page.locator('#launch-ide').click();
    await page.locator('#xfce-display canvas').waitFor({state:'visible'});
    for(let i=0;i<90;i++){
      ide=await exec('xwininfo',['-root','-tree'],{env:{DISPLAY:':1'}});
      if(/VSCodium|Visual Studio Code|Code - OSS/i.test(ide.stdout))break;
      await new Promise(r=>setTimeout(r,1000));
    }
    assert.match(ide.stdout,/VSCodium|Visual Studio Code|Code - OSS/i);
    await page.locator('#desktop-stop').click();
    await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Linux exited:'),{},{timeout:60000});
    assert.equal(requestCount,beforeColdBoot);
    assert.deepEqual(external.filter(u=>u!=='https://mirror.unkernel.dev/github/pithings/unkernel/releases/download/v0.3.0-261202-b033dc7/debian.erofs'),[]);
    console.log('PASS full desktop and native IDE relaunch offline after browser cold restart');
    process.exitCode=0;
  }else{
  await boot();
  assert.equal(await page.locator('#environment').isDisabled(),true);
  const uname=await exec('uname',['-s']);
  assert.equal(uname.exitCode,0); assert.equal(uname.stdout.trim(),'Linux');
  const script=await exec('sh',['-s'],{input:'printf "MIGHTORA_STDOUT\\n"; printf "MIGHTORA_STDERR\\n" >&2; exit 7\n'});
  assert.equal(script.exitCode,7);
  assert.match(script.stdout,/MIGHTORA_STDOUT/); assert.match(script.stderr,/MIGHTORA_STDERR/);
  console.log('PASS actual Linux uname, stdin, stdout, stderr, exit status');
  await page.locator('#input').fill('printf "MIGHTORA_HOME:%s:%s\\n" "$PWD" "$HOME"');
  await page.locator('#send').click();
  await page.waitForFunction(()=>document.querySelector('#terminal .xterm-rows')?.textContent.includes('MIGHTORA_HOME:/data/workspace:/data/workspace'),{},{timeout:30000});
  const fsAction=async(id,message)=>{
    await page.locator(id).click();
    await page.waitForFunction(msg=>document.querySelector('#linux-file-status').textContent.includes(msg),message,{timeout:30000});
  };
  await page.locator('#linux-path').fill('scripts');
  await fsAction('#linux-mkdir','Created folder scripts');
  await page.locator('#linux-path').fill('scripts/notes.txt');
  await fsAction('#linux-new','New file: scripts/notes.txt');
  const originalText='hello from editor — café\\n';
  await page.locator('#linux-text').fill(originalText);
  await fsAction('#linux-save','Saved to Linux: scripts/notes.txt');
  assert.equal((await exec('cat',['/data/workspace/scripts/notes.txt'])).stdout,originalText);
  await exec('sh',['-c','printf "%s" "terminal changed it" > /data/workspace/scripts/notes.txt']);
  await page.locator('#linux-text').fill('stale draft');
  await fsAction('#linux-save','Conflict: file changed in Linux');
  assert.equal((await exec('cat',['/data/workspace/scripts/notes.txt'])).stdout,'terminal changed it');
  page.once('dialog',d=>d.accept());
  await fsAction('#linux-open','Opened scripts/notes.txt');
  assert.equal(await page.locator('#linux-text').inputValue(),'terminal changed it');
  await exec('ln',['-s','/data','/data/workspace/outside']);
  await page.locator('#linux-path').fill('outside/mightora-smoke.txt');
  await fsAction('#linux-open','symbolic link');
  await page.locator('#linux-path').fill('scripts/notes.txt');
  await fsAction('#linux-new','New file: scripts/notes.txt');
  await page.locator('#linux-text').fill('must not replace');
  await fsAction('#linux-save','Conflict: file already exists');
  assert.equal((await exec('cat',['/data/workspace/scripts/notes.txt'])).stdout,'terminal changed it');
  page.once('dialog',d=>d.accept());
  await fsAction('#linux-open','Opened scripts/notes.txt');
  await page.locator('#linux-text').fill('persistent Linux file');
  await fsAction('#linux-save','Saved to Linux: scripts/notes.txt');
  console.log('PASS Linux-first home, guest file panel, Unicode, two-way edits, conflicts and symbolic link refusal');
  await page.locator('#input').fill("printf 'MIGHTORA_%s\\n' 'TERMINAL_OK'");
  await page.locator('#send').click();
  await page.waitForFunction(()=>document.querySelector('#terminal .xterm-rows')?.textContent.includes('MIGHTORA_TERMINAL_OK'),{},{timeout:30000});
  await page.locator('#run-file').click();
  await page.waitForFunction(()=>document.querySelector('#ide-status').textContent==='Exited with code 0',{},{timeout:60000});
  assert.match(await page.locator('#output').textContent(),/Hello from Mightora Workspace/);
  assert.equal((await exec('sh',['-c','printf "%s" "persistent-smoke" > /data/mightora-smoke.txt'])).exitCode,0);
  await stop();
  await page.reload({waitUntil:'load'});
  await page.locator('#my-workspaces [data-workspace=essential]').waitFor({state:'visible'});
  assert.equal(await page.locator('#my-workspaces [data-workspace=essential]').textContent(),'Resume');
  await page.locator('#my-workspaces [data-workspace=essential]').click();
  await page.waitForFunction(()=>/Linux running locally|Boot failed:/.test(document.querySelector('#status').textContent),{},{timeout:120000});
  assert.equal(await page.locator('#status').textContent(),'Linux running locally');
  await page.locator('#advanced-workspaces > summary').click();
  assert.equal((await exec('cat',['/data/mightora-smoke.txt'])).stdout,'persistent-smoke');
  assert.equal((await exec('cat',['/data/workspace/scripts/notes.txt'])).stdout,'persistent Linux file');
  await stop();
  console.log('PASS interactive terminal, project staging, shutdown and OPFS persistence across reload');
  if(process.argv.includes('--environments')){
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    for(const id of ['alpine','debian']){
      const image=await fetchDistro(id);
      await page.locator('#environment').selectOption(id);
      await page.locator('#environment-image').setInputFiles(image);
      await page.waitForFunction(()=>/Verified and stored locally|Import failed:/.test(document.querySelector('#environment-status').textContent),{},{timeout:120000});
      assert.match(await page.locator('#environment-status').textContent(),/Verified and stored locally/);
      await boot();
      assert.equal(await page.evaluate(async()=>(await import('/app.js')).getActiveEnvironment()),id);
      const os=await exec('cat',['/etc/os-release']);
      assert.match(os.stdout,new RegExp('ID='+id));
      assert.notEqual((await exec('cat',['/data/mightora-smoke.txt'])).exitCode,0,'Essential disk is isolated');
      assert.equal((await exec('sh',['-c','printf "%s" "$1" > /data/workspace/environment.txt','sh',id])).exitCode,0);
      assert.equal((await exec('cat',['/data/workspace/environment.txt'])).stdout,id);
      assert.equal((await exec('test',['-e','/dev/fb0'])).exitCode,0,'real framebuffer device');
      await stop();
    }
    for(const id of ['alpine','debian']){
      await page.locator('#environment').selectOption(id);
      await boot();
      assert.equal((await exec('cat',['/data/workspace/environment.txt'])).stdout,id);
      await stop();
    }
    await page.locator('#environment').selectOption('essential');
    await boot();
    assert.equal((await exec('cat',['/data/mightora-smoke.txt'])).stdout,'persistent-smoke');
    assert.notEqual((await exec('cat',['/data/workspace/environment.txt'])).exitCode,0);
    if(process.env.MIGHTORA_DISPLAY_PROBE){
      const binary=(await readFile(process.env.MIGHTORA_DISPLAY_PROBE)).toString('base64');
      const copied=await exec('sh',['-c','base64 -d > /tmp/mightora-display-probe && chmod 700 /tmp/mightora-display-probe'],{input:binary});
      assert.equal(copied.exitCode,0,copied.stderr);
      await page.evaluate(async()=>{
        const vm=(await import('/app.js')).getMachine();
        const process=await vm.spawn('/tmp/mightora-display-probe',[],{pty:false});
        window.displayProbe={process,out:'',err:''};
        process.stdout.pipeTo(new WritableStream({write:b=>window.displayProbe.out+=new TextDecoder().decode(b)})).catch(()=>{});
        process.stderr.pipeTo(new WritableStream({write:b=>window.displayProbe.err+=new TextDecoder().decode(b)})).catch(()=>{});
      });
      const pixel=(r,g,b)=>page.waitForFunction(([r,g,b])=>{
        const canvas=document.querySelector('#linux-display');
        const p=canvas.getContext('2d').getImageData(canvas.width>>1,canvas.height>>1,1,1).data;
        return canvas.dataset.live==='true'&&Math.abs(p[0]-r)<8&&Math.abs(p[1]-g)<8&&Math.abs(p[2]-b)<8;
      },[r,g,b],{timeout:20000});
      await pixel(210,25,35);
      await page.locator('#linux-display').focus();
      await page.keyboard.press('a');
      await pixel(20,200,40);
      await page.locator('#linux-display').click();
      await pixel(20,40,220);
      await page.waitForFunction(()=>window.displayProbe.out.includes('Guest received keyboard and pointer'),{},{timeout:10000});
      console.log('PASS real ARM64 Linux framebuffer rendered to canvas and guest received keyboard/pointer events');
    }
    await stop();
    console.log('PASS verified image imports, actual Alpine and Debian boots, separate persistent disks and framebuffer devices');
  }
  if(process.argv.includes('--offline')){
    await page.locator('#offline').click();
    await page.waitForFunction(()=>/Offline assets cached|Offline preparation failed/.test(document.querySelector('#status').textContent),{},{timeout:240000});
    assert.match(await page.locator('#status').textContent(),/^Offline assets cached/);
    const full=await page.evaluate(async()=>Array.from(new Uint8Array(await (await fetch('/icon.svg')).arrayBuffer()).slice(0,8)));
    const pointer=()=>page.evaluate(async()=>{const c=await caches.open('mightora-workspace-offline-meta-v2');return (await c.match('/__mightora_offline_active_v2__')).json();});
    const original=await pointer();
    failAsset=true;
    await page.locator('#offline').click();
    await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Offline preparation failed:'),{},{timeout:240000});
    assert.match(await page.locator('#status').textContent(),/icon.svg returned 503/);
    assert.deepEqual(await pointer(),original,'failed refresh must not replace active snapshot');
    const keys=await page.evaluate(()=>caches.keys());
    assert.equal(keys.filter(k=>k.startsWith('mightora-workspace-offline-v2-')).length,1,'incomplete staging cache removed');
    failAsset=false;
    console.log('PASS interrupted offline preparation preserves previous snapshot');
    await context.close();
    // Playwright offline emulation can miss service-worker fetches after a browser restart.
    // Actually withdraw the origin, including keep-alive sockets, before cold launch.
    await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
    assert.equal(server.listening,false);
    const beforeColdBoot=requestCount;
    context=await chromium.launchPersistentContext(profile,{headless:true,offline:true});
    context.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))external.push(r.url());});
    await context.setOffline(true);
    page=await context.newPage();
    await page.goto(origin,{waitUntil:'load',timeout:60000});await page.locator('#advanced-workspaces > summary').click();
    const range=await page.evaluate(async()=>{const res=await fetch('/icon.svg',{headers:{Range:'bytes=0-7'}});return {status:res.status,header:res.headers.get('content-range'),bytes:Array.from(new Uint8Array(await res.arrayBuffer()))};});
    assert.equal(range.status,206);assert.match(range.header,/^bytes 0-7\//);assert.deepEqual(range.bytes,full);
    console.log('PASS cached offline byte range');
    await boot();
    assert.equal((await exec('cat',['/data/mightora-smoke.txt'])).stdout,'persistent-smoke');
    assert.equal((await exec('uname',['-s'])).stdout.trim(),'Linux');
    assert.equal((await exec('cat',['/data/workspace/scripts/notes.txt'])).stdout,'persistent Linux file');
    await stop();
    if(process.argv.includes('--environments')){
      for(const id of ['alpine','debian']){
        await page.locator('#environment').selectOption(id);
        await boot();
        assert.equal((await exec('cat',['/data/workspace/environment.txt'])).stdout,id);
        await stop();
      }
      console.log('PASS imported Alpine and Debian boot from local cache after cold disconnected restart');
    }
    assert.equal(requestCount,beforeColdBoot,'no requests reached the local server during disconnected boot');
    console.log('PASS cached disconnected boot and disk persistence after full Chromium process restart');
  }
  assert.deepEqual(external,[],'Unexpected external HTTP requests');
  }
} catch(error) {
  console.error('Browser diagnostics:',diagnostics.slice(-50));
  if(page&&!page.isClosed()) console.error('UI status:',await page.locator('#status').textContent({timeout:2000}).catch(()=>'(unavailable)'),'IDE:',await page.locator('#ide-status').textContent({timeout:2000}).catch(()=>'(unavailable)'));
  throw error;
} finally {
  await context?.close();
  await rm(profile,{recursive:true,force:true});
  if(server.listening)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
}
