import {request} from "node:https";
import {Readable} from "node:stream";

// The Android worker may spend up to ten minutes in cold Gradle before writing
// headers. Fetch's default headers deadline is independent of AbortSignal.
// Use a dedicated TLS request with the compiler's explicit total deadline.
export function createAndroidWorkerHttps({requestImpl=request}={}){
 return async function post(url,{method,headers,body,signal}={}){
  const endpoint=new URL(url);
  if(endpoint.protocol!=="https:"||endpoint.username||endpoint.password||endpoint.search||endpoint.hash||
     method!=="POST"||typeof body!=="string"||!signal)throw TypeError("Invalid Android worker HTTPS request");
  signal.throwIfAborted();
  return new Promise((resolve,reject)=>{
   const outgoing=requestImpl(endpoint,{method,headers:{...headers,"content-length":Buffer.byteLength(body)},signal,agent:false},incoming=>{
    const status=incoming.statusCode;
    if(!Number.isInteger(status)){incoming.destroy();reject(Error("Missing worker HTTP status"));return;}
    // No redirect following, so service credentials stay with the configured host.
    resolve({status,ok:status>=200&&status<300,headers:new Headers(incoming.headers),body:Readable.toWeb(incoming)});
   });
   outgoing.once("error",reject);
   outgoing.end(body);
  });
 };
}
export const requestAndroidWorkerHttps=createAndroidWorkerHttps();
