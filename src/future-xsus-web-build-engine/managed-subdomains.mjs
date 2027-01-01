import {mkdir,readFile,open,rename,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {verifyHostingRoute} from './domain-binding.mjs';
import {createHostingRenewals,hostingDue,validLease,renewalView,safeHostingProbe,successfulLease,failedLease} from './domain-renewal.mjs';

// A dedicated platform-managed namespace, not the apex or existing XSUS modules.
// No registration, wildcard provisioning or DNS writes occur here.
export const MANAGED_SUBDOMAIN_BASE='sites.xsusstudio.com';
const RESERVED=new Set(['www','admin','administrator','api','auth','login','account','accounts','mail','smtp','imap','pop','ftp','dns','ns1','ns2','cdn','static','assets','status','help','support','dashboard','render','xsus','xsusstudio','studio','ai','app','web','game','logo','domain','sites','site','billing','payment','security','test','localhost','root','system','settings','docs','blog','www1','www2','autodiscover','autoconfig','postmaster','abuse','staging','production','dev','preview']);
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const MAX=1000,MAX_RETIRED=5000;
export const managedHost=host=>typeof host==='string'&&(host===MANAGED_SUBDOMAIN_BASE||host.endsWith('.'+MANAGED_SUBDOMAIN_BASE));
export function normalizeSubdomainLabel(raw){
 if(typeof raw!=='string'||raw!==raw.trim().toLowerCase()||! /^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/.test(raw)||raw.startsWith('xn--')||RESERVED.has(raw)||/^\d+$/.test(raw))throw TypeError('Invalid subdomain label');
 return raw
}
const hostname=label=>label+'.'+MANAGED_SUBDOMAIN_BASE;
const expectedKeys=(input,keys)=>input&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).length===keys.length&&keys.every(k=>Object.hasOwn(input,k));
export function createManagedSubdomains({directory,clock=Date.now,probe=verifyHostingRoute}={}){
 if(typeof directory!=='string'||!directory||typeof clock!=='function'||typeof probe!=='function')throw TypeError('Invalid subdomain storage');
 const root=resolve(directory),file=join(root,'managed.json');let tail=Promise.resolve();
 const bindingStamp=r=>hash([r.owner,r.project,hostname(r.label),r.proof,r.revision]);
 const renewals=createHostingRenewals();
 async function read(){let raw;try{raw=await readFile(file,'utf8')}catch(e){if(e.code==='ENOENT')return {rows:[],retired:[]};throw e}
  if(Buffer.byteLength(raw)>3000000)throw Error('Invalid subdomain storage');const env=JSON.parse(raw);
  if(!env.data||!Array.isArray(env.data.rows)||!Array.isArray(env.data.retired)||env.data.rows.length>MAX||env.data.retired.length>MAX_RETIRED||env.sha256!==hash(env.data))throw Error('Invalid subdomain storage');
  return env.data
 }
 async function write(data){const raw=JSON.stringify({data,sha256:hash(data)});if(Buffer.byteLength(raw)>3000000)throw Error('Subdomain capacity exceeded');await mkdir(root,{mode:0o700,recursive:true});const temp=file+'.'+randomUUID()+'.tmp';let h;try{h=await open(temp,'wx',0o600);await h.writeFile(raw);await h.sync();await h.close();h=null;await rename(temp,file)}finally{await h?.close();await rm(temp,{force:true})}}
 function serial(fn){const run=tail.then(fn);tail=run.catch(()=>{});return run}
 function owned(data,owner,id){if(typeof owner!=='string'||!owner||owner.length>200||!uuid(id))throw TypeError('Invalid subdomain identity');const row=data.rows.find(r=>r.project===id);if(row&&row.owner!==owner)throw Error('Not found');return row}
 function state(r){const bound=!!r&&r.stage!=='unbound';return {version:1,base:MANAGED_SUBDOMAIN_BASE,stage:r?.stage??'unbound',revision:r?.revision??0,label:bound?r.label:null,domain:bound?hostname(r.label):null,activeUrl:r?.stage==='active'&&r.verifiedUntil>clock()?'https://'+hostname(r.label)+'/':null,verifiedAt:bound?r.verifiedAt??null:null,hostingReason:bound&&r.stage!=='active'?r.hostingReason??null:null,renewal:renewalView(bound?r:null)}}
 function upsert(data,row){data.rows=data.rows.filter(r=>r.project!==row.project);data.rows.push(row)}
 async function update(owner,id,expected,fn){return serial(async()=>{const data=await read(),r=owned(data,owner,id);if((r?.revision??0)!==expected)throw Error('Revision conflict');const row=await fn(data,r);upsert(data,row);await write(data);return state(row)})}
 async function activate(owner,id,expected,r,{automatic=false}={}){
  const result=await safeHostingProbe(probe,hostname(r.label),r.proof);return update(owner,id,expected,(_data,current)=>{
   if(!current||current.proof!==r.proof||current.stage==='unbound')throw Error('Revision conflict');
   const now=clock(),lease=result.status==='verified'?{stage:'active',everActive:true,verifiedAt:now,...successfulLease(now)}:failedLease(current,now,result.reason,'reserved',{automatic});
   return {...current,revision:expected+1,...lease}
  })
 }
 function renew(r){return renewals.run(r,()=>activate(r.owner,r.project,r.revision,r,{automatic:true}))}
 return Object.freeze({
  async get(owner,id){return state(owned(await read(),owner,id))},
  async renewDue(eligible){return renewals.due((await read()).rows,clock,eligible,renew)},
  async mutate(owner,id,input){
   const expected=input?.expectedRevision;if(!Number.isSafeInteger(expected)||expected<0)throw TypeError('Invalid subdomain action');
   if(input.action==='reserve-subdomain'){
    if(!expectedKeys(input,['action','expectedRevision','label']))throw TypeError('Invalid subdomain action');
    const label=normalizeSubdomainLabel(input.label);
    return update(owner,id,expected,(data,prior)=>{
     if(prior?.stage==='active'||prior?.stage==='reserved')throw Error('Disconnect subdomain first');
     if(data.rows.some(r=>r.label===label&&r.stage!=='unbound'&&r.project!==id)||data.retired.some(r=>r.label===label&&r.project!==id))throw Error('Subdomain already reserved');
     if(!prior&&data.rows.length>=MAX)throw Error('Subdomain capacity exceeded');
     return {owner,project:id,label,stage:'reserved',revision:expected+1,proof:randomBytes(24).toString('hex'),everActive:data.retired.some(r=>r.label===label&&r.project===id),verifiedUntil:0,verifiedAt:null,hostingReason:null,renewalApproved:false}
    })
   }
   if(!expectedKeys(input,['action','expectedRevision','approved'])||input.approved!==true)throw TypeError('Subdomain approval required');
   if(input.action==='release-subdomain')return update(owner,id,expected,(data,r)=>{
    if(!r||r.stage==='unbound')throw Error('Invalid subdomain transition');
    if(r.everActive&&!data.retired.some(x=>x.label===r.label&&x.project===id)){
     if(data.retired.length>=MAX_RETIRED)throw Error('Subdomain capacity exceeded');data.retired.push({label:r.label,project:id})
    }
    return {owner,project:id,stage:'unbound',revision:expected+1}
   });
   if(input.action==='activate-subdomain'){
    const r=owned(await read(),owner,id);if(!r||r.revision!==expected)throw Error('Revision conflict');if(r.stage==='unbound')throw Error('Invalid subdomain transition');
    return activate(owner,id,expected,r)
   }
   throw TypeError('Invalid subdomain action')
  },
  async route(host,path,{includeOwner=false,eligible=async()=>true}={}){
   if(!managedHost(host)||host===MANAGED_SUBDOMAIN_BASE)return null;const label=host.slice(0,-MANAGED_SUBDOMAIN_BASE.length-1);
   try{normalizeSubdomainLabel(label)}catch{return null}
   const r=(await read()).rows.find(x=>x.label===label&&x.stage!=='unbound');if(!r||!await eligible(r.owner,r.project))return null;
   // Proof is available before public access, only to the exact random route.
   if(path==='/.well-known/xsus-domain/'+r.proof)return {proof:'xsus-domain-route='+r.proof,...(includeOwner?{owner:r.owner,project:r.project}:{})};
   if(validLease(r,clock()))return {project:r.project,domain:host,...(includeOwner?{owner:r.owner,bindingStamp:bindingStamp(r)}:{})};
   if(!hostingDue(r,clock()))return null;
   const result=await renew(r);if(!result?.activeUrl)return null;
   const current=owned(await read(),r.owner,r.project);
   return current?.proof===r.proof&&validLease(current,clock())?{project:r.project,domain:host,...(includeOwner?{owner:r.owner,bindingStamp:bindingStamp(current)}:{})}:null
  },
  // Recheck the exact resolved binding at the public write boundary.
  // Hold the store's short transaction lease across the mutation; no DNS probe here.
  withActiveBinding(owner,id,host,stamp,work){return serial(async()=>{const r=owned(await read(),owner,id);if(!validLease(r,clock())||hostname(r.label)!==host||bindingStamp(r)!==stamp)throw Error('Not found');return work()})},
  async activeForProject(id,owner){const r=(await read()).rows.find(x=>x.project===id&&(owner===undefined||x.owner===owner)&&x.stage==='active'&&x.verifiedUntil>clock());return r?hostname(r.label):null}
 })
}
