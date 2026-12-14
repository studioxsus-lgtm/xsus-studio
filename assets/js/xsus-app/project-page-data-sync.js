import {createPageDataClient} from "./project-data-client.js";
import {createProjectDataSync} from "./project-data-sync.js";
export function createProjectPageDataSync({projectId,pages,onState=()=>{},clientFactory=createPageDataClient}){
 if(!Array.isArray(pages)||pages.length<1||pages.length>12)throw new TypeError("Invalid pages");
 const sessions=new Map(),controller=new AbortController();
 let closed=false;
 for(const page of pages){
  if(typeof page?.id!=="string"||!/^[a-z][a-z0-9-]{0,39}$/.test(page.id)||sessions.has(page.id)||!Array.isArray(page.fields)||page.fields.length<1||page.fields.length>20)throw new TypeError("Invalid page schema");
  const fields=structuredClone(page.fields),client=clientFactory(page.id);
  const sync=createProjectDataSync({projectId,read:client.read,latest:client.latest,commit:client.commit,onState:state=>onState({pageId:page.id,...state})});
  sessions.set(page.id,{fields,client,sync,ready:false,opening:null});
 }
 function entry(id){if(closed||!sessions.has(id))throw new Error("Page unavailable");return sessions.get(id);}
 function open(id){
  const e=entry(id);
  if(e.opening)return e.opening;
  if(e.ready)return Promise.resolve(e.sync.getSnapshot());
  e.opening=(async()=>{
   let snapshot;
   try{snapshot=await e.sync.load();}
   catch(error){
    if(error?.status!==404||error.code!=="revision_not_found"||closed)throw error;
    try{await e.client.initialize(projectId,e.fields,controller.signal);}
    catch(err){if(err?.status!==409)throw err;}
    snapshot=await e.sync.load();
   }
   if(closed)throw new Error("Project closed");
   const shape=fields=>JSON.stringify(fields.map(f=>[f.id,f.type,f.required===true]));
   if(shape(snapshot.fields)!==shape(e.fields))throw Object.assign(new Error("Page schema migration required"),{code:"migration_required"});
   e.ready=true;return snapshot;
  })().finally(()=>{e.opening=null;});
  return e.opening;
 }
 return {
  open,
  save(id,rows){const e=entry(id);if(!e.ready)throw new Error("Page not ready");return e.sync.save(rows);},
  snapshot(id){const e=entry(id);return e.ready?e.sync.getSnapshot():null;},
  pending(id){return entry(id).sync.getPending();},
  close(){if(closed)return;closed=true;controller.abort();for(const e of sessions.values())e.sync.close();}
 };
}
