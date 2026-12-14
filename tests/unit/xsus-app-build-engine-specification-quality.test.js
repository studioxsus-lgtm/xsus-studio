import {describe,it,expect} from "vitest";
import {assessSpecificationQuality as assess} from "../../src/xsus-app-build-engine/adapters/specification-quality.js";
const spec={intent:"create_app",features:["notes"],goals:["organize"],requirements:["save"],constraints:["offline"],entities:["note"],userRoles:["owner"],workflows:["edit"],acceptanceCriteria:["persists"]};
describe("V6.1 specification quality",()=>{
 it("recognizes structural completeness without claiming verification",()=>expect(assess(spec)).toMatchObject({status:"structurally-complete",verified:false,missingFields:[]}));
 it("reports missing fields",()=>expect(assess({intent:"create_app",features:["notes"]})).toMatchObject({status:"incomplete",missingFields:expect.arrayContaining(["goals","acceptanceCriteria"])}));
 it("flags empty features",()=>expect(assess({...spec,features:[]})).toMatchObject({status:"review-required",reviewSignals:["no-proposed-features"]}));
 it.each([["intentReview","intent-review"],["requirementResolution","requirement-review"],["dependencyReview","dependency-review"]])("propagates %s",(field,signal)=>expect(assess(spec,{[field]:{reviewRequired:true}})).toMatchObject({status:"review-required",reviewSignals:[signal]}));
 it("retains all review signals",()=>expect(assess(spec,{intentReview:{reviewRequired:true},dependencyReview:{reviewRequired:true}}).reviewSignals).toEqual(["intent-review","dependency-review"]));
 it("rejects malformed specifications",()=>expect(()=>assess({intent:"",features:[]})).toThrow());
 it("freezes results",()=>{const r=assess(spec);expect(Object.isFrozen(r)).toBe(true);expect(Object.isFrozen(r.missingFields)).toBe(true);});
});
