// Deterministic compiler for explicit requirements, not a generative model.
const types={"email address":"email","adresë emaili":"email","adresse e-mail":"email","long text":"textarea","tekst i gjatë":"textarea","texte long":"textarea","boolean":"checkbox","po/jo":"checkbox","oui/non":"checkbox","integer":"number","numër i plotë":"number","entier":"number","datetime-local":"datetime-local",datetime:"datetime-local","datë dhe orë":"datetime-local","date et heure":"datetime-local",text:"text",number:"number",date:"date",email:"email",textarea:"textarea",checkbox:"checkbox",tekst:"text",numër:"number",datë:"date",texte:"text",nombre:"number",courriel:"email"};
// Stable label-derived identifiers; collisions fail closed instead of reusing positional IDs.
function stableId(prefix,label){
 const normalized=label.normalize("NFC").trim().toLowerCase();
 let hash=2166136261;
 for(const ch of normalized){hash=Math.imul(hash^ch.codePointAt(0),16777619);}
 const slug=normalized.normalize("NFKD").replace(/\p{M}/gu,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,22)||"item";
 return prefix+"-"+slug+"-"+(hash>>>0).toString(16).padStart(8,"0");
}
export function compileApplicationSpec(goal,{language="en"}={}){
 if(typeof goal!=="string"||goal.length>2000||!["en","sq","fr"].includes(language))return null;
 const lines=goal.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const titleLine=lines.find(s=>/^(?:title|titulli|titre)\s*:/i.test(s));
 if(!titleLine)return null;
 const title=titleLine.slice(titleLine.indexOf(":")+1).trim();
 if(!title||title.length>80)return null;
 const pages=[];
 for(const line of lines){
  const match=/^(?:page|faqe|module|modul)\s*:\s*([^:]+)\s*:\s*(.+)$/i.exec(line);
  if(!match){if(/^(?:page|faqe|module|modul)\s*:/i.test(line))return null;continue;}
  const name=match[1].trim();
  if(!name||name.length>80||pages.length>=12)return null;
  const fields=[];
  for(const entry of match[2].split(",")){
   const f=/^([^()]+)\(([^()]+)\)(!)?$/.exec(entry.trim());
   if(!f||!Object.hasOwn(types,f[2].trim().toLowerCase())||fields.length>=20)return null;
   const label=f[1].trim();
   if(!label||label.length>80)return null;
   const id=stableId("field",label);
   if(fields.some(f=>f.id===id))return null;
   fields.push({id,label,type:types[f[2].trim().toLowerCase()],required:!!f[3]});
  }
  const id=stableId("page",name);
  if(pages.some(p=>p.id===id))return null;
  pages.push({id,title:name,fields});
 }
 return pages.length?{version:"1.0",title,language,pages}:null;
}

const reportPages=[
 ["dashboard",/(?<![\p{L}\p{N}])(?:dashboard|dashboards|paneli|panel|tableau de bord)(?![\p{L}\p{N}])/iu,["Dashboard","Paneli","Tableau de bord"]],
 ["analytics",/(?<![\p{L}\p{N}])(?:analytics|analitik[ëa]|statistik(?:a|at|ave|ën|ë)|statistiques|analytique)(?![\p{L}\p{N}])/iu,["Analytics","Statistikat","Analytique"]]
];
const entities=[
 ["menu",/(?<![\p{L}\p{N}])(?:menus?|menuja|menunë|menutë)(?![\p{L}\p{N}])/iu,["Menu","Menuja","Menu"],[["Item","Artikulli","Article","text"],["Price","Çmimi","Prix","number"],["Description","Përshkrimi","Description","textarea"]]],
 ["orders",/(?<![\p{L}\p{N}])(?:orders?|porosi(?:të|ve|në)?|commandes?)(?![\p{L}\p{N}])/iu,["Orders","Porositë","Commandes"],[["Reference","Referenca","Référence","text"],["Amount","Shuma","Montant","number"],["Completed","Përfunduar","Terminée","checkbox"]]],
 ["clients",/(?<![\p{L}\p{N}])(clients?|customers?|klient(?:ë|e|ët|et|ëve|eve|ësh|esh|in|it|i)?)(?![\p{L}\p{N}])/iu,["Clients","Klientët","Clients"],[["Name","Emri","Nom","text"],["Email","Email","Courriel","email"],["Phone","Telefoni","Téléphone","text"]]],
 ["invoices",/(?<![\p{L}\p{N}])(invoices?|fatur(?:a|ë|at|ave|ën|ës)|factures?)(?![\p{L}\p{N}])/iu,["Invoices","Faturat","Factures"],[["Reference","Referenca","Référence","text"],["Amount","Shuma","Montant","number"],["Date","Data","Date","date"]]],
 ["products",/(?<![\p{L}\p{N}])(products?|produkt(?:e|et|eve|in|it|i)?|produits?)(?![\p{L}\p{N}])/iu,["Products","Produktet","Produits"],[["Name","Emri","Nom","text"],["Price","Çmimi","Prix","number"],["Quantity","Sasia","Quantité","number"]]],
 ["employees",/(?<![\p{L}\p{N}])(employees?|staff|punonj[ëe]s(?:it|ve|i)?|punonjësve|employés?)(?![\p{L}\p{N}])/iu,["Employees","Punonjësit","Employés"],[["Name","Emri","Nom","text"],["Email","Email","Courriel","email"],["Role","Roli","Rôle","text"]]],
 ["tasks",/(?<![\p{L}\p{N}])(tasks?|detyr(?:a|ë|at|ave|ën|ës)|tâches?)(?![\p{L}\p{N}])/iu,["Tasks","Detyrat","Tâches"],[["Name","Emri","Nom","text"],["Due date","Afati","Échéance","date"],["Completed","Përfunduar","Terminée","checkbox"]]],
 ["students",/(?<![\p{L}\p{N}])(?:students?|nxënës(?:it|ve)?|étudiants?|élèves?)(?![\p{L}\p{N}])/iu,["Students","Nxënësit","Étudiants"],[["Name","Emri","Nom","text"],["Email","Email","Courriel","email"],["Enrollment date","Data e regjistrimit","Date d’inscription","date"]]],
 ["courses",/(?<![\p{L}\p{N}])(?:courses?|kurse(?:t|ve)?|cours)(?![\p{L}\p{N}])/iu,["Courses","Kurset","Cours"],[["Name","Emri","Nom","text"],["Description","Përshkrimi","Description","textarea"],["Start date","Data e fillimit","Date de début","date"]]],
 ["suppliers",/(?<![\p{L}\p{N}])(?:suppliers?|furnitor(?:ët|ëve|ë)?|fournisseurs?)(?![\p{L}\p{N}])/iu,["Suppliers","Furnitorët","Fournisseurs"],[["Name","Emri","Nom","text"],["Email","Email","Courriel","email"],["Phone","Telefoni","Téléphone","text"]]],
 ["shipments",/(?<![\p{L}\p{N}])(?:shipments?|dërges(?:a|at|ave|ë)|expéditions?)(?![\p{L}\p{N}])/iu,["Shipments","Dërgesat","Expéditions"],[["Reference","Referenca","Référence","text"],["Destination","Destinacioni","Destination","text"],["Delivery date","Data e dorëzimit","Date de livraison","date"],["Delivered","Dorëzuar","Livrée","checkbox"]]],
 ["expenses",/(?<![\p{L}\p{N}])(?:expenses?|shpenzim(?:e|et|eve)?|dépenses?)(?![\p{L}\p{N}])/iu,["Expenses","Shpenzimet","Dépenses"],[["Description","Përshkrimi","Description","text"],["Amount","Shuma","Montant","number"],["Date","Data","Date","date"]]],
 ["projects",/(?<![\p{L}\p{N}])(?:projects?|projekt(?:e|et|eve)?|projets?)(?![\p{L}\p{N}])/iu,["Projects","Projektet","Projets"],[["Name","Emri","Nom","text"],["Deadline","Afati","Échéance","date"],["Completed","Përfunduar","Terminé","checkbox"]]]
];
export function compileNaturalApplicationSpec(goal,{language="en",plan}={}){
 const explicit=compileApplicationSpec(goal,{language});
 if(explicit)return explicit;
 if(typeof goal==="string"&&/^(?:title|titulli|titre|page|faqe|module|modul)\s*:/im.test(goal))return null;
 if(typeof goal!=="string"||goal.length>2000||!["en","sq","fr"].includes(language)||plan?.plan?.dependencyGraphValid!==true||plan?.safety?.executable!==false||plan?.safety?.sideEffects!==false)return null;
 const normalized=goal.normalize("NFC");
 // Only explicit multi-entity requests qualify; preserve specialized legacy flows.
 if(/\b(?:restaurant|restorant|reservation|rezervim|booking|appointment|rendez-vous)\w*/iu.test(normalized))return null;
 const index=["en","sq","fr"].indexOf(language);
 const selected=entities.filter(([,pattern])=>pattern.test(normalized));
 const reports=reportPages.filter(([,pattern])=>pattern.test(normalized));
 if(selected.length<1||selected.length+reports.length<2||selected.length+reports.length>12)return null;
 return {version:"1.0",title:["Management workspace","Hapësira e menaxhimit","Espace de gestion"][index],language,pages:[...reports.filter(([id])=>id==="dashboard").map(([id,,titles])=>({id,title:titles[index],kind:id,fields:[]})),...selected.map(([id,,titles,fields])=>({id,title:titles[index],fields:fields.map((f,i)=>({id:stableId("field",f[0]),label:f[index],type:f[3],required:i===0}))})),...reports.filter(([id])=>id==="analytics").map(([id,,titles])=>({id,title:titles[index],kind:id,fields:[]}))]};
}

 // Advisory evidence never adds entities or grants authorization.
export function compileUnifiedApplication(goal,{language="en",plan,intelligence}={}){
 const spec=compileNaturalApplicationSpec(goal,{language,plan});
 if(!spec)return null;
 const reviewed=typeof plan?.language?.text==="string"?plan.language.text.slice(0,8000):"";
 const tasks=Array.isArray(plan?.plan?.steps)?plan.plan.steps.slice(0,100).map(s=>typeof s?.task==="string"?s.task.slice(0,1000):"").join(" "):"";
 const ai=typeof intelligence?.ai?.answer==="string"?intelligence.ai.answer.slice(0,8000):"";
 const knowledge=Array.isArray(intelligence?.hyper?.results)?intelligence.hyper.results.slice(0,5).map(x=>typeof x?.title==="string"?x.title.slice(0,200):"").join(" "):"";
 const evidence=spec.pages.map(page=>{
  const pattern=entities.find(e=>e[0]===page.id)?.[1];
  return {pageId:page.id,future:!!pattern?.test(reviewed),hyperPlan:!!pattern?.test(tasks),ai:!!pattern?.test(ai),hyperKnowledge:!!pattern?.test(knowledge)};
 });
 return {spec,evidence};
}

 // Composite compilation is explicit and opt-in; legacy routing is unchanged.
 export function compileCompositeApplication(goal,{language="en",plan,reservation}={}){
  if(typeof goal!=="string"||goal.length>2000||!["en","sq","fr"].includes(language)||plan?.plan?.dependencyGraphValid!==true||plan?.safety?.executable!==false||plan?.safety?.sideEffects!==false)return null;
  if(reservation?.version!==1||reservation.rule!=="exclusive-time-range"||!["table","barber"].includes(reservation.resource))return null;
  const normalized=goal.normalize("NFC");
  if(!/(?<![\p{L}\p{N}])(?:reservations?|réservations?|rezervim(?:e|et|eve|in|i)?|bookings?|appointments?|rendez-vous)(?![\p{L}\p{N}])/iu.test(normalized))return null;
  const selected=entities.filter(([,pattern])=>pattern.test(normalized));
  if(!selected.length)return null;
  const index=["en","sq","fr"].indexOf(language);
  const title=(reservation.resource==="table"?["Restaurant management","Menaxhimi i restorantit","Gestion du restaurant"]:["Business management","Menaxhimi i biznesit","Gestion de l’entreprise"])[index];
  return {version:"1.0",application:{version:"1.0",title,language,pages:[...reportPages.filter(([id,pattern])=>id==="dashboard"&&pattern.test(normalized)).map(([id,,titles])=>({id,title:titles[index],kind:id,fields:[]})),...selected.map(([id,,titles,fields])=>({id,title:titles[index],fields:fields.map((f,i)=>({id:stableId("field",f[0]),label:f[index],type:f[3],required:i===0}))})),...reportPages.filter(([id,pattern])=>id==="analytics"&&pattern.test(normalized)).map(([id,,titles])=>({id,title:titles[index],kind:id,fields:[]}))]},reservation};
 }
