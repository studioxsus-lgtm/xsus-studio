import {request} from 'node:http';
// Test-only, direct loopback requests: no pooled sockets, redirects or unconsumed bodies.
export function loopbackCall(port,path,{method='GET',headers={},body,timeoutMs=15000}={}){
 if(!Number.isInteger(port)||port<1||port>65535||typeof path!=='string'||!path.startsWith('/'))throw TypeError('Invalid loopback request');
 return new Promise((resolve,reject)=>{
  const raw=body===undefined?null:Buffer.from(JSON.stringify(body));
  let timer,finished=false;
  const done=(error,result)=>{if(finished)return;finished=true;clearTimeout(timer);error?reject(error):resolve(result)};
  const req=request({hostname:'127.0.0.1',port,path,method,agent:false,headers:{Connection:'close',...(raw?{'Content-Type':'application/json','Content-Length':raw.length}:{}),...headers}},res=>{
   let bytes=0;const chunks=[];res.on('data',chunk=>{bytes+=chunk.length;if(bytes>32000000){res.destroy(Error('Response too large'));return}chunks.push(chunk)});
   res.on('end',()=>done(null,{status:res.statusCode,headers:new Headers(res.headers),body:Buffer.concat(chunks)}));
   res.on('error',e=>done(e));res.on('aborted',()=>done(Error('Loopback response aborted')));
  });
  req.on('error',e=>done(e));timer=setTimeout(()=>{req.destroy();done(Error('Loopback request deadline: '+method+' '+path))},timeoutMs);
  req.end(raw??undefined)
 })
}
export async function closeLoopback(server){
 if(!server.listening)return;
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Loopback server close deadline')),5000);server.close(error=>{clearTimeout(timer);error?reject(error):resolve()});server.closeAllConnections()})
}
