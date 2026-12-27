import {request} from 'node:https';
import {resolvePublicTarget,isPublicIPv4} from '../future-xsus-domain-engine/network.mjs';
export const DOMAIN_RELEASE_BATCH=8;
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
export const domainPagePath=v=>typeof v==='string'&&v.length<=220&&/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(v);
export function domainPublication(state,id){
 const proof=state?.published&&state.verification;
 const paths=proof?.paths;
 const verified=!!(proof&&proof.projectId===id&&uuid(proof.release)&&proof.release===state.release&&proof.sourceRevision===state.sourceRevision&&Array.isArray(paths)&&paths.length>0&&paths.length<=100&&paths.includes('index.html')&&new Set(paths).size===paths.length&&paths.every(domainPagePath));
 return {projectId:id,published:state?.published===true,release:state?.published===true?state.release:null,sourceRevision:state?.published===true?state.sourceRevision:null,verificationAvailable:verified,paths:verified?[...paths]:[]}
}
export function checkDomainReleaseRequest(input,pub,binding){
 const keys=['action','expectedRevision','expectedRelease','paths'];
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k))||input.action!=='verify-release'||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||!uuid(input.expectedRelease)||!Array.isArray(input.paths)||input.paths.length<1||input.paths.length>DOMAIN_RELEASE_BATCH||new Set(input.paths).size!==input.paths.length||input.paths.some(p=>!domainPagePath(p)))throw TypeError('Invalid domain release request');
 if(binding.revision!==input.expectedRevision||pub.release!==input.expectedRelease)throw Error('Revision conflict');
 if(binding.stage!=='active'||binding.activeUrl!=='https://'+binding.domain+'/'||!pub.published||!pub.verificationAvailable)throw Error('Domain release verification unavailable');
 if(input.paths.some(p=>!pub.paths.includes(p)))throw TypeError('Invalid domain release path');
}
function head(domain,address,path,release,httpsRequest){
 return new Promise(done=>{
  let req,timer,settled=false;
  const finish=reason=>{if(settled)return;settled=true;clearTimeout(timer);req?.destroy();done({path,passed:reason===null,...(reason?{reason}:{})})};
  try{
   req=httpsRequest({hostname:domain,servername:domain,port:443,path:path==='index.html'?'/':'/'+path,method:'HEAD',agent:false,family:4,autoSelectFamily:false,lookup:(_host,_opts,cb)=>cb(null,address,4),rejectUnauthorized:true,minVersion:'TLSv1.2',headers:{Accept:'text/html','Cache-Control':'no-cache'}},res=>{
    const code=res.statusCode;
    if(code!==200)return finish(Number.isInteger(code)&&code>=100&&code<=599?'http-'+code:'invalid_response');
    if(typeof res.headers?.['content-type']!=='string'||!res.headers['content-type'].toLowerCase().startsWith('text/html'))return finish('content-type');
    return finish(res.headers['x-xsus-release']===release?null:'release-mismatch')
   });req.on('error',()=>finish('tls_or_connection'));timer=setTimeout(()=>finish('timeout'),6000);req.end()
  }catch{finish('tls_or_connection')}
 })
}
// This check is authenticated at the project endpoint, but the outgoing HEAD
// deliberately sends no credentials, cookies, or arbitrary owner-provided URL.
// Resolve and pin a public IPv4 target; do not follow redirects.
export async function verifyDomainRelease({domain,release,paths},{resolve=resolvePublicTarget,httpsRequest=request}={}){
 if(!uuid(release)||!Array.isArray(paths)||!paths.length||paths.length>DOMAIN_RELEASE_BATCH||paths.some(p=>!domainPagePath(p)))throw TypeError('Invalid domain release request');
 let timer,target;try{target=await Promise.race([resolve(domain),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('DNS timeout')),4000);timer.unref?.()})]);if(!target||target.domain!==domain||!isPublicIPv4(target.address))throw Error('Unsafe address')}catch{return paths.map(path=>({path,passed:false,reason:'dns_unresolved'}))}finally{clearTimeout(timer)}
 let next=0;const rows=new Array(paths.length);await Promise.all(Array.from({length:Math.min(3,paths.length)},async()=>{while(next<paths.length){const i=next++;rows[i]=await head(domain,target.address,paths[i],release,httpsRequest)}}));return rows
}
