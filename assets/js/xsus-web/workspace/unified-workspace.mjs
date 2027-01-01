import {checkedCollectionRepairVerification,needsCollectionRepairVerification} from './collection-repair-qa.mjs?v=161';
import {tableSortScript} from './table-sort-preview-runtime.mjs?v=62';
import {createWebClient} from './browser-client.mjs?v=172';
import {createWorkspaceController} from './workspace-controller.mjs?v=173';
import {importArchiveBlob} from './archive-import.mjs';
export function createUnifiedWorkspace({baseUrl,getToken,fetchImpl,requireProposalVerification=false}={}){
 const client=createWebClient({baseUrl,getToken,fetchImpl});
 let metadata=null,busy=false,epoch=0;
 const workspace=createWorkspaceController({
 versions:{list:client.listVersions,get:client.getVersion,save:client.saveVersion,restore:client.restoreVersion,clearFocus:client.clearProjectFocus,applyIntelligentSeo:client.applyIntelligentSeo},
 propose:async input=>{
 const state=workspace.snapshot();
 if(!metadata||!state.id)throw Error('Workspace unavailable');
 const result=await client.proposeVersion(state.id,{name:metadata.name,language:metadata.language,prompt:input.prompt,files:input.files,expectedRevision:state.revision,...(requireProposalVerification?{verifyProposal:true}:{}),...(state.memory?.focusManaged?{focus:state.focus??null}:input.focus?{focus:input.focus}:{})});
 if(result?.baseRevision!==state.revision||result.reviewRequired!==true||result.executable!==false||result.publicationAuthorized!==false||!['targeted-edit','replacement-draft'].includes(result.mode))throw Error('Invalid proposal contract');
 if(result.developmentCycle&&result.developmentCycle.projectId!==state.id)throw Error('Invalid development cycle');
 if(requireProposalVerification&&(result.qualityVerification?.required!==true||result.qualityVerification.sourceRevision!==state.revision))throw Object.assign(Error('Proposal verification unavailable'),{code:'Proposal verification unavailable'});
 if(result.collectionRepairVerification!==undefined||requireProposalVerification&&needsCollectionRepairVerification(result,input.files)){
  if(!result.repairReport||!result.qualityVerification?.required)throw Error('Invalid collection repair verification');
  checkedCollectionRepairVerification(result.collectionRepairVerification,state.id,state.revision);
 }
 if(result.mode==='targeted-edit'){
  const removed=Object.keys(input.files).filter(p=>!Object.hasOwn(result.files??{},p));
  const authorizedRuntimeRemoval=removed.length===1&&removed[0]==='xs-table-sort.js'&&input.files[removed[0]]===tableSortScript&&result.operations?.some(o=>o.kind==='component-table-sort')&&JSON.stringify(result.removedPaths)===JSON.stringify(removed)&&!Object.values(result.files??{}).some(v=>typeof v==='string'&&/<script\b[^>]*\bsrc="(?:[^"]*\/)?xs-table-sort\.js"/i.test(v));
  if(!result.contextualEditing||removed.length&&!authorizedRuntimeRemoval)throw Error('Invalid contextual proposal');
 }
 return result;
 }
 });
 async function run(fn){if(busy||workspace.snapshot().busy)throw Error('Operation in progress');if(workspace.snapshot().dirty)throw Error('Unsaved changes');busy=true;const e=epoch;try{return await fn(()=>{if(e!==epoch)throw Error('Session changed')})}finally{if(e===epoch)busy=false}}
 async function load(id,details,check){
 if(!details||typeof details.name!=='string'||!details.name.trim()||details.name.length>120||!['en','sq','fr'].includes(details.language??'en'))throw TypeError('Invalid project details');
 const history=await client.listVersions(id);check();
 const initial=history.revision?undefined:(await importArchiveBlob(await client.download(id))).files;check();
 await workspace.open(id,initial);check();
 metadata={name:details.name,language:details.language??'en'};
 if(workspace.snapshot().dirty){await workspace.save();check();}
 return workspace.snapshot();
 }
 return Object.freeze({
 workspace,
 proposalQuality:Object.freeze({preview(id,input){
  const s=workspace.snapshot(),p=s.proposal;
  if(s.id!==id||s.dirty||s.busy||!p||!p.qualityVerification?.staticPassed||p.proposalId!==input.proposalId||s.revision!==input.sourceRevision||!Array.isArray(input.paths)||input.paths.length<1||input.paths.length>4)throw Error('Revision conflict');
  return client.previewProposalQuality(id,{proposalId:p.proposalId,sourceRevision:s.revision,files:p.files,paths:input.paths});
 }}),
 publication:Object.freeze({async verifyPublicRelease(id,state,prior){if(workspace.snapshot().id!==id)throw Error('Workspace unavailable');const result=await client.verifyPublicRelease(id,state,prior),current=await client.getPublication(id);if(!current.published||current.release!==state.release)throw Error('Revision conflict');return result},get(id){if(workspace.snapshot().id!==id)throw Error('Workspace unavailable');return client.getPublication(id)},check(id,input){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.proposal||s.revision!==input.sourceRevision)throw Error('Revision conflict');return client.checkPublication(id,input)},preview(id,input){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.proposal||s.revision!==input.sourceRevision)throw Error('Revision conflict');return client.previewPublication(id,input)},qualityPreview(id,input){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.proposal||s.revision!==input.sourceRevision||!Array.isArray(input.paths)||input.paths.length<1||input.paths.length>4)throw Error('Revision conflict');return client.previewPublication(id,input)},mutate(id,input){const s=workspace.snapshot();if(s.id!==id||['publish','smart-publish'].includes(input.action)&&(s.dirty||s.busy||s.proposal||s.revision!==input.sourceRevision))throw Error('Revision conflict');return client.mutatePublication(id,input)},url:client.publicationUrl}),
 media:Object.freeze({get(id){if(workspace.snapshot().id!==id)throw Error('Workspace unavailable');return client.getMedia(id)},mutate(id,input){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.proposal)throw Error('Revision conflict');return client.mutateMedia(id,input)}}),
 seoIntelligence:Object.freeze({get(id){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.proposal||s.busy)throw Error('Revision conflict');return client.getIntelligentSeo(id)},apply(id,input){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.proposal||s.busy||s.revision!==input.expectedRevision)throw Error('Revision conflict');return workspace.applyIntelligentSeo(input)}}),
 monitoring:Object.freeze({get(id){if(workspace.snapshot().id!==id)throw Error('Workspace unavailable');return client.getMonitoring(id)},mutate(id,input){const s=workspace.snapshot();if(s.id!==id||s.busy)throw Error('Revision conflict');return client.mutateMonitoring(id,input)}}),
 backups:Object.freeze({list(id){if(workspace.snapshot().id!==id)throw Error('Workspace unavailable');return client.listBackups(id)},mutate(id,input){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.proposal||input.action==='create'&&s.revision!==input.expectedSourceRevision)throw Error('Revision conflict');return client.mutateBackups(id,input)},download(id,backupId){if(workspace.snapshot().id!==id)throw Error('Workspace unavailable');return client.downloadBackup(id,backupId)}}),
 analytics:Object.freeze({get(id){if(workspace.snapshot().id!==id)throw Error('Workspace unavailable');return client.getAnalytics(id)}}),
 businessAccess:Object.freeze({get:client.getBusinessAccess,mutate:client.mutateBusinessAccess,portal:client.getBusinessPortal,submit:client.mutateBusinessPortal}),
 access:Object.freeze({get:client.getAccess,mutate:client.mutateAccess,portal:client.getPortal,submit:client.mutatePortal}),
 collections:Object.freeze({dashboard(id,key){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.proposal)throw Error('Workspace unavailable');return client.getGeneratedDashboard(id,key)},api(id,key,page){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.proposal)throw Error('Workspace unavailable');return client.getGeneratedApi(id,key,page)},report(id,collection,report){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.proposal)throw Error('Workspace unavailable');return client.getCollectionReport(id,collection,report)},test(id,input){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.proposal||s.revision!==input.sourceRevision)throw Error('Revision conflict');return client.testCollections(id,input)},get(id){if(workspace.snapshot().id!==id)throw Error('Workspace unavailable');return client.getCollections(id)},mutate(id,input){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.proposal||s.revision!==input.sourceRevision)throw Error('Revision conflict');return client.mutateCollections(id,input)}}),
 operations:Object.freeze({get(id){if(workspace.snapshot().id!==id)throw Error('Workspace unavailable');return client.getOperations(id)},mutate(id,input){const s=workspace.snapshot();if(s.id!==id||s.dirty||s.busy||s.revision!==input.sourceRevision)throw Error('Revision conflict');return client.mutateOperations(id,input)}}),
 list:client.list,
 storageUsage:client.storageUsage,
 optimizeStorage:client.optimizeStorage,
 manageProject(id,input){return run(async check=>{
  const before=workspace.snapshot();if(before.proposal||input.action==='save'&&(before.id!==id||before.revision!==input.sourceRevision))throw Error('Revision conflict');
  const result=await client.manageProject(id,input);check();
  if(result?.id!==id||!Number.isSafeInteger(result.revision)||result.revision!==input.expectedRevision+1||result.status!==(input.action==='trash'?'trashed':'completed'))throw Error('Invalid project response');
  if(input.action==='save'){
   if(result.name!==input.name.trim()||result.language!==input.language)throw Error('Invalid project response');
   metadata={name:result.name,language:result.language};
  }
  if(input.action==='trash'&&before.id===id){metadata=null;workspace.reset()}
  return result
 })},
 generate(input,{onProgress}={}){return run(async check=>{
  // The response is synchronous at the server boundary. Report only completed
  // boundaries, not invented analysis/design percentages or time estimates.
  const report=key=>{try{onProgress?.(key)}catch{}};
  report('server');const result=await client.generate(input);check();if(result?.job?.status!=='completed'||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(result.job.id??''))throw Error('Draft unavailable');
  report('load');const draft=await load(result.job.id,input,check);check();report('studio');return draft
 })},
 open(id,details){return run(check=>load(id,details,check))},
 downloadOriginal(){const id=workspace.snapshot().id;if(!id)throw Error('Workspace unavailable');return client.download(id)},
 reset(){epoch++;busy=false;metadata=null;workspace.reset()},
 snapshot:()=>({busy:busy||workspace.snapshot().busy,metadata:metadata?{...metadata}:null,workspace:workspace.snapshot()})
 });
}
