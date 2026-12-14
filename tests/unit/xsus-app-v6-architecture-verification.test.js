import {describe,it,expect} from "vitest";
import {compileDynamicArchitectureDraft,verifyApplicationArchitecture} from "../../src/xsus-app-build-engine/architecture/architecture-verification.js";
const input={name:"Business",slug:"business",selectedFeatures:["orders","products","customers"]};
describe("V6.3 unified architecture",()=>{
 it("compiles selected pages and dependency order",()=>{
 const r=compileDynamicArchitectureDraft(input,[{from:"orders",to:"products"}]);
 expect(r.navigation.map(x=>x.pageId)).toEqual(["home","orders","products","customers"]);
 expect(r.integrationOrder).toEqual(["home","products","orders","customers"]);
 expect(r.manifest).toBeDefined();
 expect(r.structuralValidationPassed).toBe(true);
 expect(r.requiresApproval).toBe(true);
 expect(r.verified).toBe(false);
 });
 it("rejects cyclic dependencies",()=>expect(()=>compileDynamicArchitectureDraft(input,[{from:"orders",to:"products"},{from:"products",to:"orders"}])).toThrow("Cyclic"));
 it("rejects unknown dependencies",()=>expect(()=>compileDynamicArchitectureDraft(input,[{from:"orders",to:"missing"}])).toThrow());
 it("rejects missing routes",()=>{const r=compileDynamicArchitectureDraft(input);expect(()=>verifyApplicationArchitecture({...r.architecture,routes:[]})).toThrow();});
 it("supports maximum page count",()=>expect(compileDynamicArchitectureDraft({...input,selectedFeatures:Array.from({length:99},(_,i)=>"page"+i)}).navigation).toHaveLength(100));
 it("preserves deterministic output",()=>expect(compileDynamicArchitectureDraft(input)).toEqual(compileDynamicArchitectureDraft(input)));
});
