import {androidForms} from "../assets/js/xsus-app/android-forms.js";
import {linkedPreview} from "../assets/js/xsus-app/linked-preview.js";
import {appendPage,savedLinked} from "../assets/js/xsus-app/linked-schema.js";
import {unifiedAppFiles} from "../services/src/build-worker/unified-app-preview.js";
import fs from "node:fs";
import assert from "node:assert/strict";
function gen(dir,goal,namespace="xsus-linked:"+crypto.randomUUID()){
 const pages=androidForms(goal),files=new Map(unifiedAppFiles(pages).map(f=>[f.path,f.content]));
 linkedPreview(files,pages.pages,namespace);
 fs.mkdirSync("linked-out/"+dir,{recursive:true});
 for(const [key,value] of files)fs.writeFileSync("linked-out/"+dir+"/"+key,value);
 const result=Object.fromEntries(files);
 assert.equal(savedLinked(result).namespace,namespace);
 return result;
}
gen("site","Krijo një aplikacion për kompani ndërtimi me punëtorë, projekte, materiale, orë pune, paga dhe raporte mujore.");
const farm=gen("farm","Krijo aplikacion Android për fermë me parcela dhe mbjellje");
const plus=appendPage(farm,"Shto faqe Korrje (Parcela, Sasia:numër, Data:datë)");
gen("extended",plus.goal,plus.namespace);

const museum=gen("museum","Krijo aplikacion Android me faqe Koleksione (Kodi, Emri) dhe Ekspozita (Koleksione, Përshkrimi, Data:datë) dhe Vizita (Koleksione, Vizitori, Data:datë)");
const tickets=appendPage({"index.html":"My Application"},"Shto shitjen e biletave me çmimin, sasinë dhe totalin automatik. Llogarit të ardhurat ditore dhe mujore. Mos lejo më shumë se 200 vizitorë në ditë.",[{files:museum}]);
assert.equal(tickets.recovered,true);
assert.equal(tickets.goal,"Krijo aplikacion Android me faqe Koleksione (Kodi, Emri) dhe Ekspozita (Koleksione, Përshkrimi, Data:datë) dhe Vizita (Koleksione, Vizitori, Data:datë) dhe Bileta 200 (Çmimi:numër, Sasia:numër, Data:datë)");
assert.equal(tickets.namespace,savedLinked(museum).namespace);
gen("tickets",tickets.goal,tickets.namespace);
