import {cp,mkdir,readdir,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
await rm('dist',{recursive:true,force:true});await cp('src','dist',{recursive:true});
await mkdir('dist/runtime',{recursive:true});await cp('node_modules/unkernel/dist','dist/runtime',{recursive:true});
for(const name of ['LICENSE','LICENSE-MIT','THIRD-PARTY.md']) await cp('node_modules/unkernel/'+name,'dist/runtime/'+name);
// Bundle official shared assets locally to preserve COEP and offline operation.
await mkdir('dist/brand',{recursive:true});
const shared='https://cdn.jsdelivr.net/gh/mightora/shared-ui@main/';
const sources={'shared.css':shared+'shared.css','components.js':shared+'components.js','js-yaml.min.js':'https://cdn.jsdelivr.net/npm/js-yaml@4.1.0/dist/js-yaml.min.js','logo.png':'https://raw.githubusercontent.com/mightora/mightora.io/main/static/images/mightoraIoLogo4-200x900.png','avatar.png':shared+'ian-tweedie-sq2.png','blog-logo.png':shared+'main-logo.png','author-bg.png':shared+'ian-tweedie-presenting-4.png'};
for(const [name,url] of Object.entries(sources)){const res=await fetch(url);if(!res.ok)throw Error('Brand asset '+name+': '+res.status);let bytes=Buffer.from(await res.arrayBuffer());if(name==='shared.css')bytes=Buffer.from(bytes.toString().replaceAll(shared+'ian-tweedie-presenting-4.png','/brand/author-bg.png'));await writeFile('dist/brand/'+name,bytes);}
const html=await import('node:fs/promises').then(fs=>fs.readFile('dist/index.html','utf8'));await writeFile('dist/index.html',html.replaceAll(sources['logo.png'],'/brand/logo.png'));
await writeFile('dist/brand/author.json','{}');
await writeFile('dist/brand/footer.json',JSON.stringify({sections:[{column:1,position:1,title:'Mightora',links:[{name:'All tools',url:'https://mightora.io'},{name:'Workspace',url:'/'}]},{column:2,position:1,title:'Resources',links:[{name:'GitHub',url:'https://github.com/mightora/workspace.mightora.io'},{name:'TechTweedie',url:'https://techtweedie.github.io'}]}]}));
async function walk(dir,prefix=''){const files=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=prefix+e.name;if(e.isDirectory())files.push(...await walk(join(dir,e.name),p+'/'));else if(!p.endsWith('.map')&&!p.endsWith('.mts')&&!p.startsWith('runtime/node')&&!p.startsWith('runtime/cli'))files.push('/'+p);}return files;}
const files=(await walk('dist')).filter(p=>p!='/sw.js'&&p!='/_headers');await writeFile('dist/assets.json',JSON.stringify(files));
