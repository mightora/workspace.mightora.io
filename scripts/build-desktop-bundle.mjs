import {createHash} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {mkdir,mkdtemp,readdir,stat,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
import {spawnSync} from 'node:child_process';
const TAG='1.126.04524',ASSET='codium_'+TAG+'_arm64.deb',HASH='a019ba332b3ffb68dc58afc633ad686ce2074e81af08b6382eed698c5631ee5d';
const MAX=400*1024*1024;
async function digest(path){const h=createHash('sha256');for await(const c of createReadStream(path))h.update(c);return h.digest('hex');}
const from=process.argv.indexOf('--from-directory');
const args=process.argv.slice(2).filter((_,i)=>from<0||i!==from-2&&i!==from-1);
const output=resolve(args[0]||'mightora-debian-desktop.mwdeb');
const dir=from>=0?resolve(process.argv[from+1]):await mkdtemp(join(tmpdir(),'mightora-desktop-'));
try{
  const packages=from>=0?dir:join(dir,'packages');
  if(from<0){
    await mkdir(packages);
    console.log('Downloading pinned VSCodium from its official release…');
    const r=await fetch('https://github.com/VSCodium/vscodium/releases/download/'+TAG+'/'+ASSET,{signal:AbortSignal.timeout(180000)});
    if(!r.ok)throw Error('VSCodium download returned HTTP '+r.status);
    await pipeline(Readable.fromWeb(r.body),createWriteStream(join(dir,ASSET)));
    if(await digest(join(dir,ASSET))!==HASH)throw Error('VSCodium digest mismatch');
    console.log('Resolving signed Debian ARM64 packages inside local Docker…');
    const command=['run','--rm','-v',dir+':/bundle','debian:trixie-slim','sh','-euxc',
      'dpkg --add-architecture arm64; apt-get update; touch /tmp/empty-status; apt-get -o APT::Architecture=arm64 -o APT::Architectures::=arm64 -o Dir::State::status=/tmp/empty-status -o Dir::Cache::archives=/bundle/packages --download-only --no-install-recommends -y install xfce4-session xfwm4 xfdesktop4 xfce4-panel thunar xvfb x11vnc dbus-x11 xterm fonts-dejavu-core x11-utils xdotool git /bundle/'+ASSET+'; cp /bundle/'+ASSET+' /bundle/packages/; chmod -R a+rX /bundle'];
    if(typeof process.getuid==='function'&&typeof process.getgid==='function')command[command.length-1]+='; chown -R '+process.getuid()+':'+process.getgid()+' /bundle';
    const result=spawnSync('docker',command,{stdio:'inherit'});
    if(result.error||result.status!==0)throw Error('Local Docker package resolution failed; ensure Docker is running in Linux container mode.');
  }
  const names=(await readdir(packages)).filter(n=>n.endsWith('.deb')).sort();
  if(names.length<1||names.length>600||!names.includes(ASSET))throw Error('Incomplete desktop package directory');
  const manifest={schema:1,profile:'debian-desktop',architecture:'arm64',packages:[]};
  let total=0;
  for(const name of names){
    if(!/^[A-Za-z0-9][A-Za-z0-9.+_%:~-]*\.deb$/.test(name)||name.length>180)throw Error('Invalid package name');
    const file=join(packages,name),info=await stat(file);
    if(!info.isFile()||info.size<=0||(total+=info.size)>MAX)throw Error('Desktop bundle exceeds size limit');
    const sha256=await digest(file);
    if(name===ASSET&&sha256!==HASH)throw Error('Unexpected VSCodium package digest');
    manifest.packages.push({name,bytes:info.size,sha256});
  }
  const json=Buffer.from(JSON.stringify(manifest));
  if(json.length>512*1024)throw Error('Manifest too large');
  const header=Buffer.alloc(12);header.write('MWDEB001');header.writeUInt32LE(json.length,8);
  // The bundle is generated exclusively on the invoking machine. Never upload it automatically.
  async function* bytes(){yield header;yield json;for(const name of names)yield* createReadStream(join(packages,name));}
  await pipeline(Readable.from(bytes()),createWriteStream(output,{flags:'wx'}));
  console.log('Created '+output+' ('+names.length+' packages, '+total+' package bytes). Keep for personal local import; no upload performed.');
}finally{if(from<0)await rm(dir,{recursive:true,force:true}).catch(e=>console.warn('Temporary download directory cleanup failed:',e.message));}
