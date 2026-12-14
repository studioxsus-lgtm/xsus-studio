import {describe,it,expect} from "vitest";
import {planApplicationExpansion as expand} from "../../src/xsus-app-build-engine/architecture/application-expansion-intelligence.js";
const input=()=>({architecture:{name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"},{id:"orders",kind:"page"},{id:"service",kind:"service"}],routes:[{id:"home",path:"/",moduleId:"home"},{id:"orders",path:"/orders",moduleId:"orders"}]},options:{design:{palette:"ocean"}}});
describe("application expansion",()=>{
 it("adds multiple pages",()=>expect(expand(input(),["clients","reports"]).preview.architecture.modules.map(m=>m.id)).toEqual(["home","orders","service","clients","reports"]));
 it("preserves existing pages",()=>expect(expand(input(),["orders","clients"]).existing).toEqual(["orders"]));
 it("deduplicates requests",()=>expect(expand(input(),["clients","clients"]).operations).toHaveLength(1));
 it("converts camel case routes",()=>expect(expand(input(),["salesReports"]).operations[0].path).toBe("/sales-reports"));
 it("blocks module kind conflict",()=>expect(expand(input(),["service","clients"]).preview).toBeNull());
 it("blocks route collision",()=>{const p=input();p.architecture.routes[1].path="/clients";expect(expand(p,["clients"]).blockers[0].reason).toBe("route-conflict");});
 it("preserves design",()=>expect(expand(input(),["clients"]).preview.options.design.palette).toBe("ocean"));
 it("preserves input",()=>{const p=input(),before=structuredClone(p);expand(p,["clients"]);expect(p).toEqual(before);});
 it("rejects invalid identifier",()=>expect(()=>expand(input(),["../bad"])).toThrow());
 it("rejects empty requests",()=>expect(()=>expand(input(),[])).toThrow());
 it("does not generate redundant drafts",()=>expect(expand(input(),["orders"]).preview).toBeNull());
 it("requires approval",()=>expect(expand(input(),["clients"])).toMatchObject({requiresApproval:true,persisted:false,published:false,structuralValidationPassed:true}));
});
