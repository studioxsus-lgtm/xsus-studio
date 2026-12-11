import {describe,it,expect} from "vitest";
import {analyzeApplicationRequest} from "../../src/xsus-app-build-engine/adapters/application-intelligence-pipeline.js";
const run=(prompt,language="en",features=["menu"])=>analyzeApplicationRequest(prompt,{language,intent:"application",features}).industryReview.matches[0];
describe("V6.2 industry feature intelligence",()=>{
 it.each([["en","restaurant; without reservations"],["sq","restorant; pa rezervime"],["fr","restaurant; sans réservations"]])("respects excluded modules in %s",(language,prompt)=>{
 const result=run(prompt,language);
 expect(result.suggestedModules).not.toContain("reservations");
 expect(result.featureRecommendations.map(x=>x.module)).not.toContain("reservations");
 expect(result.featureRecommendations).toContainEqual({module:"menu",priority:"core-candidate",status:"already-proposed",requiresApproval:true});
 expect(result.featureRecommendations).toContainEqual({module:"inventory",priority:"optional-candidate",status:"suggested",requiresApproval:true});
 });
 it("suppresses uncertain modules",()=>expect(run("restaurant; maybe orders").suggestedModules).not.toContain("orders"));
 it("suppresses uncertain sectors",()=>expect(run("maybe restaurant").featureRecommendations).toEqual([]));
 it("preserves immutable recommendations",()=>expect(Object.isFrozen(run("restaurant").featureRecommendations)).toBe(true));
});
