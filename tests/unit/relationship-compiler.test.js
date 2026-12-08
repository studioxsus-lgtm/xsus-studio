import {describe,it,expect} from "vitest";
import {compileRelationshipDraft} from "../../assets/js/xsus-app/relationship-compiler.js";
const field={id:"name",label:"Name",type:"text",required:true};
const makeSpec=language=>({version:"1.0",title:"Management",language,pages:["clients","orders","invoices","employees","tasks"].map(id=>({id,title:id,fields:[{...field}]}))});
describe("relationship compiler",()=>{
 for(const [language,goal,label] of [["en","orders for customers","Customer"],["sq","porosi për klientët","Klienti"],["fr","commandes pour clients","Client"]]){
  it("recognizes explicit customer relationships in "+language,()=>{
   const spec=makeSpec(language),before=JSON.stringify(spec);
   const result=compileRelationshipDraft(goal,spec);
   expect(result?.relations).toEqual([{sourcePage:"orders",sourceField:"client",targetPage:"clients",targetField:"name"}]);
   expect(result.pages.find(p=>p.id==="orders").fields.at(-1)).toEqual({id:"client",label,type:"text",required:true});
   expect(JSON.stringify(spec)).toBe(before);
  });
 }
 it("does not infer relationships from module names alone",()=>expect(compileRelationshipDraft("orders and customers",makeSpec("en"))).toBeNull());
 it("does not add missing modules",()=>{const spec=makeSpec("en");spec.pages=spec.pages.filter(p=>p.id!=="clients");expect(compileRelationshipDraft("orders for customers",spec)).toBeNull()});
 it("supports multiple explicit relationships",()=>expect(compileRelationshipDraft("orders for customers and invoices for clients and tasks assigned to employees",makeSpec("en"))?.relations).toHaveLength(3));
 it("rejects unsupported language",()=>expect(compileRelationshipDraft("orders for customers",makeSpec("de"))).toBeNull());
});
