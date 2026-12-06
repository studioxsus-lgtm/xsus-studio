import {mkdir,readdir,readFile,writeFile,link,unlink} from "node:fs/promises";
import {resolve,join} from "node:path";
import {randomUUID} from "node:crypto";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Internal adapter only. Caller must authorize artifact ownership.
export function createApplicationFileStorage(root,{pageId}={}){
 if(pageId!==undefined&&(typeof pageId!=="string"||!/^[a-z][a-z0-9-]{0,39}$/.test(pageId)))throw new TypeError("Invalid page identity");
 if(typeof root!=="string"||!root.trim())throw new TypeError("Storage root required");
 const base=resolve(root);
 function directory(id){if(typeof id!=="string"||!uuid.test(id))throw new TypeError("Invalid artifact identity");return pageId===undefined?join(base,id.toLowerCase()):join(base,id.toLowerCase(),"pages",pageId);}
 function revisionPath(dir,n){if(!Number.isSafeInteger(n)||n<1)throw new TypeError("Invalid revision");return join(dir,n+".json");}
 async function read(id,n){try{return JSON.parse(await readFile(revisionPath(directory(id),n),"utf8"));}catch(e){if(e.code==="ENOENT")return null;throw e;}}
 async function publish(id,n,record){
  const dir=directory(id),target=revisionPath(dir,n);
  const data=JSON.stringify(record);if(data.length>8000000)throw new RangeError("Snapshot too large");
  await mkdir(dir,{recursive:true,mode:0o700});
  const tmp=join(dir,randomUUID()+".tmp");
  await writeFile(tmp,data,{flag:"wx",mode:0o600});
  try{await link(tmp,target);return true;}catch(e){if(e.code==="EEXIST")return false;throw e;}finally{await unlink(tmp);}
 }
 return {
  read,
  async latest(id){
   let names;
   try{names=await readdir(directory(id));}catch(e){if(e.code==="ENOENT")return null;throw e;}
   let revision=0;
   for(const name of names){
    if(!/^[1-9][0-9]*\.json$/.test(name))continue;
    const n=Number(name.slice(0,-5));
    if(Number.isSafeInteger(n)&&n>revision)revision=n;
   }
   if(!revision)return null;
   const record=await read(id,revision);
   if(!record||record.snapshot?.artifactId!==id.toLowerCase()||record.snapshot?.revision!==revision)throw new Error("Invalid stored revision");
   return record;
  },
  async initialize(snapshot){if(snapshot?.revision!==1)throw new TypeError("Initial revision must be one");return publish(snapshot.artifactId,1,{snapshot,archived:[]});},
  async compareAndSwap({artifactId,expectedRevision,previous,next,archived}){
   if(previous?.artifactId!==artifactId||next?.artifactId!==artifactId||previous.revision!==expectedRevision||next.revision!==expectedRevision+1)throw new TypeError("Invalid revision transition");
   const current=await read(artifactId,expectedRevision);
   if(!current||JSON.stringify(current.snapshot)!==JSON.stringify(previous))return false;
   return publish(artifactId,next.revision,{snapshot:next,archived});
  }
 };
}
