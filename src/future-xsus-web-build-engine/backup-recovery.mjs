import {createHash,randomUUID} from 'node:crypto';
import {mkdtemp,rm,statfs} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {importArchive} from './archive-import.mjs';
import {createSourceEditor} from './source-editor.mjs';
import {collectionSourceState} from './collection-source.mjs';
import {createArtifactStorage} from './artifacts.mjs';
import {createVersionStore} from './version-store.mjs';
import {createWebsiteOperations} from './website-operations.mjs';
import {createCollectionStore} from './collection-store.mjs';
import {createMediaLibrary} from './media-library.mjs';
import {createPublications,publicPage} from './publication.mjs';
import {createDomainBindings} from './domain-binding.mjs';
import {createManagedSubdomains} from './managed-subdomains.mjs';
import {createProjectAccess} from './project-access.mjs';
import {createBusinessAccess} from './business-security.mjs';
import {BACKUP_LIMITS} from './project-backups.mjs';

const hash=v=>createHash('sha256').update(v).digest('hex');
export function recoverySource(sections,sourceId){
 const archive=Buffer.from(sections.original.data,'base64'),original=importArchive(archive).files;
 const source=sections.history.revision?sections.history.versions.at(-1)?.files:original;
 createSourceEditor(source);
 if(sections.media?.projectId!==sourceId||sections.media.publicAccess!==false||!collectionSourceState(source).ok)throw Error('Backup integrity failure');
 return {archive,original,source};
}
// The real recovery and disposable drill use the same store write/read-back
// operations. No role grants, DNS bindings or public release are imported.
export async function restoreBackupContent({stores,token,owner,id,sections,source}){
 const {storage,versions,operations,collections,media}=stores;
 const {original,archive}=source;
 const manifest=Object.keys(original).sort().map(path=>({path,bytes:Buffer.byteLength(original[path]),sha256:hash(original[path])}));
 const artifact=await storage.save(token,{status:'draft',publicationAuthorized:false,files:original,manifest},{recoveryId:id});
 const saved=await storage.readForOwner(owner,artifact.id);
 if(artifact.sha256!==sections.original.sha256||saved.sha256!==sections.original.sha256||!saved.archive.equals(archive))throw Error('Backup integrity failure');
 await versions.recoverNewProject(owner,id,sections.history);
 await operations.recoverNewProject(owner,id,sections.operations);
 await collections.recoverNewProject(owner,id,sections.collections);
 await media.recoverNewProject(owner,id,sections.media);
 return artifact;
}
export async function assertPrivateRecovery({stores,owner,id}){
 const {publications,domains,subdomains,access,businessAccess}=stores;
 const [publication,custom,managed,projectRoles,businessRoles]=await Promise.all([publications.status(owner,id),domains.get(owner,id),subdomains.get(owner,id),access.read(id,owner),businessAccess.read(id,owner)]);
 if(publication.published||custom.stage!=='unbound'||managed.stage!=='unbound'||projectRoles.members.length||businessRoles.members.length)throw Error('Backup integrity failure');
}
// Only the fixed local filesystem stores are used; no runtime listener, DNS
// lookup, external endpoint, registry allocation, or customer data mutation.
export async function drillBackupRecovery({owner,sourceId,entry,sections,tmpRoot=tmpdir(),diskFreeBytes=async root=>{const s=await statfs(root,{bigint:true});return s.bavail*s.bsize}}){
 const free=await diskFreeBytes(tmpRoot);if(typeof free!=='bigint'||free<0n)throw Error('Disk availability unknown');
 if(free<BigInt(BACKUP_LIMITS.minFreeBytes+entry.rawBytes*2+120000))throw Error('Insufficient disk space');
 const dir=await mkdtemp(join(tmpRoot,'xsus-restore-drill-'));
 try{
  const id=randomUUID(),token='isolated-recovery',verifyIdentity=async t=>t===token?{id:owner}:null,at=name=>join(dir,name);
  const stores={storage:createArtifactStorage({directory:at('artifacts'),verifyIdentity}),versions:createVersionStore({directory:at('versions'),verifyIdentity,maxCacheBytes:0}),operations:createWebsiteOperations({directory:at('operations')}),collections:createCollectionStore({directory:at('collections')}),media:createMediaLibrary({directory:at('media')}),publications:createPublications({directory:at('publications'),maxReadCacheBytes:0}),domains:createDomainBindings({directory:at('domains')}),subdomains:createManagedSubdomains({directory:at('subdomains')}),access:createProjectAccess({directory:at('access')}),businessAccess:createBusinessAccess({directory:at('business-access')})};
  const source=recoverySource(sections,sourceId);
  await restoreBackupContent({stores,token,owner,id,sections,source});
  await assertPrivateRecovery({stores,owner,id});
  // Static release validation remains separate from the ability to restore a
  // draft. No old publication, order access, indexing or external DNS is reused.
  const ops=await stores.operations.get(owner,id),media=await stores.media.get(owner,id);
  const spec={files:source.source,sourceRevision:sections.history.revision,operations:ops,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false,mediaItems:media.items};
  let publication={status:'blocked',pages:0,rendered:0};
  const check=await stores.publications.check(owner,id,spec);
  if(check.ready){
   let published;
   try{
    published=await stores.publications.publish(owner,id,spec);
    const release=await stores.publications.get(id,owner),paths=Object.keys(release.pages).sort();
    let rendered=0;
    for(const path of paths){
     const html=publicPage(release,path,'https://recovery.example.invalid');
     if(typeof html!=='string'||!html.includes('</html>')||!html.includes('noindex'))throw Error('Publication verification failed');
     rendered++;
    }
    publication={status:'passed',pages:paths.length,rendered};
   }catch{
    // A render failure does not invalidate the restored private draft.
    publication={status:'blocked',pages:0,rendered:0};
   }finally{if(published)await stores.publications.unpublish(owner,id,published.release)}
  }
  await assertPrivateRecovery({stores,owner,id});
  return {version:1,projectId:sourceId,backupId:entry.id,sha256:entry.sha256,mode:'isolated-recovery',status:'passed',sourceRevision:sections.history.revision,restored:{versions:entry.summary.versions,files:entry.summary.files,records:entry.summary.records,mediaItems:entry.summary.mediaItems},publication,productionDataChanged:false,externalRequests:false,publicationAuthorized:false};
 }catch(error){
  if(error instanceof TypeError||/^(?:Integrity failure|Invalid |Unsupported |Backup integrity failure|Revision conflict)/.test(error?.message??''))throw Error('Backup integrity failure');
  throw error;
 }finally{await rm(dir,{recursive:true,force:true})}
}
