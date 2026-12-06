import {getMachine,getActiveEnvironment} from './app.js';
import {WORKSPACE,listFiles,readFile,writeFile,createDirectory,validPath} from './linux-files.js';

const $=id=>document.getElementById(id);
const say=message=>$('linux-file-status').textContent=message;
const path=$('linux-path'),text=$('linux-text'),files=$('linux-file-list');
let ready=false,busy=false,opened=null;
const dirty=()=>opened&&text.value!==opened.display;
function controls(){
  for(const id of ['linux-refresh','linux-open','linux-new','linux-mkdir'])$(id).disabled=!ready||busy;
  $('linux-save').disabled=!ready||busy||!opened||opened.environment!==getActiveEnvironment();
  $('linux-download').disabled=busy||!opened;
  path.disabled=!ready||busy;files.disabled=!ready||busy;
  text.disabled=busy||!opened;
}
function show(file){opened=file?{...file,environment:getActiveEnvironment(),display:file.text.replace(/\r\n?/g,'\n')}:null;text.value=opened?.display||'';$('linux-active').textContent=file?WORKSPACE+'/'+file.path:'No file open';controls();}
function mayReplace(){return !dirty()||window.confirm('Discard unsaved edits to the current Linux file?');}
function getPath(){if(!validPath(path.value))throw Error('Enter a supported relative file or folder path.');return path.value;}
async function refresh(vm){
  const result=await listFiles(vm);files.replaceChildren();
  const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Select a file…';files.append(placeholder);
  for(const name of result.files){const option=document.createElement('option');option.value=name;option.textContent=name;files.append(option);}
  say(result.files.length+' files in '+WORKSPACE+(result.omitted?' ('+result.omitted+' omitted; use terminal)':''));
}
async function action(fn){
  if(busy||!ready)return;
  busy=true;controls();
  try{await fn(getMachine());}catch(error){say(error.message||String(error));}
  finally{busy=false;controls();}
}
window.addEventListener('linux-state',event=>{
  ready=event.detail==='running';controls();
  if(ready){
    if(opened&&opened.environment!==getActiveEnvironment()&&!dirty())show(null);
    if(opened&&opened.environment!==getActiveEnvironment()){say('Unsaved file belongs to another environment. Download it or reopen a file from the active environment.');return;}
    void action(refresh);
  }
  else say('Start Linux to access its persistent files. Unsaved editor text is retained until you leave this page.');
});
files.addEventListener('change',()=>{if(files.value)path.value=files.value;});
$('linux-refresh').onclick=()=>action(refresh);
$('linux-open').onclick=()=>action(async vm=>{if(!mayReplace())return;const file=await readFile(vm,getPath());show(file);say('Opened '+file.path+' from Linux.');});
$('linux-new').onclick=()=>action(async()=>{if(!mayReplace())return;const name=getPath();show({path:name,text:'',hash:'missing'});say('New file: '+name+'. Save to create it in Linux; an existing file will never be silently replaced.');});
$('linux-mkdir').onclick=()=>action(async vm=>{await createDirectory(vm,getPath());say('Created folder '+path.value+'.');});
$('linux-save').onclick=()=>action(async vm=>{
  if(opened.environment!==getActiveEnvironment())throw Error('This draft belongs to a different Linux environment.');
  if(opened.hash!=='missing'&&!dirty()){say('No unsaved edits. Reopen to read terminal changes.');return;}
  const draft=opened.text.includes('\r\n')&&!opened.text.replace(/\r\n/g,'').includes('\n')?text.value.replace(/\n/g,'\r\n'):text.value;
  const saved=await writeFile(vm,opened.path,draft,opened.hash);
  if(saved.text!==draft)throw Error('Linux file changed during saving. Download your edits before reopening.');
  show(saved);await refresh(vm);say('Saved to Linux: '+saved.path);
});
$('linux-download').onclick=()=>{if(!opened)return;const url=URL.createObjectURL(new Blob([text.value],{type:'text/plain;charset=utf-8'}));const anchor=document.createElement('a');anchor.href=url;anchor.download=opened.path.split('/').pop();anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('beforeunload',event=>{if(dirty()){event.preventDefault();event.returnValue='';}});
controls();
