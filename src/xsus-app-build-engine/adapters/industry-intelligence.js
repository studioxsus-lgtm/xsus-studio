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
const workflows={
 restaurant:[["menu","orders","order-fulfillment"],["reservations","orders","guest-service"]],
 retail:[["products","orders","purchase"],["orders","inventory","stock-reconciliation"]],
 hotel:[["customers","reservations","guest-booking"],["reservations","invoices","guest-billing"]],
 healthcare:[["calendar","appointments","appointment-scheduling"],["appointments","documents","documentation-review"]],
 construction:[["employees","tasks","work-assignment"],["tasks","reports","progress-reporting"]],
 education:[["calendar","notifications","schedule-notification"],["tasks","documents","learning-materials"]],
 logistics:[["orders","inventory","dispatch-preparation"],["tasks","reports","delivery-reporting"]],
 manufacturing:[["products","inventory","production-stock"],["employees","reports","production-reporting"]],
 realEstate:[["customers","appointments","property-viewing"],["appointments","documents","viewing-documentation"]],
 fitness:[["customers","appointments","class-booking"],["customers","payments","membership-billing"]],
 agriculture:[["products","inventory","harvest-stock"],["tasks","reports","field-reporting"]],
 automotive:[["customers","appointments","service-booking"],["inventory","invoices","parts-billing"]],
 events:[["customers","reservations","event-booking"],["calendar","tasks","event-coordination"]],
 services:[["customers","appointments","service-booking"],["appointments","invoices","service-billing"]]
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
  matches.push(Object.freeze({industry,clauseIndices:Object.freeze(clauses.map(c=>c.index)),status:uncertain?"review-required":"candidate",suggestedModules:Object.freeze(uncertain?[]:profile.modules.filter(module=>!blocked.has(module))),featureRecommendations:uncertain?Object.freeze([]):featureRecommendations(profile),workflowRecommendations:Object.freeze(uncertain?[]:workflows[industry].filter(([from,to])=>!blocked.has(from)&&!blocked.has(to)).map(([from,to,id])=>Object.freeze({id,modules:Object.freeze([from,to]),status:explicit.has(from)&&explicit.has(to)?"modules-proposed":"modules-needed",requiresApproval:true,executionOrderVerified:false}))),knowledgeTopics:Object.freeze(uncertain?[]:[...knowledge[industry]]),requiresApproval:true}));
 }
 const combined=new Map();
 for(const match of matches){
  for(const recommendation of match.featureRecommendations){
   const existing=combined.get(recommendation.module);
   if(existing){
    existing.industries.push(match.industry);
    if(recommendation.priority==="core-candidate")existing.priority="core-candidate";
   }else combined.set(recommendation.module,{...recommendation,industries:[match.industry]});
  }
 }
 const combinedRecommendations=Object.freeze([...combined.values()].map(item=>Object.freeze({...item,industries:Object.freeze(item.industries)})));
 const adaptation=Object.freeze({mode:matches.length>1?"multi-industry-candidate":matches.length===1?"single-industry-candidate":"unclassified",combinedRecommendations,blockedModules:Object.freeze([...blocked]),requiresApproval:matches.length>0,verified:false});
 return Object.freeze({adaptation,version:"1.0.0",advisory:true,matches:Object.freeze(matches),reviewRequired:matches.length>0,selectedIndustry:null});
}
