import {describe,it,expect,vi,afterEach} from "vitest";
import {reasonLocally,createReasoningResponse,analyzeReasoningRequest} from "../../src/core/reasoning-engine.js";
import {processAIRequest,configureAICoreKnowledgeAdapter,configureAICoreModelOrchestrator} from "../../src/core/ai-core.js";
import {XSUSAI} from "../../src/index.js";
afterEach(()=>{configureAICoreKnowledgeAdapter(null);configureAICoreModelOrchestrator(null)});
describe("XSUS AI V4 Phase VII native rational reasoning",()=>{
 it.each([["Calculate 0.1 + 0.2","3/10"],["Llogarit (12 + 8) * 3","60"],["Calcule 7 ÷ 3","7/3"],["2 + 3 * 4","14"],["Calculate 2^3^2","512"],["Calculate -2^2","-4"],["Calculate (-2)^2","4"],["Calculate 2^-3","1/8"],["Calculate 99999999999999999999 + 1","100000000000000000000"],["Calculate .5 + 1/4","3/4"]])("resolves %s exactly",(query,result)=>{
  expect(reasonLocally(query)).toMatchObject({status:"resolved",result,exact:true,verified:true,executionAuthorized:false});
 });
 it.each([["Calculate 1/0","division_by_zero"],["Calculate 0^0","undefined_power"],["Calculate 2^999","unsupported_exponent"],["Calculate 2^(1/2)","unsupported_exponent"],["Calculate (2+3","unsupported_syntax"],["Calculate 2 3","unsupported_syntax"],["Calculate "+"9".repeat(65),"resource_limit"],["Calculate "+"(".repeat(40)+"2"+")".repeat(40),"resource_limit"]])("abstains on %s",(q,reason)=>{
  expect(reasonLocally(q)).toMatchObject({status:"abstained",reason,verified:false});
 });
 it.each(["What is JavaScript?","Calculate the cost of a trip","Calculate process.exit()","2026-12-14","1/2","Version 1.2.3","Translate 2+3"])("does not claim ambiguous/nonformal request %s",q=>expect(analyzeReasoningRequest(q)).toBeNull());
 it.each([["Solve 2x + 3 = 11","4"],["Zgjidh 3*x = 1","1/3"],["Résous x/2 + 1 = 3","4"],["Solve x = x + 1","no_solution"],["Solve 2x = x+x","infinite_solutions"],["Solve -x + 2 = 4","-2"]])("solves affine equation %s",(q,result)=>expect(reasonLocally(q)).toMatchObject({status:"resolved",result,verified:true}));
 it.each(["Solve x*x = 4","Solve 1/x = 2","Solve x^2 = 4"])("rejects nonlinear equation %s",q=>expect(reasonLocally(q)).toMatchObject({status:"abstained",reason:"nonlinear"}));
 it("has localized failure explanations",()=>expect(createReasoningResponse({query:"Llogarit 1/0",language:"sq"}).answer).toContain("zero"));
 it("exports the public engine",()=>expect(XSUSAI.reasonLocally).toBe(reasonLocally));
});
describe("bounded formal deduction",()=>{
 it("derives a goal with an independently replayed proof",()=>{
  const r=reasonLocally("Infer: facts: a,b; rules: a & b -> c, c -> d; goal: d");
  expect(r).toMatchObject({status:"resolved",result:"d",verified:true,externalTruthVerified:false,executionAuthorized:false});
  expect(r.proof.map(p=>p.conclusion)).toEqual(["a","b","c","d"]);
 });
 it("does not conclude falsity from a missing derivation",()=>{
  const r=reasonLocally("Infer: facts: a; rules: b -> c, c -> b; goal: c");
  expect(r).toMatchObject({status:"not_entailed",verified:false,proof:[]});
 });
 it.each([["Dedukto: fakte: a; rregulla: a -> b; qëllimi: b","sq"],["Déduis: faits: a; règles: a -> b; but: b","fr"]])("accepts explicit multilingual format %s",(q,language)=>{
  expect(createReasoningResponse({query:q,language}).metadata.reasoning).toMatchObject({verified:true,status:"resolved"});
 });
 it("rejects invalid rule syntax",()=>expect(reasonLocally("Infer: facts: a; rules: !a -> b; goal: b")).toMatchObject({status:"abstained"}));
});
describe("production core reasoning route",()=>{
 it("returns exact calculation without retrieving knowledge or invoking a model",async()=>{
  const retrieve=vi.fn(async()=>[]),generate=vi.fn(async()=>({success:true,text:"unused",modelId:"test"}));
  configureAICoreKnowledgeAdapter({retrieve});configureAICoreModelOrchestrator({generate});
  const r=await processAIRequest({query:"Llogarit 25 * 18",language:"sq"});
  expect(r.source).toBe("xsus-native-reasoning-engine");expect(r.answer).toContain("450");
  expect(r.metadata.reasoning).toMatchObject({verified:true,exact:true,operation:"calculate"});
  expect(retrieve).not.toHaveBeenCalled();expect(generate).not.toHaveBeenCalled();
 });
 it("does not replace invalid arithmetic with unrelated knowledge",async()=>{
  const retrieve=vi.fn(async()=>[]);configureAICoreKnowledgeAdapter({retrieve});
  const r=await processAIRequest({query:"Calculate 10/0",language:"en"});
  expect(r.metadata.reasoning).toMatchObject({status:"abstained",reason:"division_by_zero"});
  expect(retrieve).not.toHaveBeenCalled();
 });
 it("preserves existing retrieval for nonformal requests",async()=>{
  const retrieve=vi.fn(async()=>[{title:"JavaScript",content:"JavaScript is a language."}]);configureAICoreKnowledgeAdapter({retrieve});
  const r=await processAIRequest({query:"What is JavaScript?",language:"en"});
  expect(r.source).toBe("xsus-knowledge-service");expect(retrieve).toHaveBeenCalledOnce();
 });
});
