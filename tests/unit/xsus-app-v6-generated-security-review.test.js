import {describe,it,expect} from "vitest";
import {reviewGeneratedSecurity as review} from "../../src/xsus-app-build-engine/architecture/generated-security-review.js";
import {generateStaticApp} from "../../src/xsus-app-build-engine/generator/code-generator.js";
const app=()=>({architecture:{name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"}],routes:[{id:"home",moduleId:"home",path:"/"}]}});
const artifact=()=>structuredClone(generateStaticApp(app().architecture));
describe("generated security review",()=>{
 it("accepts generated artifact",()=>expect(review(app(),artifact()).artifactIntegrityPassed).toBe(true));
 it("rejects modified script",()=>{const a=artifact();a.files[2].content+="\nalert(1)";expect(review(app(),a).issues).toContainEqual({code:"artifact-content-mismatch",path:"main.js"});});
 it("rejects modified HTML",()=>{const a=artifact();a.files[0].content+="<script></script>";expect(review(app(),a).artifactIntegrityPassed).toBe(false);});
 it("rejects unexpected file",()=>{const a=artifact();a.files.push({path:"extra.js",content:""});expect(review(app(),a).issues).toContainEqual({code:"unexpected-file"});});
 it("rejects traversal path",()=>{const a=artifact();a.files[0].path="../index.html";expect(review(app(),a).artifactIntegrityPassed).toBe(false);});
 it("rejects duplicate file",()=>{const a=artifact();a.files[1]=a.files[0];expect(review(app(),a).issues).toContainEqual({code:"duplicate-file"});});
 it("rejects missing file",()=>{const a=artifact();a.files.pop();expect(review(app(),a).issues).toContainEqual({code:"missing-file",path:"main.js"});});
 it("rejects malformed file",()=>{const a=artifact();a.files[0]=null;expect(review(app(),a).issues).toContainEqual({code:"invalid-file"});});
 it("rejects malformed file set",()=>expect(review(app(),{}).artifactIntegrityPassed).toBe(false));
 it("reports security requirements",()=>expect(review(app()).requirements).toContain("tenant-isolation"));
 it("does not claim security certification",()=>expect(review(app())).toMatchObject({securityVerified:false,productionReady:false,requiresReview:true}));
 it("preserves candidate",()=>{const a=artifact(),before=structuredClone(a);review(app(),a);expect(a).toEqual(before);});
});
