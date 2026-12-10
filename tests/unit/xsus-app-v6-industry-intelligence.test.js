import {describe,it,expect} from "vitest";
import {reviewIndustry} from "../../src/xsus-app-build-engine/adapters/industry-intelligence.js";
import {reviewRequestEvidence} from "../../src/xsus-app-build-engine/adapters/request-semantic-review.js";
import {analyzeApplicationRequest} from "../../src/xsus-app-build-engine/adapters/application-intelligence-pipeline.js";
describe("V6.2 industry intelligence",()=>{
 it.each([["en","restaurant","restaurant"],["sq","dyqan","retail"],["fr","clinique","healthcare"],["sq","ndërtim","construction"],["fr","hôtel","hotel"],["sq","shkollë","education"],["fr","logistique","logistics"],["en","service business","services"]])("recognizes %s %s",(language,prompt,industry)=>{
 const result=reviewIndustry(reviewRequestEvidence(prompt,language));
 expect(result.matches[0]).toMatchObject({industry,requiresApproval:true,status:"candidate"});
 expect(result.selectedIndustry).toBeNull();
 });
 it.each(["without restaurant","maybe restaurant"])("suppresses uncertain suggestions: %s",prompt=>{
 expect(reviewIndustry(reviewRequestEvidence(prompt,"en")).matches[0].suggestedModules).toEqual([]);
 });
 it("does not match substrings",()=>expect(reviewIndustry(reviewRequestEvidence("hotelkeeper","en")).matches).toEqual([]));
 it("preserves authorized feature input in pipeline",()=>{
 const result=analyzeApplicationRequest("restaurant",{language:"en",intent:"application",features:["menu"]});
 expect(result.industryReview.matches[0].suggestedModules).toContain("orders");
 expect(result.moduleReview.proposedFeatures).toEqual(["menu"]);
 expect(result.reviewReasons).toContain("industry");
 });
});
