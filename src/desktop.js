import {verifyBundle,installDesktopPackages,MAX_PACKAGE_BYTES,MAX_PACKAGES} from './desktop-packages.js';

const PORT=5900;
const WAIT=ms=>new Promise(r=>setTimeout(r,ms));
const HOME='/data/workspace';
const ENV={DISPLAY:':1',HOME,XDG_RUNTIME_DIR:'/tmp/mightora-desktop-user'};
const REQUIRED=['Xvfb','xfce4-session','x11vnc','xdpyinfo','xwininfo','codium'];
const checked=async(vm,file,args,options={})=>{
  const r=await vm.exec(file,args,options);
  if(r.exitCode!==0)throw Error(file+': '+(r.stderr||'exit '+r.exitCode).slice(-1800));
  return r.stdout;
};
export async function desktopInstalled(vm){
  const r=await vm.exec('sh',['-c','for tool in "$@"; do command -v "$tool" >/dev/null || exit 1; done','sh',...REQUIRED]);
  return r.exitCode===0;
}
export function localChannel(sock){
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
      chain=chain.then(()=>{if(!closed)return writer.write(bytes);}).then(()=>{queued-=bytes.length;}).catch(e=>{channel.onerror?.(e);channel.close();});
    },
    close(){if(closed)return;closed=true;channel.readyState='closed';reader.cancel().catch(()=>{});writer.abort().catch(()=>{});sock.close?.();channel.onclose?.({code:1000,reason:'Local stream closed',wasClean:true});},
    start(){
      setTimeout(async()=>{
        if(closed)return;
        channel.readyState='open';channel.onopen?.();
        try{while(!closed){const {done,value}=await reader.read();if(done)break;if(!closed)channel.onmessage?.({data:value.slice().buffer});}}
        catch(e){if(!closed)channel.onerror?.(e);}
        finally{channel.close();}
      },0);
    }
  };
  return channel;
}
export function createDesktop(target,report){
  let vm=null,rfb=null,channel=null,generation=0,connected=false;
  const processes=[];
  function assertCurrent(current){if(current!==generation||!vm)throw Error('Desktop startup cancelled');}
  async function launch(file,args,options,current){
    assertCurrent(current);
    const p=await vm.spawn(file,args,{...options,pty:false});
    assertCurrent(current);processes.push(p);
    for(const stream of [p.stdout,p.stderr])stream?.pipeTo(new WritableStream({write:b=>console.debug('Desktop '+file+': '+new TextDecoder().decode(b).slice(0,1000))})).catch(()=>{});
    return p;
  }
  async function waitFor(file,args,match,current){
    let result;
    for(let i=0;i<90;i++){assertCurrent(current);result=await vm.exec(file,args,{env:ENV});if(result.exitCode===0&&match.test(result.stdout))return;await WAIT(1000);}
    throw Error('Desktop readiness check failed: '+file+' '+(result?.stderr||'').slice(-500));
  }
  return {
    get connected(){return connected;},
    async start(machine){
      vm=machine;const current=++generation;
      if(!await desktopInstalled(vm))throw Error('Desktop applications not installed');
      report('Starting graphical Linux session…');
      await checked(vm,'sh',['-c','set -eu; test ! -L /tmp/mightora-desktop-user; mkdir -p /tmp/mightora-desktop-user; chown user:user /tmp/mightora-desktop-user; chmod 700 /tmp/mightora-desktop-user'],{user:'root'});
      await launch('Xvfb',[':1','-screen','0','1024x768x24','-nolisten','tcp','-ac'],{user:'root'},current);
      await waitFor('xdpyinfo',[],/dimensions:\s+1024x768/,current);
      await launch('dbus-run-session',['--','xfce4-session'],{env:ENV},current);
      await waitFor('xwininfo',['-root','-tree'],/xfce4-panel|xfdesktop/i,current);
      await launch('x11vnc',['-localhost','-rfbport',String(PORT),'-nopw','-forever','-shared','-display',':1'],{env:ENV},current);
      let socket,last;
      for(let i=0;i<90;i++){assertCurrent(current);try{socket=await vm.connect(PORT);break;}catch(e){last=e;await WAIT(500);}}
      if(!socket)throw last||Error('Desktop transport unavailable');
      assertCurrent(current);
      try{
        const {default:RFB}=await import('/vendor/novnc/core/rfb.js');
        assertCurrent(current);channel=localChannel(socket);
        target.replaceChildren();target.hidden=false;
        rfb=new RFB(target,channel,{shared:true});
        rfb.scaleViewport=true;rfb.resizeSession=false;
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('Desktop connection timed out')),60000);
          rfb.addEventListener('connect',()=>{clearTimeout(timer);connected=true;resolve();},{once:true});
          rfb.addEventListener('disconnect',()=>{clearTimeout(timer);connected=false;if(current===generation)report('Desktop disconnected. Shut down and reopen Linux to reconnect.');reject(Error('Desktop disconnected'));});
          channel.start();
        });
        assertCurrent(current);report('Desktop ready. All applications run inside local Linux.');
      }catch(e){socket.close?.();throw e;}
    },
    async launchIDE(){
      if(!connected||!vm)throw Error('Launch the desktop first');
      await launch('codium',['--disable-gpu','--skip-welcome','--skip-release-notes',HOME],{env:ENV},generation);
      report('Opening VSCodium in Linux…');
    },
    detach(){
      generation++;connected=false;try{rfb?.disconnect();}catch{}try{channel?.close();}catch{}
      rfb=null;channel=null;vm=null;processes.length=0;target.replaceChildren();target.hidden=true;
    }
  };
}
// Automatically provision only when a reviewed package manifest is available.
// No proxy; package URLs are restricted to the release's explicit allowlist.
export async function provisionDesktop(vm,report,manifestUrl='/desktop-bundle.json',localBundle=null){
  if(await desktopInstalled(vm))return;
  if(localBundle){
    const tree=await verifyBundle(localBundle.manifest,localBundle.files,(done,total)=>report('Verifying local desktop packages '+done+'/'+total+'…'));
    report('Installing Xfce and VSCodium inside Linux…');
    await installDesktopPackages(vm,tree);
    if(!await desktopInstalled(vm))throw Error('Desktop installation incomplete');
    return;
  }
  const response=await fetch(manifestUrl,{cache:'no-store'});
  if(!response.ok)throw Error('Automatic desktop package source is not available in this release.');
  const manifest=await response.json();
  if(manifest?.schema!==1||manifest.profile!=='debian-desktop'||manifest.architecture!=='arm64'||!Array.isArray(manifest.packages)||manifest.packages.length<1||manifest.packages.length>MAX_PACKAGES)throw Error('Invalid desktop package manifest');
  let total=0;const names=new Set();
  for(const p of manifest.packages){
    if(typeof p?.name!=='string'||!/^[A-Za-z0-9][A-Za-z0-9.+_%:~-]*\.deb$/.test(p.name)||p.name.length>180||names.has(p.name)||!Number.isSafeInteger(p.bytes)||p.bytes<1||!/^[a-f0-9]{64}$/.test(p.sha256||''))throw Error('Invalid desktop package entry');
    names.add(p.name);total+=p.bytes;if(total>MAX_PACKAGE_BYTES)throw Error('Desktop packages exceed size limit');
    const url=new URL(p.url,location.origin);
    if(url.origin!==location.origin||url.pathname!=='/desktop-packages/'+encodeURIComponent(p.name)||url.search||url.hash)throw Error('Unapproved desktop package source');
  }
  const files=[];let done=0;
  // Sequential download bounds active transfer memory; verified bytes are held only for installation.
  for(const p of manifest.packages){
    report('Preparing desktop applications '+done+'/'+manifest.packages.length+'…');
    const res=await fetch(p.url,{credentials:'omit',signal:AbortSignal.timeout(180000)});
    if(!res.ok)throw Error('Package download failed: '+p.name);
    const blob=await res.blob();if(blob.size!==p.bytes)throw Error('Package size mismatch: '+p.name);
    files.push(new File([blob],p.name));done++;
  }
  const tree=await verifyBundle(manifest,files,(done,total)=>report('Verifying desktop applications '+done+'/'+total+'…'));
  files.length=0;
  report('Installing Xfce and VSCodium inside Linux…');
  await installDesktopPackages(vm,tree);
  if(!await desktopInstalled(vm))throw Error('Desktop installation incomplete');
}
