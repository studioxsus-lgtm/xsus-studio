import {describe,it,expect,vi} from "vitest";
import {createAppGateway} from "../../src/platform/xsus-app/app-gateway.js";
function fixture(){
 const verifyUser=vi.fn().mockResolvedValue({userId:"verified-user"});
 const processRequest=vi.fn().mockResolvedValue({success:true,data:{answer:"test"}});
 const retrieveKnowledge=vi.fn().mockResolvedValue({success:true,results:[]});
 return {verifyUser,processRequest,retrieveKnowledge,handle:createAppGateway({verifyUser,processRequest,retrieveKnowledge})};
}
describe("Authenticated App gateway",()=>{
 it("authenticates before dispatch and normalizes AI input",async()=>{
  const f=fixture();
  expect(await f.handle({authorization:"Bearer test",body:{operation:"intelligence.process",input:{query:" hello "}}})).toMatchObject({status:200,body:{success:true}});
  expect(f.verifyUser).toHaveBeenCalledWith("Bearer test");
  expect(f.processRequest).toHaveBeenCalledWith({query:"hello",language:"en"});
  expect(f.verifyUser.mock.invocationCallOrder[0]).toBeLessThan(f.processRequest.mock.invocationCallOrder[0]);
  expect(f.retrieveKnowledge).not.toHaveBeenCalled();
 });
 it("rejects unauthorized users before dispatch",async()=>{
  const f=fixture();f.verifyUser.mockRejectedValue(new Error("secret"));
  expect(await f.handle({body:{operation:"intelligence.process",input:{query:"hello"}}})).toEqual({status:401,body:{success:false,error:{code:"UNAUTHORIZED"}}});
  expect(f.processRequest).not.toHaveBeenCalled();
  expect(f.retrieveKnowledge).not.toHaveBeenCalled();
 });
 it.each([{conversationId:"other"},{userId:"other"},{context:{private:true}},{language:"invalid"},{query:" "},{query:"x".repeat(8001)}])("rejects unsafe AI input %j",async extra=>{
  const f=fixture();
  expect((await f.handle({body:{operation:"intelligence.process",input:{query:"hello",...extra}}})).status).toBe(400);
  expect(f.processRequest).not.toHaveBeenCalled();
 });
 it("routes bounded knowledge retrieval independently",async()=>{
  const f=fixture();
  expect((await f.handle({body:{operation:"knowledge.retrieve",query:" test ",options:{limit:3}}})).status).toBe(200);
  expect(f.retrieveKnowledge).toHaveBeenCalledWith("test",{limit:3});
  expect(f.processRequest).not.toHaveBeenCalled();
 });
 it.each([0,21,1.5,"5"])("rejects invalid retrieval limit %s",async limit=>{
  const f=fixture();
  expect((await f.handle({body:{operation:"knowledge.retrieve",query:"test",options:{limit}}})).status).toBe(400);
  expect(f.retrieveKnowledge).not.toHaveBeenCalled();
 });
 it("rejects unknown operations",async()=>{
  const f=fixture();
  expect((await f.handle({body:{operation:"admin.execute"}})).status).toBe(400);
  expect(f.processRequest).not.toHaveBeenCalled();
  expect(f.retrieveKnowledge).not.toHaveBeenCalled();
 });
 it.each([null,{answer:"invalid"},{success:false,error:{secret:"private"}}])("sanitizes invalid upstream responses",async result=>{
  const f=fixture();f.processRequest.mockResolvedValue(result);
  const response=await f.handle({body:{operation:"intelligence.process",input:{query:"test"}}});
  expect(response.status).toBe(502);
  expect(JSON.stringify(response)).not.toContain("private");
 });
 it("sanitizes upstream exceptions",async()=>{
  const f=fixture();f.processRequest.mockRejectedValue(new Error("secret"));
  expect(await f.handle({body:{operation:"intelligence.process",input:{query:"test"}}})).toEqual({status:503,body:{success:false,error:{code:"UPSTREAM_UNAVAILABLE"}}});
 });
});

describe("Gateway release security regression",()=>{
 it.each(["userId","conversationId","projectId","metadata","authorization"])("rejects injected top-level %s for both operations",async key=>{
  const f=fixture();
  for(const body of [{operation:"intelligence.process",input:{query:"test"}},{operation:"knowledge.retrieve",query:"test"}]){
   expect((await f.handle({body:{...body,[key]:"injected"}})).status).toBe(400);
  }
  expect(f.processRequest).not.toHaveBeenCalled();
  expect(f.retrieveKnowledge).not.toHaveBeenCalled();
 });
 it.each([{language:"auto"},{includeRelated:"true"},{userId:"other"}])("rejects invalid retrieval options %j",async options=>{
  const f=fixture();
  expect((await f.handle({body:{operation:"knowledge.retrieve",query:"test",options}})).status).toBe(400);
  expect(f.retrieveKnowledge).not.toHaveBeenCalled();
 });
 it.each(["sq","en","fr"])("preserves validated retrieval language %s",async language=>{
  const f=fixture();
  expect((await f.handle({body:{operation:"knowledge.retrieve",query:"test",options:{language,includeRelated:false}}})).status).toBe(200);
  expect(f.retrieveKnowledge).toHaveBeenCalledWith("test",{limit:5,language,includeRelated:false});
 });
});
