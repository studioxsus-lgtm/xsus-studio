import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,open,rename,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const cid=v=>typeof v==='string'&&/^[a-f0-9]{24}$/.test(v);
const hash=v=>createHash('sha256').update(v).digest('hex');
const rev=v=>Number.isSafeInteger(v)&&v>=0;
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const roles=['employee','client'];
const empty=(owner)=>({version:1,owner,revision:0,members:[]});
function check(s){
 if(!exact(s,['version','owner','revision','members'])||s.version!==1||!uuid(s.owner)||!rev(s.revision)||!Array.isArray(s.members)||s.members.length>50||new Set(s.members.map(m=>m.accountId)).size!==s.members.length||s.members.some(m=>!exact(m,['accountId','role','collectionIds','sourceRevision'])||!uuid(m.accountId)||m.accountId===s.owner||!roles.includes(m.role)||!rev(m.sourceRevision)||m.sourceRevision<1||!Array.isArray(m.collectionIds)||!m.collectionIds.length||m.collectionIds.length>8||new Set(m.collectionIds).size!==m.collectionIds.length||!m.collectionIds.every(cid)))throw Error('Invalid project access storage');
 return s;
}
export function eligibleCollections(schemas,role){
 return schemas.filter(c=>c.schema.access==='private'&&(role==='employee'||!c.schema.fields.some(f=>['reference','lookup'].includes(f.type))&&!c.schema.unique.length&&!c.schema.uniqueGroups?.length));
}
export function validateGrant(schemas,role,ids){
 if(!roles.includes(role)||!Array.isArray(ids)||!ids.length||ids.length>8||new Set(ids).size!==ids.length||!ids.every(cid))throw TypeError('Invalid access grant');
 const allowed=eligibleCollections(schemas,role);
 for(const id of ids){const c=allowed.find(c=>c.id===id);if(!c||c.schema.fields.some(f=>f.type==='reference'&&!ids.includes(f.target)))throw TypeError('Invalid access grant')}
}
export function createProjectAccess({directory}={}){
 const root=resolve(directory);
 const location=id=>{if(!uuid(id))throw TypeError('Invalid project id');return join(root,id+'.json')};
 async function read(id,owner){
  let raw;try{raw=await readFile(location(id),'utf8')}catch(e){if(e.code==='ENOENT')return owner?empty(owner):null;throw e}
  if(Buffer.byteLength(raw)>100000)throw Error('Invalid project access storage');
  const {state,sha256}=JSON.parse(raw);if(hash(JSON.stringify([id,state]))!==sha256)throw Error('Invalid project access storage');
  check(state);if(owner&&state.owner!==owner)throw Error('Not found');return state
 }
 async function write(id,state){
  check(state);await mkdir(root,{recursive:true,mode:0o700});const path=location(id),temp=path+'.'+randomUUID()+'.tmp';let f;
  try{f=await open(temp,'wx',0o600);await f.writeFile(JSON.stringify({state,sha256:hash(JSON.stringify([id,state]))}));await f.sync();await f.close();f=null;await rename(temp,path)}finally{await f?.close();await rm(temp,{force:true})}
 }
 // Called only inside the persistent runtime's per-project transaction queue.
 return Object.freeze({read,async mutate(id,owner,sourceRevision,schemas,input){
  if(!uuid(owner)||sourceRevision<1||!input||!uuid(input.accountId)||input.accountId===owner||!rev(input.expectedRevision)||input.sourceRevision!==sourceRevision)throw TypeError('Invalid access grant');
  const state=await read(id,owner);if(state.revision!==input.expectedRevision)throw Error('Revision conflict');
  if(input.action==='grant'){
   if(!exact(input,['action','accountId','role','collectionIds','expectedRevision','sourceRevision','approved'])||input.approved!==true)throw TypeError('Invalid access grant');
   validateGrant(schemas,input.role,input.collectionIds);
   if(state.members.length>=50&&!state.members.some(m=>m.accountId===input.accountId))throw Error('Project access quota exceeded');
   state.members=state.members.filter(m=>m.accountId!==input.accountId);
   state.members.push({accountId:input.accountId,role:input.role,collectionIds:[...input.collectionIds],sourceRevision});
  }else if(input.action==='revoke'){
   if(!exact(input,['action','accountId','expectedRevision','sourceRevision','approved'])||input.approved!==true)throw TypeError('Invalid access grant');
   if(!state.members.some(m=>m.accountId===input.accountId))throw Error('Not found');
   state.members=state.members.filter(m=>m.accountId!==input.accountId)
  }else throw TypeError('Invalid access grant');
  state.revision++;await write(id,state);return state
 }})
}
