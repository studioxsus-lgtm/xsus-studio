// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {checkedProposalPlan,proposalQualityPassed,qualityInput} from '../../assets/js/xsus-web/workspace/proposal-quality.mjs';
import {checkedQualityMeasurement,qualityOutcome,checkQualityBatch,mountQualityAudit,qualityDevices} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
import {createWorkspaceController} from '../../assets/js/xsus-web/workspace/workspace-controller.mjs';
const id='11111111-1111-4111-8111-111111111111',proposalId='22222222-2222-4222-8222-222222222222',receipt='33333333-3333-4333-8333-333333333333';
const before={'index.html':'<html><title>Home</title><body>Home</body></html>','about.html':'<html><title>About</title><body>About</body></html>'},files={...before,'index.html':before['index.html'].replace('Home</body>','Changed</body>')};
const plan={version:1,required:true,sourceRevision:1,pages:['about.html','index.html'],staticPassed:true,issues:[],issueCount:0};
const proposal={proposalId,qualityVerification:plan};
const input=qualityInput(proposal,1),html="<!doctype html><html><head><meta http-equiv=\"Content-Security-Policy\" content=\"form-action 'none'\"></head><body>QA private page</body></html>";
const evidence=width=>checkedQualityMeasurement({type:'xsus-layout-v1',qualityVersion:1,ready:true,width,scrollWidth:width,errors:0,images:1,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:2,smallControls:0,mainCount:1,headingCount:1},width);
const proof={id,signature:JSON.stringify(input),status:'complete',passed:true,total:6,rows:plan.pages.flatMap(path=>qualityDevices.map(device=>({path,device:device.name,width:device.width,...qualityOutcome(evidence(device.width))}))),qualityReceipt:receipt};
it('verifies exact candidate revision, full device coverage, no stale or failed evidence',()=>{
 expect(checkedProposalPlan(plan,files,proposalId)).toEqual(plan);
 expect(proposalQualityPassed(proposal,id,1,proof)).toBe(true);
 for(const bad of [{...proof,qualityReceipt:undefined},{...proof,rows:proof.rows.slice(1)},{...proof,rows:[...proof.rows.slice(1),proof.rows[1]]},{...proof,status:'cancelled'},{...proof,signature:'stale'},{...proof,rows:[{...proof.rows[0],evidence:{...proof.rows[0].evidence,errors:1}},...proof.rows.slice(1)]}])expect(proposalQualityPassed(proposal,id,1,bad)).toBe(false);
 expect(()=>checkedProposalPlan({...plan,pages:['index.html']},files,proposalId)).toThrow('Invalid proposal quality plan');
});
it('controller prevents direct acceptance or save before actual proposal quality and passes exact server receipt only on success',async()=>{
 const save=vi.fn(async()=>({revision:2})),workspace=createWorkspaceController({versions:{list:async()=>({revision:1}),get:async()=>({files:before}),save},propose:async()=>({files,proposalId,qualityVerification:plan,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'headline',path:'index.html'}]})});
 await workspace.open(id);await workspace.prepare('Change title');const base=workspace.snapshot().proposal.baseRevision;
 expect(()=>workspace.accept(base)).toThrow('Proposal verification required');
 expect(()=>workspace.acceptAndSave(base)).toThrow('Proposal verification required');
 expect(()=>workspace.acceptAndSave(base,{...proof,passed:false})).toThrow('Proposal verification required');
 expect(workspace.snapshot().revision).toBe(1);expect(save).not.toHaveBeenCalled();
 await workspace.acceptAndSave(base,proof);
 expect(save).toHaveBeenCalledWith(id,files,1,proposalId,receipt);expect(workspace.snapshot().revision).toBe(2);
});
it('candidate quality batch refuses stale or public saved-page previews, and a failed browser run cannot approve',async()=>{
 HTMLDialogElement.prototype.showModal=function(){this.open=true};HTMLDialogElement.prototype.close=function(){this.open=false};document.body.replaceChildren();
 const batch=x=>({projectId:id,publicAccess:false,submissionsEnabled:false,verificationMode:'proposal',proposalId,qualityReceipt:receipt,sourceRevision:1,operationsRevision:0,expectedRelease:null,options:{includeCatalog:false,includeOrders:false,indexable:false},pages:x.paths.map(path=>({path,html}))});
 expect(checkQualityBatch(batch({...input,paths:plan.pages}),id,input,plan.pages)).toHaveLength(2);
 expect(()=>checkQualityBatch({...batch({...input,paths:plan.pages}),proposalId:'different'},id,input,plan.pages)).toThrow('Invalid proposal quality preview');
 let result;
 const view=mountQualityAudit({document,fetchBatch:async(_id,x)=>batch(x),onUpdate:r=>result=r,measure:async({device})=>qualityOutcome({...evidence(device.width),errors:device.name==='tablet'?1:0})});
 view.start({id,input,pages:plan.pages});await new Promise(r=>setTimeout(r,0));
 expect(result.status).toBe('complete');expect(result.rows).toHaveLength(6);expect(result.passed).toBe(false);expect(proposalQualityPassed(proposal,id,1,result)).toBe(false);view.dispose();
});
it('production workspace requests verification and fails closed if an older engine omits the plan',async()=>{
 const {createUnifiedWorkspace}=await import('../../assets/js/xsus-web/workspace/unified-workspace.mjs');
 let request;const json=x=>new Response(JSON.stringify(x),{status:200,headers:{'Content-Type':'application/json'}});
 const app=createUnifiedWorkspace({baseUrl:'https://example.test',getToken:async()=> 'test',requireProposalVerification:true,fetchImpl:async(url,options)=>{
  if(url.pathname.endsWith('/versions'))return json({revision:1});
  if(url.pathname.endsWith('/versions/1'))return json({revision:1,files:before});
  request=JSON.parse(options.body);return json({files,proposalId,baseRevision:1,mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false});
 }});
 await app.open(id,{name:'QA',language:'en'});await expect(app.workspace.prepare('Edit')).rejects.toThrow('Proposal verification unavailable');expect(request.verifyProposal).toBe(true);expect(app.workspace.snapshot().proposal).toBeNull();
});
it('visual repair cannot save if the measured target issue remains, the evidence is absent or navigation was untested',()=>{
 const v={version:1,contrastChecked:10,contrastIssues:0,contrastUncertain:2,clippedText:0,targetsChecked:3,smallTargets:0,navigationChecks:1,navigationFailures:0,truncated:false};
 const p={...proposal,visualRepair:{version:1,targets:[{path:'index.html',kinds:['overflow','clipping','targets','navigation']}]}};
 const withVisual={...proof,rows:proof.rows.map(r=>({...r,evidence:{...r.evidence,visual:{...v,navigationChecks:r.device==='mobile'?1:0}}}))};
 expect(proposalQualityPassed(p,id,1,withVisual)).toBe(true);
 expect(proposalQualityPassed(p,id,1,proof)).toBe(false);
 for(const edit of [{clippedText:1},{smallTargets:1},{navigationFailures:1},{navigationChecks:0},{truncated:true}]){
  const failed={...withVisual,rows:withVisual.rows.map(r=>r.path==='index.html'&&r.device==='mobile'?{...r,evidence:{...r.evidence,visual:{...r.evidence.visual,...edit}}}:r)};
  expect(proposalQualityPassed(p,id,1,failed)).toBe(false);
 }
});
it('visual browser reports validate numeric evidence and distinguish diagnostic warnings from actual failures',()=>{
 const raw={type:'xsus-layout-v1',qualityVersion:1,...evidence(390),visual:{version:1,contrastChecked:5,contrastIssues:1,contrastUncertain:3,clippedText:1,targetsChecked:3,smallTargets:2,navigationChecks:1,navigationFailures:1,truncated:false}};
 const checked=checkedQualityMeasurement(raw,390);expect(checked.visual.contrastIssues).toBe(1);const result=qualityOutcome(checked);
 expect(result.issues).toEqual(['clipped_text','navigation_failure']);expect(result.warnings).toEqual(['small_controls','low_contrast']);
 expect(checkedQualityMeasurement({...raw,visual:{...raw.visual,smallTargets:4}},390)).toBeNull();
});
