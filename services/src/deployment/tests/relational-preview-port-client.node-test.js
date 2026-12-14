import test from "node:test";
import assert from "node:assert/strict";
import {MessageChannel} from "node:worker_threads";
import {createRelationalPreviewPortClient} from "../../build-worker/relational-preview-port-client.js";
test("relational preview channel reads and propagates revision conflicts",async()=>{
 const {port1,port2}=new MessageChannel();
 const client=createRelationalPreviewPortClient(port1,{timeout:1000});
 try{
  port2.on("message",m=>port2.postMessage({protocol:m.protocol,id:m.id,...(m.operation==="snapshot.read"?{ok:true,snapshot:{revision:2,records:{clients:[]}}}:{ok:false,error:"revision_conflict"})}));
  assert.equal((await client.load()).revision,2);
  await assert.rejects(client.transact({operation:"insert",expectedRevision:1,pageId:"clients",values:["A"]}),{code:"revision_conflict"});
 }finally{client.close();port2.close();}
});
test("relational preview channel closes pending requests",async()=>{
 const {port1,port2}=new MessageChannel();
 const client=createRelationalPreviewPortClient(port1,{timeout:1000});
 try{const pending=client.load();client.close();await assert.rejects(pending,/closed/);await assert.rejects(client.load(),/unavailable/);}
 finally{client.close();port2.close();}
});
