const profiles={
 restaurant:{aliases:["restaurant","restaurants","restorant","restorante"],modules:["menu","orders","reservations","inventory"]},
 retail:{aliases:["retail","shop","store","dyqan","dyqane","boutique","magasin"],modules:["products","inventory","orders","customers"]},
 hotel:{aliases:["hotel","hotels","hôtel","hotele"],modules:["reservations","customers","calendar","invoices"]},
 healthcare:{aliases:["clinic","klinika","klinikë","clinique","cabinet médical"],modules:["appointments","calendar","documents"]},
 construction:{aliases:["construction","ndërtim","ndërtimi","bâtiment"],modules:["tasks","employees","documents","reports"]},
 education:{aliases:["school","shkollë","shkolla","école","education","arsim"],modules:["calendar","documents","notifications","tasks"]},
 logistics:{aliases:["logistics","logjistikë","logistique","transport"],modules:["orders","inventory","tasks","reports"]},
 services:{aliases:["service business","shërbime","entreprise de services"],modules:["appointments","customers","invoices","calendar"]}
};
const tokenize=s=>s.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
export function reviewIndustry(evidence){
 if(!Array.isArray(evidence?.evidence))throw new TypeError("Invalid industry evidence");
 const matches=[];
 for(const [industry,profile] of Object.entries(profiles)){
  const clauses=evidence.evidence.filter(c=>profile.aliases.some(a=>(" "+tokenize(c.text).join(" ")+" ").includes(" "+tokenize(a).join(" ")+" ")));
  if(!clauses.length)continue;
  const uncertain=clauses.some(c=>c.signals.includes("exclusion")||c.signals.includes("uncertainty"));
  matches.push(Object.freeze({industry,clauseIndices:Object.freeze(clauses.map(c=>c.index)),status:uncertain?"review-required":"candidate",suggestedModules:Object.freeze(uncertain?[]:[...profile.modules]),requiresApproval:true}));
 }
 return Object.freeze({version:"1.0.0",advisory:true,matches:Object.freeze(matches),reviewRequired:matches.length>0,selectedIndustry:null});
}
