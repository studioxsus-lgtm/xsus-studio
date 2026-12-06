import {readProjectData,readLatestProjectData,commitProjectRecords} from "./project-data-client.js";
export function createProjectDataSync({projectId,read=readProjectData,latest=readLatestProjectData,commit=commitProjectRecords,onState=()=>{}}){
 let snapshot=null,pending=null,running=null,loading=false,conflict=false,closed=false;
 const controller=new AbortController();
 const notify=(status)=>{try{onState({status,revision:snapshot?.revision??null,pending:pending!==null});}catch{}};
 async function load(revision){
  if(closed||running||pending||loading)throw new Error("Synchronization busy");
  loading=true;
  try{
  const result=revision==null?await latest(projectId,controller.signal):await read(projectId,revision,controller.signal);
  if(closed)throw new Error("Synchronization closed");
  snapshot=structuredClone(result.snapshot);conflict=false;notify("ready");return structuredClone(snapshot);
  }finally{loading=false;}
 }
 async function drain(){
  while(pending&&!closed&&!conflict){
   const rows=pending;pending=null;notify("saving");
   try{
    const result=await commit(projectId,snapshot.revision,rows,controller.signal);
    if(result.status!=="committed"||result.revision!==snapshot.revision+1)throw new Error("Unexpected revision");
    snapshot={...snapshot,revision:result.revision,rows};notify("saved");
   }catch(error){
    if(!pending)pending=rows;
    conflict=error?.status===409;
    notify(conflict?"conflict":"unsaved");throw error;
   }
  }
 }
 function flush(){
  if(closed||loading||!snapshot||conflict)return Promise.reject(new Error("Synchronization unavailable"));
  if(!running)running=Promise.resolve().then(drain).finally(()=>{running=null;});
  return running;
 }
 return {
  load,
  save(rows){if(closed||loading||!snapshot||conflict)return Promise.reject(new Error("Synchronization unavailable"));pending=structuredClone(rows);return flush();},
  retry:flush,
  getPending(){return structuredClone(pending);},
  getSnapshot(){return structuredClone(snapshot);},
  discardPending(){if(running)throw new Error("Synchronization busy");pending=null;notify("reload_required");},
  close(){closed=true;controller.abort();notify("closed");}
 };
}
