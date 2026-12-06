import {describe,it,expect} from "vitest";
import {compileNaturalApplicationSpec,compileApplicationSpec} from "../../assets/js/xsus-app/application-spec-compiler.js";
const plan={plan:{dependencyGraphValid:true},safety:{executable:false,sideEffects:false}};
describe("application specification compiler",()=>{
 it.each([["sq","Krijo aplikacion për menaxhimin e klientëve, produkteve dhe faturave."],["en","Manage customers, products and invoices"],["fr","Gérer les clients, produits et factures"]])("compiles %s requirements",(language,goal)=>{
  const result=compileNaturalApplicationSpec(goal,{language,plan});
  expect(result.pages.map(p=>p.id)).toEqual(["clients","invoices","products"]);
  expect(result.language).toBe(language);
 });
 it("requires a safe plan for natural language",()=>expect(compileNaturalApplicationSpec("clients and invoices")).toBeNull());
 it("preserves restaurant flows",()=>expect(compileNaturalApplicationSpec("restaurant clients and products",{plan})).toBeNull());
 it("does not invent unrelated pages",()=>expect(compileNaturalApplicationSpec("clients",{plan})).toBeNull());
 it("compiles explicit typed fields",()=>expect(compileApplicationSpec("Titulli: Studio\nFaqe: Klientët: Emri(text)!, Email(email)",{language:"sq"}).pages[0].fields[0].required).toBe(true));
 it("rejects unsupported field types",()=>expect(compileApplicationSpec("Title: Studio\nPage: Clients: Code(script)")).toBeNull());
});
