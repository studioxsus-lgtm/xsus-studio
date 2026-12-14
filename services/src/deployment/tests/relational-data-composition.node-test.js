import test from "node:test";
import assert from "node:assert/strict";
import {composeRelationalDataHandler} from "../relational-data-composition.js";
const ownerId="11111111-1111-4111-8111-111111111111",projectId="22222222-2222-4222-8222-222222222222";
const spec={version:"1.0",title:"Business",language:"en",pages:[{id:"clients",title:"Clients",fields:[{id:"name",label:"Name",type:"text",required:true}]},{id:"orders",title:"Orders",fields:[{id:"client",label:"Client",type:"text",required:true}]}],relations:[{sourcePage:"orders",sourceField:"client",targetPage:"clients",targetField:"name"}]};
test("composed handler initializes once and preserves committed records",async()=>{
 let snapshot=null,writes=0;
 const query=async(sql,args)=>{
  if(sql.startsWith("INSERT")){if(snapshot)return {rowCount:0};snapshot=JSON.parse(args[2]);writes++;return {rowCount:1};}
  if(sql.startsWith("SELECT"))return {rows:snapshot?[{owner_id:ownerId,project_id:projectId,revision:snapshot.revision,snapshot:structuredClone(snapshot)}]:[]};
  if(sql.startsWith("UPDATE")){if(snapshot.revision!==args[4])return {rowCount:0};snapshot=JSON.parse(args[0]);return {rowCount:1};}
  throw new Error("Unexpected query");
 };
 const handler=composeRelationalDataHandler({query,resolveOwnedProject:async identity=>identity.ownerId===ownerId&&identity.projectId===projectId?{ownerId,projectId,spec}:null,createUserClient:token=>({auth:{getUser:async()=>({data:{user:{id:token==="valid"?ownerId:"33333333-3333-4333-8333-333333333333"}}})}})});
 const call=(operation,command,token="valid")=>handler({authorization:"Bearer "+token,body:{projectId,operation,...(command?{command}:{})}});
 assert.equal((await call("snapshot.read",undefined,"other")).status,503);
 assert.equal(writes,0);
 assert.equal((await call("snapshot.read")).body.snapshot.revision,0);
 const command={operation:"insert",pageId:"clients",expectedRevision:0,values:["Alice"]};
 assert.equal((await call("transaction.commit",command)).status,200);
 assert.equal((await call("transaction.commit",command)).status,409);
 const read=await call("snapshot.read");
 assert.equal(read.body.snapshot.records.clients[0].values[0],"Alice");
 assert.equal(writes,1);
});
