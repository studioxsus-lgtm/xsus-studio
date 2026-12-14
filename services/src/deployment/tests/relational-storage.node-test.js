import test from "node:test";
import assert from "node:assert/strict";
import {createRelationalStorage} from "../../build-worker/relational-storage.js";
const spec={version:"1.0",title:"Records",language:"en",pages:[{id:"clients",title:"Clients",fields:[{id:"name",label:"Name",type:"text",required:true}]}]};
function fixture(){
 let state={revision:0,records:{clients:[]}};
 const adapter={read:async()=>JSON.parse(JSON.stringify(state)),compareAndSwap:async(revision,next)=>{if(state.revision!==revision)return false;state=JSON.parse(JSON.stringify(next));return true}};
 return adapter;
}
const insert=(name,expectedRevision=0)=>({operation:"insert",pageId:"clients",values:[name],expectedRevision});
test("persisted identities survive a fresh storage instance",async()=>{
 const adapter=fixture(),storage=createRelationalStorage(spec,adapter);
 const next=await storage.transact(insert("Alice"));
 assert.equal(next.revision,1);
 assert.deepEqual(await createRelationalStorage(spec,adapter).load(),next);
});
test("concurrent writers cannot both commit the same revision",async()=>{
 const adapter=fixture(),storage=createRelationalStorage(spec,adapter);
 const results=await Promise.allSettled([storage.transact(insert("Alice")),storage.transact(insert("Bob"))]);
 assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
 assert.equal(results.filter(r=>r.status==="rejected").length,1);
 assert.equal((await storage.load()).records.clients.length,1);
});
test("failed persistence leaves prior state intact",async()=>{
 const adapter=fixture(),storage=createRelationalStorage(spec,{...adapter,compareAndSwap:async()=>false});
 await assert.rejects(storage.transact(insert("Alice")),/conflict/);
 assert.equal((await storage.load()).revision,0);
});
