// Unsubmitted instructions only. Tab-scoped storage, not server project
// history, no source files, credentials, or accepted instructions retained.
const validId=id=>id===null||typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id);
const maxEntries=20,maxText=12000,maxTotal=120000,prefix='xsus.web.prompt-drafts.v1.';
export function clearOtherPromptDrafts(storage,owner){
 try{const keys=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(prefix)&&key!==prefix+owner)keys.push(key)}for(const key of keys)storage.removeItem(key)}catch{}
}
export function createPromptDrafts(storage,owner){
 const key=prefix+owner, drafts=new Map();
 let durable=false;
 function read(){
  try{
   const raw=storage?.getItem(key);if(!raw||raw.length>maxTotal*6+2000)return;
   const rows=JSON.parse(raw);
   if(!Array.isArray(rows)||rows.length>maxEntries)return;
   for(const row of rows){if(!Array.isArray(row)||row.length!==2||!validId(row[0])||typeof row[1]!=='string'||row[1].length>maxText||!row[1].trim()||drafts.has(row[0])){drafts.clear();return}drafts.set(row[0],row[1])}
   if([...drafts.values()].reduce((n,s)=>n+s.length,0)>maxTotal)drafts.clear();
   durable=drafts.size>0
  }catch{drafts.clear()}
 }
 function persist(){
  try{if(!storage)throw Error('Storage unavailable');if(drafts.size)storage.setItem(key,JSON.stringify([...drafts]));else storage.removeItem(key);durable=true}
  catch{durable=false;try{storage?.removeItem(key)}catch{}}
 }
 read();
 return Object.freeze({
  get:id=>drafts.get(id),
  set(id,value){
   if(!validId(id)||typeof value!=='string'||value.length>maxText)return false;
   if(!value.trim()){drafts.delete(id);persist();return durable}
   drafts.delete(id);drafts.set(id,value);
   // Limit session storage and avoid evicting the draft just typed.
   while(drafts.size>maxEntries||[...drafts.values()].reduce((n,s)=>n+s.length,0)>maxTotal)drafts.delete(drafts.keys().next().value);
   persist();return durable
  },
  delete(id){drafts.delete(id);persist()},
  clear(){drafts.clear();persist()},
  isPersisted:id=>durable&&drafts.has(id)
 })
}
