import {describe,it,expect} from "vitest";
import {analyzeApplicationRequest} from "../../src/xsus-app-build-engine/adapters/application-intelligence-pipeline.js";
const run=(prompt,language="en",features=["menu","orders"])=>analyzeApplicationRequest(prompt,{language,intent:"application",features}).industryReview.matches[0];
describe("V6.2 industry workflows",()=>{
 it.each(["restaurant","shop","hotel","clinic","construction","school","logistics","factory","real estate","gym","farm","auto repair","event planning","service business"])("provides two advisory workflows for %s",prompt=>{
 const result=run(prompt);
 expect(result.workflowRecommendations).toHaveLength(2);
 expect(result.workflowRecommendations.every(x=>x.requiresApproval&&!x.executionOrderVerified)).toBe(true);
 });
 it.each([["en","restaurant; without orders"],["sq","restorant; pa porosi"],["fr","restaurant; sans commandes"]])("respects exclusions in %s",(language,prompt)=>expect(run(prompt,language).workflowRecommendations).toEqual([]));
 it("distinguishes proposed and missing modules",()=>{
 expect(run("restaurant").workflowRecommendations.map(x=>x.status)).toEqual(["modules-proposed","modules-needed"]);
 });
 it("suppresses uncertain sector workflows",()=>expect(run("maybe restaurant").workflowRecommendations).toEqual([]));
 it("freezes workflow modules",()=>expect(Object.isFrozen(run("restaurant").workflowRecommendations[0].modules)).toBe(true));
});
