import test from "node:test";
import assert from "node:assert/strict";
import {createRelationalApprovalPersistence} from "../relational-approval-persistence.js";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const field={id:"name",label:"Name",type:"text",required:true};
const scope={ownerId:id(1),projectId:id(2),reviewerId:id(3),reviewId:id(4),spec:{version:"1.0",title:"Test",language:"en",pages:[{id:"clients",title:"Clients",fields:[field]},{id:"orders",title:"Orders",fields:[field]}],relations:[{sourcePage:"orders",sourceField:"name",targetPage:"clients",targetField:"name"}]}};
function fixture({auditError=false,mutationRows=1,rollbackError=false}={}){
 const calls=[],released=[];
 const repository=createRelationalApprovalPersistence({connect:async()=>({async query(sql,params){
  const kind=sql.includes("approval_audit")?"AUDIT":sql.startsWith("INSERT")?"APPROVE":sql.startsWith("UPDATE")?"REVOKE":sql;
  calls.push({kind,params});
  if(kind==="AUDIT"&&auditError)throw new Error("Duplicate review");
  if(kind==="ROLLBACK"&&rollbackError)throw new Error("Connection lost");
  return {rowCount:mutationRows};
 },release(discard){released.push(discard);}})});
 return {repository,calls,released,kinds:()=>calls.map(c=>c.kind)};
}
test("approval and revocation commit with audit on the same connection",async()=>{
 for(const [operation,kind,status] of [["approve","APPROVE","approved"],["revoke","REVOKE","revoked"]]){
  const f=fixture();assert.equal((await f.repository[operation](scope)).status,status);
  assert.deepEqual(f.kinds(),["BEGIN","AUDIT",kind,"COMMIT"]);
  assert.deepEqual(f.calls[1].params,[scope.reviewId,scope.reviewerId,scope.ownerId,scope.projectId,operation]);
  assert.deepEqual(f.released,[false]);
 }
});
test("duplicate review rolls back before mutation",async()=>{
 const f=fixture({auditError:true});await assert.rejects(f.repository.approve(scope),/Duplicate review/);
 assert.deepEqual(f.kinds(),["BEGIN","AUDIT","ROLLBACK"]);assert.deepEqual(f.released,[false]);
});
test("existing specification and missing revocation target roll back audit",async()=>{
 for(const operation of ["approve","revoke"]){
  const f=fixture({mutationRows:0});await assert.rejects(f.repository[operation](scope));
  assert.deepEqual(f.kinds(),["BEGIN","AUDIT",operation.toUpperCase(),"ROLLBACK"]);assert.deepEqual(f.released,[false]);
 }
});
test("rollback failure discards connection",async()=>{
 const f=fixture({auditError:true,rollbackError:true});await assert.rejects(f.repository.approve(scope),/Approval transaction failed/);assert.deepEqual(f.released,[true]);
});
test("invalid scope and specification never open a connection",async()=>{
 const f=fixture();await assert.rejects(f.repository.approve({...scope,reviewId:"invalid"}));await assert.rejects(f.repository.approve({...scope,spec:{}}));assert.deepEqual(f.calls,[]);
});
