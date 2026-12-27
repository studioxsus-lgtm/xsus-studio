// Private, explicitly linked customer directory. Matching email is not identity verification.
import {randomUUID} from 'node:crypto';
import {paymentView} from './offline-payments.mjs';
const LIMIT=100,LINK_LIMIT=360,SUGGEST_LIMIT=150,stages=['lead','active','inactive'],kinds=['contact','reservation','order','billing'];
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),keys=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
const text=(v,max,optional=false)=>{if(typeof v!=='string'||v.trim().length>max||(!optional&&!v.trim())||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v))throw TypeError('Invalid CRM field');return v.trim()};
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
function email(v){
 const a=text(v,254),m=/^([^\s@]+)@([^\s@]+\.[^\s@]+)$/.exec(a);if(!m)throw TypeError('Invalid CRM email');
 // Domain is case-insensitive; do not merge local parts, aliases or Gmail plus addresses.
 return m[1]+'@'+m[2].toLowerCase();
}
const raw=s=>s.crm??={version:1,profiles:[]};
const key=(kind,id)=>kind+':'+id;
function sources(s,withPayments=false){
 const rows=new Map(),paid=withPayments?new Map(paymentView(s).documents.map(p=>[p.documentId,p])):new Map();
 function add(kind,r,who,extra={}){
  if(!who?.email)return;let e;try{e=email(who.email)}catch{return}
  rows.set(key(kind,r.id),{kind,id:r.id,email:e,name:who.name,createdAt:r.createdAt,status:r.status,...extra});
 }
 for(const r of s.contacts??[])add('contact',r,r);
 for(const r of s.reservations??[])add('reservation',r,r,{slot:r.slot,quantity:r.quantity,timeZone:r.timeZone??'UTC'});
 for(const r of s.orders??[])add('order',r,r,{currency:r.currency,amountMinor:r.totalMinor});
 for(const r of s.billing?.documents??[]){const p=paid.get(r.id);add('billing',r,r.customer,{currency:r.currency,amountMinor:r.grossMinor,number:r.number,...(p?{paymentStatus:p.status,netPaidMinor:p.netPaidMinor,balanceMinor:p.balanceMinor}:{})})}
 return rows;
}
function profileFields(p){
 if(!stages.includes(p.stage)||!(p.followUpDate===null||day(p.followUpDate)))throw TypeError('Invalid CRM field');
 return {name:text(p.name,120),email:email(p.email),stage:p.stage,note:text(p.note,1000,true),followUpDate:p.followUpDate};
}
function linkedKeys(profiles){return new Set(profiles.flatMap(p=>p.links.map(l=>key(l.kind,l.id))))}
const summary=r=>{const {email:_,...a}=r;return a};
const chronological=(a,b)=>b.createdAt.localeCompare(a.createdAt)||a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id);
export function crmView(s){
 const profiles=s.crm?.profiles??[],rows=sources(s,true),linked=linkedKeys(profiles),ownerEmails=new Set(profiles.map(p=>p.email)),grouped=new Map();
 for(const r of [...rows.values()].sort(chronological)){
  if(ownerEmails.has(r.email))continue;const group=grouped.get(r.email)??{email:r.email,name:r.name,count:0,latestAt:r.createdAt};group.count++;grouped.set(r.email,group);
 }
 const suggestions=[...grouped.values()];
 return {version:1,profiles:profiles.map(p=>{
  const history=p.links.map(l=>rows.get(key(l.kind,l.id))).filter(Boolean).map(summary).sort(chronological);
  const candidates=[...rows.values()].filter(r=>r.email===p.email&&!linked.has(key(r.kind,r.id))).map(summary).sort(chronological);
  return {...structuredClone(p),history,candidates};
 }),suggestions:suggestions.slice(0,SUGGEST_LIMIT),suggestionsOmitted:Math.max(0,suggestions.length-SUGGEST_LIMIT)};
}
export function mutateCrm(s,action,p,now){
 const crm=raw(s),at=new Date(now).toISOString(),fields=['name','email','stage','note','followUpDate'];
 if(action==='crm.followup'){
  if(!keys(p,['id','followUpDate'])||!uuid(p.id)||!day(p.followUpDate))throw TypeError('Invalid CRM follow-up');
  const profile=crm.profiles.find(r=>r.id===p.id);if(!profile)throw Error('Not found');profile.followUpDate=p.followUpDate;profile.updatedAt=at;
 }else if(action==='crm.create'||action==='crm.update'){
  if(!keys(p,action==='crm.create'?fields:['id',...fields]))throw TypeError('Invalid CRM payload');
  const next=profileFields(p),existing=action==='crm.update'?crm.profiles.find(r=>uuid(p.id)&&r.id===p.id):null;
  if(action==='crm.update'&&!existing)throw Error('Not found');
  if(crm.profiles.some(r=>r.id!==existing?.id&&r.email===next.email))throw Error('CRM email already exists');
  if(existing){if(existing.email!==next.email&&existing.links.length)throw Error('Unlink CRM records before changing email');Object.assign(existing,next,{updatedAt:at})}
  else {if(crm.profiles.length>=LIMIT)throw Error('Operational record quota exceeded');crm.profiles.push({id:randomUUID(),...next,createdAt:at,updatedAt:at,links:[]})}
 }else if(action==='crm.link'||action==='crm.unlink'){
  if(!keys(p,['id','kind','recordId'])||!uuid(p.id)||!uuid(p.recordId)||!kinds.includes(p.kind))throw TypeError('Invalid CRM payload');
  const profile=crm.profiles.find(r=>r.id===p.id);if(!profile)throw Error('Not found');
  const sourceKey=key(p.kind,p.recordId);
  if(action==='crm.link'){
   const r=sources(s).get(sourceKey);if(!r||r.email!==profile.email)throw Error('CRM record does not match email');
   const linked=linkedKeys(crm.profiles);if(linked.has(sourceKey))throw Error('CRM record already linked');if(linked.size>=LINK_LIMIT)throw Error('Operational record quota exceeded');
   profile.links.push({kind:p.kind,id:p.recordId});
  }else{
   if(!profile.links.some(l=>key(l.kind,l.id)===sourceKey))throw Error('Not found');profile.links=profile.links.filter(l=>key(l.kind,l.id)!==sourceKey);
  }
  profile.updatedAt=at;
 }else if(action==='crm.remove'){
  if(!keys(p,['id'])||!uuid(p.id))throw TypeError('Invalid CRM payload');const i=crm.profiles.findIndex(r=>r.id===p.id);if(i<0)throw Error('Not found');crm.profiles.splice(i,1);
 }else throw TypeError('Invalid CRM action');
}
export function pruneCrmLink(s,kind,id,now){
 for(const p of s.crm?.profiles??[])if(p.links.some(l=>l.kind===kind&&l.id===id)){p.links=p.links.filter(l=>l.kind!==kind||l.id!==id);p.updatedAt=new Date(now).toISOString()}
}
export function validateCrm(s){
 if(s.crm===undefined)return;const c=s.crm;
 try{
  if(!keys(c,['version','profiles'])||c.version!==1||!Array.isArray(c.profiles)||c.profiles.length>LIMIT||new Set(c.profiles.map(p=>p.id)).size!==c.profiles.length||new Set(c.profiles.map(p=>p.email)).size!==c.profiles.length)throw Error();
  const rows=sources(s),seen=new Set();
  for(const p of c.profiles){
   if(!keys(p,['id','name','email','stage','note','followUpDate','createdAt','updatedAt','links'])||!uuid(p.id)||!stamp(p.createdAt)||!stamp(p.updatedAt)||!Array.isArray(p.links)||p.links.length>LINK_LIMIT)throw Error();
   const q=profileFields(p);if(Object.keys(q).some(k=>q[k]!==p[k]))throw Error();
   for(const l of p.links){if(!keys(l,['kind','id'])||!kinds.includes(l.kind)||!uuid(l.id))throw Error();const k=key(l.kind,l.id);if(seen.has(k)||rows.get(k)?.email!==p.email)throw Error();seen.add(k)}
  }
  if(seen.size>LINK_LIMIT)throw Error();
 }catch{throw Error('Invalid CRM storage')}
}
