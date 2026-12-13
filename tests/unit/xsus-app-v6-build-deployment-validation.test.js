import {describe,it,expect} from "vitest";
import {createBuildFingerprint as fingerprint,validateBuildDeployment as validate} from "../../src/xsus-app-build-engine/integration/build-deployment-validation.js";
const app=()=>({project:"demo",files:[{path:"index.html",content:"<h1>Demo</h1>"},{path:"main.js",content:"const a=1;"}]});
const receipt=p=>({project:p.project,sha256:fingerprint(p).sha256,status:"built"});
describe("build deployment validation",()=>{
 it("creates SHA256 digest",()=>expect(fingerprint(app()).sha256).toMatch(/^[a-f0-9]{64}$/));
 it("is deterministic",()=>expect(fingerprint(app())).toEqual(fingerprint(app())));
 it("ignores file order",()=>{const p=app(),a=fingerprint(p);p.files.reverse();expect(fingerprint(p)).toEqual(a);});
 it("detects changed content",()=>{const p=app(),a=fingerprint(p);p.files[0].content+="x";expect(fingerprint(p).sha256).not.toBe(a.sha256);});
 it("detects changed project",()=>{const p=app(),a=fingerprint(p);p.project="other";expect(fingerprint(p).sha256).not.toBe(a.sha256);});
 it("measures UTF8 bytes",()=>{const p=app();p.files[0].content="é";expect(fingerprint(p).files.find(f=>f.path==="index.html").bytes).toBe(2);});
 it("rejects unsafe path",()=>{const p=app();p.files[1].path="../main.js";expect(()=>fingerprint(p)).toThrow();});
 it("accepts consistent receipt",()=>{const p=app();expect(validate(p,receipt(p)).receiptConsistent).toBe(true);});
 it("rejects missing receipt",()=>expect(validate(app()).receiptConsistent).toBe(false));
 it("rejects wrong project",()=>{const p=app();expect(validate(p,{...receipt(p),project:"other"}).blockers).toContain("project-mismatch");});
 it("rejects wrong digest",()=>{const p=app();expect(validate(p,{...receipt(p),sha256:"wrong"}).blockers).toContain("digest-mismatch");});
 it("rejects unconfirmed build",()=>{const p=app();expect(validate(p,{...receipt(p),status:"pending"}).blockers).toContain("build-status-unconfirmed");});
 it("does not claim deployment",()=>{const p=app();expect(validate(p,receipt(p))).toMatchObject({buildExecutionVerified:false,deploymentVerified:false,productionReady:false,requiresTrustedRuntimeEvidence:true});});
});
