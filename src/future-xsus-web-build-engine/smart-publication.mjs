// V10.1: ephemeral, owner- and exact-revision-bound smart publication cycle.
// The receipt proves every private page was rendered, not independent browser
// attestation. The Studio verifies the actual viewport/interaction results.
import {createHash,randomUUID} from 'node:crypto';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
export function smartScope({owner,projectId,files,sourceRevision,operationsRevision,expectedRelease,includeCatalog,includeOrders,indexable,mediaItems=[],domain}){
 const options={includeCatalog:includeCatalog===true,includeOrders:includeOrders===true,indexable:indexable===true};
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),sourceDigest=hash(Object.keys(files).sort().map(p=>[p,files[p]]));
 const mediaDigest=hash(mediaItems.map(i=>[i.id,i.sha256,i.alt,i.width,i.height]).sort((a,b)=>a[0].localeCompare(b[0])));
 const domainProof=[domain?.stage??'unbound',domain?.revision??0,domain?.domain??null,domain?.activeUrl??null,domain?.managed?.stage??'unbound',domain?.managed?.revision??0,domain?.managed?.domain??null,domain?.managed?.activeUrl??null];
 return {owner,projectId,sourceRevision,operationsRevision,expectedRelease,options,paths,sourceDigest,mediaDigest,domainDigest:hash(domainProof)};
}
export function createSmartPublicationRegistry({clock=Date.now,ttlMs=600000,max=100}={}){
 if(typeof clock!=='function'||!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>1800000||!Number.isInteger(max)||max<1||max>1000)throw TypeError('Invalid smart publication registry');
 const pending=new Map(),prune=()=>{for(const [id,p] of pending)if(p.expiresAt<=clock())pending.delete(id)};
 function get(id,scope){prune();if(!uuid(id))throw TypeError('Invalid smart publication intent');const row=pending.get(id);if(!row||row.scope.owner!==scope.owner||row.scope.projectId!==scope.projectId)throw Error('Smart publication expired');if(hash(row.scope)!==hash(scope))throw Error('Revision conflict');return row}
 return Object.freeze({
  issue(scope){
   if(!scope.paths.includes('index.html')||scope.paths.length>100)throw Error('Smart publication verification required');
   prune();for(const [id,p] of pending)if(p.scope.owner===scope.owner&&p.scope.projectId===scope.projectId)pending.delete(id);
   while(pending.size>=max)pending.delete(pending.keys().next().value);
   const id=randomUUID(),expiresAt=clock()+ttlMs;pending.set(id,{scope:structuredClone(scope),expiresAt,rendered:new Set(),receipt:null});
   const {projectId,sourceRevision,operationsRevision,expectedRelease,options,paths,sourceDigest}=scope;
   return {version:1,id,projectId,sourceRevision,operationsRevision,expectedRelease,options,paths,sourceDigest,expiresAt};
  },
  assertPreview(id,scope,paths){const p=get(id,scope);if(!Array.isArray(paths)||!paths.length||paths.some(path=>!p.scope.paths.includes(path)))throw TypeError('Invalid smart publication preview')},
  rendered(id,scope,paths){this.assertPreview(id,scope,paths);const p=get(id,scope);for(const path of paths)p.rendered.add(path);if(p.rendered.size===p.scope.paths.length&&!p.receipt)p.receipt=randomUUID();return p.receipt},
  authorize(id,scope,receipt){
   const p=get(id,scope);if(!uuid(receipt)||!p.receipt||p.receipt!==receipt||p.rendered.size!==p.scope.paths.length)throw Error('Smart publication verification required');
   return {version:1,intentId:id,sourceDigest:scope.sourceDigest,renderedPages:p.rendered.size,proof:'server-preflight-and-preview'};
  },
  consume(id){pending.delete(id)}
 });
}
