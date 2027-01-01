import {mkdir,readFile,open,rename,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {request} from 'node:https';
import {normalizeDomain} from '../future-xsus-domain-engine/index.mjs';
import {createOwnershipChallenge,verifyOwnership} from '../future-xsus-domain-engine/ownership.mjs';
import {resolvePublicTarget,isPublicIPv4} from '../future-xsus-domain-engine/network.mjs';
import {createHostingRenewals,hostingDue,validLease,renewalView,safeHostingProbe,successfulLease,failedLease,HOSTING_LEASE} from './domain-renewal.mjs';
// Domain functions are pinned, unmodified modules from the independent XSUS Domain
// engine. The adapter owns only project binding, persistence and hosting verification.
export const DOMAIN_ENGINE_REVISION='b9a0107f65107917ab7f70609084e102c30a4f80';
const TARGET='future-xsus-web-build-engine.onrender.com',APEX_IP='216.24.57.1';
const MAX=1000,VERIFIED_PENDING=7*HOSTING_LEASE;
const hash=v=>createHash('sha256').update(v).digest('hex');
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
function hostName(raw){const domain=normalizeDomain(raw);if(domain===TARGET||domain.endsWith('.onrender.com')||domain==='xsusstudio.com'||domain==='www.xsusstudio.com'||domain==='sites.xsusstudio.com'||domain.endsWith('.sites.xsusstudio.com')||domain.endsWith('.localhost')||domain.endsWith('.local')||domain.endsWith('.internal'))throw TypeError('Reserved domain');return domain}
export function normalizeCustomHost(value){return hostName(value)}
// A valid certificate alone could be served by another provider. Pin a public IP,
// require TLS identity and our exact random proof resource, and never follow redirects.
export async function verifyHostingRoute(domain,token,{resolve=resolvePublicTarget,httpsRequest=request}={}){
 let target,timer;try{target=await Promise.race([resolve(domain),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('DNS timeout')),4000);timer.unref?.()})]);if(!target||target.domain!==domain||!isPublicIPv4(target.address))throw Error('Unsafe address')}catch{return {status:'not_ready',reason:'dns_unresolved'}}finally{clearTimeout(timer)};
 return new Promise(done=>{let req,timer,finished=false;const finish=v=>{if(finished)return;finished=true;clearTimeout(timer);req?.destroy();done(v)};
  try{const expected='xsus-domain-route='+token;
   req=httpsRequest({hostname:domain,servername:domain,port:443,path:'/.well-known/xsus-domain/'+token,method:'GET',agent:false,family:4,autoSelectFamily:false,lookup:(_host,_opts,cb)=>cb(null,target.address,4),rejectUnauthorized:true,minVersion:'TLSv1.2',headers:{Accept:'text/plain'}},res=>{
    if(res.statusCode!==200)return finish({status:'not_ready',reason:'route_not_verified'});
    let value='';res.setEncoding('utf8');res.on('data',chunk=>{value+=chunk;if(value.length>256)finish({status:'not_ready',reason:'invalid_response'})});res.on('end',()=>finish(value===expected?{status:'verified'}:{status:'not_ready',reason:'route_not_verified'}));res.on('error',()=>finish({status:'not_ready',reason:'connection_failed'}));
   });req.on('error',()=>finish({status:'not_ready',reason:'tls_or_connection'}));timer=setTimeout(()=>finish({status:'not_ready',reason:'timeout'}),6000);req.end()
  }catch{finish({status:'not_ready',reason:'connection_failed'})}
 })
}
export function createDomainBindings({directory,clock=Date.now,challenge=createOwnershipChallenge,verify=verifyOwnership,probe=verifyHostingRoute}={}){
 if(typeof directory!=='string'||!directory)throw TypeError('Invalid domain storage');
 const root=resolve(directory),file=join(root,'bindings.json');let tail=Promise.resolve();
 async function read(){let raw;try{raw=await readFile(file,'utf8')}catch(e){if(e.code==='ENOENT')return [];throw e}
  if(Buffer.byteLength(raw)>3000000)throw Error('Invalid domain storage');const env=JSON.parse(raw);if(!Array.isArray(env.rows)||env.rows.length>MAX||env.sha256!==hash(JSON.stringify(env.rows)))throw Error('Invalid domain storage');return env.rows
 }
 async function write(rows){await mkdir(root,{mode:0o700,recursive:true});const raw=JSON.stringify({rows,sha256:hash(JSON.stringify(rows))}),temp=file+'.'+randomUUID()+'.tmp';let h;try{h=await open(temp,'wx',0o600);await h.writeFile(raw);await h.sync();await h.close();h=null;await rename(temp,file)}finally{await h?.close();await rm(temp,{force:true})}}
 function serial(fn){const run=tail.then(fn);tail=run.catch(()=>{});return run}
 const scoped=(rows,owner,id)=>{if(typeof owner!=='string'||!owner||owner.length>128||!uuid(id))throw TypeError('Invalid domain identity');return rows.find(r=>r.owner===owner&&r.project===id)};
 function status(r){if(!r)return {stage:'unbound',revision:0,domain:null,activeUrl:null,engineRevision:DOMAIN_ENGINE_REVISION,renewal:renewalView(null)};
  return {stage:r.stage,revision:r.revision,domain:r.domain,recordName:r.challenge.recordName,token:r.challenge.token,expiresAt:r.challenge.expiresAt,verifiedAt:r.verifiedAt??null,hostingReason:r.stage==='active'?null:r.hostingReason??null,dnsTarget:TARGET,apexAddress:APEX_IP,activeUrl:r.stage==='active'&&r.verifiedUntil>clock()?'https://'+r.domain+'/':null,engineRevision:DOMAIN_ENGINE_REVISION,renewal:renewalView(r)}
 }
 async function replace(owner,id,expected,apply){return serial(async()=>{const rows=await read(),r=scoped(rows,owner,id);if((r?.revision??0)!==expected)throw Error('Revision conflict');const next=await apply(rows,r);await write(next.rows);return status(next.record)})}
 async function proof(r,renew=false){return verify(renew?{...r.challenge,expiresAt:clock()+60000}:r.challenge,{accountId:r.owner,domain:r.domain,now:clock()})}
 const update=(rows,r,next)=>({rows:rows.map(x=>x===r?next:x),record:next});
 const expires=r=>r.stage==='pending_dns'?r.challenge.expiresAt:(r.verifiedAt??0)+VERIFIED_PENDING;
 const bindingStamp=r=>hash(JSON.stringify([r.owner,r.project,r.domain,r.proof,r.revision]));
 const renewals=createHostingRenewals();
 const same=(current,r)=>{if(!current||current.proof!==r.proof||current.domain!==r.domain)throw Error('Revision conflict')};
 async function activate(r,{automatic=false}={}){
  let ownership;try{ownership=await proof(r,true)}catch{ownership={status:'unknown'}}
  const serving=ownership?.status==='verified'?await safeHostingProbe(probe,r.domain,r.proof):null;
  return replace(r.owner,r.project,r.revision,(rows,current)=>{
   same(current,r);const now=clock();
   let change;
   if(ownership?.status!=='verified'){
    const revoked=ownership?.status!=='unknown';
    change=failedLease(current,now,revoked?'txt_not_verified':'dns_unknown','verified',{automatic,revoked});
   }else if(serving.status==='verified')change={stage:'active',verifiedAt:now,...successfulLease(now)};
   else change={verifiedAt:now,...failedLease(current,now,serving.reason,'verified',{automatic})};
   return update(rows,current,{...current,revision:current.revision+1,...change})
  })
 }
 function renew(r){return renewals.run(r,()=>activate(r,{automatic:true}))}
 return Object.freeze({
  async get(owner,id){return status(scoped(await read(),owner,id))},
  async renewDue(eligible){return renewals.due(await read(),clock,eligible,renew)},
  async mutate(owner,id,input){
   if(!input||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw TypeError('Invalid domain action');
   const expected=input.expectedRevision;
   if(input.action==='begin'){
    const domain=hostName(input.domain);
    return replace(owner,id,expected,(rows,prior)=>{
     if(prior&&prior.stage!=='pending_dns')throw Error('Disconnect domain first');
     if(prior&&prior.domain!==domain)throw Error('Disconnect domain first');
     const other=rows.find(x=>x.domain===domain&&x.project!==id);if(other&&(other.stage==='active'||expires(other)>clock()))throw Error('Domain already reserved');
     const kept=rows.filter(x=>x!==prior&&x!==other);if(kept.length>=MAX)throw Error('Domain capacity exceeded');
     const r={owner,project:id,domain,revision:expected+1,stage:'pending_dns',challenge:challenge(domain,owner,clock()),proof:randomBytes(24).toString('hex'),renewalApproved:false};return {rows:[...kept,r],record:r}
    })
   }
   const r=scoped(await read(),owner,id);if(!r)throw Error('Not found');if(r.revision!==expected)throw Error('Revision conflict');
   if(input.action==='disconnect'){if(input.approved!==true)throw TypeError('Disconnect approval required');return replace(owner,id,expected,(rows,current)=>({rows:rows.filter(x=>x!==current),record:null}))}
   if(input.action==='verify'){
    if(r.stage!=='pending_dns')throw Error('Invalid domain transition');
    if(r.challenge.expiresAt<=clock())throw Error('Domain challenge expired');
    const result=await proof(r);return replace(owner,id,expected,(rows,current)=>{same(current,r);return update(rows,current,{...current,revision:expected+1,...(result.status==='verified'?{stage:'verified',verifiedAt:clock(),hostingReason:null}:{hostingReason:result.status==='unknown'?'dns_unknown':'txt_not_verified'})})})
   }
   if(input.action==='activate'){
    if(input.approved!==true||!['verified','active'].includes(r.stage))throw Error('Invalid domain transition');
    return activate(r)
   }
   throw TypeError('Invalid domain action')
  },
  async route(host,path,{includeOwner=false,eligible=async()=>true}={}){
   let domain;try{domain=hostName(host)}catch{return null}
   const r=(await read()).find(x=>x.domain===domain);if(!r||!await eligible(r.owner,r.project))return null;
   // Proof is available only for a TXT verified binding and only on its exact host.
   if(['verified','active'].includes(r.stage)&&r.verifiedAt+VERIFIED_PENDING>clock()&&path==='/.well-known/xsus-domain/'+r.proof)return {proof:'xsus-domain-route='+r.proof,...(includeOwner?{owner:r.owner,project:r.project}:{})};
   if(validLease(r,clock()))return {project:r.project,domain:r.domain,...(includeOwner?{owner:r.owner,bindingStamp:bindingStamp(r)}:{})};
   if(!hostingDue(r,clock()))return null;
   const result=await renew(r);if(!result?.activeUrl)return null;
   const current=scoped(await read(),r.owner,r.project);
   return current?.proof===r.proof&&validLease(current,clock())?{project:r.project,domain:r.domain,...(includeOwner?{owner:r.owner,bindingStamp:bindingStamp(current)}:{})}:null
  },
  // Recheck the exact resolved binding at the public write boundary.
  // Hold the store's short transaction lease across the mutation; no DNS probe here.
  withActiveBinding(owner,id,host,stamp,work){return serial(async()=>{const r=scoped(await read(),owner,id);if(!validLease(r,clock())||r.domain!==host||bindingStamp(r)!==stamp)throw Error('Not found');return work()})},
  async activeForProject(id,owner){const r=(await read()).find(x=>x.project===id&&(owner===undefined||x.owner===owner)&&x.stage==='active'&&x.verifiedUntil>clock());return r?.domain??null}
 })
}
