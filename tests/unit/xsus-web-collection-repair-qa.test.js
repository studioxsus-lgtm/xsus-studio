// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {checkedCollectionRepairVerification,collectionRepairLines,needsCollectionRepairVerification} from '../../assets/js/xsus-web/workspace/collection-repair-qa.mjs';
import {createUnifiedWorkspace} from '../../assets/js/xsus-web/workspace/unified-workspace.mjs';
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',cid='111111111111111111111111';
const before={version:1,projectId:id,sourceRevision:2,mode:'isolated-saved-source',productionDataChanged:false,externalRequests:false,collections:0,status:'failed',counts:{passed:0,failed:1,inconclusive:0,notApplicable:0},tests:[{code:'source-contract',status:'failed',reason:'schema_invalid'}]};
const after={...before,mode:'isolated-repair-candidate',collections:1,status:'passed',counts:{passed:2,failed:0,inconclusive:0,notApplicable:1},tests:[{code:'source-contract',status:'passed'},{code:'valid-create',status:'passed',collectionId:cid,title:'Requests',path:'index.html'},{code:'client-isolation',status:'not_applicable',reason:'not_applicable'}]};
const proof={version:1,mode:'isolated-repair-retest',before,after};
it('checks exact project/revision, isolated candidate status, real counts and distinguishes saved and unsaved source',()=>{
 expect(checkedCollectionRepairVerification(proof,id,2)).toEqual(proof);
 const lines=collectionRepairLines(proof,k=>k).join('\n');expect(lines).toContain('Isolated backend tests before repair: Passed: 0 · Failed: 1');expect(lines).toContain('Isolated backend retest of proposed code: Passed: 2 · Failed: 0');expect(lines).toContain('Existing user grants require renewal');
 for(const bad of [{...proof,before:{...before,projectId:'other'}},{...proof,after:{...after,mode:'isolated-saved-source'}},{...proof,after:{...after,sourceRevision:1}},{...proof,after:{...after,counts:{...after.counts,failed:1}}},{...proof,after:{...after,productionDataChanged:true}},{...proof,after:{...after,collections:0}}]){
  expect(()=>checkedCollectionRepairVerification(bad,id,2)).toThrow();
 }
});
const schema='{"version":1,"title":"Requests"}',escaped=schema.replace(/"/g,'&quot;'),good={'index.html':'<html><head><title>QA</title></head><body><main><h1>QA</h1><section class="xs-data-collection" data-xs-collection="'+escaped+'" id="xs-collection-'+cid+'"><h2>Requests</h2></section></main></body></html>'},bad={'index.html':good['index.html'].replace('data-xs-collection="'+escaped+'"','data-xs-collection="broken"')};
const report={method:'static',beforeCount:1,afterCount:0,truncated:false,historyRevision:1,generatedRecovery:true,fixes:[{path:'index.html',code:'repair-collection-definition',componentId:'xs-collection-'+cid}]};
const proposal={baseRevision:2,reviewRequired:true,executable:false,publicationAuthorized:false,mode:'targeted-edit',contextualEditing:true,files:good,operations:[{kind:'repair-generated-code',path:'index.html'}],repairReport:report,proposalId:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',qualityVerification:{version:1,required:true,sourceRevision:2,pages:['index.html'],staticPassed:true,issues:[],issueCount:0}};
it('requires verification for repairs involving a generated collection, not an ordinary content edit',()=>{
 expect(needsCollectionRepairVerification(proposal,bad)).toBe(true);
 expect(needsCollectionRepairVerification({...proposal,repairReport:undefined},bad)).toBe(false);
 expect(needsCollectionRepairVerification({...proposal,repairReport:{fixes:[]},files:{'index.html':'<p>Site</p>'}},{'index.html':'<p>Site</p>'})).toBe(false)
});
it('production workspace rejects absent, foreign, or failed backend proof; preserves valid report for review',async()=>{
 const json=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
 const variants=[undefined,{...proof,after:{...after,projectId:'wrong'}},{...proof,after:{...after,status:'failed'}},proof];
 for(const verification of variants){
  const app=createUnifiedWorkspace({baseUrl:'https://engine.example',getToken:async()=>'qa',requireProposalVerification:true,fetchImpl:async(url,options)=>{
   const path=new URL(url).pathname;
   if(path.endsWith('/versions'))return json({version:1,revision:2,versions:[{revision:1},{revision:2}]});
   if(path.endsWith('/versions/2'))return json({revision:2,files:bad});
   if(path.endsWith('/regenerate'))return json({...proposal,...(verification?{collectionRepairVerification:verification}:{})});
   throw Error('Unexpected '+path)
  }});
  await app.open(id,{name:'QA',language:'en'});
  if(verification!==proof){await expect(app.workspace.prepare('Check and repair website errors')).rejects.toThrow();expect(app.workspace.snapshot().proposal).toBeNull()}
  else {await app.workspace.prepare('Check and repair website errors');expect(app.workspace.snapshot().proposal.collectionRepairVerification).toEqual(proof);expect(app.workspace.snapshot().revision).toBe(2);expect(app.workspace.snapshot().source.files).toEqual(bad)}
 }
});
