import {cp,mkdir,readdir,writeFile,rm,mkdtemp} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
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
// Use the actual central footer, not a site-specific approximation.
const footerResponse=await fetch(shared+'footer.yaml');if(!footerResponse.ok)throw Error('Central footer: '+footerResponse.status);
const yamlText=await footerResponse.text();
const {createRequire}=await import('node:module');const require=createRequire(import.meta.url);await cp('dist/brand/js-yaml.min.js','dist/brand/js-yaml.cjs');const yaml=require('../dist/brand/js-yaml.cjs');await rm('dist/brand/js-yaml.cjs');
const footer=yaml.load(yamlText);if(!Array.isArray(footer.sections)||footer.sections.length<3||!Array.isArray(footer.brands))throw Error('Invalid central footer');
for(const [i,brand] of footer.brands.entries()){const url=new URL(brand.logo);if(url.protocol!=='https:')throw Error('Invalid footer logo');const res=await fetch(url);if(!res.ok)throw Error('Footer logo: '+res.status);const ext=url.pathname.split('.').pop();if(!/^(png|jpg|jpeg|webp|svg)$/i.test(ext))throw Error('Unsupported footer image');const name='footer-brand-'+i+'.'+ext;await writeFile('dist/brand/'+name,Buffer.from(await res.arrayBuffer()));brand.logo='/brand/'+name;}
await writeFile('dist/brand/footer.json',JSON.stringify(footer));
await mkdir('dist/vendor',{recursive:true});
await cp('node_modules/monaco-editor/min/vs','dist/vendor/monaco/vs',{recursive:true});
await cp('node_modules/monaco-editor/LICENSE','dist/vendor/monaco/LICENSE');
await cp('node_modules/@xterm/xterm/lib/xterm.js','dist/vendor/xterm.js');
await cp('node_modules/@xterm/xterm/css/xterm.css','dist/vendor/xterm.css');
await cp('node_modules/@xterm/xterm/LICENSE','dist/vendor/xterm-LICENSE');
await cp('node_modules/@xterm/addon-fit/lib/addon-fit.js','dist/vendor/fit.js');
await cp('node_modules/@xterm/addon-fit/LICENSE','dist/vendor/fit-LICENSE');
// Serve unmodified noVNC source under its original MPL/BSD/MIT terms.
const novncCommit='a8dfd6a3ea3c74244f5ebdaa5a7f1023007a7820';
const novncTemp=await mkdtemp(join(tmpdir(),'mightora-novnc-'));
try{
  execFileSync('git',['clone','--depth','1','--branch','v1.6.0','https://github.com/novnc/noVNC.git',novncTemp],{stdio:'inherit'});
  if(execFileSync('git',['-C',novncTemp,'rev-parse','HEAD'],{encoding:'utf8'}).trim()!==novncCommit)throw Error('Unexpected noVNC source commit');
  await mkdir('dist/vendor/novnc',{recursive:true});
  for(const name of ['core','vendor','docs','LICENSE.txt','AUTHORS'])await cp(join(novncTemp,name),join('dist/vendor/novnc',name),{recursive:true});
  await writeFile('dist/vendor/novnc/SOURCE.txt','Unmodified noVNC v1.6.0 source: https://github.com/novnc/noVNC/tree/'+novncCommit+'\nSee LICENSE.txt and docs/LICENSE.*.\n');
}finally{await rm(novncTemp,{recursive:true,force:true});}
async function walk(dir,prefix=''){const files=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=prefix+e.name;if(e.isDirectory())files.push(...await walk(join(dir,e.name),p+'/'));else if(!p.endsWith('.map')&&!p.endsWith('.mts')&&!p.startsWith('runtime/node')&&!p.startsWith('runtime/cli'))files.push('/'+p);}return files;}
await writeFile('dist/build.json',JSON.stringify({commit:process.env.GITHUB_SHA||'local',schema:1}));
const files=(await walk('dist')).filter(p=>p!='/sw.js'&&p!='/_headers').sort();
await writeFile('dist/assets.json',JSON.stringify(files));
const assets=[];
for(const path of files){const file='dist'+path;const hash=createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);assets.push({path,bytes:(await stat(file)).size,sha256:hash.digest('hex')});}
const version=createHash('sha256').update(JSON.stringify(assets)).digest('hex');
await writeFile('dist/offline-manifest.json',JSON.stringify({schema:2,version,assets}));
