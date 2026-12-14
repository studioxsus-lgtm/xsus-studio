import {describe,it,expect} from "vitest";
import {compileNaturalApplicationSpec} from "../../assets/js/xsus-app/application-spec-compiler.js";
const plan={plan:{dependencyGraphValid:true},safety:{executable:false,sideEffects:false}};
const cases=[
 ["en","Students and courses",["students","courses"]],
 ["sq","Nxënës dhe kurse",["students","courses"]],
 ["fr","Étudiants et cours",["students","courses"]],
 ["en","Suppliers and shipments",["suppliers","shipments"]],
 ["sq","Furnitorët dhe dërgesat",["suppliers","shipments"]],
 ["fr","Fournisseurs et expéditions",["suppliers","shipments"]],
 ["en","Expenses and projects",["expenses","projects"]],
 ["sq","Shpenzimet dhe projektet",["expenses","projects"]],
 ["fr","Dépenses et projets",["expenses","projects"]],
 ["en","Dashboard, students, courses and analytics",["dashboard","students","courses","analytics"]],
 ["sq","Paneli, nxënës, kurse dhe statistika",["dashboard","students","courses","analytics"]],
 ["fr","Tableau de bord, étudiants, cours et statistiques",["dashboard","students","courses","analytics"]]
];
describe("expanded application compiler",()=>{
 for(const [language,goal,ids] of cases)it(language+" "+goal,()=>{
  const result=compileNaturalApplicationSpec(goal,{language,plan});
  expect(result?.pages.map(p=>p.id)).toEqual(ids);
  expect(result.language).toBe(language);
  for(const p of result.pages)if(p.kind)expect(p.fields).toEqual([]);else expect(p.fields.length).toBeGreaterThan(0);
 });
 it("rejects unsafe plans",()=>expect(compileNaturalApplicationSpec("students and courses",{plan:{...plan,safety:{executable:true,sideEffects:false}}})).toBeNull());
 it("rejects more than twelve modules",()=>expect(compileNaturalApplicationSpec("menu orders clients invoices products employees tasks students courses suppliers shipments expenses projects",{plan})).toBeNull());
 it("does not add unrelated modules",()=>expect(compileNaturalApplicationSpec("students",{plan})).toBeNull());
});
