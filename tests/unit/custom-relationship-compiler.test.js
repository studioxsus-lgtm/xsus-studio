import {describe,it,expect} from "vitest";
import {compileApplicationSpec} from "../../assets/js/xsus-app/application-spec-compiler.js";
import {compileCustomRelationshipDraft} from "../../assets/js/xsus-app/relationship-compiler.js";
describe("custom relationships",()=>{
 for(const [language,goal,relation] of [
 ["en","Title: Fleet\nModule: Vehicles: Name(text)!\nModule: Repairs: Vehicle(text)!","Relation: Repairs.Vehicle -> Vehicles.Name"],
 ["sq","Titulli: Flota\nModul: Automjetet: Emri(tekst)!\nModul: Riparimet: Automjeti(tekst)!","Lidhje: Riparimet.Automjeti -> Automjetet.Emri"],
 ["fr","Titre: Flotte\nModule: Véhicules: Nom(texte)!\nModule: Réparations: Véhicule(texte)!","Relation: Réparations.Véhicule -> Véhicules.Nom"]]){
 it("resolves custom modules in "+language,()=>{
 const spec=compileApplicationSpec(goal,{language});
 const result=compileCustomRelationshipDraft(relation,spec);
 expect(result.relations).toEqual([{sourcePage:spec.pages[1].id,sourceField:spec.pages[1].fields[0].id,targetPage:spec.pages[0].id,targetField:spec.pages[0].fields[0].id}]);
 expect(spec.relations).toBeUndefined();
 expect(compileCustomRelationshipDraft(relation+"\n"+relation,spec)).toBeNull();
 });
 }
 it("rejects unknown and self references",()=>{
 const spec=compileApplicationSpec("Title: Fleet\nModule: Vehicles: Name(text)!");
 expect(compileCustomRelationshipDraft("Relation: Vehicles.Name -> Missing.Name",spec)).toBeNull();
 expect(compileCustomRelationshipDraft("Relation: Vehicles.Name -> Vehicles.Name",spec)).toBeNull();
 });
});
