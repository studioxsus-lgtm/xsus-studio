import {describe,it,expect,vi} from "vitest";
import {createRemoteAppIntelligence} from "../../apps/app/integration/app-remote-intelligence.js";
import {createAppGatewayComposition} from "../../src/platform/xsus-app/app-gateway-composition.js";
function setup(token="valid"){
 const ai={processRequest:vi.fn(async input=>({success:true,answer:input.query}))};
 const hyper={retrieve:vi.fn(async()=>({source:"hyper-xsus-core",version:"1",count:0,results:[]})),close:vi.fn()};
 const gateway=createAppGatewayComposition({verifyUser:async auth=>auth==="Bearer valid"?{userId:"verified"}:null,createAI:()=>ai,createHyper:()=>hyper});
 const fetchImpl=vi.fn(async(url,init)=>{
  const result=await gateway({authorization:init.headers.Authorization,body:JSON.parse(init.body)});
  return {ok:result.status===200,json:async()=>result.body};
 });
 const endpoint={endpoint:"https://app.example/api/xsus-app/intelligence",allowedOrigin:"https://app.example",fetchImpl};
 const remote=createRemoteAppIntelligence({ai:endpoint,hyper:endpoint,getAccessToken:async()=>token});
 return {remote,ai,hyper,fetchImpl};
}
describe("Remote App gateway contract end to end (in-process HTTP substitute)",()=>{
 it("passes Albanian query without project metadata",async()=>{
  const f=setup();
  expect(await f.remote.processRequest({query:"Përshëndetje",language:"sq",metadata:{projectId:"private"}})).toEqual({success:true,answer:"Përshëndetje"});
  expect(f.ai.processRequest).toHaveBeenCalledWith({query:"Përshëndetje",language:"sq"});
  f.remote.close();
 });
 it("passes multilingual retrieval options and closes Hyper",async()=>{
  const f=setup();
  expect((await f.remote.retrieveKnowledge("njohuri",{language:"sq",limit:3,includeRelated:true})).success).toBe(true);
  expect(f.hyper.retrieve).toHaveBeenCalledWith("njohuri",{language:"sq",limit:3,includeRelated:true});
  expect(f.hyper.close).toHaveBeenCalledTimes(1);
  f.remote.close();
 });
 it("rejects unauthorized calls before AI execution",async()=>{
  const f=setup("invalid");
  await expect(f.remote.processRequest({query:"hello"})).rejects.toThrow("APP_REMOTE_UNAVAILABLE");
  expect(f.ai.processRequest).not.toHaveBeenCalled();
  f.remote.close();
 });
 it("rejects oversized prompts before network dispatch",()=>{
  const f=setup();
  expect(()=>f.remote.processRequest({query:"x".repeat(8001)})).toThrow();
  expect(f.fetchImpl).not.toHaveBeenCalled();
  f.remote.close();
 });
 it("rejects invalid retrieval language before Hyper execution",async()=>{
  const f=setup();
  await expect(f.remote.retrieveKnowledge("hello",{language:"invalid"})).rejects.toThrow("APP_REMOTE_UNAVAILABLE");
  expect(f.hyper.retrieve).not.toHaveBeenCalled();
  f.remote.close();
 });
});
