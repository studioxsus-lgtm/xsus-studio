import {describe,it,expect} from "vitest";
import {compileCompositeApplication} from "../../assets/js/xsus-app/application-spec-compiler.js";
const plan={plan:{dependencyGraphValid:true},safety:{executable:false,sideEffects:false}};
const reservation={version:1,rule:"exclusive-time-range",resource:"table",ruleCapacity:"party-fits-table",seats:[2,4,6],durationMinutes:90};
describe("composite application compiler",()=>{
 for(const [language,goal] of [["sq","Krijo aplikacion restoranti me menu, rezervime, porosi dhe menaxhim klientësh"],["en","Restaurant with menu, reservations, orders and clients"],["fr","Restaurant avec menu, réservations, commandes et clients"]]){
 it("preserves requested modules in "+language,()=>{
 const result=compileCompositeApplication(goal,{language,plan,reservation});
 expect(result?.application.pages.map(p=>p.id)).toEqual(["menu","orders","clients"]);
 expect(result.reservation).toEqual(reservation);
 expect(result.application.language).toBe(language);
 });
 }
 it("rejects unsafe plan",()=>expect(compileCompositeApplication("menu and reservations",{plan:{...plan,safety:{executable:true,sideEffects:false}},reservation})).toBeNull());
 it("does not add unrequested reservation module",()=>expect(compileCompositeApplication("menu and orders",{plan,reservation})).toBeNull());
 it("preserves standalone reservation routing",()=>expect(compileCompositeApplication("restaurant reservations",{plan,reservation})).toBeNull());
});
