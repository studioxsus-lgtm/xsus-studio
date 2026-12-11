import {describe,it,expect} from "vitest";
import {reviewIndustry} from "../../src/xsus-app-build-engine/adapters/industry-intelligence.js";
import {reviewRequestEvidence} from "../../src/xsus-app-build-engine/adapters/request-semantic-review.js";
const run=(prompt,language)=>reviewIndustry(reviewRequestEvidence(prompt,language));
describe("V6.2 industry knowledge",()=>{
 it.each([["en","factory","manufacturing"],["sq","pasuri të paluajtshme","realEstate"],["fr","salle de sport","fitness"],["sq","bujqësi","agriculture"],["fr","garage automobile","automotive"],["en","event planning","events"]])("recognizes %s %s",(language,prompt,industry)=>{
 const result=run(prompt,language);
 expect(result.matches[0]).toMatchObject({industry,requiresApproval:true});
 expect(result.matches[0].knowledgeTopics).toHaveLength(3);
 expect(result.selectedIndustry).toBeNull();
 });
 it("keeps healthcare knowledge advisory",()=>expect(run("clinic","en").matches[0].knowledgeTopics).toContain("confidentiality-review"));
 it("suppresses excluded knowledge",()=>expect(run("without factory","en").matches[0].knowledgeTopics).toEqual([]));
 it("suppresses uncertain knowledge",()=>expect(run("ndoshta palestër","sq").matches[0].knowledgeTopics).toEqual([]));
 it("does not select a sector in mixed requests",()=>{
 const result=run("restaurant; hotel","en");
 expect(result.matches).toHaveLength(2);
 expect(result.selectedIndustry).toBeNull();
 });
});
