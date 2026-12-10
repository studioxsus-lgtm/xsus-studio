import {describe,it,expect} from "vitest";
import {reviewModuleFeatures} from "../../src/xsus-app-build-engine/adapters/module-feature-review.js";
import {reviewRequestEvidence} from "../../src/xsus-app-build-engine/adapters/request-semantic-review.js";
describe("V6.1 module recognition",()=>{
 it.each([["en","orders and customers"],["sq","porositë dhe klientët"],["fr","commandes et clients"]])("recognizes modules in %s",(language,prompt)=>{
  const result=reviewModuleFeatures({features:[]},reviewRequestEvidence(prompt,language));
  expect(result.matches.map(x=>x.module)).toEqual(["orders","customers"]);
  expect(result.proposedFeatures).toEqual([]);
  expect(result.advisory).toBe(true);
 });
 it.each([["en","without payments"],["sq","pa pagesa"],["fr","sans paiements"]])("preserves exclusions in %s",(language,prompt)=>{
  const result=reviewModuleFeatures({features:[]},reviewRequestEvidence(prompt,language));
  expect(result.matches[0]).toMatchObject({module:"payments",status:"excluded-or-conflicting"});
 });
 it("does not match substrings",()=>{
  expect(reviewModuleFeatures({features:[]},reviewRequestEvidence("disorders","en")).matches).toEqual([]);
 });
});
