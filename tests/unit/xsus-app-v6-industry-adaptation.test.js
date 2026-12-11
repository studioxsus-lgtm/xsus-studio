import {describe,it,expect} from "vitest";
import {analyzeApplicationRequest} from "../../src/xsus-app-build-engine/adapters/application-intelligence-pipeline.js";
const run=(prompt,language="en")=>analyzeApplicationRequest(prompt,{language,intent:"application",features:["menu"]}).industryReview;
describe("V6.2 industry adaptation",()=>{
 it.each([["en","hotel; restaurant; without reservations"],["sq","hotel; restorant; pa rezervime"],["fr","hôtel; restaurant; sans réservations"]])("combines sectors without excluded modules in %s",(language,prompt)=>{
 const result=run(prompt,language);
 expect(result.adaptation.mode).toBe("multi-industry-candidate");
 expect(result.adaptation.blockedModules).toContain("reservations");
 expect(result.adaptation.combinedRecommendations.map(x=>x.module)).not.toContain("reservations");
 expect(result.selectedIndustry).toBeNull();
 });
 it("deduplicates shared modules and preserves provenance",()=>{
 const result=run("hotel; restaurant").adaptation;
 const shared=result.combinedRecommendations.filter(x=>x.module==="reservations");
 expect(shared).toHaveLength(1);
 expect(shared[0].industries).toEqual(expect.arrayContaining(["hotel","restaurant"]));
 expect(shared[0].priority).toBe("core-candidate");
 expect(result.verified).toBe(false);
 });
 it("does not recommend modules from an uncertain sector",()=>expect(run("maybe hotel").adaptation.combinedRecommendations).toEqual([]));
 it("handles unknown sectors",()=>expect(run("inventory").adaptation.mode).toBe("unclassified"));
});
