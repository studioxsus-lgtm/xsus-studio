// Advisory recognition only: never adds modules to an authorized specification.
const catalog=Object.freeze({
 inventory:["inventory","stock","inventar","inventari","magazinë","inventaire","stocks"],
 orders:["orders","order","porosi","porositë","commandes","commande"],
 customers:["customers","clients","klientë","klientët","klientet","clientèle"],
 reports:["reports","reporting","raporte","raportet","rapports"],
 tasks:["tasks","task","detyra","detyrat","tâches","tâche"],
 reservations:["reservations","bookings","rezervime","rezervimet","réservations"],
 payments:["payments","payment","pagesa","pagesat","paiements"],
 menu:["menu","menus","meny","menyja","menutë"],
 products:["products","product","produkte","produktet","produits"],
 invoices:["invoices","invoice","fatura","faturat","factures"],
 appointments:["appointments","takime","takimet","rendez-vous"],
 employees:["employees","staff","punonjës","punonjësit","employés","personnel"],
 notifications:["notifications","njoftime","njoftimet"],
 calendar:["calendar","kalendar","kalendari","calendrier"],
 analytics:["analytics","analitikë","analitika","analytique"],
 messaging:["messaging","messages","mesazhe","mesazhet","messagerie"],
 documents:["documents","dokumente","dokumentet"],
 authentication:["authentication","login","identifikim","hyrje","connexion","authentification"]
});
const relationships=Object.freeze([
 ["customers","orders","customer-orders"],["orders","invoices","order-invoicing"],
 ["products","inventory","stock-tracking"],["products","orders","order-items"],
 ["reservations","calendar","reservation-scheduling"],["reservations","notifications","reservation-reminders"],
 ["employees","tasks","task-assignment"],["tasks","reports","task-reporting"],
 ["invoices","payments","invoice-settlement"]
]);
const normalize=value=>value.normalize("NFKC").toLowerCase();
const tokens=value=>normalize(value).match(/[\p{L}\p{N}]+/gu)??[];
export function reviewModuleFeatures(specification,evidence){
 if(!Array.isArray(specification?.features)||!Array.isArray(evidence?.evidence))throw new TypeError("Invalid module review inputs");
 const matches=[];
 for(const clause of evidence.evidence){
  const words=tokens(clause.text);
  const normalized=" "+words.join(" ")+" ";
  for(const [module,aliases] of Object.entries(catalog)){
   const alias=aliases.find(value=>normalized.includes(" "+tokens(value).join(" ")+" "));
   if(alias)matches.push(Object.freeze({module,alias,clauseIndex:clause.index,status:clause.signals.includes("exclusion")?"excluded-or-conflicting":clause.signals.includes("uncertainty")?"uncertain":"mentioned"}));
  }
 }
 const candidates=new Set(matches.filter(x=>x.status==="mentioned").map(x=>x.module));
 for(const match of matches)if(match.status!=="mentioned")candidates.delete(match.module);
 const suggestedRelationships=Object.freeze(relationships.filter(([from,to])=>candidates.has(from)&&candidates.has(to)).map(([from,to,kind])=>Object.freeze({from,to,kind,requiresApproval:true,source:"catalog-cooccurrence"})));
 return Object.freeze({suggestedRelationships,version:"1.0.0",method:"lexical-catalog",matches:Object.freeze(matches),proposedFeatures:Object.freeze([...specification.features]),advisory:true});
}
