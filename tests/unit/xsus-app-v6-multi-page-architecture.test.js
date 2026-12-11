import {describe,it,expect} from "vitest";
import {createMultiPageArchitecture} from "../../src/xsus-app-build-engine/architecture/multi-page-architecture.js";
import {planDynamicArchitecture} from "../../src/xsus-app-build-engine/architecture/dynamic-architecture-planner.js";
const draft=()=>planDynamicArchitecture({name:"Business",slug:"business",selectedFeatures:["orders","customers"]}).architecture;
describe("V6.3 multi-page architecture",()=>{
 it("creates portable navigation",()=>{const result=createMultiPageArchitecture(draft());expect(result.navigation.map(x=>x.href)).toEqual(["#/","#/orders","#/customers"]);expect(result.homePageId).toBe("home");});
 it("rejects missing page route",()=>{const a=draft();expect(()=>createMultiPageArchitecture({...a,routes:a.routes.slice(0,2)})).toThrow("Page missing route");});
 it("rejects missing root",()=>{const a=draft();expect(()=>createMultiPageArchitecture({...a,routes:a.routes.map(r=>r.path==="/"?{...r,path:"/home"}:r)})).toThrow("Root page required");});
 it("rejects non-page targets",()=>{const a=draft();expect(()=>createMultiPageArchitecture({...a,modules:a.modules.map(m=>m.id==="orders"?{...m,kind:"service"}:m)})).toThrow("Route must target a page");});
 it("rejects multiple routes for a page",()=>{const a=draft();expect(()=>createMultiPageArchitecture({...a,routes:[...a.routes,{id:"extra",path:"/extra",moduleId:"orders"}]})).toThrow("Multiple routes for page");});
 it("keeps draft advisory",()=>{const result=createMultiPageArchitecture(draft());expect(result.requiresApproval).toBe(true);expect(result.verified).toBe(false);expect(Object.isFrozen(result.navigation)).toBe(true);});
});
