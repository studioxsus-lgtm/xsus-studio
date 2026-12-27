// Final evidence gate for the frozen 30-case isolated benchmark. Never used
// as an authorization to publish a user's website. Real Render smoke evidence
// is tracked separately; this gate cannot certify results on production hosts.
const int=n=>Number.isSafeInteger(n)&&n>=0;
export function evaluateV9ProductionBenchmark(rows,cases){
 const ids=new Set(cases.map(c=>c.id)),by=new Map(rows.map(r=>[r.id,r]));
 const size=cases.length===30&&ids.size===30&&rows.length===30&&by.size===30&&rows.every(r=>ids.has(r.id));
 const exact=(r,c)=>r?.status==='passed'&&r.language===c.language&&r.sector===c.sector&&r.family===c.family&&r.contractPreserved===true&&r.pages===c.expected.pageCount;
 const checks={
  sample:size&&new Set(cases.map(c=>c.sector)).size===10&&['en','sq','fr'].every(l=>cases.filter(c=>c.language===l).length===10),
  contracts:size&&cases.every(c=>exact(by.get(c.id),c)),
  backend:size&&cases.every(c=>{const r=by.get(c.id);return r?.backendStatus==='passed'&&int(r.backendPassed)&&r.backendPassed>=c.expected.minBackend&&r.backendFailed===0&&r.backendInconclusive===0&&r.originalBackendPassed===true}),
  browser:size&&cases.every(c=>{const r=by.get(c.id);return r?.views===c.expected.pageCount*3&&r.viewsPassed===r.views&&int(r.functions)&&r.functions>0&&r.functions===r.expectedFunctions&&int(r.transfers)&&r.transfers===r.expectedTransfers&&(c.expected.linked?r.transfers>0:r.transfers===0)}),
  safeDevelopment:size&&cases.every(c=>{const r=by.get(c.id);return r?.candidateSaved===true&&r.prematureSaveDenied===true&&r.sealedEvidence===true&&r.originalPreserved===true&&r.rollbackVerified===true&&r.privateDataUnchanged===true}),
  repair:size&&cases.filter(c=>c.expected.linked).every(c=>{const r=by.get(c.id);return r?.repair?.before>0&&r.repair.after===0&&r.repair.exactSource===true&&r.repair.views===c.expected.pageCount*3&&r.repair.functions===r.repair.expectedFunctions&&r.repair.functions>0&&r.repair.transfers===r.repair.expectedTransfers&&r.repair.transfers>0}),
  publicRoutes:size&&cases.every(c=>{const r=by.get(c.id);return r?.publicHead===c.expected.pageCount&&r.publicGet===c.expected.pageCount&&r.publicWithdrawn===c.expected.pageCount&&r.paymentsDisabled===true}),
  noErrors:size&&rows.every(r=>r.status==='passed'&&r.browserErrors===0)
 };
 return {version:1,scope:'isolated-production-contract',ready:Object.values(checks).every(Boolean),checks,blocked:Object.keys(checks).filter(k=>!checks[k])};
}
// Independent live checks represent five different feature families and all
// three supported languages. Observations must come from the deployed Studio,
// not from the isolated pilot. A failed transfer must stay unsaved.
export const v9LiveCases=Object.freeze({
 'equipment-rental-sq':{pages:2,minBackend:20},
 'logistics-en':{pages:4,minBackend:25},
 'hotel-fr':{pages:2,minBackend:25},
 'museum-en':{pages:2,minBackend:10},
 'photography-sq':{pages:3,minBackend:10}
});
export function evaluateV9LiveSmoke(rows,negative){
 const by=new Map(rows.map(r=>[r.id,r]));
 const sample=rows.length===5&&by.size===5&&Object.keys(v9LiveCases).every(id=>by.has(id));
 const projects=sample&&Object.entries(v9LiveCases).every(([id,c])=>{
  const r=by.get(id);return r.savedRevision===2&&r.private===true&&r.publicHomeStatus===404&&r.backendFailed===0&&r.backendInconclusive===0&&int(r.backend)&&r.backend>=c.minBackend&&r.views===c.pages*3&&r.viewsPassed===r.views&&int(r.functions)&&r.functions>0&&r.functionsPassed===r.functions;
 });
 const rejected=negative?.id==='equipment-rental-sq'&&negative.blockedDevices===3&&negative.acceptDisabled===true&&negative.rejected===true&&negative.beforeRevision===2&&negative.afterRevision===2&&negative.private===true;
 return {version:1,scope:'live-private-studio',ready:sample&&projects&&rejected,sample,projects,rejected};
}
