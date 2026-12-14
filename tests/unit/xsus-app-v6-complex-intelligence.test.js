import {describe,it,expect} from "vitest";
import {analyzeApplicationRequest} from "../../src/xsus-app-build-engine/adapters/application-intelligence-pipeline.js";
describe("V6.1 complex application intelligence",()=>{
 it.each([
 ["en","administrator create orders; customers; invoices; without payments; only when approved"],
 ["sq","administrator krijo porositë; klientët; faturat; pa pagesa; vetëm kur miratohet"],
 ["fr","administrateur créer commandes; clients; factures; sans paiements; seulement quand confirmé"]
 ])("retains independent evidence in %s",(language,prompt)=>{
 const features=["orders","customers","invoices"];
 const specification={language,intent:"business application",features,assumptions:["analytics"],dependencies:[{feature:"invoices",requires:"orders"}]};
 const before=JSON.stringify(specification);
 const result=analyzeApplicationRequest(prompt,specification);
 expect(result.moduleReview.proposedFeatures).toEqual(features);
 expect(result.moduleReview.matches).toEqual(expect.arrayContaining([expect.objectContaining({module:"payments",status:"excluded-or-conflicting"})]));
 expect(result.moduleReview.suggestedRelationships).toHaveLength(2);
 expect(result.workflowReview.steps[0].roles).toEqual(["administrator"]);
 expect(result.businessRuleReview.conditions).toHaveLength(1);
 expect(result.requirementResolution.inferredSuggestions[0].requiresApproval).toBe(true);
 expect(result.dependencyReview.order.indexOf("orders")).toBeLessThan(result.dependencyReview.order.indexOf("invoices"));
 expect(result.reviewRequired).toBe(true);
 expect(JSON.stringify(specification)).toBe(before);
 });
 it("flags empty proposed features",()=>{
 const result=analyzeApplicationRequest("orders",{language:"en",intent:"application",features:[]});
 expect(result.reviewReasons).toContain("quality");
 expect(result.reviewRequired).toBe(true);
 });
 it("preserves cycle blockers",()=>{
 const result=analyzeApplicationRequest("orders and invoices",{language:"en",intent:"application",features:["orders","invoices"],dependencies:[{feature:"orders",requires:"invoices"},{feature:"invoices",requires:"orders"}]});
 expect(result.dependencyReview.order).toBeNull();
 expect(result.reviewReasons).toContain("dependencies");
 });
});
