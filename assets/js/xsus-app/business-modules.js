// Mirror the bounded Albanian Android feature vocabulary before the 100-character worker cut-off.
const groups = {
 hotel:["dhoma","rezervime hoteli","rezervime dhomash","datat e qëndrimit"],
 shop:["produkte","inventar","stok","shitje"],
 gym:["abonime","anëtarë","anetare","hyrje në palestër"],
 salon:["takime","rezervime salloni","specialistë","specialiste"],
 garage:["urdhra pune","riparime","targa"]
};
const extras = {
 hotel:["rezervime","klientë"],shop:["çmime"],gym:["hyrje","vizita"],
 salon:["rezervime","klientë","kliente","orare","kohëzgjatje"],
 garage:["klientë","kliente","preventiv","preventiva","status"]
};
export function businessModules(goal) {
 const text=goal.normalize("NFC").trim().toLowerCase().replace(/\s+/gu," ")
   .replace(/,? (?:me|në) (?:shumë|disa) faqe(?: dhe (?:dizajn modern|moderne))?[.!]?$/u,"").replace(/\.$/,"");
 const match=/^(?:(?:më )?(?:krijo|ndërto|zhvillo)|dua) (?:një )?(?:aplikacion|app)(?: android)? (?:për (?:një )?(hotel|dyqan|palestër|palester|sallon|sallon bukurie|servis makinash|autoservis)(?:,? me (.+))?|me (.+))$/u.exec(text);
 if(!match)return null;
 const base=({hotel:"hotel",dyqan:"shop","palestër":"gym",palester:"gym",sallon:"salon","sallon bukurie":"salon","servis makinash":"garage",autoservis:"garage"})[match[1]];
 const terms=(match[2]||match[3]||"").split(/\s*,\s*(?:dhe\s+)?|\s+dhe\s+/u);
 if(!match[2]&&!match[3])terms.length=0;
 const modules=new Set(base?[base]:[]);
 for(const term of terms)for(const [id,words] of Object.entries(groups))if(words.includes(term))modules.add(id);
 if(!base&&modules.size<2)return null;
 const selected=[...modules];
 const unsupported=terms.filter(t=>!selected.some(id=>groups[id].includes(t)||extras[id].includes(t)));
 if(terms.length>24||unsupported.length)throw Error("Kontrollo modulet e pambështetura në kërkesë: "+unsupported.join(", ").slice(0,120));
 if(terms.includes("rezervime")&&modules.has("hotel")&&modules.has("salon")&&!["hotel","salon"].includes(base))
  throw Error("Përcakto rezervime hoteli ose rezervime salloni.");
 return selected;
}
export function previewPages(ids){
 return ids.flatMap(id=>id==="shop"?["shop","sales"]:[id]);
}
export function businessLabels(ids){
 return previewPages(ids).map(id=>({hotel:"Rezervime",shop:"Inventar",sales:"Shitje",salon:"Takime",gym:"Abonime",garage:"Servis"})[id]).join(" · ");
}
