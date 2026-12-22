import {compileApplicationSpec} from "./application-spec-compiler.js?v=20261208-composite3";

export function androidForms(goal){
 let normalized=goal.normalize("NFC").trim().replace(/\s+/g," ").replace(/\.$/,"");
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
