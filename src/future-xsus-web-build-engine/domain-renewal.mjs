// V11.7: renewable proof leases with bounded proactive checks and retry.
export const HOSTING_LEASE=86400000;
export const HOSTING_RENEW_AHEAD=12*3600000;
const RETRY_MIN=5*60000,RETRY_MAX=60*60000;
export const renewalApproved=r=>!!r&&(r.renewalApproved===true||r.renewalApproved===undefined&&r.stage==='active');
export const validLease=(r,now)=>r?.stage==='active'&&r.verifiedUntil>now;
export function nextHostingCheck(r){
 if(!renewalApproved(r))return null;
 return Number.isFinite(r.nextCheckAt)?r.nextCheckAt:Math.max(0,(r.verifiedUntil??0)-HOSTING_RENEW_AHEAD)
}
export const hostingDue=(r,now)=>renewalApproved(r)&&nextHostingCheck(r)<=now;
export function renewalView(r){
 return {approved:renewalApproved(r),validUntil:r?.verifiedUntil||null,nextCheckAt:nextHostingCheck(r),lastAttemptAt:r?.lastAttemptAt??null,failures:r?.renewalFailures??0,lastFailureReason:r?.hostingReason??null}
}
export function normalizeHostingResult(result){
 return result?.status==='verified'?{status:'verified'}:{status:'not_ready',reason:['dns_unresolved','route_not_verified','tls_or_connection','connection_failed','timeout','invalid_response'].includes(result?.reason)?result.reason:'connection_failed'}
}
export async function safeHostingProbe(probe,domain,proof){
 try{return normalizeHostingResult(await probe(domain,proof))}catch{return {status:'not_ready',reason:'connection_failed'}}
}
export function successfulLease(now){
 return {renewalApproved:true,verifiedUntil:now+HOSTING_LEASE,nextCheckAt:now+HOSTING_LEASE-HOSTING_RENEW_AHEAD,lastAttemptAt:now,renewalFailures:0,hostingReason:null}
}
// Only temporary transport errors may retain the already-verified unexpired
// lease; explicit mismatched proof or ownership revocation invalidate it now.
export function failedLease(r,now,reason,inactiveStage,{automatic=false,revoked=false}={}){
 const approved=renewalApproved(r)&&!revoked,failures=Math.min(16,(r.renewalFailures??0)+1);
 const retain=automatic&&approved&&validLease(r,now)&&['dns_unknown','dns_unresolved','tls_or_connection','connection_failed','timeout'].includes(reason);
 return {stage:retain?'active':inactiveStage,renewalApproved:approved,verifiedUntil:retain?r.verifiedUntil:0,
  nextCheckAt:approved?now+Math.min(RETRY_MAX,RETRY_MIN*2**(failures-1)):null,lastAttemptAt:now,renewalFailures:failures,hostingReason:reason}
}
// Coalesce concurrent checks of the exact binding. A different proof after
// disconnect is a different job. No attacker-controlled unbounded queue.
export function createHostingRenewals({maxActive=2}={}){
 const running=new Map();
 function run(row,work){
  const key=row.project+':'+row.proof;
  if(running.has(key))return running.get(key);
  if(running.size>=maxActive)return Promise.resolve(null);
  const task=Promise.resolve().then(work).catch(()=>null).finally(()=>running.delete(key));running.set(key,task);return task
 }
 async function due(rows,clock,eligible,renew,limit=5){
  const candidates=rows.filter(r=>hostingDue(r,clock())).sort((a,b)=>nextHostingCheck(a)-nextHostingCheck(b)||a.project.localeCompare(b.project));
  let next=0,attempted=0,verified=0,failed=0,skipped=0;const selected=[];
  for(const row of candidates){if(!await eligible(row.owner,row.project)){skipped++;continue}selected.push(row);if(selected.length>=limit)break}
  await Promise.all(Array.from({length:Math.min(maxActive,selected.length)},async()=>{while(next<selected.length){
   const row=selected[next++];if(!await eligible(row.owner,row.project)){skipped++;continue}
   attempted++;const result=await renew(row);if(result?.renewal?.failures===0&&result?.activeUrl)verified++;else failed++;
  }}));
  return {attempted,verified,failed,skipped}
 }
 return {run,due,active:()=>running.size}
}
