import {randomUUID} from "node:crypto";
import {validateRelationalSnapshot,deleteRelationalRecord} from "./relational-integrity.js";
import {updateRecord} from "./relational-records.js";
export function applyRelationalTransaction(spec,state,command,{makeId=randomUUID}={}){
 if(!state||!Number.isSafeInteger(state.revision)||state.revision<0||state.revision>=Number.MAX_SAFE_INTEGER)throw new TypeError("Invalid revision");
 if(!command||command.expectedRevision!==state.revision)throw Object.assign(new Error("Revision conflict"),{code:"relational_revision_conflict"});
 const records=validateRelationalSnapshot(spec,state.records);
 const {pageId,operation}=command;
 if(!Object.hasOwn(records,pageId))throw new TypeError("Unknown page");
 let next;
 switch(operation){
 case "insert":
  next={...records,[pageId]:[...records[pageId],{id:makeId(),values:command.values}]};break;
 case "update":
  next={...records,[pageId]:updateRecord(records[pageId],command.recordId,command.values)};break;
 case "delete":
  next=deleteRelationalRecord(spec,records,pageId,command.recordId);break;
 default:throw new TypeError("Unknown operation");
 }
 return Object.freeze({revision:state.revision+1,records:validateRelationalSnapshot(spec,next)});
}
