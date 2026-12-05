import {describe,it,expect,vi} from "vitest";
import {createAppGatewayComposition,normalizeHyperRetrieval,normalizeAIResponse} from "../../src/platform/xsus-app/app-gateway-composition.js";
const valid=()=>({source:"hyper-xsus-core",version:"1.1.0",count:1,results:[{id:"a",title:"Example",content:"Knowledge",score:0.8,language:"sq",matchedDirectly:true,metadata:{internal:"private"}}]});
function setup(){
 const ai={processRequest:vi.fn().mockResolvedValue({success:true})};
 const hyper={retrieve:vi.fn().mockReturnValue(valid()),close:vi.fn()};
 const createHyper=vi.fn(()=>hyper);
 const verifyUser=vi.fn().mockResolvedValue({userId:"verified"});
 const handle=createAppGatewayComposition({verifyUser,createAI:()=>ai,createHyper});
 return {ai,hyper,createHyper,verifyUser,handle};
}
const request={operation:"knowledge.retrieve",query:"example",options:{limit:2}};
describe("App gateway composition",()=>{
 it("normalizes real Hyper contract and excludes internal metadata",()=>{
  expect(normalizeHyperRetrieval(valid(),2)).toEqual({success:true,source:"hyper-xsus-core",version:"1.1.0",count:1,results:[{id:"a",title:"Example",content:"Knowledge",score:0.8,language:"sq",matchedDirectly:true}]});
 });
 it("accepts empty retrieval without inventing results",()=>{
  expect(normalizeHyperRetrieval({...valid(),count:0,results:[]},2).results).toEqual([]);
 });
 it.each([null,{...valid(),source:"other"},{...valid(),count:2},{...valid(),results:[{...valid().results[0],score:2}]}])("rejects malformed retrieval",value=>{
  expect(()=>normalizeHyperRetrieval(value,2)).toThrow();
 });
 it("enforces result limit",()=>expect(()=>normalizeHyperRetrieval(valid(),0)).toThrow());
 it("dispatches AI without creating Hyper",async()=>{
  const f=setup();
  expect((await f.handle({body:{operation:"intelligence.process",input:{query:"hello"}}})).status).toBe(200);
  expect(f.ai.processRequest).toHaveBeenCalledWith({query:"hello",language:"en"});
  expect(f.createHyper).not.toHaveBeenCalled();
 });
 it("retrieves and closes the adapter",async()=>{
  const f=setup();
  expect((await f.handle({body:request})).status).toBe(200);
  expect(f.hyper.retrieve).toHaveBeenCalledWith("example",{limit:2});
  expect(f.hyper.close).toHaveBeenCalledTimes(1);
 });
 it("closes after asynchronous retrieval failure",async()=>{
  const f=setup();f.hyper.retrieve.mockRejectedValue(new Error("internal"));
  expect((await f.handle({body:request})).status).toBe(503);
  expect(f.hyper.close).toHaveBeenCalledTimes(1);
 });
 it("does not initialize Hyper for unauthorized requests",async()=>{
  const f=setup();f.verifyUser.mockRejectedValue(new Error("denied"));
  expect((await f.handle({body:request})).status).toBe(401);
  expect(f.createHyper).not.toHaveBeenCalled();
 });
});

describe("AI response security",()=>{
 it("projects public fields without internal context",()=>{
  expect(normalizeAIResponse({success:true,answer:"hello",language:"en",confidence:0.8,metadata:{secret:"private"},context:{history:[]},conversationId:"private",integration:{internal:true}})).toEqual({success:true,answer:"hello",language:"en",confidence:0.8});
 });
 it.each([null,{}, {success:"true"}])("rejects malformed response",value=>expect(normalizeAIResponse(value)).toBeNull());
 it("strips upstream error details",()=>expect(normalizeAIResponse({success:false,error:{message:"secret"}})).toEqual({success:false}));
 it.each([-1,2,NaN,Infinity,"0.5"])("omits invalid confidence",confidence=>expect(normalizeAIResponse({success:true,confidence})).toEqual({success:true}));
 it("rejects oversized answer",()=>expect(normalizeAIResponse({success:true,answer:"x".repeat(64001)})).toBeNull());
 it("accepts boundary answer",()=>expect(normalizeAIResponse({success:true,answer:"x".repeat(64000)}).answer.length).toBe(64000));
 it("filters metadata through authenticated gateway",async()=>{
  const f=setup();f.ai.processRequest.mockResolvedValue({success:true,answer:"Përshëndetje",metadata:{secret:"private"}});
  expect(await f.handle({body:{operation:"intelligence.process",input:{query:"hello",language:"sq"}}})).toEqual({status:200,body:{success:true,answer:"Përshëndetje"}});
 });
});
