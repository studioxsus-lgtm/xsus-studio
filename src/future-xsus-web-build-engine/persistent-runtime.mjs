import {parseProfessionalMenuEdit,prepareProfessionalMenuEdit,menuEditKinds} from './professional-menu-edit.mjs';
import {parseSmartButtonEdit,prepareSmartButtonEdit,smartButtonKinds} from './smart-button-edit.mjs';
import {parseBookingActivation,prepareBookingActivation} from './booking-activation.mjs';
import {lowerComplexManagement} from './complex-management-intent.mjs';
import {parseScopedAnimation,verifyScopedAnimation,scopedAnimationQuestion} from './scoped-animation.mjs';
import {parseScopedMedia,verifyScopedMedia,scopedMediaQuestion} from './scoped-media.mjs';
import {verifySignatureLayout} from './signature-layout.mjs';
import {isApplicationEditRequest,prepareApplicationEdit} from './application-edit.mjs';
import {parseWorkbench,verifyWorkbench,workbenchQuestion} from './adaptive-workbench.mjs';
import {parseGeneratedDashboards,compileGeneratedDashboards,generatedDashboardAnalysis,dashboardSnapshot,dashboardClarification} from './generated-dashboards.mjs';
import {parseGeneratedApis,compileGeneratedApis,generatedApiAnalysis,apiPage,apiClarification} from './generated-apis.mjs';
import {parseOutcomeJourneys,compileOutcomeArchitecture,outcomeClarification} from './outcome-architecture.mjs';
import {verifyNamedArchitecture} from './named-architecture.mjs';
import {parseEditorialMosaic,verifyEditorialMosaic,editorialMosaicQuestion} from './editorial-mosaic.mjs';
import {parseComponents,isRichComponentBlockRequest,prepareComponentAddition} from './component-synthesis.mjs';
import {parseScenarioStories,preflightScenarioStories,scenarioAnalysis,scenarioQuestion,scenarioFeatureBindings,scenarioArchitectureQuestion,bindScenarioArchitecture,applyScopedScenarioRequirements} from './scenario-intelligence.mjs';
import {parseVisualRhythm,verifyVisualRhythm} from './creative-rhythm.mjs';
import {analyzeDeepPromptOutline,verifyDeepPromptOutline,outlineClarification} from './deep-prompt-outline.mjs';
import {parseCreativeCanvasPreference,verifyCreativeCanvas} from './creative-canvas.mjs';
import {parseDynamicArchitecture,preflightDynamicArchitecture,verifyDynamicArchitecture} from './dynamic-architecture.mjs';
import {createSmartPublicationRegistry,smartScope} from './smart-publication.mjs';
import {orchestrateDevelopment} from './development-orchestrator.mjs';
import {describeRepairCycle,unresolvedTransferQuestion} from './self-repair-cycle.mjs';
import {diagnoseSavedRevision} from './source-error-intelligence.mjs';
import {parseProgramMemoryRequest,prepareProgramMemoryRestore} from './program-memory-restore.mjs';
import {createBusinessEditor} from './business-editor.mjs';
import {createBusinessAccess,eligibleBusinessScopes,activeMember,authorizeBusinessMutation,businessPortalView} from './business-security.mjs';
import {administrationDashboard} from './administration-dashboard.mjs';
import {parseBusinessGoals,applyBusinessGoals,validateBusinessGoals} from './business-intelligence.mjs';
import {parseBusinessIntent} from './business-intent.mjs';
import {projectOriginalAlternatives,recomposeOriginalVisualDraft} from './original-visual-composition.mjs';
import {parseDesignMemoryRequest,prepareHistoricalDesign} from './design-memory.mjs';
import {actualVisualIdentity} from './design-diversity.mjs';
import {visualProfile} from './similarity-metric.mjs';
import {prepareProgramEdit,isProgramEditRequest,programEditKinds} from './program-edits.mjs';
import {ownerCollectionReports,singleCollectionReport} from './collection-reports.mjs';
import {collectionSourceState,collectionReceipt,collectionId} from './collection-source.mjs';
import {createProjectAccess,eligibleCollections,validateGrant} from './project-access.mjs';
import {runCollectionQA} from './collection-qa.mjs';
import {needsCollectionRetest,verifyCollectionRepair,diagnoseCollectionRepair} from './collection-repair-qa.mjs';
import {createCollectionStore} from './collection-store.mjs';
import {isVisualRepairRequest,prepareVisualRepair} from './visual-repair.mjs';
import {isCreativeRedesignRequest,prepareCreativeRedesign} from './creative-redesign.mjs';
import {isCoordinatedEditRequest,prepareCoordinatedEdit} from './coordinated-edit.mjs';
import {isCalculatorCreationRequest,prepareCalculatorAddition} from './calculation-creation.mjs';
import {creationKind} from './natural-creation.mjs';
import {parseGenerationDeclarations} from './natural-program-intent.mjs';
import {isRepairRequest,prepareRepairProposal,assertRepairCalculationsPreserved,assertRepairComponentsPreserved} from './automatic-repair.mjs';
import {functionalComponentKinds} from './functional-component-edits.mjs';
import {isCombinedComponentEdit,prepareComponentEdit,isFunctionalComponentEditRequest} from './combined-component-edits.mjs';
import {componentKinds,assertComponentsPreserved} from './component-synthesis.mjs';
import {calculationEditKinds,assertCalculatorsPreserved} from './calculation-edits.mjs';
import {editWebsiteContextually,isCalculationRuleRequest} from './contextual-edit.mjs';
import {filterEditKinds,isAdvancedFilterEditRequest} from './filter-edits.mjs';
import {assertFiltersPreserved,filterPaginationStyleState} from './filter-synthesis.mjs';
import {parseHistoricalEdit,prepareHistoricalEdit} from './historical-context-edit.mjs';
import {compareSourceDependencies} from './source-dependencies.mjs';
import {compareFunctionalImpact} from './functional-impact.mjs';
import {createProposalReceipts,requirementSummary,memoryView,sourceDigest} from './project-memory.mjs';
import {validateAssistantFocus} from './assistant-edits.mjs';
import {analyzeWebsiteIntent,clarificationError,clarificationQuestions} from './requirements-intent.mjs';
import {communityCapabilities,emptyCommunity} from './community-content.mjs';
import {openJobRegistry} from './job-registry.mjs';
import {createArtifactStorage} from './artifacts.mjs';
import {createVersionStore} from './version-store.mjs';
import {createProjectBackups,BACKUP_LIMITS} from './project-backups.mjs';
import {recoverySource,restoreBackupContent,assertPrivateRecovery,drillBackupRecovery} from './backup-recovery.mjs';
import {createWebsiteMonitoring,monitorView,monitoredPaths,platformHead,domainHead} from './website-monitoring.mjs';
import {auditIntelligentSeo,applyIntelligentSeo} from './intelligent-seo.mjs';
import {createHash} from 'node:crypto';
import {createMediaLibrary} from './media-library.mjs';
import {createWebsiteTraffic,summarizeWebsiteTraffic} from './website-traffic.mjs';
import {createWebsiteInsights,summarizeWebsiteInsights} from './website-insights.mjs';
import {importArchive} from './archive-import.mjs';
import {createSourceEditor} from './source-editor.mjs';
import {createWebsiteOperations,websiteFeatures,pageWebsiteFeature} from './website-operations.mjs';
import {domainPublication,checkDomainReleaseRequest,verifyDomainRelease} from './domain-release.mjs';
import {auditWebsiteSecurity,checkSecurityAuditRequest,pageSecurityChecks} from './security-audit.mjs';
import {createDomainBindings} from './domain-binding.mjs';
import {createManagedSubdomains,managedHost} from './managed-subdomains.mjs';
import {parseFlexibleBrief,compileFlexibleBrief} from './flexible-brief.mjs';
import {declaredProjectName} from './structured-brief.mjs';
import {inferFirstDraftPlan} from './first-draft-plan.mjs';
import {normalizeProjectIdentity} from './project-identity.mjs';
import {defaultBookingSchedule} from './business-time.mjs';
import {proposalQualityPlan,proposalQualityPreview,createPublications,publicPage,receiptPage,orderFailurePage,bookingFailurePage,publicSitemap,checkedPublicOrigin,cleanPublicLinks} from './publication.mjs';
import {productDetailEntry,publicProductDetailPage} from './product-detail.mjs';
import {join} from 'node:path';
import {statfs} from 'node:fs/promises';
import {createGenerationScheduler} from './generation-scheduler.mjs';
export async function createPersistentRuntime({directory,verifyIdentity,generate,regenerate,maxJobs=1000,maxConcurrent=2,generationTimeoutMs=60000,generationScheduler,publicOrigin,domainAdapters={},subdomainAdapters={},securityAdapters={},backupAdapters={},monitorAdapters={},qaEnabled=true,diskFreeBytes=async directory=>{const s=await statfs(directory,{bigint:true});return s.bavail*s.bsize}}={}){
 if(typeof directory!=='string'||!directory||typeof verifyIdentity!=='function'||typeof generate!=='function'||!Number.isInteger(maxConcurrent)||maxConcurrent<1||maxConcurrent>100)throw TypeError('Invalid runtime configuration');
 if(typeof diskFreeBytes!=='function')throw TypeError('Invalid disk check');
 if(!Number.isSafeInteger(generationTimeoutMs)||generationTimeoutMs<1||generationTimeoutMs>600000)throw TypeError('Invalid generation timeout');
 const registry=await openJobRegistry({directory:join(directory,'registry'),maxJobs,recoverQueued:true});
 const storage=createArtifactStorage({directory:join(directory,'artifacts'),verifyIdentity});
 const versions=createVersionStore({directory:join(directory,'versions'),verifyIdentity});
 const proposals=createProposalReceipts(),businessEditor=createBusinessEditor(),smartPublications=createSmartPublicationRegistry();
 const view=(id,v)=>memoryView({id,revision:v.revision,files:v.files,context:v.context??null,origin:v.origin??null});
 // Compare the exact saved source with compact profiles from the same owner.
 // Incremental indexing bounds IO for pre-V7.14 projects; report coverage honestly.
 async function visualView(token,job,v,{indexLegacy=false,remember=false}={}){
  const memory=view(job.id,v),decisionMemory=await versions.decisionMemory(token,job.id,v.revision);if(decisionMemory)memory.decisionMemory=decisionMemory;const profile=visualProfile(v.files);if(!profile)return memory;
  try{
   const entries=remember?[{id:job.id,revision:v.revision,profile}]:[];
   if(indexLegacy)for(const id of await registry.legacyVisualProjects(job.owner,job.id)){
    try{const source=await versions.currentForOwner(job.owner,id),p=visualProfile(source.files);if(p)entries.push({id,revision:source.revision,profile:p})}catch{}
   }
   if(entries.length)await registry.rememberVisualProfiles(job.owner,entries);
   const report=await registry.compareVisual(job.owner,job.id,profile);
   if(report)memory.analysis.visualSimilarity=report;
  }catch{} // A failed optional visual index cannot prevent owner source recovery.
  return memory
 }
 async function versionView(token,job,revision){const v=await versions.get(token,job.id,revision),{context,origin,...entry}=v;return {...entry,memory:await visualView(token,job,v,{indexLegacy:true})}}

 const businessAccess=createBusinessAccess({directory:join(directory,'business-access')});
 const access=createProjectAccess({directory:join(directory,'access')});
 const collections=createCollectionStore({directory:join(directory,'collections')});
 const operations=createWebsiteOperations({directory:join(directory,'operations')});
 const media=createMediaLibrary({directory:join(directory,'media')});
 const traffic=createWebsiteTraffic({directory:join(directory,'traffic')});
 const insights=createWebsiteInsights({directory:join(directory,'insights'),diskFreeBytes:()=>diskFreeBytes(directory)});
 const publications=createPublications({directory:join(directory,'publications')});
 const publicationOrigin=checkedPublicOrigin(publicOrigin);
 const monitorClock=monitorAdapters.clock??Date.now,monitorPlatform=monitorAdapters.platform??platformHead,monitorDomain=monitorAdapters.domain??domainHead;
 const monitors=createWebsiteMonitoring({directory:join(directory,'monitoring'),clock:monitorClock,diskFreeBytes:()=>diskFreeBytes(directory)});let monitorBusy=false;
 const backups=createProjectBackups({directory:join(directory,'backups'),diskFreeBytes:()=>diskFreeBytes(directory),...backupAdapters});let backupBusy=false;
 const domains=createDomainBindings({directory:join(directory,'domains'),...domainAdapters});
 const subdomains=createManagedSubdomains({directory:join(directory,'managed-subdomains'),...subdomainAdapters});
 async function domainScope(owner,id){const [custom,managed]=await Promise.all([domains.get(owner,id),subdomains.get(owner,id)]);return {...custom,managed}}
 async function primaryWebsiteDomain(id,owner){return await domains.activeForProject(id,owner)??await subdomains.activeForProject(id,owner)}

 async function owned(token,id){const job=await registry.get(await identity(token),id);if(job.status==='trashed')throw Error('Not found');if(job.status!=='completed')throw Error('Artifact unavailable');return job;}
 // Serialize changes to the same project so publication/domain activation and trash cannot race.
 const projectChains=new Map();
 function serialProject(id,fn){
  const task=(projectChains.get(id)??Promise.resolve()).then(fn),tail=task.catch(()=>{});
  projectChains.set(id,tail);void tail.finally(()=>{if(projectChains.get(id)===tail)projectChains.delete(id)});return task
 }
 async function publicActive(id){const owner=await registry.completedOwner(id);if(!owner)throw Error('Not found');return owner}
 // Custom host routing precedes reading the request body. Revalidate under the
 // project transaction and binding store lease, rather than trusting that
 // earlier lookup after a disconnect, ownership change or expired lease.
 function withPublicBinding(owner,id,cleanLinks,binding,work){
  if(!cleanLinks){if(binding!==undefined)throw Error('Not found');return work()}
  if(!binding||typeof binding.host!=='string'||typeof binding.stamp!=='string'||! /^[a-f0-9]{64}$/.test(binding.stamp))throw Error('Not found');
  return (managedHost(binding.host)?subdomains:domains).withActiveBinding(owner,id,binding.host,binding.stamp,work)
 }
 async function backupJob(owner,id){const job=await registry.get(owner,id);if(!['completed','trashed'].includes(job.status))throw Error('Not found');return job}
 async function captureBackup(owner,id,expectedSourceRevision,expectedRevision,kind){
  if(backupBusy)throw Error('Backup busy');backupBusy=true;
  try{
   const job=await backupJob(owner,id);if(job.status!=='completed')throw Error('Project unavailable');
   const history=await versions.snapshotForOwner(owner,id);if(kind==='manual'&&history.revision!==expectedSourceRevision)throw Error('Revision conflict');
   const [original,operationState,collectionState,mediaState,projectRoles,businessRoles,publicationState,custom,managed]=await Promise.all([storage.readForOwner(owner,job.artifactId),operations.snapshotForOwner(owner,id),collections.snapshotForOwner(owner,id),media.get(owner,id),access.read(id,owner),businessAccess.read(id,owner),publications.snapshotForOwner(owner,id),domains.get(owner,id),subdomains.get(owner,id)]);
   const originalFiles=importArchive(original.archive).files,files=history.revision?history.versions.at(-1)?.files:originalFiles;if(!files)throw Error('Invalid backup snapshot');
   const records=['contacts','reservations','catalog','orders'].reduce((n,k)=>n+operationState[k].length,0)+collectionState.collections.reduce((n,c)=>n+c.records.length,0);
   const domainSummary=d=>({stage:d.stage,domain:d.domain,revision:d.revision}); // Do not export DNS challenge values or route proof tokens.
   const sections={project:{...job},original:{data:original.archive.toString('base64'),sha256:original.sha256,bytes:original.bytes,fileCount:Object.keys(originalFiles).length},history,operations:operationState,collections:collectionState,media:mediaState,roles:{project:projectRoles,business:businessRoles},publication:publicationState,domainBindings:{custom:domainSummary(custom),managed:domainSummary(managed)}};
   const summary={sourceRevision:history.revision,projectRevision:job.revision,operationsRevision:operationState.revision,collectionRevision:collectionState.revision,mediaRevision:mediaState.revision,versions:history.versions.length,files:Object.keys(files).length,records,mediaItems:mediaState.items.length,published:publicationState?.published===true};
   return await backups.create(owner,id,{expectedRevision,kind,sections,summary})
  }finally{backupBusy=false}
 }

 // Never overwrite active operational data or regrant membership, DNS or public access.
 // The new registry identity is the commit boundary; no partially recovered project is openable.
 async function cleanRecovery(owner,id){
  const results=await Promise.allSettled([versions.discardRecovery(owner,id),operations.discardRecovery(owner,id),collections.discardRecovery(owner,id),media.discardRecovery(id),storage.discardRecovery(owner,id)]);
  if(results.every(r=>r.status==='fulfilled'))await registry.markRecoveryCleaned(owner,id);else throw Error('Recovery cleanup incomplete')
 }
 // A process death may leave private staging files. They use the reserved UUID,
 // so only interrupted recovery allocations can be removed on restart.

 // Interrupted generation staging is private and identified in the registry.
 // Cleanup is idempotent and only after the terminal state is durable.
 const startupRecovery={...registry.startupRecovery(),generationCleaned:0,backupCleaned:0,locks:0,temps:0,failures:0};
 for(const abandoned of await registry.abandonedRecoveries()){try{await cleanRecovery(abandoned.owner,abandoned.id);startupRecovery.backupCleaned++}catch{startupRecovery.failures++}}
 async function cleanGeneration(owner,id){
  await versions.discardRecovery(owner,id);await storage.discardRecovery(owner,id);
  await registry.markGenerationCleaned(owner,id);
 }
 for(const job of await registry.abandonedGenerations()){
  try{await cleanGeneration(job.owner,job.id);startupRecovery.generationCleaned++}catch{startupRecovery.failures++}
 }
 for(const job of await registry.committedProjects()){
  try{const counts=await versions.reconcileInterruptedWrite(job.owner,job.id);startupRecovery.locks+=counts.locks;startupRecovery.temps+=counts.temps}catch{startupRecovery.failures++}
 }
 let recoveryBusy=false;
 async function recoverBackup(token,owner,id,input){
  if(recoveryBusy)throw Error('Backup busy');recoveryBusy=true;let job,artifact;
  try{
   const {entry,sections:s}=await backups.recoverySnapshot(owner,id,input.expectedRevision,input.backupId,input.sha256);
   const source=recoverySource(s,id);
   const available=await diskFreeBytes(directory);
   if(typeof available!=='bigint'||available<0n)throw Error('Disk availability unknown');
   if(available<BigInt(BACKUP_LIMITS.minFreeBytes+entry.rawBytes*2+120000))throw Error('Insufficient disk space');
   const language=s.project.language??'en',suffix={en:' (Recovered)',sq:' (Rikthyer)',fr:' (Restauré)'}[language]??' (Recovered)';
   const details={name:(s.project.name||'Website').slice(0,120-suffix.length)+suffix,language};
   const reservation=await registry.reserveRecovery(owner,details,id,entry.id);
   if(reservation.replayed)return {version:1,project:reservation.job,backupId:entry.id,sourceProjectId:id,summary:entry.summary,replayed:true,publicationAuthorized:false};
   job=reservation.job;
   artifact=await restoreBackupContent({stores:{storage,versions,operations,collections,media},token,owner,id:job.id,sections:s,source});
   // Deliberately absent: old membership, publication payload, domain proofs, traffic and schedules.
   await assertPrivateRecovery({stores:{publications,domains,subdomains,access,businessAccess},owner,id:job.id});
   job=await registry.transition(owner,job.id,job.revision,'completed',artifact.id,actualVisualIdentity(source.source),visualProfile(source.source));
   return {version:1,project:job,backupId:entry.id,sourceProjectId:id,summary:entry.summary,replayed:false,publicationAuthorized:false}
  }catch(error){
   if(job?.status==='running'){
    // Do not clean up if registry persistence actually succeeded despite an I/O response failure.
    const observed=await registry.get(owner,job.id).catch(()=>null);
    if(observed?.status==='running'){
     const failed=await registry.transition(owner,job.id,observed.revision,'failed').catch(()=>null);
     if(failed)await cleanRecovery(owner,job.id).catch(()=>{})
    }
   }
   throw error
  }finally{recoveryBusy=false}
 }
 async function probeWebsite(owner,id,expected,release,mode){
  if(monitorBusy)throw Error('Monitoring busy');monitorBusy=true;
  try{
   const job=await registry.get(owner,id),pub=await publications.status(owner,id);
   if(job.status!=='completed'||!pub.published){if(mode==='automatic'){await monitors.pause(owner,id);return null}throw Error('Monitoring requires publication')}
   if(pub.release!==release)throw Error('Revision conflict');
   const state=await monitors.prepare(owner,id,expected,release,mode),count=state.samples.filter(s=>s.release===release).length;
   const paths=monitoredPaths(domainPublication(pub,id).paths,count),domain=await primaryWebsiteDomain(id);
   // HEAD only: no visitor counters, submissions, credentials or arbitrary URL input.
   const checks=await Promise.all([...paths.map(path=>monitorPlatform({origin:publicationOrigin,projectId:id,release,path})),...(domain?[monitorDomain({domain,release})]:[])]);
   const current=await publications.status(owner,id);if(!current.published||current.release!==release)throw Error('Revision conflict');
   const recorded=await monitors.record(owner,id,expected,{release,at:monitorClock(),mode,checks});return monitorView(recorded,current,monitorClock())
  }finally{monitorBusy=false}
 }
 async function operationalContext(token,id){const job=await owned(token,id),history=await versions.list(token,id);const files=history.revision?(await versions.get(token,id,history.revision)).files:importArchive((await storage.read(token,job.artifactId)).archive).files;return {owner:job.owner,sourceRevision:history.revision,features:websiteFeatures(files),communityFeatures:communityCapabilities(files)}}
 async function collectionContext(token,id){const job=await owned(token,id),history=await versions.list(token,id),saved=history.revision?await versions.get(token,id,history.revision):null,files=saved?saved.files:importArchive((await storage.read(token,job.artifactId)).archive).files,state=collectionSourceState(files),apis=saved?.origin?.generatedApis?generatedApiAnalysis(files,saved.origin.generatedApis):[],dashboards=saved?.origin?.generatedDashboards?generatedDashboardAnalysis(files,saved.origin.generatedDashboards,saved.origin.generatedApis??[]):[];return {owner:job.owner,sourceRevision:history.revision,valid:state.ok,schemas:state.records.map(({id,schema,path})=>({id,schema,path})),apis,dashboards}}
 // Access grants apply to exact saved source revision and exact schema fingerprints.
 // No owner credentials are reused or returned; only these approved data APIs are available.
 async function accessView(token,id,input,mutating=false){
  const c=await collectionContext(token,id);
  const state=mutating?await access.mutate(id,c.owner,c.sourceRevision,c.schemas,input):await access.read(id,c.owner);
  return {version:1,role:'administrator',revision:state.revision,sourceRevision:c.sourceRevision,members:state.members,collections:c.schemas.filter(x=>x.schema.access==='private').map(x=>({id:x.id,title:x.schema.title,employee:true,client:eligibleCollections([x],'client').length===1,dependencies:x.schema.fields.filter(f=>f.type==='reference').map(f=>f.target)}))};
 }
 async function memberContext(token,id,verifiedAccount){
  const accountId=verifiedAccount??await identity(token),state=await access.read(id);
  const member=state?.members.find(m=>m.accountId===accountId);if(!member)throw Error('Not found');
  const job=await registry.get(state.owner,id);if(job.status!=='completed')throw Error('Not found');
  const saved=await versions.currentForOwner(state.owner,id);if(saved.revision!==member.sourceRevision)throw Error('Not found');
  const schemas=collectionSourceState(saved.files).records.map(({id,schema,path})=>({id,schema,path}));
  try{validateGrant(schemas,member.role,member.collectionIds)}catch{throw Error('Not found')}
  return {owner:state.owner,sourceRevision:saved.revision,accessRevision:state.revision,member,schemas};
 }
 function portalView(c,data){
  const visible=data.collections.filter(x=>x.active&&c.member.collectionIds.includes(x.id)).map(x=>({...x,...(x.schema.reports?{schema:Object.fromEntries(Object.entries(x.schema).filter(([k])=>k!=='reports'))}:{}),records:x.records.filter(r=>c.member.role==='employee'||r.actor===c.member.accountId&&r.actorRole==='client').map(({actor,actorRole,...r})=>r)}));
  return {version:1,role:c.member.role,revision:data.revision,sourceRevision:c.sourceRevision,accessRevision:c.accessRevision,collections:visible};
 }
 async function businessAccessView(token,id,input,mutating=false){
  const c=await operationalContext(token,id),records=await operations.get(c.owner,id),state=mutating?await businessAccess.mutate(id,c.owner,c.sourceRevision,c.features,input):await businessAccess.read(id,c.owner);
  const today=new Date().toISOString().slice(0,10),eligible=eligibleBusinessScopes(c.features);
  return {version:1,projectId:id,role:'administrator',publicAccess:false,sourceRevision:c.sourceRevision,revision:state.revision,today,eligible,members:state.members.map(m=>({...m,active:m.sourceRevision===c.sourceRevision&&m.expiresOn>today&&m.scopes.every(k=>eligible.includes(k))})),audit:state.audit,omitted:state.omitted,staffAudit:records.staffAudit??{version:1,entries:[],omitted:0}};
 }
 async function businessMemberContext(token,id,verifiedAccount){
  const accountId=verifiedAccount??await identity(token),state=await businessAccess.read(id);if(!state?.members.some(m=>m.accountId===accountId))throw Error('Not found');
  const job=await registry.get(state.owner,id);if(job.status!=='completed')throw Error('Not found');
  const saved=await versions.currentForOwner(state.owner,id),features=websiteFeatures(saved.files),member=activeMember(state,accountId,saved.revision,features);
  return {owner:state.owner,sourceRevision:saved.revision,accessRevision:state.revision,member,features};
 }
 const scheduler=generationScheduler??createGenerationScheduler({maxActive:maxConcurrent});
 let active=0,pending=0,qaActive=false;
 async function publicationBackendQA(files,id,revision){
  const source=collectionSourceState(files);
  if(source.ok&&!source.total)return {version:1,projectId:id,sourceRevision:revision,mode:'isolated-saved-source',productionDataChanged:false,externalRequests:false,collections:0,status:'not_applicable',counts:{passed:0,failed:0,inconclusive:0,notApplicable:1},tests:[{code:'source-contract',status:'not_applicable',reason:'not_applicable'}]};
  return withCollectionQA(()=>runCollectionQA({files,projectId:id,sourceRevision:revision,createRuntime:createPersistentRuntime}))
 }
 async function withCollectionQA(work){
  if(!qaEnabled)throw Error('Collection testing unavailable');
  if(qaActive)throw Error('Collection testing busy');qaActive=true;
  try{return await work()}finally{qaActive=false}
 }
 async function identity(token){const i=await verifyIdentity(token);if(!i||typeof i.id!=='string'||!i.id||i.id.length>200)throw Error('Unauthorized');return i.id}
 return Object.freeze({
 // HTTP boundary preflight: authenticate before parsing payloads, allocating heavy
 // resources or entering a project transaction. Runtime methods still enforce
 // their own authorization (including exact revision and delegated scopes).
 async authorizeRequest(token,id,scope='owner',onIdentity){
  if(!['owner','portal','business-portal'].includes(scope))throw TypeError('Invalid authorization scope');
  const actor=await identity(token);onIdentity?.(actor);
  if(scope==='portal'){await memberContext(token,id,actor);return actor}
  if(scope==='business-portal'){await businessMemberContext(token,id,actor);return actor}
  if(id!==null&&id!==undefined)await registry.get(actor,id);return actor;
 },
 async generate(token,input,{signal}={}){
 const owner=await identity(token);
 if(!input||typeof input.prompt!=='string'||!input.prompt.trim()||input.prompt.length>12000||typeof input.name!=='string'||!input.name.trim()||input.name.length>120||!['en','sq','fr'].includes(input.language??'en'))throw TypeError('Invalid input');
 const language=input.language??'en',management=lowerComplexManagement(input.prompt,language);if(management.questions)throw clarificationError(management.questions);const scopedAnimation=parseScopedAnimation(management.prompt,language);if(scopedAnimation.questions)throw clarificationError(scopedAnimation.questions);const scopedMedia=parseScopedMedia(scopedAnimation.prompt,language);if(scopedMedia.questions)throw clarificationError(scopedMedia.questions);const dashboardSpec=parseGeneratedDashboards(scopedMedia.prompt,language);if(dashboardSpec.questions)throw clarificationError(dashboardSpec.questions);const apiSpec=parseGeneratedApis(dashboardSpec.prompt,language);if(apiSpec.questions)throw clarificationError(apiSpec.questions);const outcomes=parseOutcomeJourneys(apiSpec.prompt,language);if(outcomes.questions)throw clarificationError(outcomes.questions);const scenarios=parseScenarioStories(outcomes.prompt,language);if(scenarios.questions)throw clarificationError(scenarios.questions);const workbenchPreference=parseWorkbench(scenarios.prompt,language);if(workbenchPreference.questions)throw clarificationError(workbenchPreference.questions);const mosaicPreference=parseEditorialMosaic(workbenchPreference.prompt,language);if(mosaicPreference.questions)throw clarificationError(mosaicPreference.questions);const rhythmPreference=parseVisualRhythm(mosaicPreference.prompt,language);if(rhythmPreference.questions)throw clarificationError(rhythmPreference.questions);const bindings=scenarioFeatureBindings(scenarios.stories),scoped=Object.keys(bindings).length>0;const outline=analyzeDeepPromptOutline(rhythmPreference.prompt,language,bindings,scenarios.stories);if(outline.questions)throw clarificationError(outline.questions);const canvasPreference=parseCreativeCanvasPreference(outline.prompt,language);if(canvasPreference.questions)throw clarificationError(canvasPreference.questions);
 const architecture=parseDynamicArchitecture(canvasPreference.prompt,language);if(architecture.questions)throw clarificationError(architecture.questions);
 const businessGoals=parseBusinessGoals(architecture.prompt,language);if(businessGoals.questions)throw clarificationError(businessGoals.questions);
 const declarations=parseGenerationDeclarations(businessGoals.basePrompt,language);if(declarations.questions)throw clarificationError(declarations.questions);
 const apis=compileGeneratedApis(apiSpec.defs,outline.logic?.collections??declarations.collections.plans,language);if(apis.questions)throw clarificationError(apis.questions);
 const dashboards=compileGeneratedDashboards(dashboardSpec.defs,outline.logic?.collections??declarations.collections.plans,apis,language);if(dashboards.questions)throw clarificationError(dashboards.questions);
 const scenarioConflict=scenarios.stories.length?preflightScenarioStories(scenarios.stories,{programs:outline.logic?.programs??declarations.programs.plans,components:outline.componentPlans??parseComponents(businessGoals.basePrompt,language).plans??[],collections:outline.logic?.collections??declarations.collections.plans},language):null;if(scenarioConflict)throw clarificationError(scenarioConflict.questions);
 const requirementPrompt=declarations.hasNatural?declarations.basePrompt:businessGoals.basePrompt;
 const flow=businessGoals.goals.length||outcomes.flows.length?parseBusinessIntent(requirementPrompt,language):null;
 if(flow?.questions)throw clarificationError(flow.questions);
 const requirements=applyScopedScenarioRequirements(applyBusinessGoals(analyzeWebsiteIntent(requirementPrompt,language),businessGoals.goals,language,{orderedActions:flow?.steps?.map(s=>s.action)??[]}),scenarios.stories,language);if(requirements.questions.length)throw clarificationError(requirements.questions);
 const architectureConflict=preflightDynamicArchitecture(architecture,requirements.pageList,language);if(architectureConflict)throw clarificationError(architectureConflict.questions);
 let scopedStories=scenarios.stories,outcomePlan=null;
 if(scoped||outcomes.flows.length){
  try{
   const flex=parseFlexibleBrief(requirementPrompt,language);
   if(!flex||flex.mode!=='pages')throw Error('Missing declared pages');
   const model=outline.active?outline.model:compileFlexibleBrief({...flex,required:requirements.required,excluded:[...new Set([...requirements.disabled,...requirements.excluded])],featureBindings:bindings},'XSUS architecture preflight');
   if(outcomes.flows.length){
    if(outline.namedArchitecture||architecture.routes.length||flow?.steps?.length)throw clarificationError(outcomeClarification(language).questions);
    outcomePlan=compileOutcomeArchitecture(outcomes.flows,scenarios.stories,model.pages,language);
    if(outcomePlan?.questions)throw clarificationError(outcomePlan.questions);
   }
   const bound=bindScenarioArchitecture(scenarios.stories,model.pages,language);if(bound.questions)throw Error('Invalid destination');scopedStories=bound.stories;
  }catch{throw clarificationError((outcomes.flows.length?outcomeClarification(language):scenarioArchitectureQuestion(language)).questions)}
 }
 const projectName=declaredProjectName(requirementPrompt)||input.name;
 // Register the same inferred identity that the first generation renders. Keep
 // the original generation input so an unnamed gym can still be recognized.
 const storedProjectName=inferFirstDraftPlan(input.prompt,language,{fallbackName:projectName})?.name??normalizeProjectIdentity(projectName,requirementPrompt,language);
 const releaseGeneration=await scheduler.acquire(owner,{signal});active++;
 let job,artifact,underlying;
 try{
 // Protect the persistent disk; no pruning of owners' artifacts or histories.
 const available=await diskFreeBytes(directory);
 if(typeof available!=='bigint'||available<0n)throw Error('Disk availability unknown');
 if(available<64n*1024n*1024n)throw Error('Insufficient disk space');
 job=await registry.create(owner,{name:storedProjectName,language:input.language??'en'},{stagedGeneration:true});job=await registry.transition(owner,job.id,job.revision,'running');
 const controller=new AbortController();let timer;
 pending++;
 const work=underlying=Promise.resolve().then(()=>generate({prompt:input.prompt,name:projectName,language:input.language??'en',colorSeed:job.id,typographySeed:job.id,imageSeed:job.id,componentSeed:job.id,animationSeed:job.id,depthSeed:job.id,brandSeed:job.id,selectVisualVariant:(family,base)=>registry.selectVisual(owner,job.id,family,base)}, {signal:controller.signal})).finally(()=>{pending--});
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('Generation timeout'));controller.abort()},generationTimeoutMs)});
 let result;try{result=await Promise.race([work,deadline])}finally{clearTimeout(timer)}
 const questions=clarificationQuestions(result);if(questions)throw clarificationError(questions);
 if(result?.status!=='draft'||result.publicationAuthorized!==false)throw Error('Draft unavailable');
 // Before any artifact is stored, compare the actual draft and optionally
 // recompose existing trusted source. At most three local candidates; no
 // additional Future/Hyper calls, no user data or previously saved edits.
 if(workbenchPreference.mode!=='adaptive'&&mosaicPreference.mode!=='adaptive'&&rhythmPreference.mode!=='adaptive'&&result.visualIntelligence?.originalVisualComposition?.applied&&!result.visualIntelligence?.creativeConcept?.applied){
  const original=result.result.project,visual=actualVisualIdentity(original.files),baseline=visualProfile(original.files);
  if(visual&&baseline){
   const alternatives=projectOriginalAlternatives(visual,baseline),choices=await registry.suggestVisualRefinements(owner,job.id,baseline,alternatives);
   for(const axes of choices){
    const candidate=recomposeOriginalVisualDraft(original,visual.axes,axes);if(!candidate)continue;
    const profile=visualProfile(candidate.files),id=actualVisualIdentity(candidate.files);
    if(!profile||JSON.stringify(id?.axes)!==JSON.stringify(axes))continue;
    if(await registry.confirmVisualRefinement(owner,job.id,visual.axes,baseline,axes,profile)){result.result.project=candidate;break}
   }
  }
 }
 if(scopedAnimation.requests.length&&!verifyScopedAnimation(result.result.project.files,scopedAnimation,result.result.plan?.pages,result.visualIntelligence?.scopedAnimation))throw clarificationError(scopedAnimationQuestion(language).questions);
 if(scopedMedia.requests.length&&!verifyScopedMedia(result.result.project.files,scopedMedia,result.result.plan?.pages,language,result.visualIntelligence?.scopedMedia))throw clarificationError(scopedMediaQuestion(language).questions);
 const signature=result.visualIntelligence?.signatureComposition;if(signature&&!verifySignatureLayout(result.result.project.files,signature.mode,signature.groups))throw Error('Signature composition verification failed');
 const workbenchGroups=result.visualIntelligence?.adaptiveWorkbench?.groups;if(workbenchPreference.mode==='adaptive'&&!verifyWorkbench(result.result.project.files,workbenchGroups))throw clarificationError(workbenchQuestion(language).questions);
 const mosaicGroups=result.visualIntelligence?.editorialMosaic?.groups;if(mosaicPreference.mode==='adaptive'&&!verifyEditorialMosaic(result.result.project.files,mosaicGroups,mosaicPreference,result.result.plan?.pages))throw clarificationError(editorialMosaicQuestion(language).questions);
 const rhythmGroups=result.visualIntelligence?.creativeRhythm?.groups;
 if(rhythmPreference.mode==='adaptive'&&!verifyVisualRhythm(result.result.project.files,rhythmGroups,rhythmPreference,result.result.plan?.pages))throw clarificationError([{en:'The requested visual rhythm could not be verified.',sq:'Ritmi vizual i kërkuar nuk mund të verifikohej.',fr:'Le rythme visuel demandé n’a pas pu être vérifié.'}[language]]);
 const canvasGroups=result.visualIntelligence?.adaptiveCanvas?.groups;
 if((canvasPreference.mode==='adaptive'||canvasGroups?.length)&&!verifyCreativeCanvas(result.result.project.files,canvasGroups))throw clarificationError([{en:'The adaptive composition could not be verified.',sq:'Kompozimi adaptiv nuk mund të verifikohej.',fr:'La composition adaptative n’a pas pu être vérifiée.'}[language]]);
 if(architecture.routes.length&&(!result.result.plan?.design?.siteArchitecture||!verifyDynamicArchitecture(result.result.project.files,result.result.plan.design.siteArchitecture)))throw clarificationError([{en:'The requested visitor journey could not be verified.',sq:'Rrugëtimi i kërkuar nuk mund të verifikohej.',fr:'Le parcours demandé n’a pas pu être vérifié.'}[language]]);
 const businessConflict=validateBusinessGoals(result.result.project.files,businessGoals.goals,language,requirements);if(businessConflict)throw clarificationError(businessConflict.questions);
 if(!verifyDeepPromptOutline(result.result.project.files,outline,language,projectName))throw clarificationError(outlineClarification(language).questions);
 if(dashboards.length&&!generatedDashboardAnalysis(result.result.project.files,dashboards,apis).every(a=>a.active))throw clarificationError(dashboardClarification(language).questions);
 if(apis.length&&!generatedApiAnalysis(result.result.project.files,apis).every(a=>a.active))throw clarificationError(apiClarification(language).questions);
 if(outcomePlan&&!verifyNamedArchitecture(result.result.project.files,outcomePlan))throw clarificationError(outcomeClarification(language).questions);
 if(scenarios.stories.length&&!scenarioAnalysis(result.result.project.files,scopedStories).complete)throw clarificationError(scenarioQuestion(language,'source').questions);
 artifact=await storage.save(token,result.result.project,{recoveryId:job.id});
 await versions.initialize(token,job.id,result.result.project.files,{...requirementSummary(outline.active?{...requirements,pageList:{names:outline.declaredPages,count:outline.declaredPages.length}}:requirements,input.language??'en'),...(result.engineeringPlan?{engineeringPlan:result.engineeringPlan,engineeringDigest:sourceDigest(result.result.project.files)}:{}),...((outcomePlan??outline.namedArchitecture)?{namedArchitecture:outcomePlan??outline.namedArchitecture}:{}),...(scenarios.stories.length?{scenarioStories:scopedStories}:{}),...(apis.length?{generatedApis:apis}:{}),...(dashboards.length?{generatedDashboards:dashboards}:{})});job=await registry.transition(owner,job.id,job.revision,'completed',artifact.id,actualVisualIdentity(result.result.project.files),visualProfile(result.result.project.files));
 return {job,artifact,publicationAuthorized:false};
 }catch(e){
  if(job){
   // Never remove a committed artifact, even if a response was lost.
   const observed=await registry.get(owner,job.id).catch(()=>null);
   if(observed?.status==='queued'||observed?.status==='running'){
    const failed=await registry.transition(owner,job.id,observed.revision,observed.status==='queued'?'cancelled':'failed').catch(()=>null);
    if(failed)await cleanGeneration(owner,job.id).catch(()=>{});
   }
  }
  throw e
 }finally{active--;if(underlying)underlying.then(releaseGeneration,releaseGeneration);else releaseGeneration()}
 },
 async get(token,id){return registry.get(await identity(token),id)},
 async list(token){return registry.list(await identity(token))},
 async storageUsage(token){return storage.storageUsage(token)},
 async optimizeStorage(token,input){
  if(!input||input.approved!==true||Object.keys(input).some(k=>!['approved','after'].includes(k))||input.after!==undefined&&(typeof input.after!=='string'||!/^[a-f0-9-]{36}$/.test(input.after)))throw TypeError('Invalid optimization request');
  const owner=await identity(token);
  const items=(await registry.list(owner)).filter(r=>['completed','trashed'].includes(r.status)&&r.artifactId).sort((a,b)=>a.id.localeCompare(b.id));
  const pending=items.filter(r=>input.after===undefined||r.id.localeCompare(input.after)>0),batch=pending.slice(0,16);
  const result=await storage.optimize(token,batch.map(r=>r.artifactId),{diskFreeBytes:()=>diskFreeBytes(directory)});
  return {...result,remaining:pending.length-batch.length,next:pending.length>batch.length?batch.at(-1).id:null};
 },
 manageProject(token,id,input){return serialProject(id,async()=>{
  const owner=await identity(token),job=await registry.get(owner,id);
  if(!input||typeof input!=='object'||Array.isArray(input)||!['save','trash','restore'].includes(input.action)||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw TypeError('Invalid project management request');
  const keys=input.action==='save'?['action','expectedRevision','name','language','sourceRevision']:['action','expectedRevision','approved'];
  if(Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k)))throw TypeError('Invalid project management request');
  if(input.expectedRevision!==job.revision)throw Error('Revision conflict');
  if(input.action==='save'){
   if(job.status!=='completed'||!Number.isSafeInteger(input.sourceRevision)||input.sourceRevision<1)throw Error('Invalid project transition');
   if((await versions.list(token,id)).revision!==input.sourceRevision)throw Error('Revision conflict');
  }else if(input.approved!==true)throw TypeError('Project approval required');
  if(input.action==='trash'){
   if(job.status!=='completed')throw Error('Invalid project transition');
   if((await publications.status(owner,id)).published)throw Error('Unpublish project first');
   if((await domains.get(owner,id)).stage!=='unbound')throw Error('Disconnect domain first');
   if((await subdomains.get(owner,id)).stage!=='unbound')throw Error('Disconnect subdomain first');
   const records=await operations.get(owner,id);
   if(records.orders.some(o=>['pending','confirmed'].includes(o.status))||records.reservations.some(r=>['pending','confirmed'].includes(r.status)&&Date.parse(r.slot+'Z')>Date.now()))throw Error('Resolve active requests first');
  }
  return registry.manage(owner,id,input)
 })},
 async download(token,id){const job=await owned(token,id);return storage.read(token,job.artifactId)},
 async listVersions(token,id){await owned(token,id);return versions.list(token,id)},
 async getVersion(token,id,revision){const job=await owned(token,id);return versionView(token,job,revision)},
 saveVersion(token,id,files,expected,proposalId,qualityReceipt){return serialProject(id,async()=>{
  const job=await owned(token,id),history=await versions.list(token,id);
  if(history.revision!==expected)throw Error('Revision conflict');
  if(proposalId!==undefined&&(typeof proposalId!=='string'||! /^[a-f0-9-]{36}$/.test(proposalId)))throw TypeError('Invalid proposal receipt');
  const scope={owner:job.owner,projectId:id,revision:expected,files};
  if(qualityReceipt!==undefined&&(!proposalId||typeof qualityReceipt!=='string'||! /^[a-f0-9-]{36}$/.test(qualityReceipt)))throw Error('Proposal verification required');
  const context=proposalId!==undefined?proposals.forSave(proposalId,scope,qualityReceipt):proposals.match(scope);
  const result=await versions.save(token,id,files,expected,context??undefined);proposals.clearProject(job.owner,id);
  return {...result,memory:await visualView(token,job,await versions.get(token,id,result.revision),{remember:true,indexLegacy:true})}
 })},
 restoreVersion(token,id,revision,expected){return serialProject(id,async()=>{const job=await owned(token,id),result=await versions.restore(token,id,revision,expected);proposals.clearProject(job.owner,id);return {...result,memory:await visualView(token,job,await versions.get(token,id,result.revision),{remember:true,indexLegacy:true})}})},
 clearProjectFocus(token,id,expected){return serialProject(id,async()=>{
  const job=await owned(token,id);if(!Number.isSafeInteger(expected)||expected<1)throw TypeError('Invalid revision');
  const result=await versions.clearFocus(token,id,expected);proposals.clearProject(job.owner,id);
  return {...result,memory:await visualView(token,job,await versions.get(token,id,expected))}
 })},
 getMedia(token,id){return serialProject(id,async()=>{const job=await owned(token,id);return media.get(job.owner,id)})},
 mutateMedia(token,id,input){return serialProject(id,async()=>{const job=await owned(token,id);if(input?.action==='remove'&&(await operations.get(job.owner,id)).catalog.some(item=>item.photoId===input.id))throw Error('Catalog image in use');return media.mutate(job.owner,id,input)})},
 async getAnalytics(token,id){const job=await owned(token,id);const [data,records,publication,advanced]=await Promise.all([traffic.get(id),operations.get(job.owner,id),publications.status(job.owner,id),insights.get(id).then(summarizeWebsiteInsights).catch(()=>({version:1,available:false,reason:'storage_unavailable'}))]);return {projectId:id,publicAccess:false,published:publication.published,metric:'successful-public-html-get',firstDay:data.firstDay,complete:data.complete,periods:{7:summarizeWebsiteTraffic(data,records,7),30:summarizeWebsiteTraffic(data,records,30)},advanced}},
 async recordPageView(id,path,source='platform'){const results=await Promise.allSettled([traffic.record(id,path),insights.recordView(id,source)]);const rejected=results.find(r=>r.status==='rejected');if(rejected)throw rejected.reason},
 flushTraffic(){return Promise.all([traffic.flush(),insights.flush()])},
 async getOperations(token,id){const context=await operationalContext(token,id);const result=await operations.get(context.owner,id);return {...result,administration:administrationDashboard(result),businessEditorVersion:1,features:context.features,...(context.communityFeatures.events||context.communityFeatures.support||result.community?{communityFeatures:context.communityFeatures,community:result.community??emptyCommunity()}:{}),sourceRevision:context.sourceRevision,publicAccess:false}},
 mutateOperations(token,id,input){return serialProject(id,async()=>{const context=await operationalContext(token,id);if(!input||input.sourceRevision!==context.sourceRevision)throw Error('Revision conflict');const scope={owner:context.owner,projectId:id,sourceRevision:context.sourceRevision},features={...context.features,...context.communityFeatures};
 if(input.action==='business.propose')return businessEditor.propose(scope,await operations.get(context.owner,id),input,features);
 const proposalId=input.action==='business.apply'?input.payload?.proposalId:null;
 if(input.action==='business.apply'&&(await operations.get(context.owner,id)).revision!==input.expectedRevision)throw Error('Revision conflict');
 const operation=input.action==='business.apply'?businessEditor.resolve(scope,input):input;
 if(operation.action==='catalog.batch'&&!proposalId)throw TypeError('Invalid operational action');
 const mediaItems=['catalog.create','catalog.update','catalog.batch'].includes(operation.action)?(await media.get(context.owner,id)).items:[];
 // Business writes and proposal validation are project-serialized; the store additionally checks the exact operations revision.
 const result=await operations.mutate(context.owner,id,operation,features,mediaItems);if(proposalId)businessEditor.consume(proposalId);return {...result,administration:administrationDashboard(result),businessEditorVersion:1,features:context.features,...(context.communityFeatures.events||context.communityFeatures.support||result.community?{communityFeatures:context.communityFeatures,community:result.community??emptyCommunity()}:{}),sourceRevision:context.sourceRevision,publicAccess:false}})},
 getBusinessAccess(token,id){return serialProject(id,()=>businessAccessView(token,id))},
 mutateBusinessAccess(token,id,input){return serialProject(id,()=>businessAccessView(token,id,input,true))},
 getBusinessPortal(token,id){return serialProject(id,async()=>{const c=await businessMemberContext(token,id);return businessPortalView(c,await operations.get(c.owner,id),id)})},
 mutateBusinessPortal(token,id,input){return serialProject(id,async()=>{
  const c=await businessMemberContext(token,id);authorizeBusinessMutation(c.member,input);
  if(input.sourceRevision!==c.sourceRevision||input.accessRevision!==c.accessRevision)throw Error('Revision conflict');
  // Recheck identity-bound capability within the same project transaction as the mutation.
  const result=await operations.mutate(c.owner,id,input,c.features,[],{staff:c.member});return businessPortalView(c,result,id)
 })},
 getAccess(token,id){return serialProject(id,()=>accessView(token,id))},
 mutateAccess(token,id,input){return serialProject(id,()=>accessView(token,id,input,true))},
 getPortal(token,id){return serialProject(id,async()=>{const c=await memberContext(token,id);return portalView(c,await collections.get(c.owner,id,c.schemas))})},
 mutatePortal(token,id,input){return serialProject(id,async()=>{
  const c=await memberContext(token,id);
  if(!input||Object.keys(input).length!==7||!['action','collectionId','expectedRevision','requestId','sourceRevision','accessRevision','payload'].every(k=>Object.hasOwn(input,k)))throw TypeError('Invalid collection request');
  if(input.sourceRevision!==c.sourceRevision||input.accessRevision!==c.accessRevision)throw Error('Revision conflict');
  return portalView(c,await collections.mutate(c.owner,id,c.schemas,input,c.member))
 })},
 async testCollections(token,id,input){
  if(!qaEnabled)throw Error('Collection testing unavailable');
  if(!input||Object.keys(input).length!==1||!Number.isSafeInteger(input.sourceRevision)||input.sourceRevision<1)throw TypeError('Invalid collection test');
  // Authenticate owner and capture exactly the saved revision before doing isolated work.
  const snapshot=await serialProject(id,async()=>{await owned(token,id);const history=await versions.list(token,id);if(history.revision!==input.sourceRevision)throw Error('Revision conflict');return (await versions.get(token,id,history.revision)).files});
  return withCollectionQA(async()=>{
   const result=await runCollectionQA({files:snapshot,projectId:id,sourceRevision:input.sourceRevision,createRuntime:createPersistentRuntime});
   await serialProject(id,async()=>{await owned(token,id);if((await versions.list(token,id)).revision!==input.sourceRevision)throw Error('Revision conflict')});
   return result
  })
 },
 getCollections(token,id){return serialProject(id,async()=>{const c=await collectionContext(token,id);return ownerCollectionReports({...await collections.get(c.owner,id,c.schemas),sourceRevision:c.sourceRevision,publicAccess:false,admissionRuleVersion:1,admissionConditionVersion:1,...(c.apis.length?{generatedApis:c.apis}:{}),...(c.dashboards.length?{generatedDashboards:c.dashboards}:{})})})},
 mutateCollections(token,id,input){return serialProject(id,async()=>{const c=await collectionContext(token,id);if(!c.valid)throw Error('Invalid collection source');if(!input||input.sourceRevision!==c.sourceRevision)throw Error('Revision conflict');if(Object.keys(input).length!==6||!['action','collectionId','expectedRevision','requestId','sourceRevision','payload'].every(k=>Object.hasOwn(input,k)))throw TypeError('Invalid collection request');return ownerCollectionReports({...await collections.mutate(c.owner,id,c.schemas,input),sourceRevision:c.sourceRevision,publicAccess:false,admissionRuleVersion:1,admissionConditionVersion:1,...(c.apis.length?{generatedApis:c.apis}:{}),...(c.dashboards.length?{generatedDashboards:c.dashboards}:{})})})},
 getGeneratedDashboard(token,id,key){return serialProject(id,async()=>{const c=await collectionContext(token,id);if(!c.valid||!c.sourceRevision)throw Error('Not found');const d=c.dashboards.find(x=>x.key===key&&x.active);if(!d)throw Error('Not found');const {active,...def}=d;return dashboardSnapshot(await collections.get(c.owner,id,c.schemas),def,c.apis,c.sourceRevision)})},
 getGeneratedApi(token,id,key,page){return serialProject(id,async()=>{const c=await collectionContext(token,id);if(!c.valid||!c.sourceRevision)throw Error('Not found');const api=c.apis.find(a=>a.key===key&&a.active);if(!api)throw Error('Not found');const {active,...def}=api;return apiPage(await collections.get(c.owner,id,c.schemas),def,page,c.sourceRevision)})},
 getCollectionReport(token,id,collection,report){return serialProject(id,async()=>{const c=await collectionContext(token,id);if(!c.valid)throw Error('Invalid collection source');const data=await collections.get(c.owner,id,c.schemas);return singleCollectionReport(data,collection,report,c.sourceRevision)})},
 publicCollect(id,collection,input,cleanLinks=false,{recordAnalytics=false,binding}={}){return serialProject(id,async()=>{
  const owner=await publicActive(id);return withPublicBinding(owner,id,cleanLinks,binding,async()=>{
  const release=await publications.get(id,owner);if(release.release!==input.release)throw Error('Revision conflict');if(!collectionId.test(collection))throw TypeError('Invalid collection request');
  const entries=Object.entries(release.pages).flatMap(([path,page])=>(page.collections??[]).map(record=>({record,path,lang:page.lang}))).filter(x=>x.record.id===collection);
  if(entries.length!==1)throw Error('Not found');const {record,path,lang}=entries[0];
  let status=200,accepted=false;
  try{const result=await collections.submit(release.owner,id,record,input.requestId,input.values);accepted=result.replayed===false}catch(e){if(e instanceof TypeError)status=400;else if(e.message==='Business rule rejected')status=422;else if(['Collection quota exceeded','Duplicate collection value','Request ID conflict'].includes(e.message))status=409;else throw e}
  if(recordAnalytics&&status===200&&accepted)await insights.recordAction(id,'collections').catch(()=>{});
  const html=collectionReceipt(release,path,lang,status===200);return {status,html:cleanLinks?cleanPublicLinks(html,id):html}
 })})},
 async getPublication(token,id){const job=await owned(token,id);return publications.status(job.owner,id)},
 checkPublication(token,id,input){return serialProject(id,async()=>{
  const job=await owned(token,id);
  const fields=['expectedRelease','sourceRevision','operationsRevision','includeCatalog','includeOrders','indexable',...(input?.smartPublish===true?['smartPublish']:[])];
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==fields.length||fields.some(k=>!Object.hasOwn(input,k))||!(input.expectedRelease===null||typeof input.expectedRelease==='string')||!Number.isSafeInteger(input.sourceRevision)||!Number.isSafeInteger(input.operationsRevision)||!['includeCatalog','includeOrders','indexable'].every(k=>typeof input[k]==='boolean'))throw TypeError('Invalid publication check');
  const history=await versions.list(token,id),ops=await operations.get(job.owner,id);
  if(history.revision!==input.sourceRevision||ops.revision!==input.operationsRevision)throw Error('Revision conflict');
  const files=history.revision?(await versions.get(token,id,history.revision)).files:importArchive((await storage.read(token,job.artifactId)).archive).files;
  const mediaItems=input.includeCatalog&&ops.catalog.some(p=>p.photoId)?(await media.get(job.owner,id)).items:[];
  const report=await publications.check(job.owner,id,{files,sourceRevision:history.revision,operations:ops,expectedRelease:input.expectedRelease,includeCatalog:input.includeCatalog,includeOrders:input.includeOrders,indexable:input.indexable,mediaItems});
  const origin=history.revision?(await versions.get(token,id,history.revision)).origin:null,scenarioOrigin=origin?.scenarioStories;
  if(scenarioOrigin&&!scenarioAnalysis(files,scenarioOrigin).complete){report.ready=false;report.issues=['scenario_coverage_missing',...report.issues].slice(0,20)}
  if(origin?.namedArchitecture&&!verifyNamedArchitecture(files,origin.namedArchitecture)){report.ready=false;report.issues=['named_architecture_missing',...report.issues].slice(0,20)}
  // Use only the exact saved revision. The isolated runtime disables this
  // gate solely to avoid recursively testing its disposable publication.
  if(qaEnabled&&report.ready){
   const backendVerification=await publicationBackendQA(files,id,history.revision);
   report.backendVerification=backendVerification;
   if(!['passed','not_applicable'].includes(backendVerification.status)){report.ready=false;report.issues.push('backend_verification_failed')}
  }
  const domain=await domainScope(job.owner,id);
  const ticket=input.smartPublish===true&&report.ready&&qaEnabled?smartPublications.issue(smartScope({owner:job.owner,projectId:id,files,...input,mediaItems,domain})):null;
  return {...report,...(ticket?{smartPublication:ticket}:{}),errorIntelligence:diagnoseSavedRevision(files,history.revision),domain:{stage:domain.stage,domain:domain.domain,activeUrl:domain.activeUrl,managed:domain.managed}};
 })},
 previewPublication(token,id,input){return serialProject(id,async()=>{
  const job=await owned(token,id);
  const batch=Array.isArray(input?.paths),requested=batch?input.paths:[input?.path];
  const fields=['expectedRelease','sourceRevision','operationsRevision','includeCatalog','includeOrders','indexable',batch?'paths':'path',...(batch&&input?.smartPublicationId!==undefined?['smartPublicationId']:[])];
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==fields.length||fields.some(k=>!Object.hasOwn(input,k))||!(input.expectedRelease===null||typeof input.expectedRelease==='string')||!Number.isSafeInteger(input.sourceRevision)||!Number.isSafeInteger(input.operationsRevision)||!['includeCatalog','includeOrders','indexable'].every(k=>typeof input[k]==='boolean')||requested.length<1||requested.length>4||new Set(requested).size!==requested.length||requested.some(p=>typeof p!=='string'||p.length>200||! /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(p)))throw TypeError('Invalid publication preview');
  const history=await versions.list(token,id),ops=await operations.get(job.owner,id);
  if(history.revision!==input.sourceRevision||ops.revision!==input.operationsRevision)throw Error('Revision conflict');
  const files=history.revision?(await versions.get(token,id,history.revision)).files:importArchive((await storage.read(token,job.artifactId)).archive).files;
  if(requested.some(p=>!Object.hasOwn(files,p)))throw Error('Not found');
  const mediaItems=input.includeCatalog&&ops.catalog.some(p=>p.photoId)?(await media.get(job.owner,id)).items:[];
  const scope=input.smartPublicationId!==undefined?smartScope({owner:job.owner,projectId:id,files,...input,mediaItems,domain:await domainScope(job.owner,id)}):null;
  if(scope)smartPublications.assertPreview(input.smartPublicationId,scope,requested);
  const result=await publications.preview(job.owner,id,{...(batch?{paths:requested}:{path:requested[0]}),publicOrigin:publicationOrigin,files,sourceRevision:history.revision,operations:ops,expectedRelease:input.expectedRelease,includeCatalog:input.includeCatalog,includeOrders:input.includeOrders,indexable:input.indexable,mediaItems});
  if(!scope)return result;
  const receipt=smartPublications.rendered(input.smartPublicationId,scope,requested);
  return {...result,smartPublicationId:input.smartPublicationId,...(receipt?{smartPreviewReceipt:receipt}:{})};
 })},
 mutatePublication(token,id,input){return serialProject(id,async()=>{
  const job=await owned(token,id);
  if(!input||!['publish','smart-publish','unpublish'].includes(input.action)||!(input.expectedRelease===null||typeof input.expectedRelease==='string'))throw TypeError('Invalid publication request');
  if(input.action!=='smart-publish'&&(input.smartPublicationId!==undefined||input.smartPreviewReceipt!==undefined))throw TypeError('Invalid smart publication intent');
  if(input.action==='unpublish'){const result=await publications.unpublish(job.owner,id,input.expectedRelease);await monitors.pause(job.owner,id).catch(()=>{});return result}
  if(input.action==='smart-publish'){
   const fields=['action','approved','expectedRelease','sourceRevision','operationsRevision','includeCatalog','includeOrders','indexable','smartPublicationId','smartPreviewReceipt'];
   if(Object.keys(input).length!==fields.length||fields.some(k=>!Object.hasOwn(input,k))||typeof input.includeOrders!=='boolean'||typeof input.indexable!=='boolean')throw TypeError('Invalid smart publication intent');
  }
  if(input.approved!==true||typeof input.includeCatalog!=='boolean'||input.includeOrders!==undefined&&typeof input.includeOrders!=='boolean'||input.indexable!==undefined&&typeof input.indexable!=='boolean'||!Number.isSafeInteger(input.sourceRevision)||!Number.isSafeInteger(input.operationsRevision))throw TypeError('Publication approval required');
  const history=await versions.list(token,id),ops=await operations.get(job.owner,id);
  if(history.revision!==input.sourceRevision||ops.revision!==input.operationsRevision)throw Error('Revision conflict');
  const files=history.revision?(await versions.get(token,id,history.revision)).files:importArchive((await storage.read(token,job.artifactId)).archive).files;
  const mediaItems=input.includeCatalog&&ops.catalog.some(p=>p.photoId)?(await media.get(job.owner,id)).items:[];
  const origin=history.revision?(await versions.get(token,id,history.revision)).origin:null,scenarioOrigin=origin?.scenarioStories;
  if(scenarioOrigin&&!scenarioAnalysis(files,scenarioOrigin).complete)throw Error('Scenario coverage missing');
  if(origin?.namedArchitecture&&!verifyNamedArchitecture(files,origin.namedArchitecture))throw Error('Named architecture coverage missing');
  const spec={files,sourceRevision:history.revision,operations:ops,expectedRelease:input.expectedRelease,includeCatalog:input.includeCatalog,includeOrders:input.includeOrders===true,indexable:input.indexable===true,mediaItems};
  const smart=input.action==='smart-publish';
  if(smart&&!qaEnabled)throw Error('Smart publication verification required');
  if(smart){
   const scope=smartScope({owner:job.owner,projectId:id,files,sourceRevision:history.revision,operationsRevision:ops.revision,expectedRelease:input.expectedRelease,includeCatalog:spec.includeCatalog,includeOrders:spec.includeOrders,indexable:spec.indexable,mediaItems,domain:await domainScope(job.owner,id)});
   spec.smartPublishing=smartPublications.authorize(input.smartPublicationId,scope,input.smartPreviewReceipt);
  }
  // Re-run the backend checks at the actual commit boundary, not just
  // in the browser. The project lock prevents changes to this snapshot.
  // Keep the existing source-validation errors for unsupported markup.
  if(qaEnabled){
   const check=await publications.check(job.owner,id,spec);
   if(check.ready){
    const backendVerification=await publicationBackendQA(files,id,history.revision);
    if(!['passed','not_applicable'].includes(backendVerification.status))throw Error('Backend publication verification failed');
    const result=await publications.publish(job.owner,id,{...spec,backendVerification,verificationRequired:true});if(smart)smartPublications.consume(input.smartPublicationId);return result;
   }
   // The existing publisher independently rejects invalid source/options.
   // Never reach a live release without the server preflight.
   return publications.publish(job.owner,id,{...spec,verificationRequired:true})
  }
  return publications.publish(job.owner,id,spec);
 })},
 async getIntelligentSeo(token,id){return serialProject(id,async()=>{
  const job=await owned(token,id),current=await versions.currentForOwner(job.owner,id),audit=auditIntelligentSeo({projectId:id,sourceRevision:current.revision,files:current.files}),published=await publications.status(job.owner,id);
  return {...audit,publication:{published:published.published,sourceRevision:published.published?published.sourceRevision:null,indexable:published.published?published.indexable:null}}
 })},
 async applyIntelligentSeo(token,id,input){return serialProject(id,async()=>{
  const keys=['action','expectedRevision','planDigest','paths','approved'];
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k))||input.action!=='apply'||input.approved!==true||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<1||typeof input.planDigest!=='string'||! /^[a-f0-9]{64}$/.test(input.planDigest))throw TypeError('Invalid SEO repair request');
  const job=await owned(token,id),current=await versions.currentForOwner(job.owner,id);if(current.revision!==input.expectedRevision)throw Error('Revision conflict');
  const repair=applyIntelligentSeo({projectId:id,sourceRevision:current.revision,files:current.files,planDigest:input.planDigest,paths:input.paths});
  // No publication: only an exact, verified metadata-only source change is saved.
  const result=await versions.save(token,id,repair.files,current.revision);proposals.clearProject(job.owner,id);
  const saved=await versions.currentForOwner(job.owner,id);if(saved.revision!==result.revision||sourceDigest(saved.files)!==repair.after.sourceDigest)throw Error('SEO repair blocked');
  const publication=await publications.status(job.owner,id);
  return {version:1,projectId:id,revision:result.revision,changedPaths:[...input.paths],before:repair.before.summary,after:repair.after.summary,sourceDigest:repair.after.sourceDigest,publicationAuthorized:false,publication:{published:publication.published,sourceRevision:publication.published?publication.sourceRevision:null,indexable:publication.published?publication.indexable:null}}
 })},
 async getMonitoring(token,id){const job=await owned(token,id),[s,pub]=await Promise.all([monitors.get(job.owner,id),publications.status(job.owner,id)]);return monitorView(s,pub,monitorClock())},
 async mutateMonitoring(token,id,input){return serialProject(id,async()=>{
  const job=await owned(token,id),pub=await publications.status(job.owner,id),exact=keys=>input&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).length===keys.length&&keys.every(k=>Object.hasOwn(input,k));
  if(!input||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw TypeError('Invalid monitor request');
  if(input.action==='configure'){
   if(!exact(['action','expectedRevision','expectedRelease','enabled','approved'])||input.approved!==true||typeof input.enabled!=='boolean')throw TypeError('Invalid monitor setting');
   if(input.enabled&&!pub.published)throw Error('Monitoring requires publication');
   if((pub.published?pub.release:null)!==input.expectedRelease)throw Error('Revision conflict');
   return monitorView(await monitors.configure(job.owner,id,input.expectedRevision,input.enabled),pub,monitorClock())
  }
  if(input.action==='check'){
   if(!exact(['action','expectedRevision','expectedRelease'])||typeof input.expectedRelease!=='string')throw TypeError('Invalid monitor request');
   if(!pub.published)throw Error('Monitoring requires publication');
   return probeWebsite(job.owner,id,input.expectedRevision,input.expectedRelease,'manual')
  }
  throw TypeError('Invalid monitor request')
 })},
 async runMonitorMaintenance(){
  const due=await monitors.due(5);let completed=0,paused=0,failed=0;
  for(const item of due){try{const result=await serialProject(item.id,async()=>{
   const job=await registry.get(item.owner,item.id),pub=await publications.status(item.owner,item.id);
   if(job.status!=='completed'||!pub.published){await monitors.pause(item.owner,item.id);return null}
   return probeWebsite(item.owner,item.id,item.revision,pub.release,'automatic')
  });if(result)completed++;else paused++}catch{failed++}}
  return {attempted:due.length,completed,paused,failed}
 },
 async listBackups(token,id){const owner=await identity(token);await backupJob(owner,id);return backups.list(owner,id)},
 async mutateBackups(token,id,input){return serialProject(id,async()=>{
  const owner=await identity(token),job=await backupJob(owner,id);
  const exact=keys=>input&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).length===keys.length&&keys.every(k=>Object.hasOwn(input,k));
  if(input?.action==='create'){
   if(!exact(['action','expectedRevision','expectedSourceRevision'])||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||!Number.isSafeInteger(input.expectedSourceRevision)||input.expectedSourceRevision<0)throw TypeError('Invalid backup request');
   return captureBackup(owner,id,input.expectedSourceRevision,input.expectedRevision,'manual')
  }
  if(input?.action==='recover'){
   if(!exact(['action','expectedRevision','backupId','sha256','approved'])||input.approved!==true||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw TypeError('Recovery approval required');
   return recoverBackup(token,owner,id,input)
  }
  if(input?.action==='verify'){
   if(!exact(['action','backupId','sha256']))throw TypeError('Invalid backup request');return backups.verify(owner,id,input.backupId,input.sha256)
  }
  if(input?.action==='verify-recovery'){
   if(!exact(['action','expectedRevision','backupId','sha256'])||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw TypeError('Invalid backup request');
   if(recoveryBusy||backupBusy)throw Error('Backup busy');recoveryBusy=true;backupBusy=true;
   try{const {entry,sections}=await backups.recoverySnapshot(owner,id,input.expectedRevision,input.backupId,input.sha256);return await drillBackupRecovery({owner,sourceId:id,entry,sections})}
   finally{recoveryBusy=false;backupBusy=false}
  }
  if(input?.action==='delete'){
   if(!exact(['action','expectedRevision','backupId','sha256','approved'])||input.approved!==true||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw TypeError('Backup deletion approval required');return backups.remove(owner,id,input.expectedRevision,input.backupId,input.sha256)
  }
  if(input?.action==='automatic'){
   if(!exact(['action','expectedRevision','enabled','approved'])||input.approved!==true||typeof input.enabled!=='boolean'||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||input.enabled&&job.status!=='completed')throw TypeError('Invalid backup setting');return backups.automatic(owner,id,input.expectedRevision,input.enabled)
  }
  throw TypeError('Invalid backup request')
 })},
 async downloadBackup(token,id,backupId){const owner=await identity(token);await backupJob(owner,id);return backups.download(owner,id,backupId)},
 async runBackupMaintenance(){
  await backups.cleanupTemporary();const due=await backups.due(3);let completed=0,failed=0;
  for(const item of due){try{await serialProject(item.id,()=>captureBackup(item.owner,item.id,null,item.revision,'automatic'));completed++}catch(e){failed++;await backups.automaticFailure(item.owner,item.id,item.revision,e).catch(()=>{})}}
  return {attempted:due.length,completed,failed}
 },
 async runHostingMaintenance(){
  // No probe may revive a trashed, missing or foreign project.
  const eligible=async(owner,id)=>await registry.completedOwner(id)===owner;
  const custom=await domains.renewDue(eligible),managed=await subdomains.renewDue(eligible);
  return {custom,managed}
 },
 async getDomain(token,id){const job=await owned(token,id);const [binding,managedSubdomain,state]=await Promise.all([domains.get(job.owner,id),subdomains.get(job.owner,id),publications.status(job.owner,id)]);return {...binding,managedSubdomain,publication:domainPublication(state,id)}},
 async mutateDomain(token,id,input){
  if(input?.action==='audit-security'){
   const job=await owned(token,id),owner=job.owner,target=input.target;
   const snapshot=async()=>{const state=await publications.status(owner,id),pub=domainPublication(state,id);let binding;
    if(target==='standard')binding={revision:0,stage:'active',domain:new URL(publicationOrigin).hostname,activeUrl:publicationOrigin+'/'};
    else if(target==='custom')binding=await domains.get(owner,id);
    else if(target==='managed')binding=await subdomains.get(owner,id);
    else throw TypeError('Invalid security audit target');
    return {binding,pub,indexable:state.indexable===true}
   };
   const {binding,pub,indexable}=await snapshot();checkSecurityAuditRequest(input,pub,binding,binding.domain);
   const audit=securityAdapters.audit??auditWebsiteSecurity,result=await audit({domain:binding.domain,projectId:id,target,release:pub.release,indexable,paths:input.paths});
   const after=await snapshot();checkSecurityAuditRequest(input,after.pub,after.binding,after.binding.domain);
   if(after.binding.domain!==binding.domain||after.binding.activeUrl!==binding.activeUrl||after.pub.sourceRevision!==pub.sourceRevision||after.indexable!==indexable||JSON.stringify(after.pub.paths)!==JSON.stringify(pub.paths))throw Error('Revision conflict');
   const c=result?.certificate;const validReason=r=>r===null||typeof r==='string'&&/^(dns_unresolved|tls_validation_failed|tls_or_connection|http_unavailable|timeout|https_unavailable|redirect_not_verified|hsts_missing)$/.test(r);
   if(!result||!['https','redirect','hsts'].every(k=>typeof result[k]==='boolean')||!validReason(result.reason)||!(c===null||c&&['TLSv1.2','TLSv1.3'].includes(c.protocol)&&typeof c.issuer==='string'&&c.issuer.length<=120&&Number.isFinite(Date.parse(c.validFrom))&&Number.isFinite(Date.parse(c.validUntil))&&typeof c.expiresSoon==='boolean')||result.https&&!c||!Array.isArray(result.rows)||result.rows.length!==input.paths.length||result.rows.some((r,i)=>r?.path!==input.paths[i]||typeof r.passed!=='boolean'||!Array.isArray(r.checks)||r.checks.length!==pageSecurityChecks.length||r.checks.some((v,j)=>v?.code!==pageSecurityChecks[j]||typeof v.passed!=='boolean')||r.passed!==r.checks.every(v=>v.passed)||r.reason!==undefined&&!validReason(r.reason)))throw Error('Security audit unavailable');
   const transport={certificate:c,https:result.https,redirect:result.redirect,hsts:result.hsts,reason:result.reason,passed:result.https&&result.redirect&&result.hsts&&result.reason===null};
   return {version:1,projectId:id,target,domain:binding.domain,bindingRevision:binding.revision,release:pub.release,sourceRevision:pub.sourceRevision,scope:pub.verificationAvailable?'release':'transport',total:pub.paths.length,passed:result.rows.filter(r=>r.passed).length,transport,rows:result.rows}
  }
  if(input?.action==='verify-release'||input?.action==='verify-subdomain-release'){
   const managed=input.action==='verify-subdomain-release',request=managed?{...input,action:'verify-release'}:input;
   const job=await owned(token,id),owner=job.owner;const snapshot=async()=>{const [binding,state]=await Promise.all([(managed?subdomains:domains).get(owner,id),publications.status(owner,id)]);return {binding,pub:domainPublication(state,id)}};

   const {binding,pub}=await snapshot();checkDomainReleaseRequest(request,pub,binding);
   const probe=(managed?subdomainAdapters.verifyRelease:domainAdapters.verifyRelease)??verifyDomainRelease,rows=await probe({domain:binding.domain,release:pub.release,paths:input.paths});
   const after=await snapshot();checkDomainReleaseRequest(request,after.pub,after.binding);
   if(after.binding.domain!==binding.domain||after.binding.activeUrl!==binding.activeUrl||after.pub.sourceRevision!==pub.sourceRevision||JSON.stringify(after.pub.paths)!==JSON.stringify(pub.paths))throw Error('Revision conflict');
   if(!Array.isArray(rows)||rows.length!==input.paths.length||rows.some((r,i)=>r?.path!==input.paths[i]||typeof r.passed!=='boolean'||(r.passed?r.reason!==undefined:typeof r.reason!=='string'||!(/^(?:http-[1-5][0-9]{2}|dns_unresolved|content-type|release-mismatch|invalid_response|tls_or_connection|timeout)$/.test(r.reason)))))throw Error('Domain release verification unavailable');
   return {version:1,projectId:id,domain:binding.domain,domainRevision:binding.revision,release:pub.release,sourceRevision:pub.sourceRevision,total:pub.paths.length,passed:rows.filter(r=>r.passed).length,rows};
  }
  return serialProject(id,async()=>{const job=await owned(token,id),owner=job.owner;
   const managed=['reserve-subdomain','activate-subdomain','release-subdomain'].includes(input?.action);
   const result=await (managed?subdomains:domains).mutate(owner,id,input),binding=managed?await domains.get(owner,id):result,managedSubdomain=managed?result:await subdomains.get(owner,id);
   const state=await publications.status(owner,id);return {...binding,managedSubdomain,publication:domainPublication(state,id)}
  });
 },
 async domainRoute(host,path){
  const result=await (managedHost(host)?subdomains:domains).route(host,path,{includeOwner:true,eligible:async(owner,id)=>await registry.completedOwner(id)===owner});
  if(!result||await registry.completedOwner(result.project)!==result.owner)return null;
  return result.proof?{proof:result.proof}:{project:result.project,domain:result.domain,bindingStamp:result.bindingStamp}
 },
 async publicDocument(id,path,cleanLinks=false){
  const owner=await publicActive(id),binding=await primaryWebsiteDomain(id,owner),release=await publications.get(id,owner);
  if(!Object.hasOwn(release.pages,path)){
   const entry=productDetailEntry(release,path);if(!entry)throw Error('Not found');
   const live=release.features.orders===true?await operations.deliverySnapshot(release.owner,id,{orders:true}):null;
   const html=publicProductDetailPage(release,path,binding?'https://'+binding:publicationOrigin,{entry,canonicalClean:!!binding,liveCatalog:live?.catalog??[]});
   return {release:release.release,indexable:release.indexable===true,analyticsPath:entry.catalogPath,html:cleanLinks?cleanPublicLinks(html,id):html}
  }
  const source=release.pages[path].html,booking=release.features.booking===true&&pageWebsiteFeature(path,source,'booking'),orders=release.features.orders===true&&pageWebsiteFeature(path,source,'catalog');
  const live=booking||orders?await operations.deliverySnapshot(release.owner,id,{booking,orders}):null;
  return {release:release.release,indexable:release.indexable===true,html:publicPage(release,path,binding?'https://'+binding:publicationOrigin,{cleanLinks,canonicalClean:!!binding,liveCatalog:live?.catalog??[],liveBooking:live})}
 },
 async publicPage(id,path,cleanLinks=false){return (await this.publicDocument(id,path,cleanLinks)).html},
 async publicSitemap(id){const owner=await publicActive(id),binding=await primaryWebsiteDomain(id,owner);return publicSitemap(await publications.get(id,owner),binding?'https://'+binding:publicationOrigin,!!binding)},
 async publicOrderFailure(id,reason,cleanLinks=false){const owner=await publicActive(id);const html=orderFailurePage(await publications.get(id,owner),reason);return cleanLinks?cleanPublicLinks(html,id):html},
 async publicBookingFailure(id,reason,cleanLinks=false){const owner=await publicActive(id);const html=bookingFailurePage(await publications.get(id,owner),reason);return cleanLinks?cleanPublicLinks(html,id):html},
 publicSubmit(id,input,cleanLinks=false,{recordAnalytics=false,binding}={}){return serialProject(id,async()=>{const owner=await publicActive(id);return withPublicBinding(owner,id,cleanLinks,binding,async()=>{
  let order,accepted=false;const release=await publications.submit(id,input,async d=>{
   if(input.kind==='order'){const result=await operations.placeOrder(d.owner,id,{requestId:input.requestId,release:d.release,payload:input.payload,offers:d.catalog},{reportReplay:true});order=result.receipt;accepted=result.replayed===false;return}
   for(let attempt=0;attempt<5;attempt++){
    const ops=await operations.get(d.owner,id);
    if(input.kind==='booking'&&ops.capacity===null)throw Error('Booking capacity not configured');
    if(input.kind==='booking'&&((d.bookingTimeZone??'UTC')!==ops.bookingTimeZone||JSON.stringify(d.bookingSchedule??defaultBookingSchedule())!==JSON.stringify(ops.bookingSchedule)))throw Error('Booking settings changed');
    const payload=input.kind==='booking'&&d.bookingTimeZone!==undefined?{...input.payload,timeZone:d.bookingTimeZone}:input.payload;
    try{const result=await operations.mutate(d.owner,id,{action:input.kind==='contact'?'contact.create':'booking.request',payload,expectedRevision:ops.revision,requestId:input.requestId},d.features,[],{visitor:true});accepted=result.replayed===false;return}
    catch(e){if(e.message!=='Revision conflict'||attempt===4)throw e}
   }
  },owner);if(recordAnalytics&&accepted)await insights.recordAction(id,{contact:'contacts',booking:'reservations',order:'orders'}[input.kind]).catch(()=>{});const receipt=receiptPage(release,input.kind,order);return cleanLinks?cleanPublicLinks(receipt,id):receipt
 })})},
 previewProposalQuality(token,id,input){return serialProject(id,async()=>{
  const job=await owned(token,id);
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==4||typeof input.proposalId!=='string'||! /^[a-f0-9-]{36}$/.test(input.proposalId)||!Number.isSafeInteger(input.sourceRevision)||input.sourceRevision<0||!Array.isArray(input.paths)||!input.paths.length||input.paths.length>4||new Set(input.paths).size!==input.paths.length)throw TypeError('Invalid proposal preview');
  const history=await versions.list(token,id);if(history.revision!==input.sourceRevision)throw Error('Revision conflict');
  const files=createSourceEditor(input.files).snapshot().files,scope={owner:job.owner,projectId:id,revision:history.revision,files};
  const expected=proposals.qualityPreview(input.proposalId,scope);if(input.paths.some(p=>!expected.includes(p)))throw TypeError('Invalid proposal preview');
  const result=proposalQualityPreview(job.owner,id,files,history.revision,input.paths,publicationOrigin);
  let baseline;
  if(proposals.requiresDesignComparison(input.proposalId,scope)){
   if(history.revision<1||input.paths.length>2)throw TypeError('Invalid design comparison request');
   const saved=(await versions.get(token,id,history.revision)).files;
   const before=proposalQualityPreview(job.owner,id,saved,history.revision,input.paths,publicationOrigin);
   if([...before.pages,...result.pages].reduce((n,p)=>n+Buffer.byteLength(p.html),0)>8000000)throw Error('Publication quota exceeded');
   baseline=before.pages;
  }
  const receipt=proposals.markQualityRendered(input.proposalId,scope,input.paths);
  return {...result,proposalId:input.proposalId,...(baseline?{comparison:'saved-source',baseline}:{}),...(receipt?{qualityReceipt:receipt}:{})};
 })},
 async proposeVersion(token,id,input,{signal}={}){
 const job=await owned(token,id);
 if(typeof regenerate!=='function')throw Error('Regeneration unavailable');
 if(!input||input.verifyProposal!==undefined&&input.verifyProposal!==true||input.executionAllowed!==false||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||typeof input.prompt!=='string'||!input.prompt.trim()||input.prompt.length>12000||!['en','sq','fr'].includes(input.language??'en'))throw TypeError('Invalid proposal');
 const history=await versions.list(token,id);
 if(history.revision!==input.expectedRevision)throw Error('Revision conflict');
 const version=history.revision?await versions.get(token,id,history.revision):null;
 const authoritative=version?.files??importArchive((await storage.read(token,job.artifactId)).archive).files;
 const repairHistory=isRepairRequest(input.prompt)&&history.versions.some(v=>v.revision===history.revision-1)?await versions.get(token,id,history.revision-1):undefined;
 const savedContext=version?.context??null;let focus=savedContext?.focus??null;
 if(input.focus!==undefined){const suppliedFocus=input.focus===null?null:validateAssistantFocus(authoritative,input.focus);if(savedContext&&JSON.stringify(focus)!==JSON.stringify(suppliedFocus))throw Error('Revision conflict');if(!savedContext)focus=suppliedFocus}
 const supplied=createSourceEditor(input.files).snapshot().files;
 if(Object.keys(authoritative).length!==Object.keys(supplied).length||Object.keys(authoritative).some(path=>!Object.hasOwn(supplied,path)||supplied[path]!==authoritative[path]))throw Error('Revision conflict');
 const richBlockEdit=isRichComponentBlockRequest(input.prompt);
 const memoryRequest=richBlockEdit?null:parseProgramMemoryRequest(input.prompt,input.language??'en');
 const designRequest=richBlockEdit?null:parseDesignMemoryRequest(input.prompt,input.language??'en');
 if(designRequest&&(designRequest.revision>=history.revision||!history.versions.some(v=>v.revision===designRequest.revision)))throw clarificationError([{en:'Choose an earlier saved version from this project.',sq:'Zgjidh një version të mëparshëm të ruajtur të këtij projekti.',fr:'Choisissez une version antérieure enregistrée de ce projet.'}[input.language??'en']]);
 const releaseGeneration=await scheduler.acquire(job.owner,{signal});
 active++;pending++;
 let timer;const work=Promise.resolve().then(async()=>{
 // A queued edit must still target the exact current saved version.
 await owned(token,id);if((await versions.list(token,id)).revision!==input.expectedRevision)throw Error('Revision conflict');
 const language=input.language??'en';if(memoryRequest){const checkpoint=await versions[memoryRequest.tierMemory?'tierDecisionCheckpoint':'decisionCheckpoint'](token,id,memoryRequest.revision,history.revision);return prepareProgramMemoryRestore({request:memoryRequest,current:authoritative,checkpoint,language,revision:history.revision})}
 if(designRequest){const previous=await versions.get(token,id,designRequest.revision);return prepareHistoricalDesign({request:designRequest,current:authoritative,previous:previous.files,language,revision:history.revision})}
 const historical=richBlockEdit?null:parseHistoricalEdit(input.prompt,language);
 if(!historical){
  try{return await regenerate({...input,files:authoritative,focus:focus??undefined,repairHistory,projectId:id})}
  catch(e){
   // Static cleanliness does not establish backend behavior. If no source
   // fix is suggested, still diagnose the actual saved collection contracts.
   if(e?.message==='No repair needed'&&isRepairRequest(input.prompt)){
    const unresolved=unresolvedTransferQuestion(authoritative,input.expectedRevision,language);
    if(unresolved)throw clarificationError(unresolved);
   }
   if(e?.message==='No repair needed'&&isRepairRequest(input.prompt)&&needsCollectionRetest(authoritative)){
    await withCollectionQA(()=>diagnoseCollectionRepair({files:authoritative,projectId:id,sourceRevision:input.expectedRevision,language,createRuntime:createPersistentRuntime}));
   }
   throw e
  }
 }
 if(historical.revision>=history.revision||!history.versions.some(v=>v.revision===historical.revision))throw clarificationError([{en:'Choose an earlier saved version from this project.',sq:'Zgjidh një version të mëparshëm të ruajtur të këtij projekti.',fr:'Choisissez une version antérieure enregistrée de ce projet.'}[language]]);
 const previous=await versions.get(token,id,historical.revision);
 return prepareHistoricalEdit({request:historical,current:authoritative,previous:previous.files,language,revision:history.revision});
 }).finally(()=>{pending--});
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Generation timeout')),generationTimeoutMs)});
 try{
 const result=await Promise.race([work,deadline]);
 return await serialProject(id,async()=>{
  await owned(token,id);if((await versions.list(token,id)).revision!==input.expectedRevision)throw Error('Revision conflict');
  const now=input.expectedRevision?(await versions.get(token,id,input.expectedRevision)).context??null:null;
  if(JSON.stringify(now)!==JSON.stringify(savedContext))throw Error('Revision conflict');
  const candidate=createSourceEditor(result.files).snapshot().files;
  if(parseProfessionalMenuEdit(input.prompt)||result.operations?.some(o=>menuEditKinds.includes(o.kind))){
   const expected=prepareProfessionalMenuEdit(authoritative,input.prompt,input.language??'en');
   if(!expected||result.mode!=='targeted-edit'||result.contextualEditing!==true||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid professional menu proposal');
   assertComponentsPreserved(authoritative,candidate,input.language??'en');assertFiltersPreserved(authoritative,candidate,input.language??'en');assertCalculatorsPreserved(authoritative,candidate,input.language??'en');
  }else if(parseSmartButtonEdit(input.prompt)||result.operations?.some(o=>smartButtonKinds.includes(o.kind))){
   const expected=prepareSmartButtonEdit(authoritative,input.prompt,input.language??'en');
   if(!expected||result.mode!=='targeted-edit'||result.contextualEditing!==true||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid smart button proposal');
   assertComponentsPreserved(authoritative,candidate,input.language??'en');assertFiltersPreserved(authoritative,candidate,input.language??'en');assertCalculatorsPreserved(authoritative,candidate,input.language??'en');
  }else if(parseBookingActivation(input.prompt)){
   const expected=prepareBookingActivation(authoritative,input.prompt,input.language??'en');
   if(!expected||result.mode!=='targeted-edit'||result.contextualEditing!==true||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid booking activation proposal');
   assertComponentsPreserved(authoritative,candidate,input.language??'en');assertFiltersPreserved(authoritative,candidate,input.language??'en');assertCalculatorsPreserved(authoritative,candidate,input.language??'en');
  }else if(richBlockEdit){
   const expected=prepareComponentAddition(authoritative,input.prompt,input.language??'en');
   if(!expected||result.mode!=='targeted-edit'||result.contextualEditing!==true||result.programRestore!==undefined||result.designRestore!==undefined||result.programEdit!==undefined||result.applicationEdit!==undefined||result.coordinatedEdit!==undefined||result.repairReport!==undefined||result.visualRepair!==undefined||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid rich component addition proposal');
   assertCalculatorsPreserved(authoritative,candidate,input.language??'en');assertFiltersPreserved(authoritative,candidate,input.language??'en');
  }else if(memoryRequest||result.programRestore!==undefined){
   if(!memoryRequest)throw TypeError('Invalid program memory proposal');
   const checkpoint=await versions[memoryRequest.tierMemory?'tierDecisionCheckpoint':'decisionCheckpoint'](token,id,memoryRequest.revision,history.revision),expected=prepareProgramMemoryRestore({request:memoryRequest,current:authoritative,checkpoint,language:input.language??'en',revision:history.revision});
   if(result.mode!=='targeted-edit'||result.contextualEditing!==true||result.restoredFrom!==expected.restoredFrom||JSON.stringify(result.programRestore)!==JSON.stringify(expected.programRestore)||JSON.stringify(result.programEdit)!==JSON.stringify(expected.programEdit)||JSON.stringify(result.operations)!==JSON.stringify(expected.operations)||JSON.stringify(result.focus)!==JSON.stringify(expected.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid program memory proposal');
  }else if(designRequest||result.designRestore!==undefined){
   if(!designRequest)throw TypeError('Invalid design memory proposal');
   const previous=await versions.get(token,id,designRequest.revision),expected=prepareHistoricalDesign({request:designRequest,current:authoritative,previous:previous.files,language:input.language??'en',revision:history.revision});
   if(result.mode!=='targeted-edit'||result.contextualEditing!==true||result.restoredFrom!==expected.restoredFrom||JSON.stringify(result.designRestore)!==JSON.stringify(expected.designRestore)||JSON.stringify(result.operations)!==JSON.stringify(expected.operations)||JSON.stringify(result.focus)!==JSON.stringify(expected.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid design memory proposal');
   assertComponentsPreserved(authoritative,candidate,input.language??'en');assertFiltersPreserved(authoritative,candidate,input.language??'en');assertCalculatorsPreserved(authoritative,candidate,input.language??'en');
  }else if(isApplicationEditRequest(input.prompt,input.language??'en')||result.applicationEdit!==undefined){
   const expected=prepareApplicationEdit(authoritative,input.prompt,input.language??'en',{projectId:id,revision:input.expectedRevision});
   if(!expected||result.mode!=='targeted-edit'||result.contextualEditing!==true||result.focus!==undefined||result.programEdit!==undefined||result.coordinatedEdit!==undefined||JSON.stringify(expected.applicationEdit)!==JSON.stringify(result.applicationEdit)||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid application edit proposal');
  }else if(isProgramEditRequest(input.prompt,input.language??'en',{files:authoritative,focus})||result.programEdit!==undefined||result.operations?.some(o=>programEditKinds.includes(o.kind))){
   const expected=prepareProgramEdit(authoritative,input.prompt,input.language??'en',{focus,projectId:id,revision:input.expectedRevision});
   if(!expected||result.mode!=='targeted-edit'||result.contextualEditing!==true||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.programEdit)!==JSON.stringify(result.programEdit)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid program edit proposal');
  }else if(isVisualRepairRequest(input.prompt)||result.visualRepair!==undefined||result.operations?.some(o=>o.kind==='visual-repair')){
   const expected=prepareVisualRepair(authoritative,input.prompt,input.language??'en');
   if(!expected||result.mode!=='targeted-edit'||result.contextualEditing!==true||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||JSON.stringify(expected.visualRepair)!==JSON.stringify(result.visualRepair)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid visual repair proposal');
  }else if(isCreativeRedesignRequest(input.prompt)||result.operations?.some(o=>o.kind==='creative-redesign')){
   const expected=prepareCreativeRedesign(authoritative,input.prompt,input.language??'en',{focus});
   if(!expected||result.mode!=='targeted-edit'||result.contextualEditing!==true||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid creative redesign proposal');
  }else if(isCoordinatedEditRequest(input.prompt,input.language??'en')||result.coordinatedEdit!==undefined){
   const expected=prepareCoordinatedEdit(authoritative,input.prompt,input.language??'en');
   if(!expected||result.mode!=='targeted-edit'||result.contextualEditing!==true||result.focus!==undefined||JSON.stringify(expected.coordinatedEdit)!==JSON.stringify(result.coordinatedEdit)||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid coordinated edit proposal');
  }else if(isRepairRequest(input.prompt)){
   const expected=prepareRepairProposal(authoritative,input.language??'en',focus,repairHistory);
   if(result.mode!=='targeted-edit'||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||JSON.stringify(expected.repairReport)!==JSON.stringify(result.repairReport)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid repair proposal');
   assertRepairComponentsPreserved(authoritative,candidate,input.language??'en',expected.repairReport,expected.operations);
   assertFiltersPreserved(authoritative,candidate,input.language??'en',{repairRuntime:expected.operations.some(o=>o.kind==='repair-filter-runtime')});
   assertRepairCalculationsPreserved(authoritative,candidate,input.language??'en',repairHistory,expected.repairReport);
  }else if(isCalculatorCreationRequest(input.prompt)||result.operations?.some(o=>o.kind==='add-calculator')){
   const expected=prepareCalculatorAddition(authoritative,input.prompt,input.language??'en');
   if(!expected||result.mode!=='targeted-edit'||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid calculator addition proposal');
  }else if((['faq','table','contact','choice','wizard','configurator'].includes(creationKind(input.prompt))||isCombinedComponentEdit(input.prompt,input.language??'en')||isFunctionalComponentEditRequest(input.prompt,input.language??'en')||isCalculationRuleRequest(input.prompt,input.language??'en')||isAdvancedFilterEditRequest(input.prompt,input.language??'en'))&&result.mode!=='targeted-edit'){throw TypeError('Invalid component edit proposal');
  }else if(result.mode==='targeted-edit'){
   if(['faq','table','contact','choice','wizard','configurator'].includes(creationKind(input.prompt))||isCombinedComponentEdit(input.prompt,input.language??'en')||isFunctionalComponentEditRequest(input.prompt,input.language??'en')||result.operations?.some(o=>componentKinds.includes(o.kind)||functionalComponentKinds.includes(o.kind))){
    const expected=prepareComponentEdit(authoritative,input.prompt,input.language??'en',{focus});
    if(!expected||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError('Invalid component edit proposal');
    if(!expected.operations.some(o=>filterEditKinds.includes(o.kind)))assertFiltersPreserved(authoritative,candidate,input.language??'en');if(!expected.operations.some(o=>calculationEditKinds.includes(o.kind)))assertCalculatorsPreserved(authoritative,candidate,input.language??'en');
   }else{
    assertComponentsPreserved(authoritative,candidate,input.language??'en');
   if(isAdvancedFilterEditRequest(input.prompt,input.language??'en')||isCalculationRuleRequest(input.prompt,input.language??'en')||result.operations?.some(o=>filterEditKinds.includes(o.kind)||calculationEditKinds.includes(o.kind))){
    // Recompute the exact authorized compound candidate against saved bytes
    // and saved focus. A claimed operation cannot authorize unrelated changes.
    const expected=editWebsiteContextually(input.prompt,authoritative,input.language??'en',{focus});
    if(!expected||JSON.stringify(expected.operations)!==JSON.stringify(result.operations)||JSON.stringify(expected.focus)!==JSON.stringify(result.focus)||Object.keys(candidate).length!==Object.keys(expected.files).length||Object.keys(expected.files).some(p=>candidate[p]!==expected.files[p]))throw TypeError(result.operations.some(o=>filterEditKinds.includes(o.kind))?'Invalid filter edit proposal':'Invalid calculation edit proposal');
   }else {assertFiltersPreserved(authoritative,candidate,input.language??'en',{allowAdd:result.operations?.every(o=>o.kind==='add-filter-list')===true,repairRuntime:result.operations?.some(o=>o.kind==='repair-filter-runtime')===true});assertCalculatorsPreserved(authoritative,candidate,input.language??'en',{repairRuntime:result.operations?.some(o=>o.kind==='repair-calculation-runtime')===true})}
   }
  }
  const dependencyImpact=compareSourceDependencies(authoritative,candidate);
  if(!dependencyImpact.scanComplete||dependencyImpact.newIssueCount>0)throw TypeError('New broken source dependencies');
  const functionalImpact=compareFunctionalImpact(authoritative,candidate);
  if(functionalImpact.newIssueCount>0)throw TypeError('New invalid functional dependencies');
  let collectionRepairVerification;
  if(!richBlockEdit&&isRepairRequest(input.prompt)&&(needsCollectionRetest(authoritative)||needsCollectionRetest(candidate))){
   collectionRepairVerification=await withCollectionQA(()=>verifyCollectionRepair({original:authoritative,candidate,projectId:id,sourceRevision:input.expectedRevision,language:input.language??'en',createRuntime:createPersistentRuntime}));
  }
  let quality,repairCycle,developmentCycle;const filterRepair=result.operations?.some(o=>o.kind==='repair-filter-runtime')===true&&filterPaginationStyleState(candidate).required;const advancedFilter=result.operations?.some(o=>['filter-pagination','filter-reorder-entry'].includes(o.kind))===true;
  if(isRepairRequest(input.prompt)&&result.repairReport&&(input.verifyProposal===true||filterRepair||result.repairReport.generatedRecovery===true)){repairCycle=describeRepairCycle(authoritative,candidate,input.expectedRevision,result.repairReport);if(repairCycle.after.findingCount){const unresolved=unresolvedTransferQuestion(candidate,input.expectedRevision,input.language??'en');throw clarificationError(unresolved??[{en:'The candidate has unresolved diagnostic findings. No changes were saved.',sq:'Propozimi ende ka probleme të pazgjidhura. Nuk u ruajt asnjë ndryshim.',fr:'La proposition présente des problèmes non résolus. Aucune modification enregistrée.'}[input.language??'en']])}}
  if(advancedFilter||filterRepair||designRequest||collectionRepairVerification||input.verifyProposal===true||result.programEdit!==undefined||result.applicationEdit!==undefined||isVisualRepairRequest(input.prompt)||isCreativeRedesignRequest(input.prompt)||result.repairReport?.historyRevision||result.repairReport?.generatedRecovery===true||result.repairReport?.runtimeUpgraded===true){
   quality=proposalQualityPlan(job.owner,id,candidate,input.expectedRevision);
   quality.errorIntelligence=diagnoseSavedRevision(candidate,input.expectedRevision);
   if(repairCycle&&!quality.staticPassed)throw clarificationError([{en:'The repaired candidate did not pass preflight. No changes were saved.',sq:'Propozimi i riparuar nuk kaloi kontrollin paraprak. Nuk u ruajt asnjë ndryshim.',fr:'La proposition réparée n’a pas passé le contrôle préalable. Aucune modification enregistrée.'}[input.language??'en'],...quality.issues.slice(0,8).map(x=>[x.path,x.code].filter(Boolean).join(' · '))]);
   if(result.visualRepair?.version===2){if(input.expectedRevision<1)throw TypeError('Save the current version before improving design quality');quality.comparison='saved-source';if(quality.staticPassed&&!proposalQualityPlan(job.owner,id,authoritative,input.expectedRevision).staticPassed)throw Error('Baseline quality unavailable')}
   if(!quality.staticPassed){try{const repair=prepareRepairProposal(candidate,input.language??'en',result.focus);quality.suggestedRepairs=repair.repairReport.fixes.slice(0,20)}catch{}}
  }
  if((advancedFilter||filterRepair||input.verifyProposal===true||result.applicationEdit!==undefined||result.repairReport?.fixes?.some(f=>['repair-configurator-controls','repair-wizard-controls','repair-table-controls','repair-faq-controls'].includes(f.code)))&&quality){
   developmentCycle=await orchestrateDevelopment({projectId:id,revision:input.expectedRevision,before:authoritative,candidate,quality,repairCycle,collectionRepairVerification,backendCheck:publicationBackendQA});
   if(quality.staticPassed&&!developmentCycle.readyForBrowser){
    // No browser receipt can be issued for inconclusive or failed backend tests.
    if(repairCycle)throw clarificationError([{en:'Candidate backend verification did not pass. No changes were saved.',sq:'Verifikimi i backend-it të propozimit nuk kaloi. Nuk u ruajt asnjë ndryshim.',fr:'La vérification du backend de la proposition a échoué. Aucune modification enregistrée.'}[input.language??'en']]);
    quality.staticPassed=false;quality.issues=[{code:'candidate_backend_failed'}];quality.issueCount=1;
   }
  }
  const proposalId=proposals.issue({owner:job.owner,projectId:id,revision:input.expectedRevision,before:authoritative,result,quality,developmentCycle});
  return {...result,proposalId,dependencyImpact,functionalImpact,...(developmentCycle?{developmentCycle}:{}),...(repairCycle?{repairCycle}:{}),...(collectionRepairVerification?{collectionRepairVerification}:{}),...(quality?{qualityVerification:quality}:{})};
 });
 }finally{clearTimeout(timer);active--;work.then(releaseGeneration,releaseGeneration)}
 },
 cleanupTemporary:async()=>{const result=await storage.cleanupTemporary();await insights.cleanupTemporary().catch(()=>{});for(const job of await registry.abandonedGenerations())await cleanGeneration(job.owner,job.id).catch(()=>{});for(const job of await registry.abandonedRecoveries())await cleanRecovery(job.owner,job.id).catch(()=>{});return result},
 diagnostics:()=>({active,maxConcurrent,pending:pending+traffic.pending()+insights.pending()+scheduler.snapshot().waiting,generationQueue:scheduler.snapshot(),startupRecovery:{...startupRecovery},registry:registry.diagnostics()})
 });
}
