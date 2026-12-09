import {validateRelationalSnapshot} from "./relational-integrity.js";
import {applyRelationalTransaction} from "./relational-transactions.js";
export function createRelationalStorage(spec,{read,compareAndSwap}){
 if(typeof read!=="function"||typeof compareAndSwap!=="function")throw new TypeError("Atomic storage adapter required");
 async function load(){
  const state=await read();
  if(!state||!Number.isSafeInteger(state.revision)||state.revision<0)throw new TypeError("Invalid stored revision");
  return Object.freeze({revision:state.revision,records:validateRelationalSnapshot(spec,state.records)});
 }
 async function transact(command){
  const current=await load();
  const next=applyRelationalTransaction(spec,current,command);
  if(await compareAndSwap(current.revision,next)!==true)throw Object.assign(new Error("Revision conflict"),{code:"relational_revision_conflict"});
  return next;
 }
 return Object.freeze({load,transact});
}
