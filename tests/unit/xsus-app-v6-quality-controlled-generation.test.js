import {describe,it,expect} from "vitest";
import {generateQualityControlledProject as generate} from "../../src/xsus-app-build-engine/integration/quality-controlled-generation.js";
const proposal=()=>({architectureMode:"quality-controlled-v6",name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"},{id:"orders",kind:"page"}],routes:[{id:"home",moduleId:"home",path:"/"},{id:"orders",moduleId:"orders",path:"/orders"}]});
describe("quality-controlled generation",()=>{
 it("returns validated manifest",()=>expect(generate(proposal()).manifest.files.map(f=>f.path)).toEqual(["index.html","styles.css","main.js"]));
 it("passes preliminary quality",()=>expect(generate(proposal()).quality.preliminaryQualityPassed).toBe(true));
 it("preserves design options",()=>{const p=proposal();p.options={components:{orders:[{id:"info",kind:"card",title:"Orders",text:"Overview"}]}};expect(generate(p).manifest.files.find(f=>f.path==="main.js").content).toContain("Overview");});
 it("blocks missing required page",()=>{const p=proposal();p.qualityRequirements={requiredPages:["clients"]};expect(()=>generate(p)).toThrow("quality gate failed");});
 it("blocks exceeded budget",()=>{const p=proposal();p.performanceBudgets={maxTotalBytes:1};expect(()=>generate(p)).toThrow("quality gate failed");});
 it("blocks unknown dependency",()=>{const p=proposal();p.dependencies=[{from:"orders",to:"missing"}];expect(()=>generate(p)).toThrow();});
 it("blocks cyclic dependencies",()=>{const p=proposal();p.dependencies=[{from:"orders",to:"home"},{from:"home",to:"orders"}];expect(()=>generate(p)).toThrow();});
 it("returns dependency order",()=>{const p=proposal();p.dependencies=[{from:"home",to:"orders"}];expect(generate(p).integrationOrder).toEqual(["orders","home"]);});
 it("blocks unsupported backend module",()=>{const p=proposal();p.modules.push({id:"storage",kind:"service"});expect(()=>generate(p)).toThrow("quality gate failed");});
 it("preserves original proposal",()=>{const p=proposal(),before=structuredClone(p);generate(p);expect(p).toEqual(before);});
 it("does not claim production readiness",()=>expect(generate(proposal()).productionReady).toBe(false));
});
