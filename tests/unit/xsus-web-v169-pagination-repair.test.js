import {test,expect} from 'vitest';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {filterScriptV2,filterPaginationCss,filterPaginationStyleRestored} from '../../assets/js/xsus-web/workspace/filter-preview-runtime.mjs';
import {sourceDigest} from '../../assets/js/xsus-web/workspace/self-repair-cycle-view.mjs';
import {checkedFunctionalImpact} from '../../assets/js/xsus-web/workspace/functional-impact.mjs';
const prior={'index.html':'<!doctype html><html lang="en"><head><title>Home</title></head><body><main><h1>Home</h1><section data-xs-filter="1" aria-labelledby="xs-filter-1"><h2 id="xs-filter-1">Directory</h2><div class="xs-filter-pagination" data-xs-filter-page-size="2"></div></section></main></body></html>','design.css':'body{color:black}\n/* owner note */','xs-filter.js':filterScriptV2};
const good={...prior,'design.css':'body{color:black}'+filterPaginationCss+'\n/* owner note */'};
const projectId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',proposalId='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',revision=2;
const findings=[{stage:'source',path:'design.css',code:'filter_pagination_style_missing'}];
const diagnostic=rows=>({version:1,sourceRevision:revision,method:'saved-source-and-finite-transfer-search',complete:true,findingCount:rows.length,findings:rows,truncated:false});
const quality={version:1,required:true,sourceRevision:revision,pages:['index.html'],staticPassed:true,issues:[],issueCount:0,errorIntelligence:diagnostic([])};
const impact={version:1,method:'static-functional',complete:false,truncated:false,beforeCount:1,afterCount:1,unchangedDefinitionCount:0,changedCount:1,relationshipCount:0,runtimeEffectCount:0,capabilityChangeCount:0,reviewPageCount:1,beforeIssueCount:1,afterIssueCount:0,newIssueCount:0,changes:[{path:'index.html',kind:'filter',id:'xs-filter-1',title:'Directory',change:'updated',aspects:['runtime-connection']}],relationships:[],runtimeEffects:[],capabilityChanges:[],reviewPages:['index.html']};
async function proposal(files=good){
 const source=await sourceDigest(prior),candidate=await sourceDigest(files);
 return {files,reviewRequired:true,executable:false,contextualEditing:true,proposalId,operations:[{kind:'repair-filter-runtime',path:'design.css'}],repairReport:{beforeCount:1,afterCount:0,truncated:false,method:'static',historyRevision:1,fixes:[{path:'design.css',code:'repair-filter-runtime'}]},qualityVerification:quality,functionalImpact:impact,repairCycle:{version:1,sourceRevision:revision,mode:'diagnose-repair-retest',attempts:1,before:diagnostic(findings),after:diagnostic([]),changedFiles:['design.css'],sourceDigest:source,candidateDigest:candidate,browserRequired:true,saved:false},developmentCycle:{version:1,projectId,sourceRevision:revision,mode:'verified-development',sourceDigest:source,candidateDigest:candidate,sourcePassed:true,repairAttempts:1,backend:{version:1,projectId,sourceRevision:revision,mode:'isolated-development-candidate',productionDataChanged:false,externalRequests:false,collections:0,status:'not_applicable',counts:{passed:0,failed:0,inconclusive:0,notApplicable:1},tests:[{code:'source-contract',status:'not_applicable',reason:'not_applicable'}]},optimization:{version:1,mode:'target-aware-runtime-delivery',sourceRevision:revision,sourceChanged:false,beforeBytes:200,afterBytes:200,savedBytes:0,removedScripts:0,pages:[{path:'index.html',beforeBytes:200,afterBytes:200,savedBytes:0,removed:[]}]},readyForBrowser:true,browserRequired:true,saved:false,publicationAuthorized:false}};
}
const build=p=>{const editor=createSourceEditor(prior);return {editor,reg:createRegeneration({editor,propose:async()=>p})}};
test('accepts only canonical pagination style restoration with bound history, diagnosis and verification',async()=>{
 expect(filterPaginationStyleRestored(prior,good)).toBe(true);
 const {reg,editor}=build(await proposal());const result=await reg.prepare('Check and repair website errors');
 expect(result.repairReport.historyRevision).toBe(1);expect(result.developmentCycle.readyForBrowser).toBe(true);expect(result.functionalImpact.changes[0].aspects).toEqual(['runtime-connection']);expect(editor.snapshot().files).toEqual(prior);
});
test('refuses arbitrary CSS edits even with internally consistent digests',async()=>{
 const candidate={...good,'design.css':good['design.css']+'\nbody{display:none}'},p=await proposal(candidate);expect(filterPaginationStyleRestored(prior,candidate)).toBe(false);await expect(build(p).reg.prepare('Repair website errors')).rejects.toThrow('Invalid repair report');
});
test('refuses missing browser retest evidence and wrong history revision',async()=>{
 const p=await proposal();for(const modified of [{...p,repairCycle:undefined},{...p,developmentCycle:undefined},{...p,repairReport:{...p.repairReport,historyRevision:5}}])await expect(build(modified).reg.prepare('Repair website errors')).rejects.toThrow();
});
test('stylesheet-only runtime impact is limited to exact reviewed pagination',()=>{
 expect(checkedFunctionalImpact(impact,prior,good).changedCount).toBe(1);expect(()=>checkedFunctionalImpact(impact,prior,{...good,'design.css':good['design.css']+'body{}'})).toThrow('Invalid functional impact report');
});
