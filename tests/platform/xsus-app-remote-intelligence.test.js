import {describe,it,expect,vi} from "vitest";
import {createRemoteAppIntelligence} from "../../apps/app/integration/app-remote-intelligence.js";
import {createAppIntelligence} from "../../apps/app/integration/app-intelligence.js";
function fixture(){
 const ai=vi.fn().mockResolvedValue({ok:true,json:async()=>({success:true,data:{answer:"test"}})});
 const hyper=vi.fn().mockResolvedValue({ok:true,json:async()=>({success:true,results:[]})});
 const getAccessToken=vi.fn().mockResolvedValueOnce("token-one").mockResolvedValue("token-two");
 const remote={ai:{endpoint:"https://ai.example/process",allowedOrigin:"https://ai.example",fetchImpl:ai},hyper:{endpoint:"https://hyper.example/retrieve",allowedOrigin:"https://hyper.example",fetchImpl:hyper},getAccessToken};
 return {ai,hyper,getAccessToken,remote};
}
describe("Remote App intelligence",()=>{
 it("routes operations independently and refreshes credentials",async()=>{
  const {ai,hyper,getAccessToken,remote}=fixture();
  const app=createAppIntelligence({mode:"remote",remote});
  expect(await app.processRequest({query:"hello"})).toEqual({success:true,data:{answer:"test"}});
  expect(await app.retrieveKnowledge(" knowledge ",{limit:3})).toEqual({success:true,results:[]});
  expect(ai).toHaveBeenCalledTimes(1);
  expect(hyper).toHaveBeenCalledTimes(1);
  expect(JSON.parse(ai.mock.calls[0][1].body)).toEqual({operation:"intelligence.process",input:{query:"hello"}});
  expect(JSON.parse(hyper.mock.calls[0][1].body)).toEqual({operation:"knowledge.retrieve",query:"knowledge",options:{limit:3}});
  expect(ai.mock.calls[0][1].headers.Authorization).toBe("Bearer token-one");
  expect(hyper.mock.calls[0][1].headers.Authorization).toBe("Bearer token-two");
  expect(getAccessToken).toHaveBeenCalledTimes(2);
  expect(app.getStatus()).toMatchObject({connected:false,verification:"not_probed"});
  app.close();
 });
 it("does not fall back or contact Hyper on AI failure",async()=>{
  const {ai,hyper,remote}=fixture();
  ai.mockResolvedValue({ok:false,status:503});
  const app=createRemoteAppIntelligence(remote);
  await expect(app.processRequest({query:"hello"})).rejects.toThrow("APP_REMOTE_UNAVAILABLE");
  expect(ai).toHaveBeenCalledTimes(1);
  expect(hyper).not.toHaveBeenCalled();
  app.close();
 });
 it("rejects closed sessions before fetching credentials",async()=>{
  const {ai,getAccessToken,remote}=fixture();
  const app=createRemoteAppIntelligence(remote);
  app.close();app.close();
  await expect(app.processRequest({query:"hello"})).rejects.toThrow("APP_INTELLIGENCE_CLOSED");
  expect(ai).not.toHaveBeenCalled();
  expect(getAccessToken).not.toHaveBeenCalled();
 });
 it("rejects invalid input and unknown mode",()=>{
  const {remote}=fixture();
  const app=createRemoteAppIntelligence(remote);
  expect(()=>app.retrieveKnowledge(" ")).toThrow();
  expect(()=>app.processRequest(null)).toThrow();
  expect(()=>createAppIntelligence({mode:"automatic"})).toThrow();
  app.close();
 });
 it("does not dispatch after closing during token acquisition",async()=>{
  const {ai,remote}=fixture();
  let resolve;
  remote.getAccessToken=()=>new Promise(r=>{resolve=r;});
  const app=createRemoteAppIntelligence(remote);
  const pending=app.processRequest({query:"hello"});
  app.close();resolve("token");
  await expect(pending).rejects.toThrow("APP_INTELLIGENCE_CLOSED");
  expect(ai).not.toHaveBeenCalled();
 });
});
