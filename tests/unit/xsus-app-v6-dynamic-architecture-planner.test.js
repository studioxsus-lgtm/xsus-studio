import {describe,it,expect} from "vitest";
import {planDynamicArchitecture} from "../../src/xsus-app-build-engine/architecture/dynamic-architecture-planner.js";
const run=selectedFeatures=>planDynamicArchitecture({name:"Business App",slug:"business-app",selectedFeatures});
describe("V6.3 dynamic architecture planner",()=>{
 it.each([["menu","orders","customers"],["appointments","calendar"],["products","inventory","reports"]])("generates selected pages for %s",(...features)=>{
 const result=run(features);
 expect(result.architecture.modules.map(x=>x.id)).toEqual(["home",...features]);
 expect(result.architecture.routes.map(x=>x.path)).toEqual(["/",...features.map(x=>"/"+x)]);
 expect(result.requiresApproval).toBe(true);
 expect(result.verified).toBe(false);
 });
 it("converts camel case identifiers to routes",()=>expect(run(["orderHistory"]).architecture.routes[1].path).toBe("/order-history"));
 it.each([["home"],["orders","orders"],["../escape"],["a/b"]])("rejects invalid selection %s",(...features)=>expect(()=>run(features)).toThrow());
 it("preserves input",()=>{const features=Object.freeze(["orders"]);run(features);expect(features).toEqual(["orders"]);});
 it("supports a home-only draft",()=>expect(run([]).architecture.routes).toHaveLength(1));
});
