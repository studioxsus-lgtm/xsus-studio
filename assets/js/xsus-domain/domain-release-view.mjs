const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const path=v=>typeof v==='string'&&v.length<=220&&/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(v);
export function checkedDomainPublication(p,id){
 if(!p||p.projectId!==id||typeof p.published!=='boolean'||typeof p.verificationAvailable!=='boolean'||!Array.isArray(p.paths)||p.paths.length>100||new Set(p.paths).size!==p.paths.length||p.paths.some(x=>!path(x)))throw Error('Invalid domain publication');
 if(!p.published){if(p.release!==null||p.sourceRevision!==null||p.verificationAvailable||p.paths.length)throw Error('Invalid private publication')}
 else if(!uuid(p.release)||!Number.isSafeInteger(p.sourceRevision)||p.sourceRevision<0||p.verificationAvailable!==p.paths.includes('index.html')||!p.verificationAvailable&&p.paths.length)throw Error('Invalid domain release');
 return p
}
const allowedReason=r=>typeof r==='string'&&/^(?:http-[1-5][0-9]{2}|dns_unresolved|content-type|release-mismatch|invalid_response|tls_or_connection|timeout)$/.test(r);
export function checkedDomainReleaseBatch(value,{id,binding,pub,paths}){
 if(!value||value.version!==1||value.projectId!==id||value.domain!==binding.domain||value.domainRevision!==binding.revision||value.release!==pub.release||value.sourceRevision!==pub.sourceRevision||value.total!==pub.paths.length||!Array.isArray(value.rows)||value.rows.length!==paths.length||value.rows.some((r,i)=>r?.path!==paths[i]||typeof r.passed!=='boolean'||(r.passed?r.reason!==undefined:!allowedReason(r.reason)))||value.passed!==value.rows.filter(r=>r.passed).length)throw Error('Invalid domain release response');
 return value.rows
}
