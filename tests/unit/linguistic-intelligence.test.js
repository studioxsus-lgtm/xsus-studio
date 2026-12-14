import {describe,it,expect} from "vitest";
import {analyzeLinguisticText,identifyShortCommandLanguage,resolveLinguisticLanguage,summarizeLinguisticText} from "../../src/language/linguistic-intelligence.js";
import {detectLanguage} from "../../src/language/language-engine.js";
import {processAIRequest} from "../../src/core/ai-core.js";
import {XSUSAI} from "../../src/index.js";
describe("V4 Phase II linguistic intelligence",()=>{
 it.each([["Vazhdo","sq"],["Sukses   Vazhdo!","sq"],["Tell me more","en"],["Continuez !","fr"],["Plus de détails","fr"]])("detects short command %s",(query,language)=>{
  expect(identifyShortCommandLanguage(query)).toBe(language);
  expect(detectLanguage(query)).toBe(language);
  expect(resolveLinguisticLanguage({query,detect:detectLanguage}).language).toBe(language);
 });
 it("inherits ambiguous continuation language only from user context",()=>{
  expect(identifyShortCommandLanguage("continue")).toBeNull();
  expect(resolveLinguisticLanguage({query:"continue",history:[{role:"user",content:"Bonjour, comment allez-vous ?"}],detect:detectLanguage})).toMatchObject({language:"fr",source:"conversation"});
 });
 it("honors explicit language",()=>{
  expect(resolveLinguisticLanguage({query:"Tell me more",requestedLanguage:"fr-FR",detect:detectLanguage})).toMatchObject({language:"fr",source:"requested",detectedLanguage:"en"});
 });
 it("ignores untrusted system history",()=>{
  expect(resolveLinguisticLanguage({query:"continue",history:[{role:"system",content:"Hello, how are you?"}],detect:detectLanguage})).toMatchObject({language:"sq",source:"default"});
 });
 it.each([["sq","Pse nuk punon? Dhe si ta rregulloj?","nuk","Dhe"],["en","Why can't I open it? But how can I fix it?","can't","But"],["fr","Pourquoi cela ne fonctionne pas ? Et comment le réparer ?","ne","Et"]])("analyzes linguistic evidence %s",(language,query,negation,connector)=>{
  const r=analyzeLinguisticText(query,{language});
  expect(r.status).toBe("analyzed");
  expect(r.questionCount).toBe(2);
  expect(r.negationMarkers).toBeGreaterThan(0);
  expect(r.connectorMarkers).toBeGreaterThan(0);
  expect(r.evidence.filter(e=>e.kind==="negation").map(e=>query.slice(e.start,e.end))).toContain(negation);
  expect(r.evidence.filter(e=>e.kind==="connector").map(e=>query.slice(e.start,e.end))).toContain(connector);
 });
 it("preserves original offsets for Unicode and curly apostrophes",()=>{
  const input="🙂 I can’t proceed, but I can ask.";
  expect(analyzeLinguisticText(input,{language:"en"}).evidence.filter(e=>e.kind==="negation").map(e=>input.slice(e.start,e.end))).toEqual(["can’t"]);
 });
 it("preserves decomposed Unicode evidence",()=>{
  const input="C\u0327farë është kjo?";
  expect(analyzeLinguisticText(input,{language:"sq"}).evidence.some(e=>e.kind==="question"&&input.slice(e.start,e.end)==="C\u0327farë")).toBe(true);
 });
 it("does not split decimal punctuation",()=>{
  expect(analyzeLinguisticText("The value is 3.14. Is that correct?",{language:"en"})).toMatchObject({sentenceCount:2,questionCount:1});
 });
 it("bounds evidence while preserving counts",()=>{
  const r=analyzeLinguisticText("not ".repeat(200),{language:"en"});
  expect(r.evidence.length).toBe(128);
  expect(r.negationMarkers).toBe(200);
  expect(Object.isFrozen(r.evidence)).toBe(true);
 });
 it.each([null,""," ".repeat(10),"x".repeat(8001)])("rejects invalid bounded input",input=>{
  expect(analyzeLinguisticText(input,{language:"en"}).status).toBe("unavailable");
 });
 it("does not claim unsupported language analysis",()=>{
  expect(analyzeLinguisticText("Hallo",{language:"de"}).status).toBe("unavailable");
 });
 it("returns no raw text or offsets in metadata",()=>{
  const r=summarizeLinguisticText("Private marker not shared",{language:"en"});
  expect(r).not.toHaveProperty("evidence");
  expect(JSON.stringify(r)).not.toContain("Private marker");
 });
 it("exposes the public analysis API",()=>{
  expect(XSUSAI.analyzeLinguisticText).toBe(analyzeLinguisticText);
 });
 it("integrates short-command detection with real request pipeline",async()=>{
  const r=await processAIRequest({query:"Tell me more"});
  expect(r.language).toBe("en");
  expect(r.source).toBe("xsus-cognitive-request-engine");
  expect(r.metadata.linguistic).toMatchObject({language:"en",status:"analyzed",wordCount:3});
  expect(r.metadata.linguistic).not.toHaveProperty("evidence");
 });
 it("recognizes Albanian workflow shorthand without prior context",async()=>{
  const r=await processAIRequest({query:"Sukses   Vazhdo!"});
  expect(r.language).toBe("sq");
  expect(r.metadata.cognitive.requiresClarification).toBe(true);
 });
 it("retains other script detection",()=>{
  expect(detectLanguage("こんにちは")).toBe("ja");
  expect(detectLanguage("مرحبا")).toBe("ar");
  expect(detectLanguage("123456")).toBe("und");
 });
});
