// A presentation layer only: the existing image validation and disk identities remain authoritative.
export const CHOICES=Object.freeze([
  {id:'essential',name:'Quick Start Linux',description:'A lightweight Linux terminal. No setup file needed.',icon:'>_',size:'Ready to start'},
  {id:'image-debian-desktop',name:'Linux Desktop',description:'A familiar graphical desktop, files and VSCodium.',icon:'▣',size:'About 458 MB'},
  {id:'image-mightora-web',name:'Web Development',description:'Build with Node.js, TypeScript, Python and SQLite.',icon:'</>',size:'About 632 MB'},
  {id:'image-microsoft-development',name:'Microsoft Development',description:'Develop C# and .NET applications with VSCodium.',icon:'C#',size:'About 805 MB'},
  {id:'image-infrastructure',name:'Infrastructure',description:'Linux automation, Ansible, SSH and shell tools.',icon:'⚙',size:'About 495 MB'}
]);
const KEY='mightora.workspace.recent.v1';
export function readRecent(storage){
  try{const list=JSON.parse(storage.getItem(KEY)||'[]');return Array.isArray(list)?[...new Set(list.filter(id=>CHOICES.some(p=>p.id===id)))]:[];}catch{return [];}
}
export function recordRecent(storage,id){
  if(!CHOICES.some(p=>p.id===id))return;
  try{storage.setItem(KEY,JSON.stringify([id,...readRecent(storage).filter(v=>v!==id)]));}catch{}
}
export function createWorkspaceHome({available,start,choose}){
  const $=id=>document.getElementById(id);
  let busy=false,revision=0,pending=null,ready=new Map(),recent=[];
  const buttons=[];
  function render(){
    buttons.length=0;
    const create=(p,returning=false)=>{
      const card=document.createElement('article');card.className='workspace-choice';
      const icon=document.createElement('span');icon.className='workspace-icon';icon.setAttribute('aria-hidden','true');icon.textContent=p.icon;
      const title=document.createElement('h3');title.textContent=p.name;
      const desc=document.createElement('p');desc.textContent=p.description;
      const state=document.createElement('p');state.className='workspace-choice-state';
      const known=ready.get(p.id);
      state.textContent=known===true?(p.id==='essential'?'Ready to start':'Setup file stored on this device'):known===false?'Setup file required · '+p.size:'Checking availability…';
      const button=document.createElement('button');button.type='button';button.dataset.workspace=p.id;button.textContent=known===true?(returning?'Resume':p.id==='essential'?'Start Linux':'Launch desktop'):known===false?'Set up workspace':'Checking…';
      button.disabled=busy||known===undefined;
      button.addEventListener('click',()=>{if(busy)return;if(ready.get(p.id)){hideSetup();start(p.id);}else{pending=p.id;$('guided-setup').hidden=false;$('setup-title').textContent='Set up '+p.name;$('setup-message').textContent='This desktop requires a trusted Mightora setup file. Public downloads are not available yet. If you already have the file, select it below. Otherwise use Quick Start Linux now.';$('setup-progress').textContent='';$('guided-setup').scrollIntoView({block:'nearest'});$('setup-choose').focus();}});
      buttons.push(button);card.append(icon,title,desc,state,button);return card;
    };
    const installed=recent.filter(id=>ready.get(id)===true);
    $('my-workspaces').hidden=!installed.length;
    $('recent-workspaces').replaceChildren(...installed.map(id=>create(CHOICES.find(p=>p.id===id),true)));
    $('workspace-choices').replaceChildren(...CHOICES.filter(p=>!installed.includes(p.id)).map(p=>create(p)));
    $('setup-choose').disabled=busy;$('setup-cancel').disabled=busy;
  }
  function hideSetup(){pending=null;$('guided-setup').hidden=true;}
  $('setup-choose').onclick=()=>{if(!busy&&pending)choose();};
  $('setup-cancel').onclick=hideSetup;
  if(matchMedia('(pointer: coarse)').matches||navigator.deviceMemory&&navigator.deviceMemory<4)$('device-advice').textContent='Quick Start is recommended on this device. Full graphical desktops need more memory and work best on a desktop-class browser.';
  return {
    setBusy(value){busy=value;for(const b of buttons)b.disabled=busy||ready.get(b.dataset.workspace)===undefined;$('setup-choose').disabled=busy;$('setup-cancel').disabled=busy;},
    async refresh(){const current=++revision;const entries=await Promise.all(CHOICES.map(async p=>[p.id,await available(p.id).catch(()=>false)]));if(current!==revision)return;ready=new Map(entries);recent=readRecent(localStorage);render();},
    report(message){if(pending)$('setup-progress').textContent=message;},
    imported(profile){if(!pending)return;const actual='image-'+profile; $('setup-progress').textContent=actual===pending?'Setup file is ready. Close this panel and choose Launch desktop.':'A different workspace was imported. Close this panel and select the matching workspace.';},
    launched(id){recordRecent(localStorage,id);void this.refresh();}
  };
}
