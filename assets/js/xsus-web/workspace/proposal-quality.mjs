import {checkedSourceIntelligence} from './error-intelligence-view.mjs?v=126';
import {expectedTransferEdges} from './transfer-quality.mjs?v=125';
import {compareDesignRepair} from './design-repair-verification.mjs?v=109';
import {qualityDevices,checkedQualityMeasurement,qualityOutcome} from './quality-audit-view.mjs?v=133';
const uuid=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s);
const int=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
const code=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(s);
export function checkedProposalPlan(raw,files,proposalId){
 if(raw===undefined)return null;const invalid=()=>{throw Error('Invalid proposal quality plan')};
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
 if(!raw||raw.version!==1||raw.required!==true||!uuid(proposalId)||!int(raw.sourceRevision)||typeof raw.staticPassed!=='boolean'||!Array.isArray(raw.pages)||JSON.stringify(raw.pages)!==JSON.stringify(paths)||raw.staticPassed&&(!paths.includes('index.html')||paths.length>100)||!int(raw.issueCount)||!Array.isArray(raw.issues)||raw.issues.length!==Math.min(100,raw.issueCount)||raw.staticPassed!==(raw.issueCount===0)||raw.issues.some(r=>!r||!code(r.code)||r.path!==undefined&&!paths.includes(r.path)))invalid();
 if(raw.comparison!==undefined&&raw.comparison!=='saved-source')invalid();
 const repairs=raw.suggestedRepairs;
 if(repairs!==undefined&&(raw.staticPassed||!Array.isArray(repairs)||!repairs.length||repairs.length>20||repairs.some(r=>!r||!code(r.code)||typeof r.path!=='string'||r.path.length>200||! /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.[a-zA-Z0-9_-]+$/.test(r.path))))invalid();
 const transfers=raw.transferChecks;
 if(raw.staticPassed){const expected=expectedTransferEdges(files);if(expected.length){if(!Array.isArray(transfers)||transfers.length!==expected.length||transfers.some((r,i)=>r.path!==expected[i].path||r.target!==expected[i].target||!int(r.caseCount)||r.caseCount<2||r.caseCount>8))invalid()}else if(transfers!==undefined)invalid()}
 const intelligence=checkedSourceIntelligence(raw.errorIntelligence,raw.sourceRevision);
 return {version:1,required:true,sourceRevision:raw.sourceRevision,pages:[...paths],staticPassed:raw.staticPassed,issueCount:raw.issueCount,issues:raw.issues.map(({code,path})=>({code,...(path?{path}:{})})),...(raw.comparison?{comparison:raw.comparison}:{}),...(repairs?{suggestedRepairs:repairs.map(({code,path})=>({code,path}))}:{}),...(raw.staticPassed&&transfers?{transferChecks:structuredClone(transfers)}:{}),...(intelligence?{errorIntelligence:intelligence}:{})};
}
export function qualityInput(proposal,revision){
 return {proposalId:proposal.proposalId,sourceRevision:revision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
}
export function proposalQualityPassed(proposal,id,serverRevision,verification){
 const plan=proposal?.qualityVerification;
 if(proposal?.developmentCycle&&(!proposal.developmentCycle.readyForBrowser||proposal.developmentCycle.projectId!==id||proposal.developmentCycle.sourceRevision!==serverRevision))return false;
 if(!plan?.staticPassed||plan.sourceRevision!==serverRevision||!verification||verification.id!==id||verification.signature!==JSON.stringify(qualityInput(proposal,serverRevision))||verification.status!=='complete'||verification.passed!==true||!uuid(verification.qualityReceipt)||verification.total!==plan.pages.length*qualityDevices.length||!Array.isArray(verification.rows)||verification.rows.length!==verification.total)return false;
 const seen=new Set();
 for(const r of verification.rows){
  const device=qualityDevices.find(d=>d.name===r.device);
  if(!device||r.width!==device.width||!plan.pages.includes(r.path)||r.status!=='passed'||r.issues?.length!==0||!r.evidence)return false;
  const key=r.path+'|'+r.device;if(seen.has(key))return false;seen.add(key);
  const required=(plan.transferChecks??[]).filter(c=>c.path===r.path),checked=r.transferChecks??[];
  if(!Array.isArray(checked)||checked.length!==required.length||required.some((c,i)=>checked[i]?.path!==c.target||checked[i].caseCount!==c.caseCount||checked[i].passed!==c.caseCount||checked[i].failed!==0||!Array.isArray(checked[i].failures)||checked[i].failures.length))return false;
  const evidence=checkedQualityMeasurement({...r.evidence,type:'xsus-layout-v1',qualityVersion:1},device.width);
  const visualTarget=proposal.visualRepair?.targets?.find(t=>t.path===r.path);
  if(visualTarget&&proposal.visualRepair.version===1){
   const v=evidence?.visual;if(!v||v.truncated||visualTarget.kinds.some(k=>k==='overflow'?evidence.scrollWidth>evidence.width+1:k==='clipping'?v.clippedText!==0:k==='targets'?v.smallTargets!==0:k==='navigation'?v.navigationFailures!==0||r.device==='mobile'&&v.navigationChecks<1:true))return false;
  }
  if(!evidence||qualityOutcome(evidence,r.behavior??null,r.behavior??null).status!=='passed'||r.behavior&&(!int(r.behavior.caseCount)||r.behavior.passed!==r.behavior.caseCount||r.behavior.failed!==0||r.behavior.sourceProblems!==0||r.behavior.inconclusive!==0))return false;
 }
 if(proposal.visualRepair?.version===2){if(plan.comparison!=='saved-source'||!compareDesignRepair(verification,proposal.visualRepair.targets)?.verified)return false}
 else if(plan.comparison!==undefined)return false;
 return seen.size===verification.total;
}
