import {describe,it,expect} from "vitest";
import {compileBusinessRules as compile,evaluateBusinessRules as evaluate} from "../../src/xsus-app-build-engine/architecture/dynamic-business-rules.js";
const rule=(operator="gte",value=10,effect="allow",id="stockRule")=>({id,effect,conditions:[{field:"stock",operator,value}]});
describe("V6.5 business rules",()=>{
 it.each([["eq",10,true],["neq",10,false],["gt",10,false],["gte",10,true],["lt",10,false],["lte",10,true]])("evaluates %s",(op,value,allowed)=>expect(evaluate([rule(op,value)],{stock:10}).allowed).toBe(allowed));
 it("denies by default",()=>expect(evaluate([],{stock:10}).allowed).toBe(false));
 it("prioritizes deny",()=>expect(evaluate([rule(),rule("eq",10,"deny","denyRule")],{stock:10}).allowed).toBe(false));
 it("blocks missing fields",()=>expect(evaluate([rule()],{}).unresolvedRuleIds).toEqual(["stockRule"]));
 it("rejects numeric coercion",()=>expect(evaluate([rule()],{stock:"10"}).allowed).toBe(false));
 it("rejects unknown operators",()=>expect(()=>compile([rule("eval")])).toThrow());
 it("rejects duplicate rules",()=>expect(()=>compile([rule(),rule()])).toThrow());
 it("does not invoke getters",()=>{const record={get stock(){throw Error("getter");}};expect(evaluate([rule()],record).allowed).toBe(false);});
 it("requires all conditions",()=>expect(evaluate([{...rule(),conditions:[...rule().conditions,{field:"active",operator:"eq",value:true}]}],{stock:10,active:false}).allowed).toBe(false));
 it("does not certify authorization",()=>expect(evaluate([rule()],{stock:10}).authorizationVerified).toBe(false));
});
