// Scoped to workspace.mightora.io/desktop-packages/*; no generic fetch endpoint.
const ROOT='/desktop-packages/';
const HOST='workspace.mightora.io';
const CODIUM='https://github.com/VSCodium/vscodium/releases/download/1.126.04524/codium_1.126.04524_arm64.deb';
const DEBIAN=new Set(['deb.debian.org','security.debian.org']);
const REDIRECTS=new Set(['release-assets.githubusercontent.com','objects.githubusercontent.com']);
const HEADERS={'Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff','Content-Type':'text/plain; charset=utf-8'};
function error(message,status){return new Response(message,{status,headers:HEADERS});}
function safeUrl(raw,entry,redirect=false){
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)throw Error('Invalid upstream URL');
  if(entry.upstream===CODIUM){
    if(!redirect&&u.href===CODIUM)return u;
    if(redirect&&REDIRECTS.has(u.hostname))return u;
  }else if(DEBIAN.has(u.hostname)&&u.pathname.includes('/pool/')&&!u.search&&u.pathname.endsWith('.deb'))return u;
  throw Error('Unapproved upstream');
}
export function createRelay(manifest,{enabled=false,fetcher=fetch}={}){
  const allow=new Map();
  for(const p of manifest.packages||[]){
    if(typeof p.name!=='string'||!/^[-A-Za-z0-9.+_%:~]+\.deb$/.test(p.name)||p.name.length>180||allow.has(p.name)||!Number.isSafeInteger(p.bytes)||p.bytes<=0||p.bytes>200*1024*1024||!/^[a-f0-9]{64}$/.test(p.sha256||''))throw Error('Invalid relay entry');
    safeUrl(p.upstream,p);allow.set(p.name,p);
  }
  return {async fetch(request){
    const u=new URL(request.url);
    if(u.protocol!=='https:'||u.hostname!==HOST||u.port||u.search||!u.pathname.startsWith(ROOT))return error('Not found',404);
    if(request.method!=='GET'&&request.method!=='HEAD')return error('Method not allowed',405);
    if(u.pathname===ROOT+'status')return new Response(JSON.stringify({service:'mightora-workspace-package-relay',enabled,packages:allow.size}),{headers:{...HEADERS,'Content-Type':'application/json'}});
    if(request.headers.has('Range'))return error('Range not supported',416);
    let name;try{name=decodeURIComponent(u.pathname.slice(ROOT.length));}catch{return error('Not found',404);}
    if(u.pathname!==ROOT+encodeURIComponent(name))return error('Not found',404);
    const entry=allow.get(name);
    if(!entry)return error('Not found',404);
    if(!enabled)return error('Package distribution disabled pending release approval',503);
    try{
      let next=safeUrl(entry.upstream,entry),res;
      for(let i=0;i<4;i++){
        // Deliberately do not forward request headers, cookies, body or credentials.
        res=await fetcher(next.href,{method:request.method,redirect:'manual',headers:{'Accept-Encoding':'identity','Accept':'application/octet-stream'},signal:AbortSignal.timeout(180000)});
        if(![301,302,303,307,308].includes(res.status))break;
        const location=res.headers.get('Location');await res.body?.cancel();
        if(!location)throw Error('Missing upstream redirect');
        next=safeUrl(new URL(location,next).href,entry,true);
      }
      if(res.status!==200){await res.body?.cancel();return error('Approved upstream package unavailable',502);}
      if(res.headers.get('Content-Length')!==String(entry.bytes)||res.headers.get('Content-Encoding')&&res.headers.get('Content-Encoding')!=='identity'){await res.body?.cancel();return error('Upstream package metadata mismatch',502);}
      // The browser checks every package SHA-256 before mounting or installing.
      // Stream instead of buffering, in particular the >128 MiB IDE package.
      return new Response(request.method==='HEAD'?null:res.body,{headers:{...HEADERS,'Content-Type':'application/octet-stream','Content-Length':String(entry.bytes),'Content-Disposition':'attachment; filename="'+entry.name+'"','X-Mightora-Package-SHA256':entry.sha256}});
    }catch{return error('Approved upstream request failed',502);}
  }};
}
