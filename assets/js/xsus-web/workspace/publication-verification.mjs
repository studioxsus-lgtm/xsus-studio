import {checkedCollectionQA} from './collection-qa-view.mjs?v=148';
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const pagePath=p=>typeof p==='string'&&p.length<=220&&/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(p);
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=100;
export function checkedReleaseVerification(state,id){
 const v=state?.verification;if(!v)return null;
 if(!state.published||v.version!==1||v.projectId!==id||!uuid(v.release)||v.release!==state.release||v.sourceRevision!==state.sourceRevision||v.operationsRevision!==state.operationsRevision||!v.options||!['includeCatalog','includeOrders','indexable'].every(k=>typeof v.options[k]==='boolean')||v.options.indexable!==state.indexable||v.options.includeOrders&&!v.options.includeCatalog||!Array.isArray(v.paths)||!v.paths.length||v.paths.length>100||!v.paths.includes('index.html')||new Set(v.paths).size!==v.paths.length||v.paths.some(p=>!pagePath(p))||typeof v.sourceDigest!=='string'||!/^[a-f0-9]{64}$/.test(v.sourceDigest)||!Number.isFinite(Date.parse(v.verifiedAt)))throw Error('Invalid release verification');
 const b=v.backend,c=b?.counts;if(!b||!count(b.collections)||b.collections>4||!c||!['passed','failed','inconclusive','notApplicable'].every(k=>count(c[k]))||c.failed!==0||c.inconclusive!==0||b.status!==(b.collections?'passed':'not_applicable')||(b.collections?c.passed<1:c.passed!==0||c.notApplicable<1))throw Error('Invalid release verification');
 const smart=v.smartPublishing;if(smart!==undefined&&(!smart||smart.version!==1||!uuid(smart.intentId)||smart.sourceDigest!==v.sourceDigest||smart.renderedPages!==v.paths.length||smart.proof!=='server-preflight-and-preview'))throw Error('Invalid smart publication verification');
 return v
}
export function checkedPublicationBackend(report,id,revision){
 if(report===undefined)return null;
 const r=checkedCollectionQA(report,id,revision);
 if(r.status==='not_applicable'&&(r.collections!==0||r.counts.passed!==0))throw Error('Invalid publication backend verification');
 return r
}
// An actual anonymous HEAD uses the same server renderer as GET. We verify
// the exact release header on each path, not just HTTP 200 on the homepage.
// No forms, bearer token, cookies, external links or analytics traffic.
export async function verifyPublicRoutes({baseUrl,id,state,fetchImpl=globalThis.fetch,prior=null}){
 const proof=checkedReleaseVerification(state,id);if(!proof)throw Error('Release verification unavailable');
 const base=new URL(baseUrl);if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('Invalid public origin');
 // Preserve only affirmative checks of this immutable release. Limit each
 // batch so large sites can continue without exhausting the public rate limit.
 const completed=prior?.projectId===id&&prior?.release===proof.release&&prior?.sourceRevision===proof.sourceRevision&&Array.isArray(prior.rows)?new Set(prior.rows.filter(r=>r.passed===true&&proof.paths.includes(r.path)).map(r=>r.path)):new Set();
 const rows=[...completed].map(path=>({path,passed:true}));let next=0;
 const pending=proof.paths.filter(path=>!completed.has(path)),batch=pending.slice(0,40),limit=batch.length;
 const workers=Array.from({length:Math.min(3,limit)},async()=>{
  while(next<limit){
   const path=batch[next++];let reason=null;
   try{
    const response=await fetchImpl(new URL('/sites/'+id+'/'+path,base),{method:'HEAD',credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(response.status!==200)reason='http-'+response.status;
    else if(!response.headers.get('content-type')?.toLowerCase().startsWith('text/html'))reason='content-type';
    else if(response.headers.get('x-xsus-release')!==proof.release)reason='release-mismatch';
   }catch{reason='unavailable'}
   rows.push({path,passed:reason===null,...(reason?{reason}:{})})
  }
 });
 await Promise.all(workers);rows.push(...pending.slice(40).map(path=>({path,passed:false,reason:'not-checked'})));rows.sort((a,b)=>a.path.localeCompare(b.path));
 return {version:1,projectId:id,release:proof.release,sourceRevision:proof.sourceRevision,total:proof.paths.length,passed:rows.filter(r=>r.passed).length,rows}
}
