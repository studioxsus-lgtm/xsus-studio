import {describe,it,expect} from "vitest";
import {reviewRequestEvidence} from "../../src/xsus-app-build-engine/adapters/request-semantic-review.js";
import {reviewApplicationIntent} from "../../src/xsus-app-build-engine/adapters/application-intent-evidence.js";
import {reviewModuleFeatures} from "../../src/xsus-app-build-engine/adapters/module-feature-review.js";
import {reviewWorkflowEvidence} from "../../src/xsus-app-build-engine/adapters/workflow-evidence.js";
const run=(prompt,language="en")=>{
 const evidence=reviewRequestEvidence(prompt,language);
 return reviewWorkflowEvidence(evidence,reviewApplicationIntent(evidence),reviewModuleFeatures({features:[]},evidence));
};
describe("V6.1 workflow evidence",()=>{
 it.each([["en","administrator create orders"],["sq","administrator krijo porositë"],["fr","administrateur créer commandes"]])("recognizes workflow in %s",(language,prompt)=>{
  const result=run(prompt,language);
  expect(result.steps[0]).toMatchObject({roles:["administrator"],actions:["create"],modules:["orders"],ambiguous:false,requiresApproval:true});
  expect(result.executionOrderVerified).toBe(false);
 });
 it.each(["administrator do not delete orders","administrator maybe create orders","administrator; create; orders"])("does not invent workflow: %s",prompt=>expect(run(prompt).steps).toEqual([]));
 it("marks multiple actions ambiguous",()=>expect(run("administrator create and delete orders").steps[0].ambiguous).toBe(true));
 it("marks missing role ambiguous",()=>expect(run("create orders").steps[0].ambiguous).toBe(true));
});
