import {describe,it,expect} from "vitest";
import {reviewIntentContext} from "../../src/xsus-app-build-engine/adapters/intent-context-review.js";
import {reviewRequestEvidence} from "../../src/xsus-app-build-engine/adapters/request-semantic-review.js";
const base={intent:"create_app",features:["notes"]};
describe("V6.1 intent context review",()=>{
 it("accepts explicit uncomplicated specification",()=>expect(reviewIntentContext(base).reviewRequired).toBe(false));
 it("flags ambiguities and assumptions",()=>expect(reviewIntentContext({...base,ambiguities:["Storage"],assumptions:["Single user"]}).issues.map(x=>x.kind)).toEqual(["unresolved-ambiguity","unconfirmed-assumption"]));
 it("flags normalized overlaps without claiming contradiction",()=>expect(reviewIntentContext({...base,features:[" Offline  mode "],constraints:["offline mode"]}).issues[0].kind).toBe("requirement-constraint-overlap"));
 it.each([["en","Maybe export; without payment"],["sq","Ndoshta eksport; pa pagesa"],["fr","Peut-être export; sans paiement"]])("retains %s evidence",(language,prompt)=>expect(reviewIntentContext(base,reviewRequestEvidence(prompt,language)).issues.map(x=>x.kind)).toEqual(["uncertain-request","exclusion-review"]));
 it.each([42,[""],Array(201).fill("x")])("rejects malformed requirements %#",requirements=>expect(()=>reviewIntentContext({...base,requirements})).toThrow("requirements"));
 it("freezes review and issues",()=>{const r=reviewIntentContext({...base,ambiguities:["Storage"]});expect(Object.isFrozen(r)).toBe(true);expect(Object.isFrozen(r.issues)).toBe(true);expect(Object.isFrozen(r.issues[0])).toBe(true);});
});
