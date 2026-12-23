export const workGoal="Krijo aplikacion Android me faqe Punëtorë (Kodi, Emri, Tarifa:numër) dhe Projekte (Kodi, Emri) dhe Materiale (Projekte, Materiali, Sasia:numër, Çmimi:numër, Data:datë) dhe Orë pune (Punëtorë, Projekte, Orë:numër, Data:datë) dhe Paga (Punëtorë, Shuma:numër, Data:datë)";
export const workProfile="forms_v1:Punëtorë(Kodi:text,Emri:text,Tarifa:number);Projekte(Kodi:text,Emri:text);Materiale(Projekte:text,Materiali:text,Sasia:number,Çmimi:number,Data:date);Orë pune(Punëtorë:text,Projekte:text,Orë:number,Data:date);Paga(Punëtorë:text,Shuma:number,Data:date)";
const fold=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
export function projectGoal(text){
 const raw=text.normalize("NFC").trim().replace(/\s+/g," ").replace(/\.$/,"");
 const m=/^(?:krijo|nderto|zhvillo|dua) (?:nje )?(?:app|aplikacion)(?: android)? per (?:nje )?(.+?) me (.+)$/.exec(fold(raw));
 if(m){
  if(m[1]==="muze"&&/^koleksione, ekspozita, vizita dhe bileta(?: me kufi 200 vizitore ne dite)?$/.test(m[2]))return "Krijo aplikacion Android me faqe Koleksione (Kodi, Emri) dhe Ekspozita (Koleksione, Përshkrimi, Data:datë) dhe Vizita (Koleksione, Vizitori, Data:datë) dhe Bileta 200 (Çmimi:numër, Sasia:numër, Data:datë)";
  // A named parent is stored once. Each child records its parent's code.
  const rel=/^.+? me ([A-Za-zËëÇç ]{1,32}) dhe ([A-Za-zËëÇç ]{1,32}) t[eë] lidhur[ao]? me ([A-Za-zËëÇç ]{1,32})$/i.exec(raw);
  if(rel&&fold(rel[1])===fold(rel[3])&&fold(rel[1])!==fold(rel[2])&&!["kodi","data","pershkrimi"].includes(fold(rel[1]))){
   const cap=s=>s[0].toUpperCase()+s.slice(1);
   const parent=cap(rel[1]);
   return "Krijo aplikacion Android me faqe "+parent+" (Kodi, Emri) dhe "+cap(rel[2])+" ("+parent+", Përshkrimi, Data:datë)";
  }
  const parts=m[2].split(/ *, *| dhe /);
  if(parts.length===6&&["punetore","projekte","materiale","ore pune","paga","raporte mujore"].every(x=>parts.includes(x)))return workGoal;
  if(parts.length===2&&parts.includes("parcela")&&parts.includes("mbjellje"))
   return "Krijo aplikacion Android me faqe Parcela (Kodi, Emri) dhe Mbjellje (Parcela, Kultura, Data:datë)";
 }
 const spec=/^(?:krijo|ndërto|zhvillo|dua) (?:një )?(?:app|aplikacion)(?: android)?(?: për [A-Za-zëËçÇ0-9 ]{1,60})? me faqe (.+)$/i.exec(raw);
 if(!spec)return text;
 const pages=spec[1].split(/(?<=\))\s*(?:;|\s+dhe\s+)\s*/i);
 return "Krijo aplikacion Android me faqe "+pages.join(" dhe ");
}
export function linkedSchema(pages){
 if(!pages)return null;
 const links=pages.map((p,i)=>p.fields.map(f=>f.type==="text"&&f.label.toLowerCase()!=="kodi"?pages.findIndex((q,j)=>j<i&&q.title.toLowerCase()===f.label.toLowerCase()&&q.fields[0].label.toLowerCase()==="kodi"&&q.fields[0].type==="text"):-1));
 if(!links.flat().some(i=>i>=0))return null;
 const profile="forms_v1:"+pages.map(p=>p.title+"("+p.fields.map(f=>f.label+":"+f.type).join(",")+")").join(";");
 const goal="Krijo aplikacion Android me faqe "+pages.map(p=>p.title+" ("+p.fields.map(f=>f.label+({number:":numër",date:":datë",email:":email",text:""})[f.type]).join(", ")+")").join(" dhe ");
 const ticket=pages.findIndex(p=>/^Bileta [1-9][0-9]{0,4}$/.test(p.title)&&p.fields.map(f=>f.label+":"+f.type).join(",")==="Çmimi:number,Sasia:number,Data:date");
 return {links,goal,ticket,capacity:ticket<0?0:Number(pages[ticket].title.split(" ")[1]),work:profile.toLowerCase()===workProfile.toLowerCase()};
}
export function savedLinked(files){
 if(typeof files?.["main.js"]!=="string")return null;
 const line=files?.["main.js"]?.split("\n",1)[0];
 if(!line?.startsWith("//xsus-linked-v4 "))return null;
 try{
  const {goal,namespace}=JSON.parse(line.slice(17));
  if(typeof goal==="string"&&goal.length<=2000&&/^Krijo aplikacion Android me faqe [A-Za-zËëÇç0-9(),: ]+$/.test(goal)&&/^xsus-linked:[0-9a-f-]{36}$/.test(namespace))return {goal,namespace};
 }catch{}
 return null;
}
export function appendPage(files,command,history=[]){
 const text=fold(command).replace(/\s+/g," ");
 const current=savedLinked(files);
 if(/^(?:rikthe muzeun dhe )?shto\b/.test(text)&&/\bbilet/.test(text)&&!/^shto (?:nje )?faqe /.test(text)){
  const restore=text.startsWith("rikthe muzeun");
  const isMuseum=meta=>/^Krijo aplikacion Android me faqe Koleksione \(/i.test(meta?.goal)&&/ dhe Ekspozita \(/i.test(meta.goal);
  let prev=current,recovered=false;
  if(!prev||restore&&!isMuseum(prev)){
    const entries=Array.isArray(history)?history.slice(-20).reverse():[];
    prev=entries.map(r=>savedLinked(r?.files)).find(isMuseum);
    if(!prev)throw Error("Muzeu nuk u gjet në këtë bisedë. Hap projektin e ruajtur dhe provo përsëri.");
    recovered=true;
  }
  const cap=/(?:me shume se|kufi(?:ri)?|maksimumi|deri ne)\s+([1-9][0-9]{0,4})\s+(?:vizitor|bilet)/.exec(text);
  if(/\d/.test(text)&&(!cap||text.match(/\d+/g).length!==1))throw Error("Specifiko kufirin ditor, p.sh. maksimumi 200 vizitorë në ditë.");
  if(/ dhe Bileta(?: \d+)? \(/i.test(prev.goal)){
    if(!recovered)throw Error("Faqja Bileta ekziston. Hape nga menuja.");
    return {...prev,recovered};
  }
  if((prev.goal.match(/\(/g)||[]).length>=5)throw Error("Projekti ka arritur kufirin prej pesë faqesh.");
  return {...prev,recovered,goal:prev.goal+" dhe Bileta "+(cap?.[1]||200)+" (Çmimi:numër, Sasia:numër, Data:datë)"};
 }
 if(current&&/^(?:shto|llogarit|mos lejo|ndrysho|modifiko|fshi|hiq)\b/.test(text)&&!/^shto (?:nje )?faqe /.test(text))throw Error("Ky ndryshim nuk mbështetet ende. Projekti mbetet i pandryshuar.");
 const m=/^shto (?:një )?faqe (.+)$/i.exec(command.trim());
 if(!m)return null;
 const prev=savedLinked(files);
 if(!prev)throw Error("Hap një projekt V4 me faqe të lidhura.");
 if(!/^[A-Za-zËëÇç][A-Za-zËëÇç0-9 ]{0,31}\([^()]+\)$/.test(m[1]))throw Error("Shembull • Shto faqe Korrje (Parcela, Sasia:numër, Data:datë)");
 return {...prev,goal:prev.goal+" dhe "+m[1]};
}
