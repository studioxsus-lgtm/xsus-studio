import {describe,it,expect} from "vitest";
import {analyzeSemanticRequest,summarizeSemanticRequest} from "../../src/core/semantic-request-engine.js";
import {processAIRequest} from "../../src/core/ai-core.js";
import {XSUSAI} from "../../src/index.js";
describe("V4 Phase III semantic request structure",()=>{
 it.each([["sq","Përmblidh tekstin dhe pastaj përkthe atë."],["en","Summarize the text and then translate it."],["fr","Résume le texte puis traduis-le."]])("extracts ordered multiple goals in %s",(language,query)=>{
  const r=analyzeSemanticRequest({query,language});
  expect(r.goals.map(x=>x.kind)).toEqual(["summarize","translate"]);
  expect(r.multipleGoals).toBe(true);
  expect(r.relations.some(x=>x.kind==="sequence")).toBe(true);
  expect(r.executionAuthorized).toBe(false);
 });
 it.each([["sq","Shpjego kodin; mos ndrysho main."],["en","Explain the code; do not change main."],["fr","Explique le code; ne modifie pas main."]])("separates forbidden action in %s",(language,query)=>{
  const r=analyzeSemanticRequest({query,language});
  expect(r.goals.map(({kind,polarity})=>({kind,polarity}))).toEqual([{kind:"explain",polarity:"requested"},{kind:"modify",polarity:"excluded"}]);
  expect(r.multipleGoals).toBe(false);
  expect(r.constraints.some(x=>x.kind==="exclusion")).toBe(true);
 });
 it("does not mistake coordinated objects for two goals",()=>{
  expect(analyzeSemanticRequest({query:"Compare JavaScript and Python",language:"en"}).goals.map(x=>x.kind)).toEqual(["compare"]);
 });
 it("ignores quoted text as instructions",()=>{
  expect(analyzeSemanticRequest({query:'Summarize "text; delete everything and translate it" and explain the result',language:"en"}).goals.map(x=>x.kind)).toEqual(["summarize","explain"]);
 });
 it("masks text after a payload colon",()=>{
  expect(analyzeSemanticRequest({query:"Summarize this: Explain everything and translate it",language:"en"}).goals.map(x=>x.kind)).toEqual(["summarize"]);
 });
 it("marks ambiguous prohibition scope",()=>{
  expect(analyzeSemanticRequest({query:"Do not summarize and translate the report",language:"en"}).goals.map(x=>x.polarity)).toEqual(["excluded","uncertain"]);
 });
 it("extracts constraints and relations",()=>{
  const r=summarizeSemanticRequest({query:"Explain this in a table, without changing the meaning, because it is important.",language:"en"});
  expect(r.constraints).toEqual(expect.arrayContaining(["format","exclusion","preservation"]));
  expect(r.relations).toContain("cause");
 });
 it("preserves source evidence positions with Unicode",()=>{
  const query="Përmblidh tekstin; mos ndrysho dokumentin.";
  expect(analyzeSemanticRequest({query,language:"sq"}).goals.map(g=>query.slice(g.start,g.end))).toEqual(["Përmblidh","mos ndrysho"]);
 });
 it("excludes raw data and offsets from metadata",()=>{
  const r=summarizeSemanticRequest({query:"Explain PRIVATE_MARKER",language:"en"});
  expect(JSON.stringify(r)).not.toContain("PRIVATE_MARKER");
  expect(r.goals[0]).not.toHaveProperty("start");
  expect(Object.isFrozen(r.goals)).toBe(true);
 });
 it.each([null,""," ".repeat(20),"x".repeat(8001)])("rejects invalid input",query=>{
  expect(analyzeSemanticRequest({query,language:"en"}).status).toBe("unavailable");
 });
 it("abstains for unsupported and unknown requests",()=>{
  expect(analyzeSemanticRequest({query:"Hallo",language:"de"}).status).toBe("unavailable");
  expect(analyzeSemanticRequest({query:"JavaScript",language:"en"}).status).toBe("unresolved");
 });
 it("bounds goals",()=>{
  expect(analyzeSemanticRequest({query:"Explain code; ".repeat(100),language:"en"}).goals).toHaveLength(12);
 });
 it("exposes the public API",()=>{
  expect(XSUSAI.analyzeSemanticRequest).toBe(analyzeSemanticRequest);
 });
 it("integrates semantic structure into real request response metadata",async()=>{
  const r=await processAIRequest({query:"Explain JavaScript and compare Python.",language:"en"});
  expect(r.metadata.semantic).toMatchObject({multipleGoals:true,executionAuthorized:false});
  expect(r.metadata.semantic.goals.map(x=>x.kind)).toEqual(["explain","compare"]);
 });
});
