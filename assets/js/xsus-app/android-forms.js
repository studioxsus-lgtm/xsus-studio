import {projectGoal} from "./linked-schema.js?v=tickets42";
import {compileApplicationSpec} from "./application-spec-compiler.js?v=20261208-composite3";

export function androidForms(goal){
 let normalized=projectGoal(goal).normalize("NFC").trim().replace(/\s+/g," ").replace(/\.$/,"");
 const sector=/^(?:(?:më )?(?:krijo|ndërto|zhvillo)|dua) (?:një )?(?:aplikacion|app)(?: android)? për (?:një )?(hotel|restorant|klinikë|servis) me (.+)$/.exec(normalized.toLowerCase());
 if(sector){
  const [labels,schema]={
  "hotel": [
    [
      "dhoma",
      "rezervime",
      "fatura",
      "pagesa",
      "shpenzime"
    ],
    "Rezervime (Numri, Biznesi, Klienti, Kodi, Hyrja:datë, Dalja:datë, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë) dhe Dhoma (Kodi, Emri, Çmimi për natë:numër)"
  ],
  "restorant": [
    [
      "menu",
      "porosi",
      "fatura",
      "pagesa",
      "shpenzime"
    ],
    "Porosi (Numri, Biznesi, Klienti, Kodi, Sasia:numër, Tavolina, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë) dhe Menu (Kodi, Emri, Çmimi:numër)"
  ],
  "klinikë": [
    [
      "specialistë",
      "termine",
      "fatura",
      "pagesa",
      "shpenzime"
    ],
    "Termine (Numri, Biznesi, Klienti, Kodi, Dita:datë, Fillimi, Mbarimi, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë) dhe Specialistë (Kodi, Emri, Tarifa:numër)"
  ],
  "servis": [
    [
      "shërbime",
      "riparime",
      "fatura",
      "pagesa",
      "shpenzime"
    ],
    "Riparime (Numri, Biznesi, Klienti, Kodi, Orë:numër, Targa, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë) dhe Shërbime (Kodi, Emri, Çmimi për orë:numër)"
  ]
}[sector[1]];
  const terms=sector[2].split(/ *, *| dhe /);
  if(terms.length===labels.length&&labels.every(t=>terms.includes(t)))normalized="Krijo aplikacion Android me faqe "+schema;
 }
 const shop=/^(?:(?:më )?(?:krijo|ndërto|zhvillo)|dua) (?:një )?(?:aplikacion|app)(?: android)? për (?:një )?dyqan me (.+)$/.exec(normalized.toLowerCase());
 if(shop){
  const terms=shop[1].split(/ *, *| dhe /).map(t=>t==="stok"?"inventar":t);
  if(terms.length===5&&["inventar","shitje","fatura","pagesa","shpenzime"].every(t=>terms.includes(t)))
   normalized="Krijo aplikacion Android me faqe Shitje (Numri, Biznesi, Klienti, Kodi, Sasia:numër, Çmimi:numër, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë) dhe Produkte (Kodi, Emri, Stok:numër, Çmimi:numër) dhe Hyrje (Kodi, Sasia:numër, Data:datë)";
 }
 const match=/^krijo (?:një )?(?:aplikacion|app) android me faqe (.+)$/i.exec(normalized);
 if(!match)return null;
 const invalid=()=>{throw Error("Kontrollo faqet dhe fushat. Shembull: Libra (Titulli, Kopje:numër) dhe Huazime (Libri, Afati:datë)");};
 const types={tekst:"text",numër:"number",numer:"number",datë:"date",date:"date",email:"email"};
 const label=s=>/^[A-Za-zËëÇç][A-Za-zËëÇç0-9 ]{0,31}$/.test(s);
 const pages=match[1].split(/(?<=\))\s*(?:;|\s+dhe\s+)\s*/i);
 if(pages.length>5)invalid();
 const lines=[],profiles=[];
 for(const raw of pages){
  const m=/^([^()]+)\(([^()]+)\)$/.exec(raw.trim());
  if(!m || !label(m[1].trim()))invalid();
  const title=m[1].trim(), canonical=[];
  const fields=m[2].split(",").map(entry=>{
   const parts=entry.split(":").map(s=>s.trim());
   const [key,kind="tekst"]=parts;
   if(parts.length>2 || !label(key) || !Object.hasOwn(types,kind.toLowerCase()))invalid();
   const type=types[kind.toLowerCase()];
   canonical.push(key+":"+type);
   return key+"("+type+")!";
  });
  if(fields.length>8)invalid();
  profiles.push(title+"("+canonical.join(",")+")");
  lines.push("Faqe: "+title+": "+fields.join(","));
 }
 if(("forms_v1:"+profiles.join(";")).length>1200)invalid();
 const spec=compileApplicationSpec("Titulli: "+profiles[0].split("(")[0]+"\n"+lines.join("\n"),{language:"sq"});
 if(!spec)invalid();
 return spec;
}
