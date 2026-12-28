import {createAdmission} from './admission.mjs';

// Admission budgets are process-local and bounded. No IP supplied by clients,
// raw bearer tokens, prompts, project IDs or personal records enter diagnostics.
export function createAbuseProtection({clock=()=>performance.now(),memory=()=>process.memoryUsage().rss,windowMs=60000,globalLimit=1200,authLimit=600,ownerLimit=180,mutationLimit=45,generationLimit=10,ownerActive=6}={}){
 const options={clock,memory,windowMs,maxSubjects:4096};
 const global=createAdmission({...options,limit:globalLimit,maxSubjects:1,maxActive:16});
 const auth=createAdmission({...options,limit:authLimit,maxSubjects:1,maxActive:6});
 const accounts=createAdmission({...options,limit:ownerLimit,maxActive:16,maxActivePerSubject:ownerActive});
 const mutations=createAdmission({...options,limit:mutationLimit,maxActive:16});
 const generations=createAdmission({...options,limit:generationLimit,maxActive:16});
 const rejected={ingress:0,authentication:0,account:0,mutation:0,generation:0};
 function acquire(gate,subject,stage){
  try{return gate.acquire(subject)}catch(e){rejected[stage]++;throw e}
 }
 return Object.freeze({
  ingress:()=>acquire(global,'service','ingress'),
  authenticate:()=>acquire(auth,'service','authentication'),
  account(actor,{mutation=false,generation=false}={}){
   const releases=[];
   try{
    releases.push(acquire(accounts,actor,'account'));
    if(mutation)releases.push(acquire(mutations,actor,'mutation'));
    if(generation)releases.push(acquire(generations,actor,'generation'));
   }catch(e){for(const release of releases.reverse())release();throw e}
   return ()=>{for(const release of releases.reverse())release()};
  },
  diagnostics:()=>({ingress:global.diagnostics(),authentication:auth.diagnostics(),account:accounts.diagnostics(),mutation:mutations.diagnostics(),generation:generations.diagnostics(),rejected:{...rejected}})
 });
}

// Reject declared oversized bodies before reading; enforce actual streamed bytes
// and an absolute receive deadline. The caller closes the connection on failure.
export function readBoundedBody(req,maxBytes,timeoutMs=10000){
 if(Number(req.headers['content-length'])>maxBytes){req.pause();return Promise.reject(Error('Body too large'))}
 return new Promise((resolve,reject)=>{
  let size=0,settled=false;const chunks=[];
  const finish=(error)=>{
   if(settled)return;settled=true;clearTimeout(timer);
   req.off('data',data);req.off('end',end);req.off('aborted',aborted);req.off('error',aborted);req.off('close',close);
   if(error){req.pause();reject(error)}else resolve(Buffer.concat(chunks,size));
  };
  const data=chunk=>{size+=chunk.length;if(size>maxBytes)return finish(Error('Body too large'));chunks.push(chunk)};
  const end=()=>finish(),aborted=()=>finish(Error('Request disconnected')),close=()=>{if(!settled)aborted()};
  const timer=setTimeout(()=>finish(Error('Request body timeout')),timeoutMs);timer.unref?.();
  req.on('end',end);req.on('aborted',aborted);req.on('error',aborted);req.on('close',close);req.on('data',data);
  if(req.destroyed||req.readableEnded)aborted();
 });
}

// Bounded diagnostic output during bursts; the next window reports suppression.
export function createAbuseReporter({log,clock=()=>performance.now(),limit=10,windowMs=60000}={}){
 if(typeof log!=='function'||!Number.isSafeInteger(limit)||limit<1||!Number.isSafeInteger(windowMs)||windowMs<1)throw TypeError('Invalid abuse reporter');
 let until=-Infinity,count=0,suppressed=0;
 return event=>{
  const now=clock();
  if(now>=until){if(suppressed)try{log({event:'abuse_diagnostics_suppressed',count:suppressed})}catch{};until=now+windowMs;count=0;suppressed=0}
  if(count>=limit){suppressed++;return}
  count++;
  // Gateway provides only fixed error labels, status and generated request ID.
  try{log({event:'abuse_protection',...event})}catch{}
 };
}
