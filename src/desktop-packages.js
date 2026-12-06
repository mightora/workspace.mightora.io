// No package download, network access or automatic root execution.
// A manifest is a consistency check, not proof of trusted origin.
export const MAX_PACKAGE_BYTES=400*1024*1024;
export const MAX_PACKAGES=600;
export function validateBundle(manifest,files){
  if(manifest?.schema!==1||manifest.profile!=='debian-desktop'||manifest.architecture!=='arm64'||!Array.isArray(manifest.packages)||manifest.packages.length<1||manifest.packages.length>MAX_PACKAGES)throw Error('Invalid Debian desktop package manifest');
  if(files.length!==manifest.packages.length)throw Error('Select exactly the packages listed in the manifest');
  const byName=new Map();
  for(const file of files){if(byName.has(file.name))throw Error('Duplicate package filename');byName.set(file.name,file);}
  let total=0;const seen=new Set();
  for(const p of manifest.packages){
    if(typeof p?.name!=='string'||p.name.length>180||!/^[A-Za-z0-9][A-Za-z0-9.+_%:~-]*\.deb$/.test(p.name)||seen.has(p.name)||!Number.isSafeInteger(p.bytes)||p.bytes<=0||!/^[a-f0-9]{64}$/.test(p.sha256||''))throw Error('Invalid package manifest entry');
    const file=byName.get(p.name);if(!file||file.size!==p.bytes)throw Error('Missing or wrong-sized package: '+p.name);
    seen.add(p.name);total+=p.bytes;if(total>MAX_PACKAGE_BYTES)throw Error('Package bundle exceeds 400 MiB');
  }
  return manifest.packages.map(p=>({entry:p,file:byName.get(p.name)}));
}
export async function verifyBundle(manifest,files,report=()=>{},cryptoApi=crypto){
  const entries=validateBundle(manifest,files),tree=Object.create(null);
  for(const [i,{entry,file}] of entries.entries()){
    const bytes=new Uint8Array(await file.arrayBuffer());
    const hash=Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
    if(hash!==entry.sha256)throw Error('SHA-256 mismatch: '+entry.name);
    tree[entry.name]=bytes;report(i+1,entries.length);
  }
  return tree;
}
export async function installDesktopPackages(vm,tree){
  const names=Object.keys(tree);
  if(!names.length||names.length>MAX_PACKAGES||names.some(n=>!/^[A-Za-z0-9][A-Za-z0-9.+_%:~-]*\.deb$/.test(n)))throw Error('Invalid package tree');
  const prep=await vm.exec('sh',['-c','set -eu; mkdir -p /mnt/mightora-desktop-bundle; test ! -L /mnt/mightora-desktop-bundle'],{user:'root'});
  if(prep.exitCode!==0)throw Error(prep.stderr||'Could not prepare package mount');
  const mount=await vm.mount('/mnt/mightora-desktop-bundle',tree,{readOnly:true});
  try{
    const result=await vm.exec('apt-get',['-y','-o','Dir::Etc::sourcelist=/dev/null','-o','Dir::Etc::sourceparts=-','--no-install-recommends','install',...names.map(n=>'/mnt/mightora-desktop-bundle/'+n)],{user:'root',env:{DEBIAN_FRONTEND:'noninteractive'}});
    if(result.exitCode!==0)throw Error('APT installation failed: '+result.stderr.slice(-2000));
    await vm.sync();
    return result;
  }finally{await mount.unmount();}
}
