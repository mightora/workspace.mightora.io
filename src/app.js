import {initWorkspace} from './linux-files.js';
import {environment,imageAvailable,importImage,bootOptions,ensureImage,isGraphical} from './environments.js';
import {createDisplay} from './display.js';
import {createDesktop,provisionDesktop} from './desktop.js';
import {readDesktopBundle} from './desktop-bundle.js';
import {importLocalImage} from './local-images.js';
import {createWorkspaceHome} from './workspace-home.js';

const $=id=>document.getElementById(id);
let vm,starting=false,stopping=false,importing=false,prompt,term,fit,terminalData,activeEnvironment=null;
const status=t=>$('status').textContent=t;
const envStatus=t=>$('environment-status').textContent=t;
const display=createDisplay($('linux-display'),$('display-status'),$('display-fullscreen'));
const DESKTOP_READY='mightora.desktop.provisioned.v1';
let desktopEnabled=false,localDesktopBundle=null;
let home,openIDEOnLaunch=false;
const desktop=createDesktop($('xfce-display'),message=>{$('display-status').textContent=message;controls(!!vm);});
async function checkDesktopRelease(){
  try{const res=await fetch('/desktop-bundle.json',{cache:'no-store'});const m=res.ok?await res.json():null;desktopEnabled=m?.schema===1&&m?.profile==='debian-desktop'&&Array.isArray(m.packages)&&m.packages.length>0;}catch{}
  if(!desktopEnabled){try{desktopEnabled=localStorage.getItem(DESKTOP_READY)==='true'&&await imageAvailable('desktop');}catch{}}
  if(localDesktopBundle)desktopEnabled=true;
  $('environment').querySelector('[value=desktop]').hidden=!desktopEnabled;
  $('launch-desktop').hidden=!desktopEnabled;
  if(desktopEnabled)$('desktop-description').textContent='Launch Desktop to automatically prepare Xfce and VSCodium. Your desktop, files and applications remain on this device.';
  controls(!!vm);
}
const output=t=>{const el=$('output');el.textContent=(el.textContent+t).slice(-150000);el.scrollTop=el.scrollHeight;};
let lastLinuxState='stopped';
function controls(running){
  $('boot').disabled=running||starting||importing;
  $('stop').disabled=!running||starting||stopping;
  $('input').disabled=!running||starting||stopping;
  $('send').disabled=!running||starting||stopping;
  $('environment').disabled=running||starting||importing;
  $('desktop-import').disabled=running||starting||importing;
  $('preconfigured-import').disabled=running||starting||importing;
  $('launch-desktop').disabled=!desktopEnabled||running||starting||importing;
  $('desktop-stop').disabled=!running||starting||stopping||!isGraphical(activeEnvironment);
  $('desktop-launch-controls').hidden=!running||!isGraphical(activeEnvironment);
  $('stop').hidden=!running;
  const visible=running||starting;
  $('workspace').hidden=!visible;
  $('linux-files').hidden=!running;
  $('desktop').hidden=!visible;
  for(const [nav,section] of [['nav-desktop','desktop'],['nav-terminal','workspace'],['nav-files','linux-files']]) $(nav).hidden=$(section).hidden;
  home?.setBusy(running||starting||stopping||importing);
  $('desktop-fullscreen').hidden=!isGraphical(activeEnvironment);
  $('launch-ide').hidden=!isGraphical(activeEnvironment);
  $('desktop-fullscreen').disabled=!desktop.connected||!$('xfce-display').requestFullscreen;
  $('launch-ide').disabled=!desktop.connected||starting||stopping;
  $('linux-display').hidden=isGraphical(activeEnvironment);
  $('display-fullscreen').hidden=isGraphical(activeEnvironment);
  $('boot').textContent=isGraphical($('environment').value)?'Launch Desktop':'Start Linux';
  $('import-environment').disabled=running||starting||importing||($('environment').value==='essential'||Boolean(environment($('environment').value).localProfile));
  const state=running&&!starting&&!stopping?'running':'stopped';
  if(state!==lastLinuxState){lastLinuxState=state;window.dispatchEvent(new CustomEvent('linux-state',{detail:state}));}
}
async function refreshEnvironment(){
  const id=$('environment').value;
  try{
    const env=environment(id);const available=await imageAvailable(id);
    if($('environment').value!==id||importing)return;
    envStatus(env.label+(available?' · Ready to start':env.localProfile?' · Import a local .mwimage first':' · Downloads automatically on first launch')+' · '+env.memoryMiB+' MiB guest memory · Separate persistent disk');
  }catch(e){envStatus(e.message);}
}
$('environment').onchange=()=>{controls(!!vm);void refreshEnvironment();};
$('import-environment').onclick=()=>$('environment-image').click();
$('environment-image').onchange=async()=>{
  const file=$('environment-image').files[0],id=$('environment').value;
  $('environment-image').value='';
  if(!file||vm||starting||importing)return;
  importing=true;controls(false);envStatus('Verifying and storing the image locally…');
  try{await importImage(file,id);envStatus(environment(id).label+' · Verified and stored locally');}
  catch(e){envStatus('Import failed: '+e.message);}
  finally{importing=false;controls(!!vm);void home?.refresh();}
};
$('preconfigured-import').onclick=()=>$('preconfigured-file').click();
$('preconfigured-file').onchange=async()=>{
  const file=$('preconfigured-file').files[0];$('preconfigured-file').value='';
  if(!file||vm||starting||importing)return;
  importing=true;controls(false);
  const report=message=>{$('preconfigured-status').textContent=message;home?.report(message);};
  try{
    const m=await importLocalImage(file,report);
    $('environment').value='image-'+m.profile;
    report('Image verified and stored. Choose Launch Desktop; no package installation is needed.');
    home?.imported(m.profile);
  }catch(e){report('Import failed: '+e.message);}
  finally{importing=false;controls(!!vm);void refreshEnvironment();void home?.refresh();}
};
$('desktop-import').onclick=()=>$('desktop-bundle-file').click();
$('desktop-bundle-file').onchange=async()=>{
  const file=$('desktop-bundle-file').files[0];$('desktop-bundle-file').value='';
  if(!file||vm||starting||importing)return;
  importing=true;controls(false);$('desktop-import-status').textContent='Checking local bundle…';
  try{
    const bundle=await readDesktopBundle(file);
    localDesktopBundle=bundle;desktopEnabled=true;
    $('environment').querySelector('[value=desktop]').hidden=false;
    $('launch-desktop').hidden=false;
    $('environment').value='desktop';
    $('desktop-description').textContent='Launch Desktop to install the selected local bundle. All applications and files stay on this device.';
    $('desktop-import-status').textContent='Bundle selected. '+bundle.files.length+' packages will be integrity-checked when you launch. Click Launch Desktop.';
  }catch(e){$('desktop-import-status').textContent='Bundle rejected: '+e.message;}
  finally{importing=false;controls(!!vm);void refreshEnvironment();}
};
$('boot').onclick=async()=>{
  if(vm||starting||importing)return;
  const id=$('environment').value;
  const autoIDE=openIDEOnLaunch;openIDEOnLaunch=false;
  starting=true;controls(false);
  try{
    status('Checking WebAssembly support…');
    const runtime=await import('/runtime/web.mjs');
    const support=await runtime.checkSupport();if(!support.ok)throw Error(support.problems.join('; '));
    if(id==='desktop'&&!desktopEnabled)throw Error('Desktop package source unavailable in this release');
    await ensureImage(id,message=>{status(message);envStatus(message);});
    if(id!=='essential'){
      if(!navigator.serviceWorker)throw Error('Linux image storage requires service workers.');
      await navigator.serviceWorker.ready;
      if(!navigator.serviceWorker.controller)await new Promise((resolve,reject)=>{
        const changed=()=>{if(navigator.serviceWorker.controller){clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',changed);resolve();}};
        const timer=setTimeout(()=>{navigator.serviceWorker.removeEventListener('controllerchange',changed);reject(Error('Linux image service is starting. Reload and launch again.'));},10000);
        navigator.serviceWorker.addEventListener('controllerchange',changed);changed();
      });
    }
    const options=await bootOptions(id);
    status('Booting local Linux…');
    const machine=await runtime.createKernel({...options,worker:true,cpus:crossOriginIsolated?2:1,onDisplay:display.onDisplay});
    vm=machine;activeEnvironment=id;display.attach(machine,runtime);
    const decoder=new TextDecoder();
    machine.onOutput(bytes=>{if(term)term.write(bytes);else output(decoder.decode(bytes,{stream:true}));});
    if(term){
      machine.resize(term.cols,term.rows);terminalData?.dispose();
      terminalData=term.onData(data=>{if(vm===machine&&!starting&&!stopping)machine.write(data);});
    }
    machine.exited.then(result=>{
      if(vm===machine){vm=null;activeEnvironment=null;stopping=false;terminalData?.dispose();desktop.detach();display.detach();controls(false);status('Linux exited: '+result.reason);}
    });
    status('Waiting for Linux shell…');
    const ready=await machine.exec('true',[]);if(ready.exitCode!==0)throw Error('Guest shell readiness check failed: '+ready.exitCode);
    await initWorkspace(machine,id!=='essential');
    if(vm!==machine)throw Error('Linux exited before readiness');
    machine.write('export HOME=/data/workspace; cd "$HOME"\n');
    if(id==='desktop'){
      $('display-status').textContent='Preparing desktop…';
      await provisionDesktop(machine,message=>{status(message);$('display-status').textContent=message;},'/desktop-bundle.json',localDesktopBundle);
      localDesktopBundle=null;
      try{localStorage.setItem(DESKTOP_READY,'true');}catch{}
    }
    if(isGraphical(id)){
      await desktop.start(machine);
      $('desktop').scrollIntoView({block:'start'});
    }
    status('Linux running locally');
    home?.launched(id);
    if(autoIDE&&isGraphical(id)&&id!=='image-debian-desktop'&&id!=='desktop'){
      try{await desktop.launchIDE();}catch(e){$('display-status').textContent='Desktop ready. Open VSCodium manually: '+e.message;}
    }
    if(!isGraphical(id))$('workspace').scrollIntoView({block:'start'});
  }catch(e){
    const failed=vm;vm=null;activeEnvironment=null;terminalData?.dispose();desktop.detach();display.detach();
    if(failed){try{await failed.stop();}catch(cleanup){console.warn('Linux cleanup failed',cleanup);}}
    status('Boot failed: '+e.message);home?.report('Could not start the workspace. '+e.message);
  }finally{starting=false;controls(!!vm);}
};
export function getMachine(){if(!vm||starting||stopping)throw Error('Linux shell is not ready');return vm;}
export function getActiveEnvironment(){return activeEnvironment;}
export async function runShellScript(source){return getMachine().exec('sh',['-s'],{input:source});}
export async function runProjectFile(root,name){return getMachine().exec('sh',[root+'/'+name],{cwd:root});}
function initTerminal(){
  if(typeof window.Terminal!=='function')return;
  term=new window.Terminal({convertEol:false,cursorBlink:true,theme:{background:'#111827',foreground:'#d1fae5'},scrollback:3000});
  term.open($('terminal'));
  if(window.FitAddon){fit=new window.FitAddon.FitAddon();term.loadAddon(fit);const resize=()=>{if(!$('terminal').getClientRects().length)return;fit.fit();if(vm)vm.resize(term.cols,term.rows);};new ResizeObserver(resize).observe($('terminal'));resize();}
  term.writeln('Start Linux to open the interactive terminal.');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initTerminal,{once:true});else initTerminal();
$('command').onsubmit=e=>{e.preventDefault();if(vm&&!starting&&!stopping){vm.write($('input').value+'\n');$('input').value='';}};
$('launch-desktop').onclick=()=>{if(!desktopEnabled||vm||starting||importing)return;$('environment').value='desktop';controls(false);$('boot').click();};
$('desktop-stop').onclick=()=>$('stop').click();
$('launch-ide').onclick=async()=>{try{await desktop.launchIDE();}catch(e){$('display-status').textContent=e.message;}};
$('desktop-fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('xfce-display').requestFullscreen();}catch(e){$('display-status').textContent=e.message;}};
$('stop').onclick=async()=>{
  if(!vm||starting||stopping)return;
  const machine=vm,id=activeEnvironment;stopping=true;controls(true);status('Shutting down…');
  try{
    await machine.sync();
    if(vm!==machine)return;
    if(id==='essential')machine.write('poweroff\n');
    else{
      const result=await machine.exec('poweroff',[],{user:'root'});
      if(vm===machine&&result.exitCode!==0)throw Error(result.stderr||'Poweroff failed');
    }
  }catch(e){if(vm===machine){stopping=false;controls(true);status('Shutdown failed: '+e.message);}}
};
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js',{type:'module'}).catch(e=>status('Offline service unavailable: '+e.message));
$('offline').onclick=async()=>{try{status('Downloading offline assets…');const reg=await navigator.serviceWorker.ready;const channel=new MessageChannel();channel.port1.onmessage=e=>{if(e.data?.type==='progress'){const {done,total}=e.data;status('Downloading and verifying offline assets… '+Math.round(done/Math.max(total,1)*100)+'%');}else{status(String(e.data));channel.port1.close();$('offline').disabled=false;}};$('offline').disabled=true;reg.active.postMessage({type:'prepare'},[channel.port2]);}catch(e){$('offline').disabled=false;status(e.message);}};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;$('install').hidden=false;});
$('install').onclick=async()=>{if(prompt){await prompt.prompt();prompt=null;$('install').hidden=true;}};
$('network').onclick=()=>{$('origins').textContent=[...new Set(performance.getEntriesByType('resource').map(e=>new URL(e.name).origin))].join('\n');};
home=createWorkspaceHome({available:imageAvailable,start:id=>{if(vm||starting||importing)return;$('environment').value=id;openIDEOnLaunch=true;controls(false);$('boot').click();},choose:()=>$('preconfigured-file').click()});
controls(false);void refreshEnvironment();void checkDesktopRelease();void home.refresh();
