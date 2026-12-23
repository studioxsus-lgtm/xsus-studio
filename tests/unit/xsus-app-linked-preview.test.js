import {it,expect} from "vitest";
import {androidForms} from "../../assets/js/xsus-app/android-forms.js";
import {linkedSchema,workGoal} from "../../assets/js/xsus-app/linked-schema.js";
import {monthly,validateRows} from "../../assets/js/xsus-app/linked-preview.js";
import {readSavedProjectGoal} from "../../services/src/deployment/production-core-orchestrator.js";
it("infers a link in an unrelated user-defined sector without matching unrelated names",()=>{
 const s=androidForms("Krijo aplikacion Android për studio me faqe Kurse (Kodi, Titulli) dhe Nxënës (Emri, Kurse)");
 expect(linkedSchema(s.pages).links[1]).toEqual([-1,0]);
 expect(linkedSchema(androidForms("Krijo aplikacion Android me faqe Libra (Titulli, Kopje:numër) dhe Huazime (Libri, Afati:datë)").pages)).toBeNull();
});
it("binds saved projects to the full canonical request",()=>{
 const meta={goal:workGoal,namespace:"xsus-linked:12345678-1234-1234-1234-123456789012"};
 expect(readSavedProjectGoal({version:1,goal:"",session:{generatedFiles:{"main.js":"//xsus-linked-v4 "+JSON.stringify(meta)+"\\n"}}})).toBe(workGoal);
});
it("keeps month boundaries and partial payments separate from project cost",()=>{
 const pages=androidForms(workGoal).pages,conf={pages,...linkedSchema(pages)};
 expect(conf.work).toBe(true);
 const d=[[["W","Ana","12.50"]],[["S","Ura"]],[["S","Dru","2.50","3.25","2026-03-05"]],[["W","S","2.5","2026-03-05"]],[["W","10","2026-03-05"],["W","15","2026-04-04"]]];
 validateRows(d,conf);
 expect(monthly(d,"2026-03")).toMatchObject({earned:3125,paid:1000,materials:813,cost:3938,balance:2125});
 expect(monthly(d,"2026-04").paid).toBe(1500);
 d[1]=[];expect(()=>validateRows(d,conf)).toThrow();
});