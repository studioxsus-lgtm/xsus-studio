import {describe,it,expect} from "vitest";
import {reviewFeatureDependencies as review} from "../../src/xsus-app-build-engine/adapters/feature-dependencies.js";
import {createFutureLanguageAdapter} from "../../src/xsus-app-build-engine/adapters/future-language-adapter.js";
const edge=(feature,requires)=>({feature,requires});
describe("V6.1 explicit feature dependencies",()=>{
 it("orders prerequisites before dependents",()=>expect(review(["reports","orders","database"],[edge("reports","orders"),edge("orders","database")]).order).toEqual(["database","orders","reports"]));
 it("detects missing prerequisites",()=>expect(review(["reports"],[edge("reports","database")])).toMatchObject({reviewRequired:true,order:null,issues:[{kind:"unknown-feature"}]}));
 it("detects cycles",()=>expect(review(["a","b"],[edge("a","b"),edge("b","a")])).toMatchObject({reviewRequired:true,order:null,issues:[{kind:"dependency-cycle"}]}));
 it("detects self dependencies",()=>expect(review(["a"],[edge("a","a")]).reviewRequired).toBe(true));
 it("does not invent dependencies",()=>expect(review(["b","a"]).order).toEqual(["b","a"]));
 it("deduplicates edges",()=>expect(review(["a","b"],[edge("a","b"),edge("a","b")]).order).toEqual(["b","a"]));
 it("rejects malformed edges",()=>expect(()=>review(["a"],[null])).toThrow());
 it("bounds graph size",()=>expect(()=>review(Array(201).fill("a"))).toThrow());
 it("freezes valid order",()=>expect(Object.isFrozen(review(["a"]).order)).toBe(true));
 it("preserves explicit dependencies from language engine",async()=>{
 const adapter=createFutureLanguageAdapter({engine:{interpret:async()=>({intent:"create_app",features:["a","b"],dependencies:[edge("a","b")]})}});
 const {specification}=await adapter.normalize({prompt:"Build app"});
 expect(specification.dependencies).toEqual([edge("a","b")]);
 expect(Object.isFrozen(specification.dependencies[0])).toBe(true);
 });
 it("rejects malformed language dependencies",async()=>{
 const adapter=createFutureLanguageAdapter({engine:{interpret:async()=>({intent:"create_app",features:[],dependencies:[{}]})}});
 await expect(adapter.normalize({prompt:"Build app"})).rejects.toThrow("dependency");
 });
});
