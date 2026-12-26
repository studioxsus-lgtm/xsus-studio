// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {compareDesignRepair,suggestDesignRepairs} from '../../assets/js/xsus-web/workspace/design-repair-verification.mjs';
import {proposalQualityPassed,qualityInput,checkedProposalPlan} from '../../assets/js/xsus-web/workspace/proposal-quality.mjs';
import {mountQualityAudit,qualityOutcome,checkedQualityMeasurement} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
import {repairComparisonText} from '../../assets/js/xsus-web/workspace/design-quality-view.mjs';
const d={version:1,readingChecked:8,smallText:0,lineHeightChecked:8,tightLineHeight:0,measureChecked:4,wideLines:0,headingChecked:1,weakHeading:1,layoutPairs:3,overlapPairs:0,truncated:false};
const v={version:1,contrastChecked:4,contrastIssues:0,contrastUncertain:6,clippedText:0,targetsChecked:4,smallTargets:0,navigationChecks:1,navigationFailures:0,truncated:false};
const ev=(width,after=false,x={})=>({type:'xsus-layout-v1',qualityVersion:1,ready:true,width,scrollWidth:width,errors:0,images:1,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:4,smallControls:0,mainCount:1,headingCount:1,visual:after?{...v,contrastChecked:9,contrastUncertain:1}:v,design:after?{...d,weakHeading:0}:d,...x});
const id='qa',uuid='11111111-1111-4111-8111-111111111111',receipt='22222222-2222-4222-8222-222222222222';
const proposal={proposalId:uuid,visualRepair:{version:2,targets:[{path:'index.html',kinds:['heading','contrast']}]},qualityVerification:{version:1,required:true,sourceRevision:1,pages:['index.html'],staticPassed:true,issues:[],issueCount:0,comparison:'saved-source'}};
const result=()=>({id,signature:JSON.stringify(qualityInput(proposal,1)),status:'complete',passed:true,total:3,qualityReceipt:receipt,rows:[['mobile',390],['tablet',768],['desktop',1280]].map(([device,width])=>({path:'index.html',width,device,status:'passed',issues:[],evidence:checkedQualityMeasurement(ev(width,true),width),baseline:{status:'passed',issues:[],evidence:checkedQualityMeasurement(ev(width),width)}}))});
it('selects measured below-target issues and accepts only complete non-regressing before/after improvement',()=>{
 const r=result(),plan=suggestDesignRepairs(r.rows.map(x=>({...x,evidence:x.baseline.evidence})));expect(plan).toEqual(proposal.visualRepair.targets);
 const comparison=compareDesignRepair(r,plan);expect(comparison.verified).toBe(true);expect(comparison.before).toBeLessThan(comparison.after);expect(proposalQualityPassed(proposal,id,1,r)).toBe(true);
 for(const edit of [x=>delete x.rows[0].baseline,x=>x.rows.forEach(row=>row.evidence=row.baseline.evidence),x=>x.rows[1].evidence={...x.rows[1].evidence,visual:{...x.rows[1].evidence.visual,clippedText:1}},x=>x.rows[2].evidence={...x.rows[2].evidence,controls:3},x=>x.signature='stale',x=>delete x.qualityReceipt]){
  const a=structuredClone(r);edit(a);expect(proposalQualityPassed(proposal,id,1,a)).toBe(false)
 }
 document.documentElement.lang='sq';expect(repairComparisonText(document,comparison)).toContain('Përmirësimi i matur u verifikua');expect(repairComparisonText(document,null)).toContain('ruajtja është bllokuar');
});
it('runs exact baseline and candidate in same viewports, then refuses absent baseline and stale plan',async()=>{
 HTMLDialogElement.prototype.showModal=function(){this.open=true};HTMLDialogElement.prototype.close=function(){this.open=false};document.body.replaceChildren();
 const input=qualityInput(proposal,1),base='<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="form-action \'none\'"></head><body>BASE</body></html>',after=base.replace('BASE','AFTER');
 const result=[],measures=[],payload=(i,x)=>({projectId:i,verificationMode:'proposal',proposalId:uuid,sourceRevision:1,operationsRevision:0,expectedRelease:null,publicAccess:false,submissionsEnabled:false,options:{includeCatalog:false,includeOrders:false,indexable:false},comparison:'saved-source',baseline:x.paths.map(path=>({path,html:base})),pages:x.paths.map(path=>({path,html:after})),qualityReceipt:receipt});
 const view=mountQualityAudit({document,fetchBatch:async(i,x)=>payload(i,x),onUpdate:r=>result.push(r),measure:async({html,device})=>{measures.push([html.includes('BASE'),device.width]);return qualityOutcome(checkedQualityMeasurement(ev(device.width,html.includes('AFTER')),device.width))}});
 view.start({id,input,pages:['index.html'],compareBaseline:true});await new Promise(r=>setTimeout(r,15));expect(result.at(-1).status).toBe('complete');expect(measures).toEqual([[true,390],[false,390],[true,768],[false,768],[true,1280],[false,1280]]);expect(proposalQualityPassed(proposal,id,1,result.at(-1))).toBe(true);view.dispose();
 const missing=[],bad=mountQualityAudit({document,fetchBatch:async(i,x)=>{const a=payload(i,x);delete a.baseline;return a},onUpdate:r=>missing.push(r),measure:async()=>{throw Error('must not mount')}});bad.start({id,input,pages:['index.html'],compareBaseline:true});await new Promise(r=>setTimeout(r,15));expect(missing.at(-1).status).toBe('failed');bad.dispose();
 expect(()=>checkedProposalPlan({...proposal.qualityVerification,comparison:'fake'},{'index.html':'<html></html>'},uuid)).toThrow('Invalid proposal quality plan');
});
