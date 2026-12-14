import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {trainNativeModel,loadNativeModel,evaluateNativeModel,generateNativeText,encodeNativeTokens,decodeNativeTokens} from "../../src/runtime/native/native-language-model.js";
import {createNativeModelAdapter,NATIVE_MODEL_ID} from "../../src/runtime/native/native-model-adapter.js";
import {createModelRegistry} from "../../src/runtime/model-registry.js";
import {createModelSelector} from "../../src/runtime/model-selector.js";
import {createModelOrchestrator} from "../../src/runtime/model-orchestrator.js";
const corpus=JSON.parse(readFileSync(new URL("../../data/xsus-native-corpus.json",import.meta.url),"utf8"));
const saved=JSON.parse(readFileSync(new URL("../../data/xsus-native-checkpoint.json",import.meta.url),"utf8"));
const checkpoint=trainNativeModel(corpus.training),model=loadNativeModel(checkpoint);
describe("XSUS native model — actual training and inference",()=>{
 it("reproduces the committed learned checkpoint",()=>expect(checkpoint).toEqual(saved));
 it("has separate, nonidentical training and evaluation records",()=>{
  const keys=new Set(corpus.training.map(d=>d.language+"\0"+d.text));
  expect(corpus.evaluation.every(d=>!keys.has(d.language+"\0"+d.text))).toBe(true);
 });
 it("roundtrips multilingual characters",()=>expect(decodeNativeTokens(encodeNativeTokens("Një përgjigje française.",model.vocab),model.vocab)).toBe("Një përgjigje française."));
 it("maps unseen characters to explicit unknown",()=>expect(encodeNativeTokens("🦄",model.vocab)).toEqual([2]));
 it("learns predictive context beyond a unigram baseline on this held-out corpus",()=>{
  const r=evaluateNativeModel(model,corpus.evaluation);
  expect(r.perplexity).toBeLessThan(r.unigramPerplexity);
  for(const l of ["sq","en","fr"])expect(r.languages[l].tokens).toBeGreaterThan(0);
 });
 it("rejects malformed or inconsistent checkpoints",()=>{
  const bad=structuredClone(checkpoint);bad.languages.en[0][1][0][1]+=1;
  expect(()=>loadNativeModel(bad)).toThrow();
 });
 it("rejects duplicate training data",()=>expect(()=>trainNativeModel([...corpus.training,corpus.training[0]])).toThrow());
 it("requires training coverage for all supported languages",()=>expect(()=>trainNativeModel(corpus.training.filter(d=>d.language==="en"))).toThrow());
 it.each([["sq","Një"],["en","A"],["fr","Un"]])("generates actual deterministic sampled continuation in %s",(language,prompt)=>{
  const args={language,prompt,seed:42,maxTokens:80};
  const a=generateNativeText(model,args),b=generateNativeText(model,args);
  expect(a).toEqual(b);expect(a.text.length).toBeGreaterThan(0);expect(a.usage.outputTokens).toBeLessThanOrEqual(80);expect(a.experimental).toBe(true);
 });
 it("does not mutate learned weights during inference",()=>{
  const before=JSON.stringify(checkpoint);generateNativeText(model,{language:"en",prompt:"A",seed:3});expect(JSON.stringify(checkpoint)).toBe(before);
 });
 it.each([{language:"de"},{language:"en",maxTokens:257},{language:"en",temperature:-1},{language:"en",seed:-1}])("rejects invalid inference options",args=>expect(()=>generateNativeText(model,args)).toThrow());
 it("requires explicit experimental opt-in",()=>expect(()=>createNativeModelAdapter({checkpoint})).toThrow());
 it("connects trained weights to the real registry, selector, orchestrator and runtime",async()=>{
  const adapter=createNativeModelAdapter({checkpoint,experimental:true});
  const registry=createModelRegistry({adapters:[adapter]}),selector=createModelSelector({registry});
  const orchestrator=createModelOrchestrator({registry,selector,defaultModelId:NATIVE_MODEL_ID});
  try{
   const r=await orchestrator.generate({prompt:"A clear",language:"en",parameters:{temperature:0,maxOutputTokens:80}});
   expect(r.text.length).toBeGreaterThan(0);expect(r.modelId).toBe(NATIVE_MODEL_ID);
   expect(r.metadata).toMatchObject({experimental:true,productionReady:false});
   expect(r.usage.outputTokens).toBeLessThanOrEqual(80);
  }finally{await orchestrator.close()}
 });
});
