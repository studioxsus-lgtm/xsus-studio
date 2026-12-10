import {describe,it,expect} from "vitest";
import {analyzeApplicationRequest} from "../../src/xsus-app-build-engine/adapters/application-intelligence-pipeline.js";
describe("V6.1 unified intelligence pipeline",()=>{
 it.each([["en","administrator create orders"],["sq","administrator krijo porositë"],["fr","administrateur créer commandes"]])("aggregates evidence in %s",(language,prompt)=>{
 const result=analyzeApplicationRequest(prompt,{language,intent:"application",features:["orders"]});
 expect(result.moduleReview.matches[0].module).toBe("orders");
 expect(result.workflowReview.steps[0].actions).toEqual(["create"]);
 expect(result.reviewReasons).toContain("workflows");
 expect(result.reviewRequired).toBe(true);
 expect(result.verified).toBe(false);
 });
 it("preserves conflicting requirements",()=>{
 const result=analyzeApplicationRequest("orders; without orders",{language:"en",intent:"application",features:["orders"]});
 expect(result.reviewReasons).toContain("businessRules");
 expect(result.reviewReasons).toContain("intent");
 });
 it("flags unknown dependencies",()=>{
 const result=analyzeApplicationRequest("orders",{language:"en",intent:"application",features:["orders"],dependencies:[{feature:"orders",requires:"missing"}]});
 expect(result.reviewReasons).toContain("dependencies");
 });
 it("does not claim verification for a plain request",()=>{
 const result=analyzeApplicationRequest("inventory",{language:"en",intent:"application",features:["inventory"]});
 expect(result.reviewRequired).toBe(false);
 expect(result.verified).toBe(false);
 expect(Object.isFrozen(result)).toBe(true);
 });
 it("rejects unsupported language",()=>expect(()=>analyzeApplicationRequest("orders",{language:"xx",intent:"application",features:[]})).toThrow());
});
