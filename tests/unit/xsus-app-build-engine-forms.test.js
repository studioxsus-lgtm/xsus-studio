import {test,expect} from "vitest";
import {parseForms,isWorkerProfile} from "../../services/src/build-worker/android-business-modules.js";
import {dynamicScreen} from "../../services/src/build-worker/android-dynamic-screen.js";
test("bind forms to reviewed labels and types",()=>{
 const profile="forms_v1:Libra(Titulli:text,Autori:text,Kopje:number);Huazime(Lexuesi:text,Libri:text,Afati:date)";
 expect(parseForms(profile)[1].fields[2].type).toBe("date");
 expect(dynamicScreen("com.xsus.forms",profile)).toContain('Field("Kopje","number")');
 for(const bad of ["X(a:text,a:text)","X(a:code)","X($x:text)","X(a:text);x(b:text)","X(a:text)\n"])
 expect(isWorkerProfile("forms_v1:"+bad)).toBe(false);
});
