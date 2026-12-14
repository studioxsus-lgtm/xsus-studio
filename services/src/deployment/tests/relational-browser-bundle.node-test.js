import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {relationalBrowserBundle} from "../../build-worker/relational-browser-bundle.js";
test("generated browser bundle executes without Node module imports",async()=>{
 const bundle=relationalBrowserBundle();
 const runtimeFactory=new Function("crypto",bundle+"\nreturn createRelationalRuntime;")(webcrypto);
 const field=id=>({id,label:id,type:"text",required:true});
 const spec={version:"1.0",title:"Management",language:"en",pages:[{id:"clients",title:"Clients",fields:[field("name")]},{id:"orders",title:"Orders",fields:[field("client")]}],relations:[{sourcePage:"orders",sourceField:"client",targetPage:"clients",targetField:"name"}]};
 let state={revision:0,records:{clients:[],orders:[]}};
 const runtime=runtimeFactory(spec,{read:async()=>structuredClone(state),compareAndSwap:async(revision,next)=>{if(state.revision!==revision)return false;state=structuredClone(next);return true}});
 const next=await runtime.transact({operation:"insert",pageId:"clients",values:["Alice"],expectedRevision:0});
 const id=next.records.clients[0].id;
 assert.deepEqual(await runtime.readOptions("orders","client"),[{value:id,label:"Alice"}]);
 await runtime.transact({operation:"insert",pageId:"orders",values:[id],expectedRevision:1});
 await assert.rejects(runtime.transact({operation:"delete",pageId:"clients",recordId:id,expectedRevision:2}),/referenced/);
 assert.equal((await runtime.load()).revision,2);
});
