import {describe,it,expect} from "vitest";
import {reviewRequestEvidence} from "../../src/xsus-app-build-engine/adapters/request-semantic-review.js";
import {reviewIntentContext} from "../../src/xsus-app-build-engine/adapters/intent-context-review.js";
import {resolveRequirements} from "../../src/xsus-app-build-engine/adapters/requirement-resolution.js";
describe("V6.1 multilingual intent evidence",()=>{
 it.each([["en","If possible add reports"],["sq","Nëse është e mundur shto raportet"],["fr","Si possible ajouter des rapports"]])("preserves uncertainty in %s",(language,prompt)=>{
  const evidence=reviewRequestEvidence(prompt,language);
  expect(evidence.evidence[0].signals).toContain("uncertainty");
  expect(evidence.reviewRequired).toBe(true);
 });
 it.each([["en","Reports"],["sq","Raportet"],["fr","Rapports"]])("requires review of inferred feature in %s",(language,feature)=>{
  const spec={intent:"application",features:[feature],assumptions:[feature.toUpperCase()],language};
  const evidence=reviewRequestEvidence(feature,language);
  const review=reviewIntentContext(spec,evidence);
  expect(review.issues).toContainEqual({kind:"unconfirmed-feature",text:feature});
  const result=resolveRequirements(spec,evidence,review);
  expect(result.inferredSuggestions[0].requiresApproval).toBe(true);
  expect(result.reviewRequired).toBe(true);
 });
 it("does not classify a plain feature as an assumption",()=>{
  const spec={intent:"application",features:["reports"]};
  const evidence=reviewRequestEvidence("Build reports","en");
  const review=reviewIntentContext(spec,evidence);
  expect(review.reviewRequired).toBe(false);
  expect(resolveRequirements(spec,evidence,review).inferredSuggestions).toEqual([]);
 });
});
