import {it,expect} from "vitest";
import {androidForms} from "../../assets/js/xsus-app/android-forms.js";
import {linkedSchema,workGoal} from "../../assets/js/xsus-app/linked-schema.js";
import {monthly,validateRows,linkedPreview} from "../../assets/js/xsus-app/linked-preview.js";
import {readSavedProjectGoal} from "../../services/src/deployment/production-core-orchestrator.js";
it("infers a link in an unrelated user-defined sector without matching unrelated names",()=>{
 const s=androidForms("Krijo aplikacion Android për studio me faqe Kurse (Kodi, Titulli) dhe Nxënës (Emri, Kurse)");
 expect(linkedSchema(s.pages).links[1]).toEqual([-1,0]);
 expect(linkedSchema(androidForms("Krijo aplikacion Android me faqe Libra (Titulli, Kopje:numër) dhe Huazime (Libri, Afati:datë)").pages)).toBeNull();
});
it("binds saved projects to the full canonical request",()=>{
 const files=new Map([["index.html","<h1>Title</h1>"],["styles.css",""]]);
 linkedPreview(files,androidForms(workGoal).pages,"xsus-linked:12345678-1234-1234-1234-123456789012");
 expect(readSavedProjectGoal({version:1,goal:"",session:{generatedFiles:Object.fromEntries(files)}})).toBe(workGoal);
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
it("generates a linked register for a business name outside the sector list",()=>{
 const spec=androidForms("Krijo aplikacion Android për muze me koleksione dhe ekspozita të lidhura me koleksione");
 expect(spec.pages.map(p=>p.title)).toEqual(["Koleksione","Ekspozita"]);
 expect(linkedSchema(spec.pages).links[1]).toEqual([0,-1,-1]);
});
import {appendPage} from "../../assets/js/xsus-app/linked-schema.js";
it("guards linked projects from generic regeneration and validates per-day capacity",()=>{
 const namespace="xsus-linked:12345678-1234-1234-1234-123456789012";
 const files=new Map([["index.html","<h1>Muzeu</h1>"],["styles.css",""]]);
 linkedPreview(files,androidForms("Krijo aplikacion Android me faqe Koleksione (Kodi, Emri) dhe Ekspozita (Koleksione, Përshkrimi, Data:datë) dhe Vizita (Koleksione, Vizitori, Data:datë)").pages,namespace);
 const original=Object.fromEntries(files);
 expect(()=>appendPage(original,"Shto një funksion tjetër")).toThrow();
 expect(()=>appendPage({},"Rikthe muzeun dhe shto biletat",[])).toThrow();
 const changed=appendPage({},"Rikthe muzeun dhe shto biletat",[{files:original}]);
 expect(changed.namespace).toBe(namespace);
 const pages=androidForms(changed.goal).pages;
 const schema={pages,...linkedSchema(pages)};
 const rows=[[],[],[],[["0.10","200","2026-12-23"],["10","1","2026-12-24"]]];
 validateRows(rows,schema);
 rows[3].push(["1","1","2026-12-23"]);
 expect(()=>validateRows(rows,schema)).toThrow(/200/);
 rows[3][2][1]="1.5";
 expect(()=>validateRows(rows,schema)).toThrow(/plotë/);
});