import {cp,mkdir,readdir,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
await rm('dist',{recursive:true,force:true});await cp('src','dist',{recursive:true});
await mkdir('dist/runtime',{recursive:true});await cp('node_modules/unkernel/dist','dist/runtime',{recursive:true});
for(const name of ['LICENSE','LICENSE-MIT','THIRD-PARTY.md']) await cp('node_modules/unkernel/'+name,'dist/runtime/'+name);
async function walk(dir,prefix=''){const files=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=prefix+e.name;if(e.isDirectory())files.push(...await walk(join(dir,e.name),p+'/'));else if(!p.endsWith('.map')&&!p.endsWith('.mts')&&!p.startsWith('runtime/node')&&!p.startsWith('runtime/cli'))files.push('/'+p);}return files;}
const files=(await walk('dist')).filter(p=>p!='/sw.js'&&p!='/_headers');await writeFile('dist/assets.json',JSON.stringify(files));
