import {describe,it,expect} from "vitest";
import {reviewRequestEvidence} from "../../src/xsus-app-build-engine/adapters/request-semantic-review.js";
describe("V6.1 request evidence",()=>{
 it.each([["en","Must support notes; without payments; maybe export"],["sq","Duhet të ruajë shënime; pa pagesa; ndoshta eksport"],["fr","Doit gérer les notes; sans paiement; peut-être export"]])("extracts explicit signals in %s",(language,prompt)=>{
 const result=reviewRequestEvidence(prompt,language);
 expect(result.evidence.map(x=>x.signals)).toEqual([["mandatory"],["exclusion"],["uncertainty"]]);
 expect(result.reviewRequired).toBe(true);
 expect(Object.isFrozen(result.evidence[0].signals)).toBe(true);
 });
 it("does not invent requirements",()=>expect(reviewRequestEvidence("Build an app","en").evidence[0].signals).toEqual([]));
 it("preserves conflicting signals without resolving them",()=>expect(reviewRequestEvidence("Must work without login","en").evidence[0].signals).toEqual(["exclusion","mandatory"]));
 it.each(["",null,"x".repeat(20001)])("rejects invalid prompt %#",prompt=>expect(()=>reviewRequestEvidence(prompt,"en")).toThrow());
 it("rejects unknown language",()=>expect(()=>reviewRequestEvidence("Build app","xx")).toThrow());
 it("bounds clause count",()=>expect(()=>reviewRequestEvidence(Array(501).fill("a").join(";"),"en")).toThrow());
});
