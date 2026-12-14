import {describe,it,expect} from "vitest";
import {verifyConversationalEdit as verify} from "../../src/xsus-app-build-engine/architecture/conversational-edit-verification.js";
const input=()=>({architecture:{name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"},{id:"orders",kind:"page"}],routes:[{id:"home",path:"/",moduleId:"home"},{id:"orders",path:"/orders",moduleId:"orders"}]}});
const add={kind:"addPage",id:"clients",path:"/clients"};
describe("conversational edit verification",()=>{
 it.each([["Add page clients","en"],["Shto faqe clients","sq"],["Ajouter une page clients","fr"]])("verifies %s",(prompt,language)=>expect(verify(input(),prompt,{language,operations:[add]}).structuralValidationPassed).toBe(true));
 it("rejects mismatched target",()=>expect(verify(input(),"Add page reports",{operations:[add]}).preview).toBeNull());
 it("rejects missing operations",()=>expect(verify(input(),"Add page clients").blockers).toContain("operation-count-mismatch"));
 it("rejects root removal",()=>expect(verify(input(),"Remove page home",{operations:[{kind:"removePage",id:"home"}]}).preview).toBeNull());
 it("verifies removal",()=>expect(verify(input(),"Remove page orders",{operations:[{kind:"removePage",id:"orders"}]}).structuralValidationPassed).toBe(true));
 it("verifies palette change",()=>expect(verify(input(),"Update design midnight",{operations:[{kind:"updateDesign",design:{palette:"midnight"}}]}).changes.changed).toEqual(["styles.css"]));
 it("rejects extra design changes",()=>expect(verify(input(),"Update design midnight",{operations:[{kind:"updateDesign",design:{palette:"midnight",density:"compact"}}]}).preview).toBeNull());
 it("rejects invalid route",()=>expect(verify(input(),"Add page clients",{operations:[{...add,path:"/orders"}]}).blockers).toContain("draft-validation-failed"));
 it("preserves original",()=>{const p=input(),before=structuredClone(p);verify(p,"Add page clients",{operations:[add]});expect(p).toEqual(before);});
 it("requires approval",()=>expect(verify(input(),"Add page clients",{operations:[add]})).toMatchObject({requiresApproval:true,persisted:false,published:false}));
});
