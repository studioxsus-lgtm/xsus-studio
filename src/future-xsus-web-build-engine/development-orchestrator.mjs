// V9.11: official development candidates traverse the existing exact-source
// compiler, dependency and publication checks, isolated backend runner, then
// the private browser gate. Never publish or mutate project records here.
import {createHash} from 'node:crypto';
import {collectionSourceState} from './collection-source.mjs';
const digest=files=>createHash('sha256').update(JSON.stringify(Object.keys(files).sort().map(p=>[p,files[p]]))).digest('hex');
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=100;
export async function orchestrateDevelopment({projectId,revision,before,candidate,quality,repairCycle,collectionRepairVerification,backendCheck}){
 const sourcePassed=quality.staticPassed===true,source=collectionSourceState(candidate);
 let backend=null;
 if(sourcePassed){
  if(!source.ok)throw Error('Invalid candidate collection contract');
  const tested=collectionRepairVerification?.after??await backendCheck(candidate,projectId,revision);
  if(!tested||tested.projectId!==projectId||tested.sourceRevision!==revision||tested.productionDataChanged!==false||tested.externalRequests!==false||tested.collections!==source.total||!['passed','failed','inconclusive','not_applicable'].includes(tested.status)||!['passed','failed','inconclusive','notApplicable'].every(k=>count(tested.counts?.[k])))throw Error('Invalid candidate backend verification');
  backend={...tested,mode:'isolated-development-candidate'};
 }
 const backendPassed=!!backend&&backend.status===(source.total?'passed':'not_applicable')&&backend.counts.failed===0&&backend.counts.inconclusive===0&&(!source.total||backend.counts.passed>0);
 const optimization=sourcePassed?quality.deliveryOptimization:null;
 if(sourcePassed&&(!optimization||optimization.sourceRevision!==revision||optimization.sourceChanged!==false))throw Error('Optimization evidence unavailable');
 const ready=sourcePassed&&backendPassed;
 return {version:1,projectId,sourceRevision:revision,mode:'verified-development',sourceDigest:digest(before),candidateDigest:digest(candidate),sourcePassed,repairAttempts:repairCycle?1:0,backend,optimization,readyForBrowser:ready,browserRequired:true,saved:false,publicationAuthorized:false};
}
// Only a rendered candidate with a passing server gate can contribute durable
// evidence. All-page server rendering is not attestation of a client's browser.
export function committedDevelopment(cycle,pageCount){
 if(!cycle?.readyForBrowser||!cycle.backend||!cycle.optimization||!count(pageCount)||pageCount<1)throw Error('Invalid development commit');
 return {version:1,baseRevision:cycle.sourceRevision,candidateDigest:cycle.candidateDigest,backendStatus:cycle.backend.status,backendChecks:cycle.backend.counts.passed,optimizedBytesSaved:cycle.optimization.savedBytes,renderedPages:pageCount,proof:'server-preflight-and-preview'};
}
export function normalizeDevelopmentCommit(value,files){
 if(!value||value.version!==1||!Number.isSafeInteger(value.baseRevision)||value.baseRevision<0||value.candidateDigest!==digest(files)||!['passed','not_applicable'].includes(value.backendStatus)||!count(value.backendChecks)||(value.backendStatus==='passed')!==(value.backendChecks>0)||!Number.isSafeInteger(value.optimizedBytesSaved)||value.optimizedBytesSaved<0||value.optimizedBytesSaved>1000000000||!count(value.renderedPages)||value.renderedPages!==Object.keys(files).filter(p=>p.endsWith('.html')).length||value.renderedPages<1||value.proof!=='server-preflight-and-preview')throw Error('Invalid development commit');
 return {version:1,baseRevision:value.baseRevision,candidateDigest:value.candidateDigest,backendStatus:value.backendStatus,backendChecks:value.backendChecks,optimizedBytesSaved:value.optimizedBytesSaved,renderedPages:value.renderedPages,proof:value.proof};
}
