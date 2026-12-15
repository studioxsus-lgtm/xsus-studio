import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {trainNeuralModel,loadNeuralModel,evaluateNeuralModel,generateNeuralText,checkNeuralGradients} from "../../src/runtime/native/neural-language-model.js";
import {createNeuralModelAdapter,NEURAL_MODEL_ID} from "../../src/runtime/native/neural-model-adapter.js";
import {createModelRegistry} from "../../src/runtime/model-registry.js";
import {createModelSelector} from "../../src/runtime/model-selector.js";
import {createModelOrchestrator} from "../../src/runtime/model-orchestrator.js";
const read=name=>JSON.parse(readFileSync(new URL("../../data/"+name,import.meta.url),"utf8"));
const corpus=read("xsus-native-corpus.json"),saved=read("xsus-neural-checkpoint.json"),report=read("xsus-neural-training-report.json"),model=loadNeuralModel(saved);
describe("XSUS neural language model",()=>{
 it("validates analytical backpropagation against numerical finite differences",()=>{
  const r=checkNeuralGradients();expect(r.checked).toBeGreaterThan(40);expect(r.maxError).toBeLessThan(1e-6);
 });
 it("validates a real learned checkpoint with trainable tensor counts",()=>{
  expect(saved.weights.flat().length).toBe(saved.training.parameters);
  expect(saved.training.finalCrossEntropy).toBeLessThan(saved.training.initialCrossEntropy);
 });
 it("performs repeatable real training on a bounded corpus",()=>{
  const options={context:2,embedding:4,hidden:8,epochs:3,seed:42};
  const docs=corpus.training.filter((_,i)=>i%12===0);
  const a=trainNeuralModel(docs,options),b=trainNeuralModel(docs,options);
  expect(a).toEqual(b);expect(a.training.finalCrossEntropy).toBeLessThan(a.training.initialCrossEntropy);
 });
 it("recomputes held-out report with saved learned parameters",()=>{
  const r=evaluateNeuralModel(model,corpus.evaluation);
  expect(r.crossEntropy).toBeCloseTo(report.evaluation.crossEntropy,8);
  expect(r.crossEntropy).toBeLessThan(report.untrainedEvaluation.crossEntropy);
  expect(Object.keys(r.languages).sort()).toEqual(["en","fr","sq"]);
 });
 it("ensures exact records in evaluation do not occur in training",()=>{
  const keys=new Set(corpus.training.map(d=>d.language+"\0"+d.text));
  expect(corpus.evaluation.every(d=>!keys.has(d.language+"\0"+d.text))).toBe(true);
 });
 it.each([["sq","Një"],["en","A"],["fr","Un"]])("generates seeded continuation for %s",(language,prompt)=>{
  const args={language,prompt,seed:42,maxTokens:80};
  const a=generateNeuralText(model,args);
  expect(a).toEqual(generateNeuralText(model,args));expect(a.text.length).toBeGreaterThan(0);
  expect(a.usage.outputTokens).toBeLessThanOrEqual(80);expect(a.experimental).toBe(true);
 });
 it.each([NaN,Infinity,101])("rejects invalid neural weights %s",value=>{
  const bad=structuredClone(saved);bad.weights[0][0]=value;expect(()=>loadNeuralModel(bad)).toThrow();
 });
 it("rejects malformed tensor shape",()=>{const bad=structuredClone(saved);bad.weights[0].pop();expect(()=>loadNeuralModel(bad)).toThrow()});
 it("rejects training manifest mismatch",()=>{const bad=structuredClone(saved);bad.training.steps++;expect(()=>loadNeuralModel(bad)).toThrow()});
 it.each([{language:"de"},{language:"en",maxTokens:257},{language:"en",seed:-1},{language:"en",temperature:3}])("bounds inference %j",args=>expect(()=>generateNeuralText(model,args)).toThrow());
 it("rejects an oversized training compute budget",()=>expect(()=>trainNeuralModel(corpus.training,{context:8,embedding:16,hidden:64,epochs:80})).toThrow());
 it("rejects unsupported language coverage",()=>expect(()=>trainNeuralModel(corpus.training.filter(d=>d.language==="en"))).toThrow());
 it("requires explicit experimental opt-in",()=>expect(()=>createNeuralModelAdapter({checkpoint:saved})).toThrow());
 it("runs real neural inference through the existing orchestrator",async()=>{
  const adapter=createNeuralModelAdapter({checkpoint:saved,experimental:true});
  const registry=createModelRegistry({adapters:[adapter]}),selector=createModelSelector({registry});
  const orchestrator=createModelOrchestrator({registry,selector,defaultModelId:NEURAL_MODEL_ID});
  try{const r=await orchestrator.generate({prompt:"A",language:"en",parameters:{temperature:0.8,maxOutputTokens:80}});
   expect(r.text.length).toBeGreaterThan(0);expect(r.modelId).toBe(NEURAL_MODEL_ID);
   expect(r.metadata).toMatchObject({experimental:true,productionReady:false});
  }finally{await orchestrator.close()}
 });
});
