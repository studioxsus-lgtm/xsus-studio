const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const fields=['includeCatalog','includeOrders','indexable'];
const equalPaths=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
export function checkedSmartTicket(raw,projectId,request,paths){
 if(!raw||raw.version!==1||!uuid(raw.id)||raw.projectId!==projectId||raw.sourceRevision!==request.sourceRevision||raw.operationsRevision!==request.operationsRevision||raw.expectedRelease!==request.expectedRelease||!fields.every(k=>raw.options?.[k]===request[k])||!equalPaths(raw.paths,paths)||!paths.includes('index.html')||!hex(raw.sourceDigest)||!Number.isSafeInteger(raw.expiresAt)||raw.expiresAt<1)throw Error('Invalid smart publication ticket');
 return structuredClone(raw)
}
export function checkedSmartBrowser(result,run){
 if(!result||result.id!==run.id||result.signature!==JSON.stringify(run.auditInput)||result.status!=='complete'||result.passed!==true||!uuid(result.smartPreviewReceipt)||result.total!==run.ticket.paths.length*3||!Array.isArray(result.rows)||result.rows.length!==result.total)return false;
 const devices={mobile:390,tablet:768,desktop:1280},seen=new Set();
 for(const r of result.rows){
  if(!run.ticket.paths.includes(r.path)||devices[r.device]!==r.width||r.status!=='passed'||r.issues?.length||!r.evidence||r.behavior&&(r.behavior.passed!==r.behavior.caseCount||r.behavior.failed||r.behavior.inconclusive||r.behavior.sourceProblems)||r.transferChecks?.some(c=>c.failed||c.passed!==c.caseCount))return false;
  const key=r.path+'|'+r.device;if(seen.has(key))return false;seen.add(key)
 }
 return true
}
export function matchesSmartRelease(state,run){
 const v=state?.verification,smart=v?.smartPublishing,request=run.request;
 return !!(state?.published===true&&uuid(state.release)&&state.release!==request.expectedRelease&&state.sourceRevision===request.sourceRevision&&state.operationsRevision===request.operationsRevision&&v?.projectId===run.id&&v.release===state.release&&v.sourceRevision===request.sourceRevision&&v.operationsRevision===request.operationsRevision&&fields.every(k=>v.options?.[k]===request[k])&&equalPaths(v.paths,run.ticket.paths)&&v.sourceDigest===run.ticket.sourceDigest&&smart?.version===1&&smart.intentId===run.ticket.id&&smart.sourceDigest===run.ticket.sourceDigest&&smart.renderedPages===run.ticket.paths.length&&smart.proof==='server-preflight-and-preview')
}
