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

describe("V6.1 expanded module catalog",()=>{
 it.each([["en","menu products invoices employees notifications calendar analytics messages documents appointments"],["sq","menyja produktet faturat punonjësit njoftimet kalendari analitika mesazhet dokumentet takimet"],["fr","menu produits factures employés notifications calendrier analytique messagerie documents rendez-vous"]])("recognizes expanded catalog in %s",(language,prompt)=>{
  const result=reviewModuleFeatures({features:[]},reviewRequestEvidence(prompt,language));
  expect(result.matches.map(x=>x.module)).toEqual(["menu","products","invoices","appointments","employees","notifications","calendar","analytics","messaging","documents"]);
 });
 it("does not mutate the supplied feature list",()=>{
  const features=Object.freeze(["custom"]);
  const result=reviewModuleFeatures({features},reviewRequestEvidence("products and invoices","en"));
  expect(result.proposedFeatures).toEqual(["custom"]);
  expect(features).toEqual(["custom"]);
 });
});
