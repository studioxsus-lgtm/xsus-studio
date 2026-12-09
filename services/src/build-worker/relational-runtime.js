import {createRelationalStorage} from "./relational-storage.js";
import {resolveRelationOptions} from "./relational-options.js";
import {validateUnifiedAppSpec} from "./unified-app-spec.js";
export function createRelationalRuntime(input,adapter){
 const spec=validateUnifiedAppSpec(input),storage=createRelationalStorage(spec,adapter);
 const listeners=new Set();
 let closed=false;
 function ensureOpen(){if(closed)throw new Error("Runtime closed")}
 async function readOptions(pageId,fieldId){
  ensureOpen();
  const state=await storage.load();
  ensureOpen();
  return resolveRelationOptions(spec,state.records,pageId,fieldId);
 }
 async function transact(command){
  ensureOpen();
  const next=await storage.transact(command);
  if(!closed)for(const listener of [...listeners]){
   try{Promise.resolve(listener(next)).catch(()=>{})}catch{}
  }
  return next;
 }
 function subscribe(listener){
  ensureOpen();
  if(typeof listener!=="function")throw new TypeError("Invalid listener");
  listeners.add(listener);
  return ()=>listeners.delete(listener);
 }
 return Object.freeze({load(){ensureOpen();return storage.load()},readOptions,transact,subscribe,close(){closed=true;listeners.clear()}});
}
