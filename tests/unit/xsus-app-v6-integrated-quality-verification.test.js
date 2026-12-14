import {describe,it,expect} from "vitest";
import {verifyIntegratedQuality as verify} from "../../src/xsus-app-build-engine/architecture/integrated-quality-verification.js";
import {generateStaticApp} from "../../src/xsus-app-build-engine/generator/code-generator.js";
const app=()=>({architecture:{name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"},{id:"orders",kind:"page"}],routes:[{id:"home",moduleId:"home",path:"/"},{id:"orders",moduleId:"orders",path:"/orders"}]}});
describe("integrated quality verification",()=>{
 it("passes valid generated application",()=>expect(verify(app()).preliminaryQualityPassed).toBe(true));
 it("reports all four stages",()=>expect(verify(app()).stages.map(s=>s.name)).toEqual(["functional","integrity","performance","runtime"]));
 it("reports all four results",()=>expect(Object.keys(verify(app()).reports)).toHaveLength(4));
 it("blocks missing requirements",()=>expect(verify(app(),{requirements:{requiredPages:["clients"]}}).preliminaryQualityPassed).toBe(false));
 it("skips runtime on functional failure",()=>expect(verify(app(),{requirements:{requiredPages:["clients"]}}).stages).toContainEqual({name:"runtime",status:"skipped"}));
 it("blocks unverified service",()=>{const p=app();p.architecture.modules.push({id:"storage",kind:"service"});expect(verify(p).preliminaryQualityPassed).toBe(false);});
 it("blocks tampered artifact",()=>{const p=app(),a=structuredClone(generateStaticApp(p.architecture));a.files[2].content+="// modified";expect(verify(p,{artifact:a}).blockers).toContainEqual({stage:"integrity",code:"quality-gate-failed"});});
 it("skips runtime on integrity failure",()=>expect(verify(app(),{artifact:{files:[]}}).stages).toContainEqual({name:"runtime",status:"skipped"}));
 it("blocks exceeded budget",()=>expect(verify(app(),{budgets:{maxTotalBytes:1}}).blockers).toContainEqual({stage:"performance",code:"quality-gate-failed"}));
 it("reports invalid budget",()=>expect(verify(app(),{budgets:{maxRoutes:0}}).blockers).toContainEqual({stage:"performance",code:"quality-check-error"}));
 it("handles invalid architecture",()=>expect(verify({}).preliminaryQualityPassed).toBe(false));
 it("preserves input",()=>{const p=app(),before=structuredClone(p);verify(p);expect(p).toEqual(before);});
 it("does not claim production readiness",()=>expect(verify(app())).toMatchObject({browserVerified:false,securityVerified:false,productionReady:false,requiresReview:true}));
});
