import {describe,it,expect} from "vitest";
import {compileApplicationSpec} from "../../assets/js/xsus-app/application-spec-compiler.js";
import {compileBusinessWorkflowDraft} from "../../assets/js/xsus-app/business-workflow-compiler.js";
describe("business workflow compiler",()=>{
 for(const [language,goal,line,states] of [
 ["en","Title: Shop\nModule: Orders: Status(text)!","Workflow: Orders.Status: New -> Paid -> Shipped",["New","Paid","Shipped"]],
 ["sq","Titulli: Dyqani\nModul: Porositë: Statusi(tekst)!","Rrjedhë: Porositë.Statusi: E re -> Paguar -> Dërguar",["E re","Paguar","Dërguar"]],
 ["fr","Titre: Boutique\nModule: Commandes: Statut(texte)!","Processus: Commandes.Statut: Nouvelle -> Payée -> Expédiée",["Nouvelle","Payée","Expédiée"]]
 ])it("compiles "+language,()=>{
 const spec=compileApplicationSpec(goal,{language});
 const draft=compileBusinessWorkflowDraft(line,spec);
 expect(draft.executable).toBe(false);expect(draft.sideEffects).toBe(false);
 expect(draft.workflows[0].states).toEqual(states);
 expect(draft.workflows[0].transitions).toEqual([{from:states[0],to:states[1]},{from:states[1],to:states[2]}]);
 expect(spec.workflows).toBeUndefined();
 });
 it("rejects invalid and duplicate states or unknown fields",()=>{
 const spec=compileApplicationSpec("Title: Shop\nModule: Orders: Status(text)!");
 for(const line of ["Workflow: Orders.Status: New -> new","Workflow: Orders.Missing: New -> Paid","Workflow: Orders.Status: New -> <script>","Workflow: Orders.Status: New","Workflow: Orders.Status: New -> Paid\nWorkflow: Orders.Status: Paid -> Done"])expect(compileBusinessWorkflowDraft(line,spec)).toBeNull();
 });
});
