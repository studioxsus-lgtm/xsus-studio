import {mkdir,readFile,rename,unlink,open,readdir,rm} from 'node:fs/promises';
import {resolve,join,relative} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createSourceEditor} from './source-editor.mjs';
import {journalLimit,journalEntry,decisionEntries,validateJournal,checkpointAt,journalView} from './decision-journal.mjs';
import {normalizeOrigin,normalizeVersionContext,sourceDigest,versionContext,changedPaths} from './project-memory.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
const seal=(revision,sha256,context)=>hash(JSON.stringify([revision,sha256,context]));
export function createVersionStore({directory,verifyIdentity,maxVersions=20}={}){
 if(typeof directory!=='string'||!directory||typeof verifyIdentity!=='function'||!Number.isInteger(maxVersions)||maxVersions<1||maxVersions>50)throw TypeError('Invalid version store');
 const root=resolve(directory);
 function ownerLocation(owner,id){if(typeof owner!=='string'||!owner||typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(id))throw TypeError('Invalid project id');return join(root,hash(owner),id+'.json')}
 async function location(token,id){const user=await verifyIdentity(token);if(typeof user?.id!=='string'||!user.id)throw Error('Unauthorized');return ownerLocation(user.id,id)}
 async function read(path){
  let raw;try{raw=await readFile(path,'utf8')}catch(e){if(e.code==='ENOENT')return {revision:0,versions:[]};throw e}
  const {tenantSeal,...data}=JSON.parse(raw);if(tenantSeal!==undefined&&tenantSeal!==hash(JSON.stringify([relative(root,path),data])))throw Error('Integrity failure');if(!Number.isSafeInteger(data.revision)||!Array.isArray(data.versions)||data.versions.length>maxVersions)throw Error('Invalid history');
  if(data.origin!==undefined){if(typeof data.initialDigest!=='string'||!/^[a-f0-9]{64}$/.test(data.initialDigest)||hash(JSON.stringify([data.initialDigest,data.origin]))!==data.originSha256)throw Error('Integrity failure');normalizeOrigin(data.origin)}
  for(const v of data.versions){if(hash(JSON.stringify(v.files))!==v.sha256)throw Error('Integrity failure');if(v.context!==undefined||v.contextSha256!==undefined){if(v.context===undefined||seal(v.revision,v.sha256,v.context)!==v.contextSha256)throw Error('Integrity failure');normalizeVersionContext(v.context,v.files);if(v.context.development&&v.context.development.baseRevision!==v.revision-1)throw Error('Integrity failure')}}
  if(data.journal!==undefined||data.journalSha256!==undefined){
   if(data.journal===undefined||hash(JSON.stringify([data.revision,data.journal]))!==data.journalSha256)throw Error('Integrity failure');
   validateJournal(data.journal,data.revision);
   for(const v of data.versions){const e=data.journal.find(x=>x.revision===v.revision);if(!e||e.sha256!==v.sha256)throw Error('Integrity failure')}
  }
  return data;
 }
 async function locked(path,expected,work){
  await mkdir(resolve(path,'..'),{recursive:true,mode:0o700});let lock;
  try{lock=await open(path+'.lock','wx',0o600)}catch(e){if(e.code==='EEXIST')throw Error('Revision conflict');throw e}
  const temp=path+'.'+randomUUID()+'.tmp';let h;
  try{
   const data=await read(path);if(data.revision!==expected)throw Error('Revision conflict');const result=work(data),raw=JSON.stringify({...result.next,tenantSeal:hash(JSON.stringify([relative(root,path),result.next]))});
   if(Buffer.byteLength(raw)>30000000)throw Error('History quota exceeded');
   h=await open(temp,'wx',0o600);await h.writeFile(raw);await h.sync();await h.close();h=null;await rename(temp,path);return result.value;
  }finally{if(h)await h.close();try{await unlink(temp)}catch(e){if(e.code!=='ENOENT')throw e}finally{await lock.close();await unlink(path+'.lock')}}
 }
 function newEntry(data,files,context){
  const revision=data.revision+1,sha256=hash(JSON.stringify(files)),entry={revision,files,sha256,context,contextSha256:seal(revision,sha256,context)};
  const journal=[...decisionEntries(data),journalEntry(entry)].slice(-journalLimit);
  validateJournal(journal,revision);
  return {next:{...data,revision,versions:[...data.versions,entry].slice(-maxVersions),journal,journalSha256:hash(JSON.stringify([revision,journal]))},value:{revision,sha256,publicationAuthorized:false}};
 }
 return Object.freeze({
 // Internal-only read, called after server-side project membership authorization.
 async snapshotForOwner(owner,id){return structuredClone(await read(ownerLocation(owner,id)))},
 async recoverNewProject(owner,id,snapshot){
  const path=ownerLocation(owner,id);
  await locked(path,0,data=>{if(data.origin!==undefined||data.versions.length)throw Error('Revision conflict');
   if(!snapshot||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<0||!Array.isArray(snapshot.versions)||snapshot.versions.length>maxVersions||snapshot.revision>0&&snapshot.versions.at(-1)?.revision!==snapshot.revision)throw Error('Backup integrity failure');
   for(const v of snapshot.versions)createSourceEditor(v.files);
   return {next:structuredClone(snapshot),value:true}
  });
  const result=await read(path);if(JSON.stringify(result)!==JSON.stringify(snapshot))throw Error('Backup integrity failure');return result;
 },
 async discardRecovery(owner,id){const path=ownerLocation(owner,id),dir=resolve(path,'..');await rm(path,{force:true});await rm(path+'.lock',{force:true});let files;try{files=await readdir(dir)}catch(e){if(e.code==='ENOENT')return;throw e}for(const name of files)if(name.startsWith(id+'.json.')&&name.endsWith('.tmp'))await rm(join(dir,name),{force:true})},
 async currentForOwner(owner,id){const d=await read(ownerLocation(owner,id));const v=d.versions.at(-1);if(!v||v.revision!==d.revision)throw Error('Not found');return {revision:v.revision,files:v.files}},
 async initialize(token,id,files,origin){const initialDigest=sourceDigest(files),normalized=normalizeOrigin(origin);return locked(await location(token,id),0,data=>{if(data.origin!==undefined)throw Error('Revision conflict');return {next:{...data,origin:normalized,initialDigest,originSha256:hash(JSON.stringify([initialDigest,normalized]))},value:{revision:0}}})},
 async save(token,id,files,expected,context){const copy=createSourceEditor(files).snapshot().files;return locked(await location(token,id),expected,data=>{
  const before=data.versions.at(-1)?.files??{};
  const selected=context?normalizeVersionContext(context,copy):versionContext(copy,data.revision===0&&data.initialDigest===sourceDigest(copy)?'generated':'manual',{changedPaths:changedPaths(before,copy)});
  if(selected.development&&selected.development.baseRevision!==expected)throw Error('Revision conflict');
  return newEntry(data,copy,selected)
 })},
 async decisionMemory(token,id,revision){const d=await read(await location(token,id));if(!d.versions.some(v=>v.revision===revision))throw Error('Version not found');return journalView(d,revision)},
 async decisionCheckpoint(token,id,revision,expected){const d=await read(await location(token,id));if(d.revision!==expected)throw Error('Revision conflict');return checkpointAt(d,revision)},
 async list(token,id){const d=await read(await location(token,id));return {revision:d.revision,versions:d.versions.map(({revision,sha256})=>({revision,sha256}))}},
 async get(token,id,revision){const d=await read(await location(token,id));const v=d.versions.find(x=>x.revision===revision);if(!v)throw Error('Version not found');const {contextSha256,...entry}=v;return {...entry,...(d.origin?{origin:d.origin}:{}),publicationAuthorized:false}},
 async restore(token,id,revision,expected){return locked(await location(token,id),expected,d=>{const v=d.versions.find(x=>x.revision===revision);if(!v)throw Error('Version not found');const files=createSourceEditor(v.files).snapshot().files,context=versionContext(files,'restore',{focus:v.context?.focus??null,changedPaths:changedPaths(d.versions.at(-1)?.files??{},files),restoredFrom:revision});return newEntry(d,files,context)})},
 async clearFocus(token,id,expected){return locked(await location(token,id),expected,d=>{
  const v=d.versions.at(-1);if(!v)throw Error('Version not found');const context=v.context?{...v.context,focus:null}:versionContext(v.files,'manual');
  const entry={...v,context,contextSha256:seal(v.revision,v.sha256,context)};
  return {next:{...d,versions:[...d.versions.slice(0,-1),entry]},value:{revision:expected,publicationAuthorized:false}}
 })}
 });
}
