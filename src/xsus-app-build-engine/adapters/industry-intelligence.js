const profiles={
 restaurant:{aliases:["restaurant","restaurants","restorant","restorante"],modules:["menu","orders","reservations","inventory"]},
 retail:{aliases:["retail","shop","store","dyqan","dyqane","boutique","magasin"],modules:["products","inventory","orders","customers"]},
 hotel:{aliases:["hotel","hotels","hôtel","hotele"],modules:["reservations","customers","calendar","invoices"]},
 healthcare:{aliases:["clinic","klinika","klinikë","clinique","cabinet médical"],modules:["appointments","calendar","documents"]},
 construction:{aliases:["construction","ndërtim","ndërtimi","bâtiment"],modules:["tasks","employees","documents","reports"]},
 education:{aliases:["school","shkollë","shkolla","école","education","arsim"],modules:["calendar","documents","notifications","tasks"]},
 logistics:{aliases:["logistics","logjistikë","logistique","transport"],modules:["orders","inventory","tasks","reports"]},
 manufacturing:{aliases:["manufacturing","factory","fabrikë","prodhim","usine","fabrication"],modules:["inventory","products","employees","reports"]},
 realEstate:{aliases:["real estate","pasuri të paluajtshme","immobilier"],modules:["customers","appointments","documents","calendar"]},
 fitness:{aliases:["gym","fitness","palestër","salle de sport"],modules:["customers","calendar","payments","appointments"]},
 agriculture:{aliases:["farm","agriculture","fermë","bujqësi","ferme"],modules:["inventory","tasks","products","reports"]},
 automotive:{aliases:["auto repair","autoservis","garage automobile"],modules:["appointments","customers","inventory","invoices"]},
 events:{aliases:["event planning","organizim eventesh","organisation événementielle"],modules:["reservations","calendar","customers","tasks"]},
 services:{aliases:["service business","shërbime","entreprise de services"],modules:["appointments","customers","invoices","calendar"]}
};
const knowledge={
 restaurant:["menu-availability","order-fulfillment","table-capacity"],
 retail:["stock-availability","order-fulfillment","returns"],
 hotel:["room-availability","booking-overlap","check-in-out"],
 healthcare:["appointment-availability","confidentiality-review","access-control-review"],
 construction:["task-dependencies","site-safety-review","document-control"],
 education:["schedule-conflicts","learner-privacy-review","attendance"],
 logistics:["shipment-status","stock-reconciliation","delivery-scheduling"],
 services:["appointment-availability","service-completion","billing"],
 manufacturing:["production-scheduling","stock-reconciliation","quality-review"],
 realEstate:["property-availability","viewing-scheduling","document-control"],
 fitness:["membership-status","class-capacity","booking-overlap"],
 agriculture:["seasonal-scheduling","stock-reconciliation","task-assignment"],
 automotive:["service-scheduling","parts-availability","repair-status"],
 events:["venue-capacity","booking-overlap","task-assignment"]
};
const tokenize=s=>s.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
export function reviewIndustry(evidence,moduleReview){
 const explicit=new Set(moduleReview?.proposedFeatures??[]);
 const blocked=new Set((moduleReview?.matches??[]).filter(m=>m.status!=="mentioned").map(m=>m.module));
 const featureRecommendations=profile=>Object.freeze(profile.modules.filter(module=>!blocked.has(module)).map((module)=>Object.freeze({module,priority:profile.modules.indexOf(module)<2?"core-candidate":"optional-candidate",status:explicit.has(module)?"already-proposed":"suggested",requiresApproval:true})));

 if(!Array.isArray(evidence?.evidence))throw new TypeError("Invalid industry evidence");
 const matches=[];
 for(const [industry,profile] of Object.entries(profiles)){
  const clauses=evidence.evidence.filter(c=>profile.aliases.some(a=>(" "+tokenize(c.text).join(" ")+" ").includes(" "+tokenize(a).join(" ")+" ")));
  if(!clauses.length)continue;
  const uncertain=clauses.some(c=>c.signals.includes("exclusion")||c.signals.includes("uncertainty"));
  matches.push(Object.freeze({industry,clauseIndices:Object.freeze(clauses.map(c=>c.index)),status:uncertain?"review-required":"candidate",suggestedModules:Object.freeze(uncertain?[]:profile.modules.filter(module=>!blocked.has(module))),featureRecommendations:uncertain?Object.freeze([]):featureRecommendations(profile),knowledgeTopics:Object.freeze(uncertain?[]:[...knowledge[industry]]),requiresApproval:true}));
 }
 return Object.freeze({version:"1.0.0",advisory:true,matches:Object.freeze(matches),reviewRequired:matches.length>0,selectedIndustry:null});
}
