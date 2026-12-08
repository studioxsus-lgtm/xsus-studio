import {randomUUID} from "node:crypto";
import {validateCompositeReservationSpec} from "./composite-reservation-spec.js";
import {unifiedAppFiles} from "./unified-app-preview.js";
import {reservationFiles,reservationRuntimeSource} from "./reservation-preview.js";
export function compositeReservationFiles(input,{artifactId=randomUUID()}={}){
 const spec=validateCompositeReservationSpec(input);
 const files=unifiedAppFiles(spec.application,{artifactId});
 const standalone=reservationFiles(spec.reservation);
 const body=standalone[0].content.match(/<main>([\s\S]*?)<\/main>/)?.[1];
 if(!body)throw new Error("Missing reservation markup");
 const title={en:"Reservations",sq:"Rezervime",fr:"Réservations"}[spec.application.language];
 const html=files[0].content.replace("</nav>",'<button type="button" data-page="reservations">'+title+'</button></nav>').replace("</main>",'<section id="xsus-reservation-module" data-reservation-section hidden>'+body+'</section></main>');
 const navigation='document.querySelectorAll("nav button").forEach(b=>b.addEventListener("click",()=>{document.getElementById("xsus-reservation-module").hidden=b.dataset.page!=="reservations"}));';
 const js=files[2].content+"\n"+navigation+"\n"+reservationRuntimeSource(spec.reservation,'document.getElementById("xsus-reservation-module")',"xsus-reservations-v2:"+artifactId.toLowerCase());
 return [{path:"index.html",content:html},{path:"styles.css",content:files[1].content+"\n#xsus-reservation-module select{font:inherit;padding:10px;border:1px solid #cbd5e1;border-radius:8px;min-width:0}"},{path:"main.js",content:js}];
}
