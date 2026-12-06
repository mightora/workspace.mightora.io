import {createHash} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {mkdtemp,mkdir,readFile,writeFile,stat,rm,copyFile,rename} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
import {Readable} from 'node:stream';
const root=resolve(import.meta.dirname,'..');
const config=JSON.parse(await readFile(join(root,'images/profiles.json'),'utf8'));
const id=process.argv[2];
if(!Object.hasOwn(config.profiles,id||''))throw Error('Usage: node scripts/build-environment-image.mjs <'+Object.keys(config.profiles).join('|')+'> [output directory]');
const profile=config.profiles[id],out=resolve(process.argv[3]||'local-images');
const tmp=await mkdtemp(join(tmpdir(),'mightora-image-'));
let container,baseImage,toolsImage;
const run=(args,options={})=>{
  const result=spawnSync('docker',args,{stdio:'inherit',...options});
  if(result.error||result.status!==0)throw Error('Docker command failed: '+args.slice(0,3).join(' '));
  return result.stdout?.toString().trim();
};
const digest=async(file,algorithm='sha256')=>{const h=createHash(algorithm);for await(const b of createReadStream(file))h.update(b);return h.digest('hex');};
async function download(spec,file,algorithm='sha256'){
  const response=await fetch(spec.url,{signal:AbortSignal.timeout(300000)});
  if(!response.ok)throw Error('Download failed: '+spec.url+' HTTP '+response.status);
  await pipeline(Readable.fromWeb(response.body),createWriteStream(file,{flags:'wx'}));
  if((spec.bytes&&(await stat(file)).size!==spec.bytes)||await digest(file,algorithm)!==spec[algorithm])throw Error('Pinned download mismatch: '+spec.url);
}
try{
  await mkdir(out,{recursive:true});
  const image=join(out,id+'-'+config.recipeVersion+'.mwimage'),manifest=join(out,id+'-'+config.recipeVersion+'.json');
  for(const f of [image,manifest]){try{await stat(f);throw Error('Refusing to overwrite '+f);}catch(e){if(e.code!=='ENOENT')throw e;}}
  const inputs=join(tmp,'input');await mkdir(inputs);
  await Promise.all([download(config.base,join(tmp,'base.erofs')),download(config.codium,join(inputs,'codium_1.126.04524_arm64.deb')),profile.dotnet?download(config.dotnet,join(inputs,'dotnet.tar.gz'),'sha512'):Promise.resolve()]);
  await copyFile(join(root,'images/provision.sh'),join(inputs,'provision.sh'));
  await writeFile(join(inputs,'identity'),id+'-'+config.recipeVersion+'\n');
  toolsImage=run(['build','--quiet','-f',join(root,'images/Dockerfile.tools'),join(root,'images')],{stdio:['ignore','pipe','inherit']});
  const volume=tmp+':/work';
  run(['run','--rm','-v',volume,toolsImage,'sh','-euxc','mkdir /work/base; fsck.erofs --extract=/work/base /work/base.erofs; tar --numeric-owner --xattrs --acls -cpf /work/base.tar -C /work/base .; rm -rf /work/base']);
  baseImage=run(['import','--platform','linux/arm64',join(tmp,'base.tar')],{stdio:['ignore','pipe','inherit']});
  container=run(['create','--platform','linux/arm64','--user','0','-v',inputs+':/build-input:ro',baseImage,'/bin/sh','/build-input/provision.sh',...config.common,...profile.packages],{stdio:['ignore','pipe','inherit']});
  run(['start','-a',container]);
  if(run(['inspect','--format','{{.State.ExitCode}}',container],{stdio:['ignore','pipe','inherit']})!=='0')throw Error('Profile package provisioning failed');
  const inventory=join(tmp,'inventory');await mkdir(inventory);
  run(['cp',container+':/usr/share/mightora-image/.',inventory]);
  run(['export','-o',join(tmp,'rootfs.tar'),container]);
  // The pinned Unkernel kernel requires Zstandard; upstream documents LZ4 failures.
  run(['run','--rm','-v',volume,toolsImage,'sh','-euxc','mkfs.erofs -zzstd,level=15 -L kwroot --tar=f /work/profile.erofs /work/rootfs.tar; fsck.erofs /work/profile.erofs; chmod 644 /work/profile.erofs']);
  const size=(await stat(join(tmp,'profile.erofs'))).size;
  const metadata={schema:1,recipeVersion:config.recipeVersion,profile:id,label:profile.label,architecture:'arm64',format:'erofs',bytes:size,sha256:await digest(join(tmp,'profile.erofs')),base:config.base,codium:config.codium,...(profile.dotnet?{dotnet:config.dotnet}:{}),memoryMiB:profile.memoryMiB,diskGiB:profile.diskGiB,packages:(await readFile(join(inventory,'packages.tsv'),'utf8')).trim().split('\n').map(line=>line.split('\t')),downloadedDebs:(await readFile(join(inventory,'deb-sha256.txt'),'utf8')).trim().split('\n').filter(Boolean),builderImage:toolsImage,publication:'personal-local-build-only; redistribution not reviewed'};
  if(size>1024*1024*1024)throw Error('Profile exceeds the browser 1 GiB local image limit');
  const identity=Buffer.from(JSON.stringify({schema:1,profile:id,recipeVersion:config.recipeVersion,architecture:'arm64',format:'erofs',bytes:size,sha256:metadata.sha256}));
  const header=Buffer.alloc(12);header.write('MWIMG001');header.writeUInt32LE(identity.length,8);
  // The one-file import contains a real EROFS image, not a package installer.
  async function* bytes(){yield header;yield identity;yield* createReadStream(join(tmp,'profile.erofs'));}
  await pipeline(Readable.from(bytes()),createWriteStream(image,{flags:'wx'}));
  await writeFile(manifest,JSON.stringify(metadata,null,2)+'\n',{flag:'wx'});
  console.log('Created genuine EROFS image: '+image+' ('+size+' bytes), manifest: '+manifest);
}catch(e){console.error(e.message);process.exitCode=1;}
finally{
  if(container)spawnSync('docker',['rm','-f',container],{stdio:'ignore'});
  if(baseImage)spawnSync('docker',['image','rm',baseImage],{stdio:'ignore'});
  await rm(tmp,{recursive:true,force:true}).catch(e=>console.warn('Temporary directory cleanup:',e.message));
}
