import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {cp,stat,writeFile,mkdtemp,rm,readdir} from 'node:fs/promises';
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
await cp('probe-bundle/packages','dist/probe-packages',{recursive:true});
const packages=(await readdir('probe-bundle/packages')).filter(p=>p.endsWith('.deb')).sort();
assert.ok(packages.length>10,'Desktop package bundle missing');
console.log('Offline ARM64 package count:',packages.length);
await writeFile('dist/probe.html','<!doctype html><title>Local Debian experiment</title><div id="desktop" style="width:1024px;height:768px"></div>');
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
  context=await chromium.launchPersistentContext(profile,{headless:true,viewport:{width:1100,height:850}});
  context.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))external.push(r.url());});
  const page=await context.newPage();
  page.on('console',m=>console.log('Browser:',m.text()));
  page.on('pageerror',e=>console.error('Browser error:',e.message));
  await page.goto(origin+'/probe.html');
  assert.equal(await page.evaluate(()=>crossOriginIsolated),true);
  const boot=()=>page.evaluate(async()=>{
    const {createKernel}=await import('/runtime/web.mjs');
    window.machine=await createKernel({worker:true,cpus:2,memoryMiB:2048,distro:'/probe-debian.erofs',disks:[{kind:'data',template:'bundled',backend:'opfs',name:'desktop-spike',size:8*1024*1024*1024}]});
    window.machine.onOutput(()=>{});
    return window.machine.exec('cat',['/etc/os-release']);
  });
  const run=(file,args,options={})=>page.evaluate(async({file,args,options})=>window.machine.exec(file,args,options),{file,args,options});
  const stop=()=>page.evaluate(async()=>{const vm=window.machine;await vm.sync();await vm.stop();});
  const os=await boot();
  assert.equal(os.exitCode,0);assert.match(os.stdout,/ID=debian/);console.log(os.stdout);
  const arch=await run('dpkg',['--print-architecture']);assert.equal(arch.exitCode,0);assert.equal(arch.stdout.trim(),'arm64');
  const apt=await run('apt-get',['--version']);assert.equal(apt.exitCode,0);console.log(apt.stdout.split('\n')[0]);
  const setup=await run('sh',['-c','mkdir -p /data/workspace /mnt/desktop-bundle /tmp/runtime-user && chown user:user /data/workspace /tmp/runtime-user && chmod 700 /tmp/runtime-user'],{user:'root'});
  assert.equal(setup.exitCode,0,setup.stderr);
  // Fetch signed/verified packages over the ephemeral same-origin test server,
  // never through guest internet. Mount read-only in the guest.
  await page.evaluate(async names=>{
    const tree={};
    for(const name of names){
      const response=await fetch('/probe-packages/'+encodeURIComponent(name));
      if(!response.ok)throw Error('Missing package '+name);
      tree[name]=new Uint8Array(await response.arrayBuffer());
    }
    window.packageMount=await window.machine.mount('/mnt/desktop-bundle',tree,{readOnly:true});
  },packages);
  console.log('Package bundle mounted in Debian');
  const install=await run('apt-get',['-y','-o','Dir::Etc::sourcelist=/dev/null','-o','Dir::Etc::sourceparts=-','--no-install-recommends','install',...packages.map(n=>'/mnt/desktop-bundle/'+n)],{user:'root',env:{DEBIAN_FRONTEND:'noninteractive'}});
  console.log('APT output:',install.stdout.slice(-12000),install.stderr.slice(-12000));
  assert.equal(install.exitCode,0,'offline desktop package installation');
  const version=await run('codium',['--version']);console.log('Native IDE version:',version.stdout,version.stderr);
  assert.equal(version.exitCode,0,'native IDE command must work');
  assert.match(version.stdout,/1\.126\.04524|1\.126\.0/);
  await page.evaluate(async()=>{
    window.processes=[];
    window.launch=async(file,args,options={})=>{
      const p=await window.machine.spawn(file,args,{...options,pty:false});
      p.stdout.pipeTo(new WritableStream({write:bytes=>console.log(file+': '+new TextDecoder().decode(bytes).slice(0,1000))})).catch(()=>{});
      p.stderr.pipeTo(new WritableStream({write:bytes=>console.log(file+' stderr: '+new TextDecoder().decode(bytes).slice(0,1000))})).catch(()=>{});
      window.processes.push(p);return true;
    };
    await window.launch('Xvfb',[':1','-screen','0','1024x768x24','-nolisten','tcp','-ac'],{user:'root'});
  });
  async function waitFor(file,args,options,match,attempts=30){
    let result;
    for(let i=0;i<attempts;i++){
      result=await run(file,args,options);
      if(result.exitCode===0&&match.test(result.stdout))return result.stdout;
      await new Promise(resolve=>setTimeout(resolve,1000));
    }
    throw Error('Guest check failed: '+file+' '+JSON.stringify(result));
  }
  const env={DISPLAY:':1',HOME:'/data/workspace',XDG_RUNTIME_DIR:'/tmp/runtime-user'};
  await waitFor('xdpyinfo',[],{env},/dimensions:\s+1024x768/);
  await page.evaluate(async env=>{
    await window.launch('dbus-run-session',['--','xfce4-session'],{env});
  },env);
  const windows=await waitFor('xwininfo',['-root','-tree'],{env},/xfce4-panel|xfdesktop/i,45);
  console.log('Xfce windows:',windows.slice(-4000));
  await page.evaluate(async env=>{
    await window.launch('x11vnc',['-localhost','-rfbport','5900','-nopw','-forever','-shared','-display',':1'],{env});
  },env);
  // noVNC attaches directly to the guest-only byte stream, not a WebSocket.
  await page.evaluate(async()=>{
    const {default:RFB}=await import('/probe-novnc/core/rfb.js');
    let sock,last;
    for(let i=0;i<60;i++){try{sock=await window.machine.connect(5900);break;}catch(e){last=e;await new Promise(r=>setTimeout(r,500));}}
    if(!sock)throw last;
    const reader=sock.readable.getReader(),writer=sock.writable.getWriter();
    let queued=0,closed=false,chain=Promise.resolve();
    const channel={
      readyState:'connecting',binaryType:'arraybuffer',protocol:'',
      onmessage:null,onopen:null,onclose:null,onerror:null,
      send(data){
        if(closed)return;
        const bytes=new Uint8Array(data).slice();
        queued+=bytes.length;
        if(queued>4*1024*1024){channel.close();return;}
        chain=chain.then(()=>writer.write(bytes)).then(()=>{queued-=bytes.length;}).catch(e=>{channel.onerror?.(e);channel.close();});
      },
      close(){if(closed)return;closed=true;channel.readyState='closed';reader.cancel().catch(()=>{});writer.abort().catch(()=>{});sock.close?.();channel.onclose?.({code:1000,reason:'Local stream closed',wasClean:true});}
    };
    window.rfb=new RFB(document.querySelector('#desktop'),channel,{shared:true});
    window.rfb.scaleViewport=true;window.rfb.resizeSession=false;
    window.desktopConnected=false;
    window.rfb.addEventListener('connect',()=>{window.desktopConnected=true;});
    window.rfb.addEventListener('disconnect',e=>{console.log('RFB disconnect',JSON.stringify(e.detail));window.desktopConnected=false;});
    setTimeout(async()=>{
      if(closed)return;
      channel.readyState='open';channel.onopen?.();
      try{while(!closed){const {done,value}=await reader.read();if(done)break;channel.onmessage?.({data:value.slice().buffer});}}
      catch(e){channel.onerror?.(e);}
      finally{channel.close();}
    },0);
  });
  await page.waitForFunction(()=>window.desktopConnected,{},{timeout:60000});
  const canvas=page.locator('#desktop canvas');
  await canvas.waitFor({state:'visible'});
  await page.waitForFunction(()=>{
    const c=document.querySelector('#desktop canvas');
    if(!c||c.width!==1024||c.height!==768)return false;
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const colors=new Set();for(let i=0;i<d.length;i+=128){colors.add(d[i]+','+d[i+1]+','+d[i+2]);if(colors.size>20)return true;}
    return false;
  },{},{timeout:60000});
  console.log('PASS Xfce desktop pixels rendered by noVNC through guest-only byte stream');
  await page.evaluate(async env=>{
    await window.launch('codium',['--disable-gpu','--skip-welcome','--skip-release-notes','/data/workspace'],{env});
  },env);
  const ide=await waitFor('xwininfo',['-root','-tree'],{env},/VSCodium|Visual Studio Code|Code - OSS/i,60);
  console.log('Native IDE window:',ide.split('\n').filter(l=>/VSCodium|Visual Studio Code|Code - OSS/i.test(l)).join('\n'));
  await page.evaluate(async env=>{
    await window.launch('xterm',['-geometry','80x24+80+80','-title','Mightora input acceptance','-e','sh'],{env});
  },env);
  const xid=(await waitFor('xdotool',['search','--onlyvisible','--name','Mightora input acceptance'],{env},/\d+/)).trim().split('\n')[0];
  const activate=await run('xdotool',['windowactivate','--sync',xid],{env});assert.equal(activate.exitCode,0,activate.stderr);
  await canvas.click({position:{x:200,y:180}});
  await page.keyboard.type('echo rfb-input-ok > /data/workspace/rfb-proof.txt',{delay:25});
  await page.keyboard.press('Enter');
  const proof=await waitFor('cat',['/data/workspace/rfb-proof.txt'],{},/rfb-input-ok/,15);
  assert.equal(proof.trim(),'rfb-input-ok');
  console.log('PASS actual browser keyboard and pointer input reached native X terminal');
  await page.evaluate(()=>window.rfb.disconnect());
  await stop();
  await page.reload();
  assert.match((await boot()).stdout,/ID=debian/);
  const persisted=await run('codium',['--version']);assert.equal(persisted.exitCode,0);assert.match(persisted.stdout,/1\.126\.04524/);
  assert.equal((await run('cat',['/data/workspace/rfb-proof.txt'])).stdout.trim(),'rfb-input-ok');
  console.log('PASS installed native IDE and desktop-generated file persist after Linux restart');
  assert.ok(ranges>0);
  assert.deepEqual(external,[],'No external browser HTTP requests observed');
  console.log('PASS native VSCodium graphical window in Debian Xfce and isolated guest-only desktop transport');
  await stop();
}finally{
  await context?.close();
  await rm(profile,{recursive:true,force:true});
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
}
