import {describe,it,expect} from "vitest";
import {availableResources} from "../../services/src/build-worker/resource-scheduling.js";
describe("resource scheduling",()=>{
 const resources=[{id:"a",capacity:2},{id:"b",capacity:6}];
 const request={start:100,end:200,party:2};
 it("filters insufficient capacity",()=>expect(availableResources(resources,[],{...request,party:4})).toEqual(["b"]));
 it("rejects overlapping reservations",()=>expect(availableResources(resources,[{resourceId:"a",start:50,end:150}],request)).toEqual(["b"]));
 it("allows adjacent reservations",()=>expect(availableResources(resources,[{resourceId:"a",start:50,end:100},{resourceId:"b",start:200,end:250}],request)).toEqual(["a","b"]));
 it("rejects contained intervals",()=>expect(availableResources(resources,[{resourceId:"a",start:120,end:130}],request)).toEqual(["b"]));
 it("returns empty when capacity is unavailable",()=>expect(availableResources(resources,[],{...request,party:7})).toEqual([]));
 it("rejects duplicate resource identities",()=>expect(()=>availableResources([resources[0],resources[0]],[],request)).toThrow());
 it("rejects unknown booking resources",()=>expect(()=>availableResources(resources,[{resourceId:"c",start:50,end:100}],request)).toThrow());
 it.each([{start:200,end:100,party:2},{start:100,end:200,party:0},{start:100,end:200,party:1.5}])("rejects invalid requests %j",r=>expect(()=>availableResources(resources,[],r)).toThrow());
 it("does not mutate inputs",()=>{const r=Object.freeze(resources.map(Object.freeze));expect(availableResources(r,Object.freeze([]),Object.freeze(request))).toEqual(["a","b"]);});
});
