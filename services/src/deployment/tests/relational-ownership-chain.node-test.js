import test from "node:test";
import assert from "node:assert/strict";
import {composeRelationalDataHandler} from "../relational-data-composition.js";
import {createRelationalProjectResolver} from "../relational-project-resolver.js";
const ownerId="11111111-1111-4111-8111-111111111111",projectId="22222222-2222-4222-8222-222222222222";
const field={id:"name",label:"Name",type:"text",required:true};
const spec={version:"1.0",title:"Test",language:"en",pages:[{id:"clients",title:"Clients",fields:[field]},{id:"orders",title:"Orders",fields:[field]}],relations:[{sourcePage:"orders",sourceField:"name",targetPage:"clients",targetField:"name"}]};
test("ownership uses only the verified request client and denies missing or revoked specs",async()=>{
 let status="approved",reads=0,writes=0,snapshot;
 const resolver=createRelationalProjectResolver({
  async readOwnedProject(identity,client){assert.equal(client.token,"valid");return client.owns?identity:null;},
  async readReviewedSpec(identity){reads++;return {...identity,status,spec};}
 });
 const handler=composeRelationalDataHandler({resolveOwnedProject:resolver,createUserClient:token=>({token:"valid",owns:token==="valid",auth:{getUser:async()=>({data:{user:{id:ownerId}}})}}),query:async(sql,args)=>{
  if(sql.startsWith("INSERT")){if(!snapshot){snapshot=JSON.parse(args[2]);writes++;}return {rowCount:1};}
  if(sql.startsWith("SELECT"))return {rows:[{owner_id:ownerId,project_id:projectId,revision:0,snapshot}]};
  throw new Error("Unexpected query");
 }});
 const call=token=>handler({authorization:"Bearer "+token,body:{projectId,operation:"snapshot.read"}});
 assert.equal((await call("other")).status,503);assert.equal(reads,0);assert.equal(writes,0);
 assert.equal((await call("valid")).status,200);assert.equal(writes,1);
 status="revoked";assert.equal((await call("valid")).status,503);assert.equal(writes,1);
});
