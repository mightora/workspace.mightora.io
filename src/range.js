// Service worker fallback for single byte-range requests against cached full assets.
// Blob.slice avoids copying the entire cached image into a JavaScript ArrayBuffer.
export function parseRange(value,size){
  if(!Number.isSafeInteger(size)||size<0)return null;
  const match=/^bytes=(\d*)-(\d*)$/i.exec(value||'');
  if(!match||(!match[1]&&!match[2]))return null;
  const first=match[1]?Number(match[1]):null;
  const last=match[2]?Number(match[2]):null;
  if((first!==null&&!Number.isSafeInteger(first))||(last!==null&&!Number.isSafeInteger(last)))return null;
  if(size===0||first!==null&&(first>=size||last!==null&&last<first)||first===null&&last===0)return {unsatisfiable:true};
  const start=first===null?Math.max(0,size-last):first;
  const end=first===null||last===null?size-1:Math.min(size-1,last);
  return {start,end};
}
export async function cachedRangeResponse(response,range){
  if(!response||response.status!==200)return null;
  const body=await response.blob();
  const parsed=parseRange(range,body.size);
  if(!parsed)return null;
  const headers=new Headers(response.headers);
  headers.delete('content-encoding');
  headers.delete('content-length');
  headers.delete('content-range');
  headers.set('accept-ranges','bytes');
  if(parsed.unsatisfiable){
    headers.set('content-range','bytes */'+body.size);
    headers.set('content-length','0');
    return new Response(null,{status:416,headers});
  }
  const {start,end}=parsed;
  headers.set('content-range','bytes '+start+'-'+end+'/'+body.size);
  headers.set('content-length',String(end-start+1));
  return new Response(body.slice(start,end+1,body.type),{status:206,headers});
}
