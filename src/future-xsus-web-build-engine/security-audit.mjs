import {request as httpsRequestDefault} from 'node:https';
import {request as httpRequestDefault} from 'node:http';
import {checkServerIdentity} from 'node:tls';
import {resolvePublicTarget,isPublicIPv4} from '../future-xsus-domain-engine/network.mjs';
import {publicCsp} from './publication.mjs';
import {publicPermissions} from './public-security-policy.mjs';
import {domainPagePath,DOMAIN_RELEASE_BATCH} from './domain-release.mjs';
const DAY=86400000,uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
export const pageSecurityChecks=['http-status','content-type','exact-release','hsts','csp','frame-denial','nosniff','referrer-policy','permissions-policy','no-store','indexing-policy'];
const safeHeader=(h,k)=>typeof h?.[k]==='string'?h[k]:'';
const equalHeader=(h,k,v)=>safeHeader(h,k).trim().toLowerCase()===v.toLowerCase();
const hasToken=(h,k,v)=>safeHeader(h,k).toLowerCase().split(',').some(x=>x.trim()===v);
const hsts=h=>{const values=safeHeader(h,'strict-transport-security').split(';').map(x=>x.trim()),matches=values.filter(x=>/^max-age\s*=\s*\d+$/i.test(x));return matches.length===1&&Number(matches[0].split('=')[1])>=31536000};
const policy=p=>p.split(';').map(v=>v.trim().replace(/\s+/g,' ')).filter(Boolean).join(';');
const permissions=p=>p.split(',').map(v=>v.trim().replace(/\s+/g,'')).filter(Boolean).sort().join(',');
const cleanText=v=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,120):null;
export function certificateEvidence(socket,domain,now=Date.now()){
 try{
  if(socket?.authorized!==true)return null;
  const cert=socket.getPeerCertificate(),protocol=socket.getProtocol(),validFrom=Date.parse(cert.valid_from),validUntil=Date.parse(cert.valid_to);
  if(!['TLSv1.2','TLSv1.3'].includes(protocol)||!Number.isFinite(validFrom)||!Number.isFinite(validUntil)||validFrom>now||validUntil<=now||checkServerIdentity(domain,cert))return null;
  return {protocol,issuer:cleanText(cert.issuer?.O)||cleanText(cert.issuer?.CN)||'Unknown',validFrom:new Date(validFrom).toISOString(),validUntil:new Date(validUntil).toISOString(),expiresSoon:validUntil-now<14*DAY}
 }catch{return null}
}
export function checkSecurityAuditRequest(input,pub,binding,targetDomain){
 const keys=['action','target','expectedRevision','expectedRelease','paths'];
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k))||input.action!=='audit-security'||!['standard','custom','managed'].includes(input.target)||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||!(input.expectedRelease===null||uuid(input.expectedRelease))||!Array.isArray(input.paths)||input.paths.length>DOMAIN_RELEASE_BATCH||new Set(input.paths).size!==input.paths.length||input.paths.some(p=>!domainPagePath(p)))throw TypeError('Invalid security audit request');
 if(binding.revision!==input.expectedRevision||pub.release!==input.expectedRelease)throw Error('Revision conflict');
 if(!targetDomain||binding.stage!=='active'||binding.activeUrl!=='https://'+targetDomain+'/')throw Error('Security audit unavailable');
 if(pub.verificationAvailable){if(!pub.published||!input.paths.length||input.paths.some(p=>!pub.paths.includes(p)))throw TypeError('Invalid security audit paths')}
 else if(input.paths.length)throw TypeError('Invalid security audit paths');
}
function head({domain,address,path,tls,httpsRequest,httpRequest,now}){
 return new Promise(done=>{
  let req,timer,settled=false;
  const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);req?.destroy();done(value)};
  try{
   const transport=tls?httpsRequest:httpRequest;
   req=transport({hostname:domain,port:tls?443:80,path,method:'HEAD',agent:false,family:4,autoSelectFamily:false,lookup:(_host,_opts,cb)=>cb(null,address,4),...(tls?{servername:domain,rejectUnauthorized:true,minVersion:'TLSv1.2'}:{}),headers:{Accept:'*/*','Cache-Control':'no-cache'}},res=>{
    const certificate=tls?certificateEvidence(res.socket,domain,now):null;
    finish({status:res.statusCode,headers:res.headers,certificate,reason:tls&&!certificate?'tls_validation_failed':null})
   });req.on('error',()=>finish({reason:tls?'tls_or_connection':'http_unavailable'}));timer=setTimeout(()=>finish({reason:'timeout'}),6000);req.end()
  }catch{finish({reason:tls?'tls_or_connection':'http_unavailable'})}
 })
}
function pageResult(path,response,release,indexable){
 const h=response.headers;
 const checks={
  'http-status':response.status===200,
  'content-type':safeHeader(h,'content-type').toLowerCase().startsWith('text/html'),
  'exact-release':safeHeader(h,'x-xsus-release')===release,
  hsts:hsts(h),csp:policy(safeHeader(h,'content-security-policy'))===policy(publicCsp),
  'frame-denial':equalHeader(h,'x-frame-options','DENY'),nosniff:equalHeader(h,'x-content-type-options','nosniff'),
  'referrer-policy':equalHeader(h,'referrer-policy','no-referrer'),
  'permissions-policy':permissions(safeHeader(h,'permissions-policy'))===permissions(publicPermissions),
  'no-store':hasToken(h,'cache-control','no-store'),
  'indexing-policy':indexable===true?!hasToken(h,'x-robots-tag','noindex'):hasToken(h,'x-robots-tag','noindex')&&hasToken(h,'x-robots-tag','nofollow')
 };
 return {path,passed:!response.reason&&pageSecurityChecks.every(k=>checks[k]),checks:pageSecurityChecks.map(code=>({code,passed:!response.reason&&checks[code]})),...(response.reason?{reason:response.reason}:{})}
}
// Fixed host derived from the exact project binding. Anonymous, pinned IP,
// no credentials, no redirects and no owner-supplied path outside the release.
export async function auditWebsiteSecurity({domain,projectId,target,release,indexable,paths},{resolve=resolvePublicTarget,httpsRequest=httpsRequestDefault,httpRequest=httpRequestDefault,clock=Date.now}={}){
 if(!uuid(projectId)||!['standard','custom','managed'].includes(target)||!Array.isArray(paths)||paths.length>DOMAIN_RELEASE_BATCH||paths.some(p=>!domainPagePath(p))||paths.length&&!uuid(release))throw TypeError('Invalid security audit scope');
 const now=clock(),transportPath='/robots.txt',blank=reason=>({certificate:null,https:false,redirect:false,hsts:false,reason,rows:paths.map(path=>pageResult(path,{reason},release,indexable))});
 let timer,address;try{const r=await Promise.race([resolve(domain),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('DNS timeout')),4000);timer.unref?.()})]);if(!r||r.domain!==domain||!isPublicIPv4(r.address))throw Error('Unsafe address');address=r.address}catch{return blank('dns_unresolved')}finally{clearTimeout(timer)}
 const options={domain,address,httpsRequest,httpRequest,now},[secure,insecure]=await Promise.all([head({...options,path:transportPath,tls:true}),head({...options,path:transportPath,tls:false})]);
 const certificate=secure.certificate??null,https=secure.status===200&&!!certificate&&!secure.reason,redirect=[301,302,307,308].includes(insecure.status)&&safeHeader(insecure.headers,'location')==='https://'+domain+transportPath,strict=hsts(secure.headers);
 const reason=secure.reason??(!https?'https_unavailable':!redirect?'redirect_not_verified':!strict?'hsts_missing':null);
 if(!https)return {...blank(reason??'https_unavailable'),certificate,https,redirect,hsts:strict};
 let next=0;const rows=new Array(paths.length);await Promise.all(Array.from({length:Math.min(3,paths.length)},async()=>{while(next<paths.length){const i=next++,p=paths[i],path=target==='standard'?'/sites/'+projectId+'/'+p:p==='index.html'?'/':'/'+p;const response=await head({...options,path,tls:true});rows[i]=pageResult(p,response,release,indexable)}}));
 return {certificate,https,redirect,hsts:strict,reason,rows}
}
