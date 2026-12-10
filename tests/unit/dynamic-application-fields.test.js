import {describe,it,expect} from "vitest";
import {compileApplicationSpec,compileNaturalApplicationSpec} from "../../assets/js/xsus-app/application-spec-compiler.js";
const plan={plan:{dependencyGraphValid:true},safety:{executable:false,sideEffects:false}};
describe("custom module declarations",()=>{
 for(const [language,goal] of [["en","Title: Observatory\nModule: Telescopes: Name(text)!, Aperture(integer), Notes(long text), Active(boolean)"],["sq","Titulli: Observatori\nModul: Teleskopët: Emri(tekst)!, Hapja(numër i plotë), Shënime(tekst i gjatë), Aktiv(po/jo)"],["fr","Titre: Observatoire\nModule: Télescopes: Nom(texte)!, Ouverture(entier), Notes(texte long), Actif(oui/non)"]]){
 it("compiles arbitrary fields in "+language,()=>{
 const result=compileApplicationSpec(goal,{language});
 expect(result.pages[0].fields.map(f=>f.type)).toEqual(["text","number","textarea","checkbox"]);
 expect(result.pages[0].fields[0].required).toBe(true);
 expect(compileApplicationSpec(goal,{language})).toEqual(result);
 });
 }
 it("rejects malformed custom modules without silently falling back",()=>{
 const goal="Title: Students and courses\nModule: Broken";
 expect(compileNaturalApplicationSpec(goal,{plan})).toBeNull();
 });
 it("rejects duplicate normalized field labels",()=>expect(compileApplicationSpec("Title: X\nModule: Y: Name(text), name(text)")).toBeNull());
});
