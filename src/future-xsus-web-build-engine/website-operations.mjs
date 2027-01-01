import {automationView,mutateAutomation,reconcileAutomation,validateAutomation} from './business-automation.mjs';
import {staffAuditView,validateStaffAudit,recordStaffAction} from './business-security.mjs';
import {crmView,mutateCrm,pruneCrmLink,validateCrm} from './crm.mjs';
import {paymentView,mutatePayment,validatePayments,unresolvedOrderPayments} from './offline-payments.mjs';
import {billingView,mutateBilling,voidOrderBilling,validateBilling} from './invoicing.mjs';
import {inventoryBalances,inventoryView,validateInventory,mutateInventory,recordInventory} from './inventory.mjs';
import {disabledWebsiteFeature} from './requirement-policy.mjs';
import {mkdir,readFile,open,rename,rm,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {validateCommunity,mutateCommunity} from './community-content.mjs';
import {checkout,changeOrderStatus,reservedFor,ownerOrder,orderReceipt} from './order-contract.mjs';
import {pageRole} from './content-grounding.mjs';
import {bookingZone,bookingSchedule,defaultBookingSchedule,localBookingToUtc,utcToBookingLocal,withinSchedule,futureBookingUtc} from './business-time.mjs';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const hash=v=>createHash('sha256').update(v).digest('hex');
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const string=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v))throw TypeError('Invalid operational field');return v.trim()};
const email=v=>{const s=string(v,254);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))throw TypeError('Invalid email');return s};
const keys=(p,allowed)=>{if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==allowed.length||allowed.some(k=>!Object.hasOwn(p,k)))throw TypeError('Invalid operational payload')};
const find=(records,id)=>{if(!uuid(id))throw TypeError('Invalid record ID');const r=records.find(r=>r.id===id);if(!r)throw Error('Not found');return r};
const empty=()=>({version:1,revision:0,capacity:null,bookingTimeZone:'UTC',bookingSchedule:defaultBookingSchedule(),contacts:[],reservations:[],catalog:[],receipts:[],orders:[]});
const MAX_BYTES=262144,MAX_AUTOMATION_BYTES=131072,MAX_RECORDS=100;
export function hasWebsiteFeature(source,feature){
 if(typeof source!=='string'||!['contact','booking','catalog'].includes(feature)||disabledWebsiteFeature(source,feature))return false;
 return new RegExp('<section\\b[^>]*data-xs-feature="'+feature+'"[^>]*>').test(source);
}
export function pageWebsiteFeature(path,source,feature){
 if(typeof source!=='string'||disabledWebsiteFeature(source,feature))return false;
 if(hasWebsiteFeature(source,feature))return true;
 if(/<body\b[^>]*\bdata-xs-flex(?:[\s>])/.test(source))return false;
 const role=pageRole({path,title:''});
 return feature==='contact'?role==='contact':feature==='booking'?['reservations','appointments'].includes(role):feature==='catalog'?['menu','products','tickets'].includes(role):false
}
export function websiteFeatures(files){
 const pages=Object.entries(files).filter(([p,v])=>p.endsWith('.html')&&typeof v==='string');
 return Object.fromEntries(['contact','booking','catalog'].map(feature=>[feature,pages.some(([p,v])=>pageWebsiteFeature(p,v,feature))]));
}
const publicView=s=>({revision:s.revision,capacity:s.capacity,bookingTimeZone:s.bookingTimeZone,bookingSchedule:structuredClone(s.bookingSchedule),contacts:structuredClone(s.contacts),reservations:structuredClone(s.reservations),catalog:structuredClone(s.catalog),orders:s.orders.map(ownerOrder),inventory:inventoryView(s),billing:billingView(s),payments:paymentView(s),crm:crmView(s),automation:automationView(s),...(s.staffAudit!==undefined?{staffAudit:staffAuditView(s)}:{}),...(s.community!==undefined?{community:structuredClone(s.community)}:{})});
function apply(state,action,p,features,now,mediaItems,visitor=false){
 const stamp=new Date(now).toISOString();
 const limit=records=>{if(records.length>=MAX_RECORDS)throw Error('Operational record quota exceeded')};
 const enable=kind=>{if(!features[kind])throw Error('Feature not available for this website')};
 const add=(records,values)=>{limit(records);records.push({id:randomUUID(),createdAt:stamp,...values})};
 const remove=(records,id)=>{const r=find(records,id);records.splice(records.indexOf(r),1)};
 if(action==='contact.create'){
  enable('contact');keys(p,['name','email','message']);add(state.contacts,{name:string(p.name,100),email:email(p.email),message:string(p.message,2000),status:'unread'});
 }else if(action==='contact.read'){
  keys(p,['id']);const r=find(state.contacts,p.id);r.status='read';
 }else if(action==='contact.remove'){
  keys(p,['id']);remove(state.contacts,p.id);pruneCrmLink(state,'contact',p.id,now);
 }else if(action==='booking.configure'){
  enable('booking');const modern=Object.hasOwn(p??{},'timeZone')||Object.hasOwn(p??{},'schedule');keys(p,modern?['capacity','timeZone','schedule']:['capacity']);if(!integer(p.capacity,1,10000))throw TypeError('Invalid capacity');
  const zone=modern?bookingZone(p.timeZone):state.bookingTimeZone,schedule=modern?bookingSchedule(p.schedule):state.bookingSchedule;
  const future=state.reservations.filter(r=>['confirmed','pending'].includes(r.status)&&Date.parse(r.slot+'Z')>now);
  if(zone!==state.bookingTimeZone&&future.length||future.some(r=>!withinSchedule(utcToBookingLocal(r.slot,zone),schedule)))throw Error('Booking configuration has active reservations');
  const usage=new Map();for(const r of future.filter(r=>r.status==='confirmed'))usage.set(r.slot,(usage.get(r.slot)??0)+r.quantity);
  if([...usage.values()].some(n=>n>p.capacity))throw Error('Insufficient capacity');
  state.capacity=p.capacity;state.bookingTimeZone=zone;state.bookingSchedule=schedule;
 }else if(action==='booking.request'){
  enable('booking');const modern=Object.hasOwn(p??{},'timeZone');keys(p,modern?['name','email','slot','quantity','timeZone']:['name','email','slot','quantity']);if(!integer(p.quantity,1,100))throw TypeError('Invalid quantity');
  if(modern&&bookingZone(p.timeZone)!==state.bookingTimeZone||!modern&&state.bookingTimeZone!=='UTC')throw Error('Booking settings changed');
  const local=p.slot,utc=futureBookingUtc(localBookingToUtc(local,state.bookingTimeZone),now);
  if(!withinSchedule(local,state.bookingSchedule))throw Error('Outside booking hours');
  if(visitor){if(state.capacity===null)throw Error('Booking capacity not configured');const used=state.reservations.filter(r=>r.status==='confirmed'&&r.slot===utc).reduce((n,r)=>n+r.quantity,0);if(used+p.quantity>state.capacity)throw Error('Insufficient capacity')}
  add(state.reservations,{name:string(p.name,100),email:email(p.email),slot:utc,timeZone:state.bookingTimeZone,quantity:p.quantity,status:'pending'});
 }else if(action==='booking.status'){
  keys(p,['id','status']);const r=find(state.reservations,p.id);
  if(p.status==='confirmed'){
   enable('booking');if(r.status!=='pending')throw Error('Invalid booking transition');
   if(state.capacity===null)throw Error('Booking capacity not configured');
   futureBookingUtc(r.slot,now);if(!withinSchedule(utcToBookingLocal(r.slot,state.bookingTimeZone),state.bookingSchedule))throw Error('Outside booking hours');const used=state.reservations.filter(x=>x.slot===r.slot&&x.status==='confirmed').reduce((n,x)=>n+x.quantity,0);
   if(used+r.quantity>state.capacity)throw Error('Insufficient capacity');
  }else if(p.status==='declined'){if(r.status!=='pending')throw Error('Invalid booking transition')}
  else if(p.status==='cancelled'){if(!['pending','confirmed'].includes(r.status))throw Error('Invalid booking transition')}
  else throw TypeError('Invalid status');
  r.status=p.status;
 }else if(action==='booking.remove'){
  keys(p,['id']);const r=find(state.reservations,p.id);if(!['declined','cancelled'].includes(r.status))throw Error('Invalid booking transition');remove(state.reservations,p.id);pruneCrmLink(state,'reservation',p.id,now);
 }else if(action.startsWith('automation.')){
  if(visitor)throw Error('Unauthorized');mutateAutomation(state,action,p,now);
 }else if(action.startsWith('crm.')){
  if(visitor)throw Error('Unauthorized');mutateCrm(state,action,p,now);
 }else if(action.startsWith('payment.')){
  if(visitor)throw Error('Unauthorized');mutatePayment(state,action,p,now);
 }else if(action.startsWith('invoice.')){
  if(visitor)throw Error('Unauthorized');if(action==='invoice.create'&&p?.orderId===null)enable('catalog');if(action==='invoice.create'&&unresolvedOrderPayments(state,p?.orderId))throw Error('Resolve offline payments first');mutateBilling(state,action,p,now);
 }else if(action.startsWith('inventory.')){
  enable('catalog');mutateInventory(state,action,p);
 }else if(action==='catalog.create'||action==='catalog.update'){
  enable('catalog');const required=action==='catalog.create'?['name','description','priceMinor','currency','stock']:['id','name','description','priceMinor','currency','stock'];
  if(!p||typeof p!=='object'||Array.isArray(p)||required.some(k=>!Object.hasOwn(p,k))||Object.keys(p).some(k=>!required.includes(k)&&!['category','photoId'].includes(k)))throw TypeError('Invalid operational payload');
  if(!integer(p.priceMinor,0,100000000)||!integer(p.stock,0,1000000)||!['EUR','USD','GBP'].includes(p.currency))throw TypeError('Invalid catalog value');
  const values={name:string(p.name,120),description:string(p.description,1000),priceMinor:p.priceMinor,currency:p.currency,stock:p.stock};
  if(Object.hasOwn(p,'category')){if(typeof p.category!=='string'||p.category.length>80||/[\u0000-\u001f]/u.test(p.category))throw TypeError('Invalid category');values.category=p.category.trim()}
  if(Object.hasOwn(p,'photoId')){if(p.photoId!==null&&!uuid(p.photoId))throw TypeError('Invalid catalog image');values.photoId=p.photoId}

  if(action==='catalog.create')add(state.catalog,values);else {const current=find(state.catalog,p.id);if(p.stock+reservedFor(state.orders,p.id)>1000000)throw Error('Stock reconciliation required');Object.assign(current,values);}
  let bytes=0;for(const item of state.catalog){if(item.photoId){const image=mediaItems.find(i=>i.id===item.photoId);if(!image)throw Error('Catalog image not found');bytes+=image.data.length;}}
  if(bytes>780000)throw Error('Catalog image quota exceeded');
 }else if(action==='catalog.remove'){
  keys(p,['id']);if(reservedFor(state.orders,p.id))throw Error('Active orders exist');remove(state.catalog,p.id);
 }else if(action.startsWith('event.')||action.startsWith('support.')){
  mutateCommunity(state,action,p,features,stamp,randomUUID);
 }else if(action==='order.status'){
  keys(p,['id','status']);if(!uuid(p.id))throw TypeError('Invalid order ID');changeOrderStatus(state,p.id,p.status);if(p.status==='cancelled')voidOrderBilling(state,p.id,now);
 }else throw TypeError('Invalid operational action');
}
// Single-instance persistent Render disk; serialize by exact owner/project path.
// Atomic rename and file fsync prevent partial writes. No auth tokens or public records.
export function createWebsiteOperations({directory,clock=Date.now}={}){
 if(typeof directory!=='string'||!directory||typeof clock!=='function')throw TypeError('Invalid operation storage');
 const root=resolve(directory),chains=new Map();
 function location(owner,id){if(typeof owner!=='string'||!owner||owner.length>200||!uuid(id))throw TypeError('Invalid project identity');return join(root,hash(owner),id+'.json')}
 async function read(path){
  let raw;try{raw=await readFile(path,'utf8')}catch(e){if(e.code==='ENOENT')return empty();throw e}
  if(Buffer.byteLength(raw)>MAX_BYTES+MAX_AUTOMATION_BYTES)throw Error('Invalid operational storage');
  const envelope=JSON.parse(raw),s=envelope.state;
  if(!s||s.version!==1||!integer(s.revision,0,Number.MAX_SAFE_INTEGER)||s.capacity!==null&&!integer(s.capacity,1,10000)||!['contacts','reservations','catalog','receipts'].every(k=>Array.isArray(s[k])&&s[k].length<=MAX_RECORDS)||hash(JSON.stringify(s))!==envelope.sha256)throw Error('Invalid operational storage');
  // Older on-disk envelopes are checked before adding the new field.
  if(s.orders===undefined)s.orders=[];
  if(s.bookingTimeZone===undefined)s.bookingTimeZone='UTC';else bookingZone(s.bookingTimeZone);
  if(s.bookingSchedule===undefined)s.bookingSchedule=defaultBookingSchedule();else s.bookingSchedule=bookingSchedule(s.bookingSchedule);
  if(!Array.isArray(s.orders)||s.orders.length>MAX_RECORDS)throw Error('Invalid operational storage');
  if(s.community!==undefined)validateCommunity(s.community);validateInventory(s);validateBilling(s);validatePayments(s);validateCrm(s);validateStaffAudit(s);validateAutomation(s);
  return s;
 }
 function serialize(path,fn){const previous=chains.get(path)??Promise.resolve();const task=previous.then(fn);const tail=task.catch(()=>{});chains.set(path,tail);void tail.finally(()=>{if(chains.get(path)===tail)chains.delete(path)});return task}
 async function write(path,s){
  const raw=JSON.stringify({state:s,sha256:hash(JSON.stringify(s))});
  const {automation,...domain}=s;
  if(Buffer.byteLength(JSON.stringify({state:domain,sha256:hash(JSON.stringify(domain))}))>MAX_BYTES||Buffer.byteLength(raw)>MAX_BYTES+MAX_AUTOMATION_BYTES)throw Error('Operational record quota exceeded');
  await mkdir(resolve(path,'..'),{recursive:true,mode:0o700});const temp=path+'.'+randomUUID()+'.tmp';let h;
  try{h=await open(temp,'wx',0o600);await h.writeFile(raw);await h.sync();await h.close();h=null;await rename(temp,path)}finally{if(h)await h.close();await rm(temp,{force:true})}
 }
 return Object.freeze({
  async get(owner,id){const path=location(owner,id);await (chains.get(path)??Promise.resolve());return publicView(await read(path))},
  // Internal visitor renderer: fresh validated data, never build CRM,
  // inventory or billing views, never return contact details or orders.
  async deliverySnapshot(owner,id,{booking=false,orders=false}={}){
   if(typeof booking!=='boolean'||typeof orders!=='boolean'||!booking&&!orders)throw TypeError('Invalid delivery snapshot');
   const path=location(owner,id);await (chains.get(path)??Promise.resolve());const s=await read(path),out={};
   if(booking)Object.assign(out,{capacity:s.capacity,bookingTimeZone:s.bookingTimeZone,bookingSchedule:structuredClone(s.bookingSchedule),reservations:s.reservations.filter(r=>r.status==='confirmed').map(({status,slot,quantity})=>({status,slot,quantity}))});
   if(orders)out.catalog=s.catalog.map(({id,name,description,priceMinor,currency,stock,photoId,category})=>({id,name,description,priceMinor,currency,stock,photoId,category}));
   return out
  },
  recoverNewProject(owner,id,snapshot){const path=location(owner,id);return serialize(path,async()=>{
   try{await readFile(path);throw Error('Revision conflict')}catch(e){if(e.code!=='ENOENT')throw e}
   await write(path,structuredClone(snapshot));const result=await read(path);if(JSON.stringify(result)!==JSON.stringify(snapshot))throw Error('Backup integrity failure');return result
  })},
  discardRecovery(owner,id){const path=location(owner,id);return serialize(path,async()=>{await rm(path,{force:true});const dir=resolve(path,'..');let files;try{files=await readdir(dir)}catch(e){if(e.code==='ENOENT')return;throw e}for(const name of files)if(name.startsWith(id+'.json.')&&name.endsWith('.tmp'))await rm(join(dir,name),{force:true})})},
  snapshotForOwner(owner,id){const path=location(owner,id);return serialize(path,async()=>structuredClone(await read(path)))},
  placeOrder(owner,id,input,{reportReplay=false}={}){const path=location(owner,id);return serialize(path,async()=>{const s=await read(path),before=inventoryBalances(s),now=clock();const result=checkout(s,input,now);if(!result.replayed){recordInventory(s,before,'order.reserve',now,result.order.id);reconcileAutomation(s,now);s.revision++;await write(path,s)}const receipt=orderReceipt(result.order);return reportReplay?{receipt,replayed:result.replayed}:receipt})},
  mutate(owner,id,input,features,mediaItems=[],{visitor=false,staff=null}={}){
   const path=location(owner,id);
   if(!input||!uuid(input.requestId)||!integer(input.expectedRevision,0,Number.MAX_SAFE_INTEGER)||typeof input.action!=='string'||input.action.length>40||!features)throw TypeError('Invalid operational request');
   const {requestId,expectedRevision,action,payload}=input;if((visitor||staff)&&action.startsWith('automation.'))throw Error('Unauthorized');const digest=hash(JSON.stringify(staff?[action,payload,staff.accountId]:[action,payload]));
   return serialize(path,async()=>{
    const s=await read(path),prior=s.receipts.find(x=>x.id===requestId);
    if(prior){if(prior.digest!==digest)throw Error('Request ID conflict');return {...publicView(s),replayed:true}}
    if(s.revision!==expectedRevision)throw Error('Revision conflict');const now=clock();
    if(action==='catalog.batch'){
     if(visitor||staff)throw Error('Unauthorized');
     keys(payload,['operations']);if(!Array.isArray(payload.operations)||payload.operations.length<1||payload.operations.length>10)throw TypeError('Invalid operational payload');
     for(const op of payload.operations){keys(op,['action','payload']);if(!['catalog.create','catalog.update'].includes(op.action))throw TypeError('Invalid operational action');const before=inventoryBalances(s);apply(s,op.action,op.payload,features,now,mediaItems);recordInventory(s,before,op.action,now)}
    }else{
     const before=inventoryBalances(s);apply(s,action,payload,features,now,mediaItems,visitor);
     const kind=action==='order.status'?'order.'+payload.status:action;
     recordInventory(s,before,kind,now,action==='order.status'?payload.id:action==='inventory.receive'||action==='inventory.adjust'?payload.reference:null);
    }
    s.revision++;
    if(staff)recordStaffAction(s,staff,input,now);reconcileAutomation(s,now);
    s.receipts=[...s.receipts,{id:requestId,digest}].slice(-MAX_RECORDS);
    await write(path,s);return {...publicView(s),replayed:false};
   });
  }
 });
}
