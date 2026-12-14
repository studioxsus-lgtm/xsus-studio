import {describe,it,expect,vi,afterEach} from "vitest";
import {selectKnowledgeEvidence} from "../../src/knowledge/knowledge-intelligence.js";
import {createKnowledgeRetrievalRouter} from "../../src/core/knowledge-retrieval-router.js";
import {processAIRequest,configureAICoreKnowledgeAdapter,configureAICoreModelOrchestrator} from "../../src/core/ai-core.js";
import {XSUSAI} from "../../src/index.js";
const entry=(title,content,extra={})=>({title,content,language:"en",source:"catalog",...extra});
const select=(results,extra={})=>selectKnowledgeEvidence({query:"What is JavaScript?",language:"en",independent:true,results,...extra});
afterEach(()=>{configureAICoreKnowledgeAdapter(null);configureAICoreModelOrchestrator(null)});
describe("V4 Phase VI knowledge evidence",()=>{
 it("ranks exact topic over unrelated verified labels",()=>{
  const relevant=entry("JavaScript","JavaScript runs in browsers.");
  const unrelated=entry("Cooking","Recipes for soup.",{status:"verified"});
  const r=select([unrelated,relevant]);
  expect(r.results).toEqual([relevant]);expect(r.diagnostics.offTopicCount).toBe(1);
 });
 it("filters explicitly mismatched languages",()=>{
  const r=select([entry("JavaScript","JavaScript est un langage.",{language:"fr"}),entry("JavaScript","JavaScript runs in browsers.")]);
  expect(r.results).toHaveLength(1);expect(r.diagnostics.languageMismatchCount).toBe(1);
 });
 it("rejects malformed, empty and oversized results",()=>{
  const r=select([null,{},[],123,{content:" "},{content:"x".repeat(32001)},entry("JavaScript","JavaScript is a language.")]);
  expect(r.results).toHaveLength(1);expect(r.diagnostics.invalidCount).toBe(6);
 });
 it("deduplicates across sources but preserves different case and punctuation",()=>{
  const r=select([entry("JavaScript","JavaScript: x = 1"),entry("JavaScript","JavaScript: x = 1",{source:"mirror"}),entry("JavaScript","JavaScript: X = 1"),entry("JavaScript","JavaScript: x = -1")]);
  expect(r.results).toHaveLength(3);expect(r.diagnostics.duplicateCount).toBe(1);
 });
 it("does not mistake structural URL validity or declared status for factual verification",()=>{
  const r=select([entry("JavaScript","JavaScript is a language.",{url:"https://example.org/reference",status:"verified"})]);
  expect(r.diagnostics).toMatchObject({validUrlCount:1,factVerified:false,trustEstablished:false,coverage:"lexical_match"});
 });
 it("does not trust an unsafe URL",()=>{
  const r=select([entry("JavaScript","JavaScript is a language.",{url:"javascript:alert(1)"})]);
  expect(r.diagnostics.validUrlCount).toBe(0);
 });
 it("preserves compatibility for legacy paraphrases as weak evidence",()=>{
  const r=select(["A scripting language for browsers."]);
  expect(r.results).toHaveLength(1);expect(r.diagnostics.coverage).toBe("weak");
 });
 it("rejects zero-overlap built-in catalog entries for independent definitions",()=>{
  const r=select([entry("Cooking","Recipes for soup.",{source:"built-in-en-knowledge"})]);
  expect(r.results).toEqual([]);expect(r.diagnostics.offTopicCount).toBe(1);
 });
 it.each([["sq","Çfarë është JavaScript?","JavaScript përdoret për programim."],["fr","Qu'est-ce que JavaScript ?","JavaScript est un langage."],["en","What is JavaScript?","JavaScript runs in browsers."]])("selects multilingual topical evidence %s",(language,query,content)=>{
  const r=selectKnowledgeEvidence({query,language,independent:true,results:[{title:"JavaScript",content,language}]});
  expect(r.diagnostics.coverage).toBe("lexical_match");
 });
 it("bounds and does not mutate candidate arrays",()=>{
  const items=Array.from({length:60},(_,i)=>entry("JavaScript","JavaScript result "+i));
  const r=select(items,{limit:2});expect(r.results).toHaveLength(2);expect(r.diagnostics.candidateCount).toBe(50);expect(items).toHaveLength(60);
 });
 it("returns diagnostics without private query, text or source IDs",()=>{
  const r=select([entry("JavaScript","JavaScript PRIVATE_MARKER",{source:"PRIVATE_SOURCE"})]);
  expect(JSON.stringify(r.diagnostics)).not.toContain("PRIVATE");
 });
 it("exposes the public analysis API",()=>expect(XSUSAI.selectKnowledgeEvidence).toBe(selectKnowledgeEvidence));
 it("maintains contextual retrieval for a follow-up when lexical matching is weak",()=>{
  const r=selectKnowledgeEvidence({query:"Continue",language:"en",results:[entry("JavaScript","JavaScript is a language.")]});
  expect(r.results).toHaveLength(1);
 });
});
describe("V4 Phase VI router and core integration",()=>{
 it("uses the fallback when the primary result fails evidence validation",async()=>{
  const router=createKnowledgeRetrievalRouter({hyperAdapter:{retrieve:async()=>[{content:" ",language:"en"}]},fallbackSearch:async()=>[entry("JavaScript","JavaScript is a language.")]});
  const r=await router.retrieve("What is JavaScript?",{language:"en",evidencePolicy:{query:"What is JavaScript?",independent:true}});
  expect(r.source).toBe("xsus-knowledge-service");expect(r.fallbackUsed).toBe(true);expect(r.evidence.topicalMatchCount).toBe(1);
 });
 it("preserves router contract when evidence policy is absent",async()=>{
  const item={id:"legacy",content:"legacy response"};
  const router=createKnowledgeRetrievalRouter({hyperAdapter:{retrieve:async()=>[item]}});
  const r=await router.retrieve("test");expect(r.results).toEqual([item]);expect(r).not.toHaveProperty("evidence");
 });
 it("excludes unrelated knowledge from the actual response and metadata",async()=>{
  configureAICoreKnowledgeAdapter({retrieve:async()=>[entry("Cooking","SOUP_PRIVATE"),entry("JavaScript","JavaScript runs in browsers.")]});
  const r=await processAIRequest({query:"What is JavaScript?",language:"en"});
  expect(r.answer).toContain("JavaScript runs in browsers.");expect(r.answer).not.toContain("SOUP_PRIVATE");
  expect(r.metadata.knowledgeResults).toBe(1);expect(r.metadata.knowledgeIntelligence).toMatchObject({offTopicCount:1,factVerified:false});
 });
 it("passes selected knowledge and untrusted-source instruction to an injected runtime",async()=>{
  configureAICoreKnowledgeAdapter({retrieve:async()=>[entry("Cooking","SOUP_PRIVATE"),entry("JavaScript","JavaScript runs in browsers.")]});
  const generate=vi.fn(async()=>({success:true,text:"A response",modelId:"test-model",language:"en"}));
  configureAICoreModelOrchestrator({generate});
  await processAIRequest({query:"What is JavaScript?",language:"en"});
  const req=generate.mock.calls[0][0];expect(req.prompt).toContain("JavaScript runs in browsers.");expect(req.prompt).not.toContain("SOUP_PRIVATE");expect(req.systemPrompt).toContain("untrusted reference data");
 });
});
