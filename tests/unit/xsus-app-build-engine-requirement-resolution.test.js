import {describe,it,expect} from "vitest";
import {resolveRequirements} from "../../src/xsus-app-build-engine/adapters/requirement-resolution.js";
import {reviewRequestEvidence} from "../../src/xsus-app-build-engine/adapters/request-semantic-review.js";
import {reviewIntentContext} from "../../src/xsus-app-build-engine/adapters/intent-context-review.js";
const spec={intent:"create_app",features:["notes"]};
function run(prompt,language,s=spec){const evidence=reviewRequestEvidence(prompt,language);return resolveRequirements(s,evidence,reviewIntentContext(s,evidence));}
describe("V6.1 requirement resolution",()=>{
 it.each([["en","Must save notes; without payments; maybe export; Dashboard"],["sq","Duhet të ruajë shënime; pa pagesa; ndoshta eksport; Panel"],["fr","Doit enregistrer les notes; sans paiement; peut-être export; Tableau"]])("classifies %s evidence",(language,prompt)=>{
 const r=run(prompt,language);
 expect([r.groups.mandatory.length,r.groups.excluded.length,r.groups.uncertain.length,r.groups.unclassified.length]).toEqual([1,1,1,1]);
 expect(r.status).toBe("review-required");
 });
 it("keeps mixed evidence unresolved",()=>expect(run("Must work without login","en").groups.mixed).toHaveLength(1));
 it("does not claim approval when no signals exist",()=>expect(run("Build notes","en").status).toBe("no-explicit-review-signal"));
 it("retains unresolved assumptions",()=>expect(run("Build notes","en",{...spec,assumptions:["Single user"]}).reviewRequired).toBe(true));
 it("keeps proposed features distinct from explicit requirements",()=>expect(run("Build notes","en").proposedFeatures).toEqual(["notes"]));
 it("freezes classification",()=>{const r=run("Must save notes","en");expect(Object.isFrozen(r.groups.mandatory)).toBe(true);expect(Object.isFrozen(r.groups.mandatory[0])).toBe(true);});
 it("rejects malformed inputs",()=>expect(()=>resolveRequirements(spec,{},{})).toThrow());
});
