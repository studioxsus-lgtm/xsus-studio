import {mkdir,readFile,open,rename,unlink,readdir,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {coverImageDimensions} from './embedded-image.mjs';
export const MEDIA_MAX_ITEMS=12,MEDIA_MAX_DATA=65000,MEDIA_MAX_BODY=70000;
const idOk=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const ownerOk=v=>typeof v==='string'&&v.length>0&&v.length<=200;
const hash=v=>createHash('sha256').update(v).digest('hex');
const altOk=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=150&&!/[\u0000-\u001f]/u.test(v);
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
function photo(value,alt){
 const dimensions=typeof value==='string'&&value.length<=MEDIA_MAX_DATA?coverImageDimensions(value):false;
 if(!dimensions||dimensions.width>1280||dimensions.height>1280||!altOk(alt))throw TypeError('Invalid media image');
 return {data:value,alt:alt.trim(),width:dimensions.width,height:dimensions.height,sha256:hash(value)};
}
// Separate owner-scoped sidecar, intentionally not copied into website exports
// or public snapshots. Only a selected, embedded copy can be published later.
export function createMediaLibrary({directory,maxBytes=50000000}={}){
 if(typeof directory!=='string'||!directory||!Number.isSafeInteger(maxBytes)||maxBytes<1000)throw TypeError('Invalid media configuration');
 let chain=Promise.resolve();
 function serial(fn){const result=chain.then(fn);chain=result.catch(()=>{});return result}
 function file(project){if(!idOk(project))throw TypeError('Invalid media project');return join(directory,project+'.json')}
 async function read(owner,project){
  if(!ownerOk(owner))throw TypeError('Invalid media owner');
  let raw;const path=file(project);const limit=MEDIA_MAX_ITEMS*(MEDIA_MAX_DATA+1500)+1000;try{if((await stat(path)).size>limit)throw Error('Invalid media storage');raw=await readFile(path,'utf8')}catch(e){if(e.code==='ENOENT')return {owner,project,revision:0,items:[]};throw e}
  if(Buffer.byteLength(raw)>limit)throw Error('Invalid media storage');
  const data=JSON.parse(raw);if(!exact(data,['owner','project','revision','items']))throw Error('Invalid media storage');
  if(data.owner!==owner||data.project!==project)throw Error('Not found');
  if(!Number.isSafeInteger(data.revision)||data.revision<0||!Array.isArray(data.items)||data.items.length>MEDIA_MAX_ITEMS||new Set(data.items.map(x=>x.id)).size!==data.items.length)throw Error('Invalid media storage');
  for(const item of data.items){
   if(!idOk(item.id)||!Number.isSafeInteger(item.createdAt)||!exact(item,['id','createdAt','data','alt','width','height','sha256']))throw Error('Invalid media storage');
   let checked;try{checked=photo(item.data,item.alt)}catch{throw Error('Invalid media storage')}
   if(checked.sha256!==item.sha256||checked.width!==item.width||checked.height!==item.height||checked.alt!==item.alt)throw Error('Invalid media storage');
  }
  return data;
 }
 const view=data=>({projectId:data.project,revision:data.revision,items:structuredClone(data.items),publicAccess:false});
 async function write(project,data){
  await mkdir(directory,{recursive:true,mode:0o700});
  const path=file(project),raw=JSON.stringify(data),size=Buffer.byteLength(raw),temp=path+'.'+randomUUID()+'.tmp';
  // Count every existing media file, including interrupted writes; during an
  // atomic replacement the old and new copies can coexist briefly (at most one bounded project).
  let used=0;for(const entry of await readdir(directory,{withFileTypes:true})){if(entry.isFile()&&/\.(?:json|tmp)$/.test(entry.name))used+=(await stat(join(directory,entry.name))).size}
  let oldSize=0;try{oldSize=(await stat(path)).size}catch(e){if(e.code!=='ENOENT')throw e}
  if(used-oldSize+size>maxBytes&&size>=oldSize)throw Error('Media library quota exceeded');
  let handle;try{handle=await open(temp,'wx',0o600);await handle.writeFile(raw,'utf8');await handle.sync();await handle.close();handle=null;await rename(temp,path)}finally{await handle?.close().catch(()=>{});await unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e})}
 }
 return Object.freeze({
  get(owner,project){return serial(async()=>view(await read(owner,project)))},
  recoverNewProject(owner,project,snapshot){return serial(async()=>{
   if(!ownerOk(owner)||!idOk(project)||!snapshot||!Array.isArray(snapshot.items))throw Error('Backup integrity failure');
   try{await readFile(file(project));throw Error('Revision conflict')}catch(e){if(e.code!=='ENOENT')throw e}
   const data={owner,project,revision:snapshot.revision,items:structuredClone(snapshot.items)};
   await write(project,data);const checked=view(await read(owner,project));
   if(checked.revision!==snapshot.revision||JSON.stringify(checked.items)!==JSON.stringify(snapshot.items))throw Error('Backup integrity failure');return checked
  })},
  discardRecovery(project){return serial(async()=>{await unlink(file(project)).catch(e=>{if(e.code!=='ENOENT')throw e});let files;try{files=await readdir(directory)}catch(e){if(e.code==='ENOENT')return;throw e}for(const name of files)if(name.startsWith(project+'.json.')&&name.endsWith('.tmp'))await unlink(join(directory,name)).catch(e=>{if(e.code!=='ENOENT')throw e})})},
  mutate(owner,project,input){return serial(async()=>{
   if(!input||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw TypeError('Invalid media request');
   if(input.action==='upload'){if(!exact(input,['action','expectedRevision','data','alt']))throw TypeError('Invalid media request')}
   else if(input.action==='remove'){if(!exact(input,['action','expectedRevision','id','approved'])||input.approved!==true||!idOk(input.id))throw TypeError('Invalid media request')}
   else throw TypeError('Invalid media request');
   const data=await read(owner,project);if(input.expectedRevision!==data.revision)throw Error('Revision conflict');
   if(input.action==='upload'){
    const item=photo(input.data,input.alt);
    if(data.items.some(x=>x.sha256===item.sha256))throw Error('Media image already exists');
    if(data.items.length>=MEDIA_MAX_ITEMS)throw Error('Media library quota exceeded');
    data.items.push({id:randomUUID(),createdAt:Date.now(),...item});
   }else{
    const index=data.items.findIndex(x=>x.id===input.id);if(index<0)throw Error('Not found');
    data.items.splice(index,1);
   }
   data.revision++;await write(project,data);return view(data);
  })}
 });
}
