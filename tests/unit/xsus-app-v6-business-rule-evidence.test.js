import {describe,it,expect} from "vitest";
import {reviewRequestEvidence} from "../../src/xsus-app-build-engine/adapters/request-semantic-review.js";
import {reviewModuleFeatures} from "../../src/xsus-app-build-engine/adapters/module-feature-review.js";
import {reviewBusinessRules} from "../../src/xsus-app-build-engine/adapters/business-rule-evidence.js";
const run=(prompt,language)=>{
 const evidence=reviewRequestEvidence(prompt,language);
 return reviewBusinessRules(evidence,reviewModuleFeatures({features:[]},evidence));
};
describe("V6.1 business rule evidence",()=>{
 it.each([["en","only when payment is confirmed"],["sq","vetëm kur pagesa konfirmohet"],["fr","seulement quand le paiement est confirmé"]])("preserves conditions in %s",(language,prompt)=>{
 const result=run(prompt,language);
 expect(result.conditions).toEqual([{clauseIndex:0,text:prompt,requiresApproval:true}]);
 expect(result.reviewRequired).toBe(true);
 });
 it.each([["en","orders; without orders"],["sq","porosi; pa porosi"],["fr","commandes; sans commandes"]])("detects conflicting modules in %s",(language,prompt)=>{
 expect(run(prompt,language).conflicts).toEqual([{module:"orders",kind:"conflicting-module-evidence"}]);
 });
 it("does not invent conditions",()=>expect(run("inventory","en").reviewRequired).toBe(false));
});
