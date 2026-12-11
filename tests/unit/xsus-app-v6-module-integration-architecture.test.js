import {describe,it,expect} from "vitest";
import {createModuleIntegrationArchitecture} from "../../src/xsus-app-build-engine/architecture/module-integration-architecture.js";
import {planDynamicArchitecture} from "../../src/xsus-app-build-engine/architecture/dynamic-architecture-planner.js";
const a=planDynamicArchitecture({name:"Business",slug:"business",selectedFeatures:["invoices","orders","inventory","products"]}).architecture;
const run=edges=>createModuleIntegrationArchitecture(a,edges);
describe("V6.3 module integration",()=>{
 it("orders dependencies first",()=>expect(run([{from:"invoices",to:"orders"},{from:"orders",to:"inventory"},{from:"inventory",to:"products"}]).integrationOrder).toEqual(["home","products","inventory","orders","invoices"]));
 it("rejects cycles",()=>expect(()=>run([{from:"orders",to:"inventory"},{from:"inventory",to:"orders"}])).toThrow("Cyclic"));
 it("rejects self dependency",()=>expect(()=>run([{from:"orders",to:"orders"}])).toThrow());
 it("rejects unknown modules",()=>expect(()=>run([{from:"orders",to:"unknown"}])).toThrow());
 it("rejects duplicate edges",()=>expect(()=>run([{from:"orders",to:"inventory"},{from:"orders",to:"inventory"}])).toThrow("Duplicate"));
 it("preserves independent modules",()=>expect(run([]).integrationOrder).toEqual(a.modules.map(m=>m.id)));
 it("keeps output immutable and advisory",()=>{const r=run([{from:"orders",to:"inventory"}]);expect(Object.isFrozen(r.dependencies[0])).toBe(true);expect(Object.isFrozen(r.integrationOrder)).toBe(true);expect(r.requiresApproval).toBe(true);expect(r.verified).toBe(false);});
});
