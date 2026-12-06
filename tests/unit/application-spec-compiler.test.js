import {describe,it,expect} from "vitest";
import {compileUnifiedApplication,compileNaturalApplicationSpec,compileApplicationSpec} from "../../assets/js/xsus-app/application-spec-compiler.js";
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

describe("unified intelligence evidence",()=>{
 it("tracks corroboration independently per source",()=>{
  const result=compileUnifiedApplication("clients and invoices",{plan:{...plan,language:{text:"clients"},plan:{...plan.plan,steps:[{task:"invoices"}]}},intelligence:{ai:{answer:"clients"},hyper:{results:[{title:"invoices"}]}}});
  expect(result.evidence).toEqual([{pageId:"clients",future:true,hyperPlan:false,ai:true,hyperKnowledge:false},{pageId:"invoices",future:false,hyperPlan:true,ai:false,hyperKnowledge:true}]);
 });
 it("does not add pages from advisory output",()=>{
  const result=compileUnifiedApplication("clients and invoices",{plan,intelligence:{ai:{answer:"employees products tasks"}}});
  expect(result.spec.pages.map(p=>p.id)).toEqual(["clients","invoices"]);
 });
 it("handles absent intelligence",()=>{
  expect(compileUnifiedApplication("clients and invoices",{plan}).evidence.every(e=>!e.ai&&!e.hyperKnowledge)).toBe(true);
 });
 it("does not bypass planning requirements",()=>expect(compileUnifiedApplication("clients and invoices",{intelligence:{ai:{answer:"approved"}}})).toBeNull());
});

describe("stable schema identity",()=>{
 it("preserves page and field identities across reordering",()=>{
  const a=compileApplicationSpec("Title: Studio\nPage: Clients: Name(text), Email(email)\nPage: Products: Price(number)");
  const b=compileApplicationSpec("Title: Studio\nPage: Products: Price(number)\nPage: Clients: Email(email), Name(text)");
  const identities=s=>Object.fromEntries(s.pages.map(p=>[p.title,{id:p.id,fields:Object.fromEntries(p.fields.map(f=>[f.label,f.id]))}]));
  expect(identities(a)).toEqual(identities(b));
 });
 it("preserves standard field identities across supported languages",()=>{
  const specs=["en","sq","fr"].map(language=>compileNaturalApplicationSpec("clients and products",{language,plan}));
  expect(specs.map(s=>s.pages.map(p=>p.fields.map(f=>f.id)))).toEqual(Array(3).fill(specs[0].pages.map(p=>p.fields.map(f=>f.id))));
 });
 it("rejects duplicate normalized field labels",()=>expect(compileApplicationSpec("Title: Studio\nPage: Clients: Name(text), NAME(email)")).toBeNull());
 it("rejects duplicate normalized page labels",()=>expect(compileApplicationSpec("Title: Studio\nPage: Clients: Name(text)\nPage: CLIENTS: Email(email)")).toBeNull());
 it("uses valid bounded identifiers for long Unicode labels",()=>{
  const label="É".repeat(80);
  const spec=compileApplicationSpec("Title: Studio\nPage: "+label+": "+label+"(text)");
  for(const id of [spec.pages[0].id,spec.pages[0].fields[0].id])expect(id).toMatch(/^[a-z][a-z0-9-]{0,39}$/);
 });
});
