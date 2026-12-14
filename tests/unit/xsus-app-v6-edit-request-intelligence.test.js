import {describe,it,expect} from "vitest";
import {interpretEditRequest as parse} from "../../src/xsus-app-build-engine/architecture/edit-request-intelligence.js";
describe("V6.7 edit request intelligence",()=>{
 it.each([["Add page orders","en","add","page"],["Shto faqe porosite","sq","add","page"],["Ajouter une page commandes","fr","add","page"],["Remove component chart","en","remove","component"],["Hiq komponentin grafiku","sq","remove","component"],["Supprimer le composant graphique","fr","remove","component"],["Update design midnight","en","update","design"],["Ndrysho dizajnin blu","sq","update","design"],["Modifier le design bleu","fr","update","design"]])("recognizes %s",(prompt,language,operation,targetType)=>expect(parse(prompt,{language}).operations[0]).toMatchObject({operation,targetType,recognized:true,requiresApproval:true}));
 it("recognizes separate clauses",()=>expect(parse("Add page orders; Remove component chart").operations).toHaveLength(2));
 it.each(["Do not remove page orders","Add page orders and customers","Add page orders?","Something different"])("leaves ambiguous request unresolved: %s",prompt=>expect(parse(prompt).allRecognized).toBe(false));
 it("rejects oversized requests",()=>expect(()=>parse("x".repeat(20001))).toThrow());
 it("rejects unsupported language",()=>expect(()=>parse("Add page orders",{language:"de"})).toThrow());
 it("never executes changes",()=>expect(parse("Add page orders")).toMatchObject({executed:false,contextVerified:false,reviewRequired:true}));
});
