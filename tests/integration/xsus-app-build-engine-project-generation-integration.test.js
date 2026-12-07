import {describe,it,expect,vi} from "vitest";
import {createProjectGenerationIntegration} from "../../src/xsus-app-build-engine/integration/project-generation-integration.js";
const args={ownerId:"owner-0001",projectId:"project-0001",executionId:"execution-0001",operationId:"operation-0001",prompt:"Build a notes app",policy:{}};
const architecture={name:"Notes App",slug:"notes-app",modules:[{id:"home",kind:"page"}],routes:[{id:"homeRoute",path:"/",moduleId:"home"}]};
function setup(){const planner=vi.fn(async()=>architecture),authorize=vi.fn(async()=>true),runtime={execute:vi.fn(async()=>({success:true,diagnostics:[]}))},recordResult=vi.fn(async()=>{});return {api:createProjectGenerationIntegration({planner,authorize,runtime,recordResult}),planner,authorize,runtime,recordResult};}
describe("XSUS phase 64 project generation integration",()=>{
 it("requires trusted planner",()=>expect(()=>createProjectGenerationIntegration()).toThrow("planner"));
 it("generates buildable static project",async()=>{const x=setup();const result=await x.api.build(args);expect(result.status).toBe("succeeded");const manifest=x.runtime.execute.mock.calls[0][0].manifest;expect(manifest.project).toBe("notes-app");expect(manifest.files.map(f=>f.path)).toEqual(["index.html","styles.css","main.js"]);});
 it("passes request to planner",async()=>{const x=setup();await x.api.build(args);expect(x.planner).toHaveBeenCalledWith(expect.objectContaining({ownerId:args.ownerId,projectId:args.projectId,prompt:args.prompt}));});
 it("denies unauthorized build before planning",async()=>{const x=setup();x.authorize.mockResolvedValue(false);await expect(x.api.build(args)).rejects.toThrow("unauthorized");expect(x.planner).not.toHaveBeenCalled();});
 it("rejects invalid architecture",async()=>{const x=setup();x.planner.mockResolvedValue({name:"Broken",slug:"broken"});await expect(x.api.build(args)).rejects.toThrow("page");expect(x.runtime.execute).not.toHaveBeenCalled();});
 it("rejects unknown route module",async()=>{const x=setup();x.planner.mockResolvedValue({...architecture,routes:[{id:"broken",path:"/",moduleId:"missing"}]});await expect(x.api.build(args)).rejects.toThrow("unknown module");});
 it("rejects unsafe slug",async()=>{const x=setup();x.planner.mockResolvedValue({...architecture,slug:"../escape"});await expect(x.api.build(args)).rejects.toThrow("slug");});
 it("records failed runtime result",async()=>{const x=setup();x.runtime.execute.mockResolvedValue({success:false,diagnostics:[]});expect((await x.api.build(args)).status).toBe("failed");});
 it("records uncertain runtime exception",async()=>{const x=setup();x.runtime.execute.mockRejectedValue(new Error("host lost"));await expect(x.api.build(args)).rejects.toThrow("host lost");expect(x.recordResult).toHaveBeenCalledWith(expect.objectContaining({status:"uncertain"}));});
 it("does not run runtime on planner failure",async()=>{const x=setup();x.planner.mockRejectedValue(new Error("planner unavailable"));await expect(x.api.build(args)).rejects.toThrow("planner unavailable");expect(x.runtime.execute).not.toHaveBeenCalled();});
 it("does not expose generated files in response",async()=>{const x=setup();const result=await x.api.build(args);expect(result).not.toHaveProperty("manifest");expect(result).not.toHaveProperty("files");});
 it("does not execute when cancelled before start",async()=>{const x=setup(),controller=new AbortController();controller.abort();await expect(x.api.build({...args,signal:controller.signal})).rejects.toThrow("cancelled");expect(x.planner).not.toHaveBeenCalled();});
});

describe("V6.1 interpreted project generation",()=>{
 function setupInterpreted(){
  const x=setup();
  const specification=Object.freeze({intent:"create_app",features:["notes"],language:"en",entities:["Note"],requirements:["Persistent notes"]});
  const languageAdapter={normalize:vi.fn(async input=>({...input,specification}))};
  const api=createProjectGenerationIntegration({...x,languageAdapter});
  return {...x,api,languageAdapter,specification};
 }
 it("passes interpreted requirements to planner before runtime",async()=>{
  const x=setupInterpreted();
  expect((await x.api.build(args)).status).toBe("succeeded");
  expect(x.languageAdapter.normalize).toHaveBeenCalledWith({projectId:args.projectId,prompt:args.prompt},expect.any(Object));
  expect(x.planner).toHaveBeenCalledWith(expect.objectContaining({specification:x.specification}));
  expect(x.languageAdapter.normalize.mock.invocationCallOrder[0]).toBeLessThan(x.planner.mock.invocationCallOrder[0]);
 });
 it("never interprets unauthorized requests",async()=>{
  const x=setupInterpreted();x.authorize.mockResolvedValue(false);
  await expect(x.api.build(args)).rejects.toThrow("unauthorized");
  expect(x.languageAdapter.normalize).not.toHaveBeenCalled();
 });
 it("fails closed on interpretation failure",async()=>{
  const x=setupInterpreted();x.languageAdapter.normalize.mockRejectedValue(new Error("interpretation unavailable"));
  await expect(x.api.build(args)).rejects.toThrow("interpretation unavailable");
  expect(x.planner).not.toHaveBeenCalled();expect(x.runtime.execute).not.toHaveBeenCalled();
 });
 it.each([null,{}, {specification:{intent:"create_app"}},{specification:{features:[]}}])("rejects malformed interpretation %#",async response=>{
  const x=setupInterpreted();x.languageAdapter.normalize.mockResolvedValue(response);
  await expect(x.api.build(args)).rejects.toThrow("Invalid interpreted project specification");
  expect(x.planner).not.toHaveBeenCalled();expect(x.runtime.execute).not.toHaveBeenCalled();
 });
 it("rejects invalid adapter at construction",()=>{
  const x=setup();expect(()=>createProjectGenerationIntegration({...x,languageAdapter:{}})).toThrow("normalize");
 });
});

describe("V6.1 original request evidence integration",()=>{
 it.each([["en","Must save notes; without payments"],["sq","Duhet të ruajë shënime; pa pagesa"],["fr","Doit enregistrer les notes; sans paiement"]])("forwards original %s evidence",async(language,prompt)=>{
  const x=setup();
  const languageAdapter={normalize:vi.fn(async input=>({...input,specification:{intent:"create_app",features:["notes"],language}}))};
  const api=createProjectGenerationIntegration({...x,languageAdapter});
  await api.build({...args,prompt});
  const evidence=x.planner.mock.calls[0][0].requestEvidence;
  expect(evidence.language).toBe(language);
  expect(evidence.evidence.map(x=>x.signals)).toEqual([["mandatory"],["exclusion"]]);
  expect(evidence.reviewRequired).toBe(true);
 });
 it("preserves legacy planner input without adapter",async()=>{
  const x=setup();await x.api.build(args);
  expect(x.planner.mock.calls[0][0]).not.toHaveProperty("requestEvidence");
 });
 it("rejects unsupported interpretation language before planning",async()=>{
  const x=setup();
  const api=createProjectGenerationIntegration({...x,languageAdapter:{normalize:async()=>({specification:{intent:"create_app",features:[],language:"xx"}})}});
  await expect(api.build(args)).rejects.toThrow("Unsupported semantic review language");
  expect(x.planner).not.toHaveBeenCalled();expect(x.runtime.execute).not.toHaveBeenCalled();
 });
});

describe("V6.1 project context integration",()=>{
 const snapshot={projectId:args.projectId,revision:2,existingFeatures:["Notes"]};
 function contextSetup(){
 const x=setup(),loadProjectContext=vi.fn(async()=>snapshot),languageAdapter={normalize:vi.fn(async input=>({...input,specification:{intent:"edit_app",features:["notes"],language:"en"}}))};
 return {...x,loadProjectContext,languageAdapter,api:createProjectGenerationIntegration({...x,loadProjectContext,languageAdapter})};
 }
 it("passes scoped context to interpretation and planning",async()=>{
 const x=contextSetup();await x.api.build(args);
 expect(x.loadProjectContext).toHaveBeenCalledWith(expect.objectContaining({ownerId:args.ownerId,projectId:args.projectId}));
 expect(x.languageAdapter.normalize).toHaveBeenCalledWith(expect.objectContaining({projectContext:expect.objectContaining({revision:2})}),expect.any(Object));
 expect(x.planner).toHaveBeenCalledWith(expect.objectContaining({projectContext:expect.objectContaining({existingFeatures:["Notes"]})}));
 });
 it("never loads context for unauthorized requests",async()=>{const x=contextSetup();x.authorize.mockResolvedValue(false);await expect(x.api.build(args)).rejects.toThrow("unauthorized");expect(x.loadProjectContext).not.toHaveBeenCalled();});
 it("rejects foreign context before interpretation",async()=>{const x=contextSetup();x.loadProjectContext.mockResolvedValue({...snapshot,projectId:"other"});await expect(x.api.build(args)).rejects.toThrow("identity");expect(x.languageAdapter.normalize).not.toHaveBeenCalled();expect(x.runtime.execute).not.toHaveBeenCalled();});
 it("fails closed on context provider error",async()=>{const x=contextSetup();x.loadProjectContext.mockRejectedValue(new Error("context unavailable"));await expect(x.api.build(args)).rejects.toThrow("context unavailable");expect(x.planner).not.toHaveBeenCalled();});
 it("supports new projects without prior context",async()=>{const x=contextSetup();x.loadProjectContext.mockResolvedValue(null);await x.api.build(args);expect(x.planner.mock.calls[0][0]).not.toHaveProperty("projectContext");});
});
