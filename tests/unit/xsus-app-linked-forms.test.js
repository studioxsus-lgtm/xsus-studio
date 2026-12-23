import {it,expect} from "vitest";
import {dynamicScreen} from "../../services/src/build-worker/android-dynamic-screen.js";
import {workProfile} from "../../services/src/build-worker/android-linked-forms.js";
it("detects foreign keys by field and parent key and preserves generic forms",()=>{
 const render=p=>dynamicScreen("com.xsus.work",p);
 expect(render(workProfile)).toContain("private val work=true");
 expect(render("forms_v1:Parcela(Kodi:text,Emri:text);Mbjellje(Parcela:text,Kultura:text,Data:date)")).toContain("listOf(0,-1,-1)");
 expect(render("forms_v1:Parcela(Referenca:text,Emri:text);Mbjellje(Parcela:text,Kultura:text,Data:date)")).not.toContain("private val refs");
});