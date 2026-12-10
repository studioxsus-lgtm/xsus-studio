import {describe,it,expect} from "vitest";
import {reviewApplicationIntent} from "../../src/xsus-app-build-engine/adapters/application-intent-evidence.js";
import {reviewRequestEvidence} from "../../src/xsus-app-build-engine/adapters/request-semantic-review.js";
describe("V6.1 application intent evidence",()=>{
 it.each([["en","administrator create"],["sq","administrator krijo"],["fr","administrateur créer"]])("recognizes roles and actions in %s",(language,prompt)=>{
 const result=reviewApplicationIntent(reviewRequestEvidence(prompt,language));
 expect(result.roles[0]).toMatchObject({id:"administrator",status:"mentioned"});
 expect(result.actions[0]).toMatchObject({id:"create",status:"mentioned"});
 expect(result.advisory).toBe(true);
 });
 it.each([["en","do not delete"],["sq","mos fshi"],["fr","ne pas supprimer"]])("preserves excluded actions in %s",(language,prompt)=>{
 expect(reviewApplicationIntent(reviewRequestEvidence(prompt,language)).actions[0]).toMatchObject({id:"delete",status:"excluded-or-conflicting"});
 });
 it("does not invent actions or roles",()=>{
 const result=reviewApplicationIntent(reviewRequestEvidence("inventory","en"));
 expect(result.actions).toEqual([]);
 expect(result.roles).toEqual([]);
 });
});
