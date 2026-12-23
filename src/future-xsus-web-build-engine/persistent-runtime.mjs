import {openJobRegistry} from './job-registry.mjs';
import {createArtifactStorage} from './artifacts.mjs';
import {createVersionStore} from './version-store.mjs';
import {importArchive} from './archive-import.mjs';
import {createSourceEditor} from './source-editor.mjs';
import {createWebsiteOperations,websiteFeatures} from './website-operations.mjs';
import {createDomainBindings} from './domain-binding.mjs';
import {createPublications,publicPage,receiptPage,orderFailurePage,publicSitemap,checkedPublicOrigin,cleanPublicLinks} from './publication.mjs';
import {join} from 'node:path';
export async function createPersistentRuntime({directory,verifyIdentity,generate,regenerate,maxJobs=1000,maxConcurrent=2,generationTimeoutMs=60000,publicOrigin,domainAdapters={}}={}){
 if(typeof directory!=='string'||!directory||typeof verifyIdentity!=='function'||typeof generate!=='function'||!Number.isInteger(maxConcurrent)||maxConcurrent<1||maxConcurrent>100)throw TypeError('Invalid runtime configuration');
 if(!Number.isSafeInteger(generationTimeoutMs)||generationTimeoutMs<1||generationTimeoutMs>600000)throw TypeError('Invalid generation timeout');
 const registry=await openJobRegistry({directory:join(directory,'registry'),maxJobs});
 const storage=createArtifactStorage({directory:join(directory,'artifacts'),verifyIdentity});
 const versions=createVersionStore({directory:join(directory,'versions'),verifyIdentity});
 const operations=createWebsiteOperations({directory:join(directory,'operations')});
 const publications=createPublications({directory:join(directory,'publications')});
 const publicationOrigin=checkedPublicOrigin(publicOrigin);
 const domains=createDomainBindings({directory:join(directory,'domains'),...domainAdapters});
 async function owned(token,id){const job=await registry.get(await identity(token),id);if(job.status!=='completed')throw Error('Artifact unavailable');return job;}
 async function operationalContext(token,id){const job=await owned(token,id),history=await versions.list(token,id);const files=history.revision?(await versions.get(token,id,history.revision)).files:importArchive((await storage.read(token,job.artifactId)).archive).files;return {owner:job.owner,sourceRevision:history.revision,features:websiteFeatures(files)}}
 let active=0,pending=0;
 async function identity(token){const i=await verifyIdentity(token);if(!i||typeof i.id!=='string'||!i.id||i.id.length>200)throw Error('Unauthorized');return i.id}
 return Object.freeze({
 async generate(token,input){
 const owner=await identity(token);
 if(!input||typeof input.prompt!=='string'||!input.prompt.trim()||input.prompt.length>12000||typeof input.name!=='string'||!input.name.trim()||input.name.length>120||!['en','sq','fr'].includes(input.language??'en'))throw TypeError('Invalid input');
 if(active>=maxConcurrent||pending>=maxConcurrent)throw Error('Generation capacity exceeded');active++;
 let job,artifact;
 try{job=await registry.create(owner);job=await registry.transition(owner,job.id,job.revision,'running');
 const controller=new AbortController();let timer;
 pending++;
 const work=Promise.resolve().then(()=>generate({prompt:input.prompt,name:input.name,language:input.language??'en'}, {signal:controller.signal})).finally(()=>{pending--});
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('Generation timeout'));controller.abort()},generationTimeoutMs)});
 let result;try{result=await Promise.race([work,deadline])}finally{clearTimeout(timer)}
 if(result?.status!=='draft'||result.publicationAuthorized!==false)throw Error('Draft unavailable');
 artifact=await storage.save(token,result.result.project);
 try{job=await registry.transition(owner,job.id,job.revision,'completed',artifact.id)}catch(e){await storage.remove(token,artifact.id).catch(()=>{});throw e}
 return {job,artifact,publicationAuthorized:false};
 }catch(e){if(job?.status==='running')await registry.transition(owner,job.id,job.revision,'failed');throw e}finally{active--}
 },
 async get(token,id){return registry.get(await identity(token),id)},
 async list(token){return registry.list(await identity(token))},
 async download(token,id){const job=await registry.get(await identity(token),id);if(job.status!=='completed')throw Error('Artifact unavailable');return storage.read(token,job.artifactId)},
 async listVersions(token,id){await owned(token,id);return versions.list(token,id)},
 async getVersion(token,id,revision){await owned(token,id);return versions.get(token,id,revision)},
 async saveVersion(token,id,files,expected){await owned(token,id);return versions.save(token,id,files,expected)},
 async restoreVersion(token,id,revision,expected){await owned(token,id);return versions.restore(token,id,revision,expected)},
 async getOperations(token,id){const context=await operationalContext(token,id);return {...await operations.get(context.owner,id),features:context.features,sourceRevision:context.sourceRevision,publicAccess:false}},
 async mutateOperations(token,id,input){const context=await operationalContext(token,id);if(!input||input.sourceRevision!==context.sourceRevision)throw Error('Revision conflict');const result=await operations.mutate(context.owner,id,input,context.features);return {...result,features:context.features,sourceRevision:context.sourceRevision,publicAccess:false}},
 async getPublication(token,id){const job=await owned(token,id);return publications.status(job.owner,id)},
 async mutatePublication(token,id,input){
  const job=await owned(token,id);
  if(!input||!['publish','unpublish'].includes(input.action)||!(input.expectedRelease===null||typeof input.expectedRelease==='string'))throw TypeError('Invalid publication request');
  if(input.action==='unpublish')return publications.unpublish(job.owner,id,input.expectedRelease);
  if(input.approved!==true||typeof input.includeCatalog!=='boolean'||input.includeOrders!==undefined&&typeof input.includeOrders!=='boolean'||input.indexable!==undefined&&typeof input.indexable!=='boolean'||!Number.isSafeInteger(input.sourceRevision)||!Number.isSafeInteger(input.operationsRevision))throw TypeError('Publication approval required');
  const history=await versions.list(token,id),ops=await operations.get(job.owner,id);
  if(history.revision!==input.sourceRevision||ops.revision!==input.operationsRevision)throw Error('Revision conflict');
  const files=history.revision?(await versions.get(token,id,history.revision)).files:importArchive((await storage.read(token,job.artifactId)).archive).files;
  return publications.publish(job.owner,id,{files,sourceRevision:history.revision,operations:ops,expectedRelease:input.expectedRelease,includeCatalog:input.includeCatalog,includeOrders:input.includeOrders===true,indexable:input.indexable===true});
 },
 async getDomain(token,id){const job=await owned(token,id);return domains.get(job.owner,id)},
 async mutateDomain(token,id,input){const job=await owned(token,id);return domains.mutate(job.owner,id,input)},
 async domainRoute(host,path){return domains.route(host,path)},
 async publicPage(id,path,cleanLinks=false){const binding=await domains.activeForProject(id),release=await publications.get(id),liveCatalog=release.features.orders===true?(await operations.get(release.owner,id)).catalog:[];return publicPage(release,path,binding?'https://'+binding:publicationOrigin,{cleanLinks,canonicalClean:!!binding,liveCatalog})},
 async publicSitemap(id){const binding=await domains.activeForProject(id);return publicSitemap(await publications.get(id),binding?'https://'+binding:publicationOrigin,!!binding)},
 async publicOrderFailure(id,reason,cleanLinks=false){const html=orderFailurePage(await publications.get(id),reason);return cleanLinks?cleanPublicLinks(html,id):html},
 async publicSubmit(id,input,cleanLinks=false){
  let order;const release=await publications.submit(id,input,async d=>{
   if(input.kind==='order'){order=await operations.placeOrder(d.owner,id,{requestId:input.requestId,release:d.release,payload:input.payload,offers:d.catalog});return}
   for(let attempt=0;attempt<5;attempt++){
    const ops=await operations.get(d.owner,id);
    if(input.kind==='booking'&&ops.capacity===null)throw Error('Booking capacity not configured');
    try{await operations.mutate(d.owner,id,{action:input.kind==='contact'?'contact.create':'booking.request',payload:input.payload,expectedRevision:ops.revision,requestId:input.requestId},d.features);return}
    catch(e){if(e.message!=='Revision conflict'||attempt===4)throw e}
   }
  });const receipt=receiptPage(release,input.kind,order);return cleanLinks?cleanPublicLinks(receipt,id):receipt
 },
 async proposeVersion(token,id,input){
 const job=await owned(token,id);
 if(typeof regenerate!=='function')throw Error('Regeneration unavailable');
 if(!input||input.executionAllowed!==false||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw TypeError('Invalid proposal');
 const history=await versions.list(token,id);
 if(history.revision!==input.expectedRevision)throw Error('Revision conflict');
 const authoritative=history.revision?(await versions.get(token,id,history.revision)).files:importArchive((await storage.read(token,job.artifactId)).archive).files;
 const supplied=createSourceEditor(input.files).snapshot().files;
 if(Object.keys(authoritative).length!==Object.keys(supplied).length||Object.keys(authoritative).some(path=>!Object.hasOwn(supplied,path)||supplied[path]!==authoritative[path]))throw Error('Revision conflict');
 if(active>=maxConcurrent||pending>=maxConcurrent)throw Error('Generation capacity exceeded');
 active++;pending++;
 let timer;const work=Promise.resolve().then(()=>regenerate({...input,files:authoritative})).finally(()=>{pending--});
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Generation timeout')),generationTimeoutMs)});
 try{
 const result=await Promise.race([work,deadline]);
 if((await versions.list(token,id)).revision!==input.expectedRevision)throw Error('Revision conflict');
 return result;
 }finally{clearTimeout(timer);active--}
 },
 cleanupTemporary:()=>storage.cleanupTemporary(),
 diagnostics:()=>({active,maxConcurrent,pending})
 });
}


