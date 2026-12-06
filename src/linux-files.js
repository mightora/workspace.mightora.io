// The Linux guest is the canonical filesystem. Only regular UTF-8 files in
// the persistent workspace are exposed by this browser file panel.
export const WORKSPACE='/data/workspace';
export const MAX_FILE_BYTES=1024*1024;
export function validPath(path){
  return typeof path==='string'&&path.length>0&&path.length<=240&&path.split('/').every(p=>p!=='.'&&p!=='..'&&/^[A-Za-z0-9_. +@-]{1,120}$/.test(p));
}
function pathCheck(path){if(!validPath(path))throw Error('Use a relative workspace path with letters, numbers, spaces, dots, underscores, +, @ or hyphens.');return path;}
async function exec(vm,script,args=[],input){
  const r=await vm.exec('sh',['-c',script,'workspace',...args],input===undefined?{}:{input});
  if(r.exitCode!==0)throw Error((r.stderr||'Linux filesystem operation failed').trim());
  return r.stdout;
}
const rootCheck=`set -eu
root=/data/workspace
fail(){ printf '%s\\n' "$*" >&2; exit 1; }
[ -d /data ] && [ ! -L /data ] || fail 'Persistent data directory unavailable'
[ -d "$root" ] && [ ! -L "$root" ] || fail 'Workspace directory unavailable or a symbolic link'
cd "$root"
`;
const parentCheck=`rel=$1
parent=$root
remaining=$rel
while [ "\${remaining#*/}" != "$remaining" ]; do
  part=\${remaining%%/*}
  remaining=\${remaining#*/}
  parent="$parent/$part"
  [ ! -L "$parent" ] && [ -d "$parent" ] || fail 'Parent directory missing or is a symbolic link'
done
target="$parent/$remaining"
[ ! -L "$target" ] || fail 'Symbolic links are not supported in the file panel'
`;
export async function initWorkspace(vm,regularUser=false){
  if(!regularUser){
    await exec(vm,`set -eu
[ -d /data ] && [ ! -L /data ] || { echo 'Persistent data directory unavailable' >&2; exit 1; }
[ ! -L /data/workspace ] || { echo 'Workspace is a symbolic link' >&2; exit 1; }
mkdir -p /data/workspace
[ -d /data/workspace ] || exit 1
`);
    return;
  }
  // Do not recursively change ownership or permissions of an existing workspace.
  const result=await vm.exec('sh',['-c',`set -eu
[ -d /data ] && [ ! -L /data ] && [ ! -L /data/workspace ] || exit 1
if [ ! -e /data/workspace ]; then
  mkdir -m 700 /data/workspace
  chown "$(id -u user):$(id -g user)" /data/workspace
fi
[ -d /data/workspace ]
`],{user:'root'});
  if(result.exitCode!==0)throw Error('Could not initialise persistent user directory: '+result.stderr);
  await exec(vm,'test -w /data/workspace && test -x /data/workspace');
}
export async function listFiles(vm){
  const output=await exec(vm,rootCheck+`find . -type f -print0 | head -c 131072
`);
  if(output.length>=131072||output&& !output.endsWith('\0'))throw Error('Workspace listing too large. Use the Linux terminal to browse.');
  const paths=output.split('\0').filter(Boolean).map(p=>p.replace(/^\.\//,''));
  const supported=paths.filter(validPath).sort();
  return {files:supported.slice(0,500),omitted:paths.length-Math.min(supported.length,500)};
}
function decodeBase64(s){const raw=atob(s.replace(/\s/g,''));const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));if(bytes.length>MAX_FILE_BYTES||bytes.includes(0))throw Error('Only UTF-8 text files up to 1 MiB are editable.');return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}
function encodeBase64(text){const bytes=new TextEncoder().encode(text);if(bytes.length>MAX_FILE_BYTES||bytes.includes(0))throw Error('Only UTF-8 text files up to 1 MiB are editable.');let raw='';for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(raw);}
export async function readFile(vm,path){
  pathCheck(path);
  const result=await exec(vm,rootCheck+parentCheck+`[ -f "$target" ] || fail 'Not a regular file'
size=$(wc -c < "$target")
[ "$size" -le 1048576 ] || fail 'File exceeds 1 MiB'
hash=$(sha256sum < "$target")
printf '%s\\n' "\${hash%% *}"
base64 < "$target"
`,[path]);
  const newline=result.indexOf('\n');const hash=result.slice(0,newline);
  if(!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid Linux file response');
  const text=decodeBase64(result.slice(newline+1));
  const bytes=new TextEncoder().encode(text);
  const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(actual!==hash)throw Error('File changed during read or cannot be represented as UTF-8 text. Reopen it.');
  return {path,text,hash};
}
export async function writeFile(vm,path,text,expected){
  pathCheck(path);
  if(expected!=='missing'&&!/^[a-f0-9]{64}$/.test(expected||''))throw Error('Open the file before saving');
  const encoded=encodeBase64(text);
  await exec(vm,rootCheck+parentCheck+`expected=$2
check_version(){
  [ ! -L "$target" ] || fail 'Symbolic link refused'
  if [ "$expected" = missing ]; then
    [ ! -e "$target" ] || fail 'Conflict: file already exists. Open it before editing.'
  else
    [ -f "$target" ] || fail 'Conflict: file no longer exists'
    hash=$(sha256sum < "$target")
    [ "\${hash%% *}" = "$expected" ] || fail 'Conflict: file changed in Linux. Reopen it before saving.'
  fi
}
check_version
temp=$(mktemp "$parent/.mightora-save-XXXXXX")
trap 'rm -f "$temp"' EXIT
base64 -d > "$temp"
check_version
if [ "$expected" != missing ]; then
  # Preserve the existing executable and other permission bits.
  mode=$(stat -c '%a' "$target")
  chmod "$mode" "$temp"
fi
if [ "$expected" = missing ]; then
  # Hard-link creation fails if the destination appeared concurrently.
  ln -T "$temp" "$target" || fail 'Conflict: file already exists'
else
  mv -fT "$temp" "$target"
fi
sync
`,[path,expected],encoded);
  return readFile(vm,path);
}
export async function createDirectory(vm,path){
  pathCheck(path);
  await exec(vm,rootCheck+parentCheck+`[ ! -e "$target" ] || fail 'Path already exists'
mkdir "$target"
sync
`,[path]);
}
