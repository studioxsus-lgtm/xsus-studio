// Explicit, expiring business capabilities on the existing XSUS identity and disk.
// These are separate from V6 generated-collection memberships.
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,open,rename,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const rev=v=>Number.isSafeInteger(v)&&v>=0;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const hash=v=>createHash('sha256').update(v).digest('hex');
export const businessScopes=Object.freeze(['messages','bookings','fulfillment','inventory']);
const auditLimit=100;
const validScopes=v=>Array.isArray(v)&&v.length>0&&v.length<=businessScopes.length&&new Set(v).size===v.length&&v.every(s=>businessScopes.includes(s));
export const eligibleBusinessScopes=f=>businessScopes.filter(k=>k==='messages'?f.contact:k==='bookings'?f.booking:f.catalog);
const empty=owner=>({version:1,owner,revision:0,members:[],audit:[],omitted:0});
function validate(s){
 if(!exact(s,['version','owner','revision','members','audit','omitted'])||s.version!==1||!uuid(s.owner)||!rev(s.revision)||!rev(s.omitted)||!Array.isArray(s.members)||s.members.length>50||new Set(s.members.map(m=>m.accountId)).size!==s.members.length||s.members.some(m=>!exact(m,['accountId','scopes','sourceRevision','expiresOn'])||!uuid(m.accountId)||m.accountId===s.owner||!validScopes(m.scopes)||!rev(m.sourceRevision)||m.sourceRevision<1||!day(m.expiresOn))||!Array.isArray(s.audit)||s.audit.length>auditLimit||s.audit.some(a=>!exact(a,['action','accountId','scopes','sourceRevision','expiresOn','at','revision'])||!['grant','revoke'].includes(a.action)||!uuid(a.accountId)||!validScopes(a.scopes)||!rev(a.sourceRevision)||a.sourceRevision<1||!day(a.expiresOn)||!stamp(a.at)||!rev(a.revision)||a.revision<1||a.revision>s.revision)||s.audit.length+s.omitted!==s.revision)throw Error('Invalid business access storage');
 return s
}
export function createBusinessAccess({directory,clock=Date.now}={}){
 const root=resolve(directory),loc=id=>{if(!uuid(id))throw TypeError('Invalid project id');return join(root,id+'.json')};
 async function read(id,owner){
  let raw;try{raw=await readFile(loc(id),'utf8')}catch(e){if(e.code==='ENOENT')return owner?empty(owner):null;throw e}
  if(Buffer.byteLength(raw)>100000)throw Error('Invalid business access storage');const {state,sha256}=JSON.parse(raw);
  if(hash(JSON.stringify([id,state]))!==sha256)throw Error('Invalid business access storage');
  validate(state);if(owner&&state.owner!==owner)throw Error('Not found');return state
 }
 async function write(id,s){
  validate(s);await mkdir(root,{recursive:true,mode:0o700});const path=loc(id),temp=path+'.'+randomUUID()+'.tmp';let f;
  try{f=await open(temp,'wx',0o600);await f.writeFile(JSON.stringify({state:s,sha256:hash(JSON.stringify([id,s]))}));await f.sync();await f.close();f=null;await rename(temp,path)}finally{await f?.close();await rm(temp,{force:true})}
 }
 return Object.freeze({read,async mutate(id,owner,sourceRevision,features,input){
  const fields=['action','accountId','sourceRevision','expectedRevision','approved'];
  if(!uuid(owner)||!input||!uuid(input.accountId)||input.accountId===owner||!rev(sourceRevision)||sourceRevision<1||input.sourceRevision!==sourceRevision||!rev(input.expectedRevision)||input.approved!==true)throw TypeError('Invalid business access grant');
  const s=await read(id,owner);if(s.revision!==input.expectedRevision)throw Error('Revision conflict');const prior=s.members.find(m=>m.accountId===input.accountId),now=clock(),at=new Date(now).toISOString();let member;
  if(input.action==='grant'){
   if(!exact(input,[...fields,'scopes','expiresOn'])||!validScopes(input.scopes)||input.scopes.some(k=>!eligibleBusinessScopes(features).includes(k))||!day(input.expiresOn)||Date.parse(input.expiresOn+'T00:00Z')<=now||Date.parse(input.expiresOn+'T00:00Z')>now+90*86400000)throw TypeError('Invalid business access grant');
   if(s.members.length>=50&&!prior)throw Error('Project access quota exceeded');
   member={accountId:input.accountId,scopes:[...input.scopes].sort(),sourceRevision,expiresOn:input.expiresOn};
   s.members=s.members.filter(m=>m.accountId!==member.accountId);s.members.push(member)
  }else if(input.action==='revoke'){
   if(!exact(input,fields))throw TypeError('Invalid business access grant');if(!prior)throw Error('Not found');member=prior;s.members=s.members.filter(m=>m.accountId!==prior.accountId)
  }else throw TypeError('Invalid business access grant');
  s.revision++;s.audit.push({action:input.action,...member,at,revision:s.revision});if(s.audit.length>auditLimit){s.audit.shift();s.omitted++}await write(id,s);return s
 }})
}
export function activeMember(state,accountId,sourceRevision,features,now=Date.now()){
 const m=state?.members.find(m=>m.accountId===accountId);
 if(!m||m.sourceRevision!==sourceRevision||Date.parse(m.expiresOn+'T00:00Z')<=now||m.scopes.some(k=>!eligibleBusinessScopes(features).includes(k)))throw Error('Not found');
 return m
}
const allowed=(scope,action,p)=>scope==='messages'?action==='contact.read':scope==='bookings'?action==='booking.status'&&['confirmed','declined','cancelled'].includes(p?.status):scope==='fulfillment'?action==='order.status'&&['confirmed','fulfilled'].includes(p?.status):scope==='inventory'?action==='inventory.receive':false;
export function authorizeBusinessMutation(member,input){
 if(!exact(input,['action','payload','expectedRevision','requestId','sourceRevision','accessRevision'])||!rev(input.expectedRevision)||!uuid(input.requestId)||!member.scopes.some(k=>allowed(k,input.action,input.payload)))throw Error('Not found');
}
// Explicit allowlist; never forward operations snapshot, billing, CRM, audit or prices.
export function businessPortalView(context,records,id){
 const {member,accessRevision,sourceRevision}=context,s=member.scopes,has=k=>s.includes(k),pick=(r,ks)=>Object.fromEntries(ks.map(k=>[k,r[k]]));
 const out={version:1,projectId:id,publicAccess:false,role:'employee',scopes:[...s],expiresOn:member.expiresOn,sourceRevision,accessRevision,revision:records.revision};
 if(has('messages'))out.messages=records.contacts.map(r=>pick(r,['id','name','email','message','status']));
 if(has('bookings'))out.bookings=records.reservations.map(r=>({...pick(r,['id','name','email','slot','quantity','status']),timeZone:r.timeZone??'UTC'}));
 if(has('fulfillment'))out.orders=records.orders.map(r=>({...pick(r,['id','name','email','status']),items:r.items.map(i=>pick(i,['name','quantity']))}));
 if(has('inventory'))out.inventory=records.inventory.products.map(r=>({...pick(r,['id','available','reserved','onHand','low']),name:records.catalog.find(c=>c.id===r.id).name}));
 return out
}
export const staffAuditView=s=>structuredClone(s.staffAudit??{version:1,entries:[],omitted:0});
export function validateStaffAudit(s){
 if(s.staffAudit===undefined)return;const a=s.staffAudit;
 if(!exact(a,['version','entries','omitted'])||a.version!==1||!rev(a.omitted)||!Array.isArray(a.entries)||a.entries.length>auditLimit||a.entries.some(e=>!exact(e,['accountId','scope','action','targetId','requestId','at','revision'])||!uuid(e.accountId)||!businessScopes.includes(e.scope)||!['contact.read','booking.status.confirmed','booking.status.declined','booking.status.cancelled','order.status.confirmed','order.status.fulfilled','inventory.receive'].includes(e.action)||!uuid(e.targetId)||!uuid(e.requestId)||!stamp(e.at)||!rev(e.revision)||e.revision<1||e.revision>s.revision))throw Error('Invalid staff audit storage')
}
export function recordStaffAction(s,actor,input,now){
 const scope=actor.scopes.find(k=>allowed(k,input.action,input.payload));if(!uuid(actor.accountId)||!scope)throw Error('Not found');
 const a=s.staffAudit??={version:1,entries:[],omitted:0};
 a.entries.push({accountId:actor.accountId,scope,action:input.action+(input.action.endsWith('.status')?'.'+input.payload.status:''),targetId:input.payload.id,requestId:input.requestId,at:new Date(now).toISOString(),revision:s.revision});
 if(a.entries.length>auditLimit){a.entries.shift();a.omitted++}validateStaffAudit(s)
}
