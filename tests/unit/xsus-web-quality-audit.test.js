// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {checkedQualityMeasurement,qualityOutcome,checkQualityBatch,measurePrivatePage,mountQualityAudit,qualityDevices} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const id='qa',input={expectedRelease:null,sourceRevision:2,operationsRevision:3,includeCatalog:true,includeOrders:false,indexable:false},html="<!doctype html><html><head><meta http-equiv=\"Content-Security-Policy\" content=\"form-action 'none'\"></head><body>QA private page</body></html>";
const evidence=(width,fields={})=>({type:'xsus-layout-v1',qualityVersion:1,ready:true,width,scrollWidth:width,errors:0,images:1,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:2,smallControls:0,mainCount:1,headingCount:1,...fields});
const batch=(id,x)=>({projectId:id,publicAccess:false,submissionsEnabled:false,sourceRevision:x.sourceRevision,operationsRevision:x.operationsRevision,expectedRelease:x.expectedRelease,options:{includeCatalog:x.includeCatalog,includeOrders:x.includeOrders,indexable:x.indexable},pages:x.paths.map(path=>({path,html}))});
function dialogs(){HTMLDialogElement.prototype.showModal=function(){this.open=true};HTMLDialogElement.prototype.close=function(){this.open=false};document.body.replaceChildren()}
it('validates actual measurement fields and distinguishes errors, overflow, missing labels and pending images',()=>{
 const valid=checkedQualityMeasurement(evidence(375),390);expect(qualityOutcome(valid).status).toBe('passed');
 expect(checkedQualityMeasurement(evidence(768),390)).toBeNull();expect(checkedQualityMeasurement(evidence(390,{brokenImages:2}),390)).toBeNull();expect(checkedQualityMeasurement({...evidence(390),qualityVersion:2},390)).toBeNull();
 for(const [fields,code] of [[{scrollWidth:600},'horizontal_overflow'],[{errors:1},'browser_errors'],[{brokenImages:1},'broken_images'],[{unlabelledFields:1},'unlabelled_fields'],[{headingCount:2},'semantic_structure']]){
  const r=qualityOutcome(checkedQualityMeasurement(evidence(390,fields),390));expect(r.status).toBe('failed');expect(r.issues).toContain(code);
 }
 expect(qualityOutcome(checkedQualityMeasurement(evidence(390,{pendingImages:1}),390)).status).toBe('unavailable');
 expect(qualityOutcome(checkedQualityMeasurement(evidence(390,{smallControls:1}),390)).warnings).toContain('small_controls');
});
it('rejects unauthorized, stale or mismatched batch responses before mounting',()=>{
 const request={...input,paths:['index.html','about.html']},r=batch(id,request);expect(checkQualityBatch(r,id,input,request.paths)).toHaveLength(2);
 for(const x of [{...r,publicAccess:true},{...r,submissionsEnabled:true},{...r,sourceRevision:3},{...r,pages:r.pages.slice().reverse()},{...r,pages:[{path:'index.html',html:'<html>bad</html>'},r.pages[1]]}])expect(()=>checkQualityBatch(x,id,input,request.paths)).toThrow('Invalid quality preview');
});
it('measurement only accepts the current sandbox frame and exact viewport; timeout is not a pass',async()=>{
 dialogs();const surface=document.createElement('div'),stage=document.createElement('div');surface.append(stage);document.body.append(surface);
 const promise=measurePrivatePage({document,stage,surface,html,device:qualityDevices[0],signal:new AbortController().signal,timeoutMs:100,settleMs:5});
 const frame=stage.querySelector('iframe');expect(frame.getAttribute('sandbox')).toBe('allow-scripts');expect(frame.style.width).toBe('390px');
 const send=(source,origin,data)=>window.dispatchEvent(new MessageEvent('message',{source,origin,data}));
 send(window,'null',evidence(390));send(frame.contentWindow,'https://example.test',evidence(390));send(frame.contentWindow,'null',evidence(768));
 send(frame.contentWindow,'null',evidence(375,{scrollWidth:450}));const r=await promise;expect(r.status).toBe('failed');expect(r.issues).toContain('horizontal_overflow');expect(stage.querySelector('iframe')).toBeNull();
 const noResult=await measurePrivatePage({document,stage,surface,html,device:qualityDevices[0],signal:new AbortController().signal,timeoutMs:10,settleMs:5});expect(noResult.status).toBe('unavailable');
});
it('runs every page on all three devices in bounded batches and reports failures without pretending completion',async()=>{
 dialogs();let results=[],requests=[],measures=[];const pages=['index.html','a.html','b.html','c.html','d.html'];
 const view=mountQualityAudit({document,fetchBatch:async(id,x)=>{requests.push(x);return batch(id,x)},onUpdate:r=>results.push(r),measure:async({device})=>{measures.push(device.width);return qualityOutcome(checkedQualityMeasurement(evidence(device.width,{errors:measures.length===2?1:0}),device.width))}});
 view.start({id,input,pages});await delay(0);expect(requests.map(r=>r.paths.length)).toEqual([4,1]);expect(results.at(-1).status).toBe('complete');expect(results.at(-1).rows).toHaveLength(15);expect(results.at(-1).passed).toBe(false);expect(measures).toEqual(Array(5).fill([390,768,1280]).flat());view.dispose();
});
it('cancellation and stale batch results never become verified',async()=>{
 dialogs();let resolve,results=[];const view=mountQualityAudit({document,fetchBatch:(id,x)=>new Promise(r=>{resolve=()=>r(batch(id,x))}),onUpdate:r=>results.push(r)});
 view.start({id,input,pages:['index.html']});document.querySelector('.xsus-quality-audit button').click();resolve();await delay(0);
 expect(results.at(-1).status).toBe('cancelled');expect(results.at(-1).passed).toBe(false);expect(document.querySelector('iframe')).toBeNull();view.dispose();
});
it('recognizes only actual markup for quality contracts, not cross-page component CSS selectors',()=>{
 const paths=['index.html','about.html'],r=batch(id,{...input,paths});
 const style='<style>section[data-xs-component="faq"]{color:red} section[data-xs-filter="1"]{color:blue} section[data-xs-calculator="1"]{margin:0} [data-xs-sort-column="0"]{color:green}</style>';
 const shell=html.replace('</head>',style+'</head>'),faq='<section data-xs-component="faq"><h2>Questions</h2></section>';
 r.pages[0].html=shell.replace('</body>',faq+'</body>');r.pages[0].behavior={version:3,calculators:0,filters:0,components:1,caseCount:4,sourceProblems:0,inconclusive:0};r.pages[1].html=shell;
 expect(checkQualityBatch(r,id,input,paths)).toHaveLength(2);
 expect(()=>checkQualityBatch({...r,pages:[r.pages[0],{...r.pages[1],html:shell.replace('</body>',faq+'</body>')}]},id,input,paths)).toThrow('Missing functional quality contract');
 for(const actual of ['<section data-xs-filter="1"></section>','<section data-xs-calculator="1"></section>','<button data-xs-sort-column="0"></button>']){
  expect(()=>checkQualityBatch({...r,pages:[r.pages[0],{...r.pages[1],html:shell.replace('</body>',actual+'</body>')}]},id,input,paths)).toThrow();
 }
});
it('V20.5 refuses missing or malformed below-fold evidence from a new private preview and blocks actual obstruction',async()=>{
 dialogs();const surface=document.createElement('div'),stage=document.createElement('div');surface.append(stage);document.body.append(surface);
 const marked=html.replace('</head>','<meta name="xsus-viewport-reachability" content="1"></head>'),r={version:1,eligible:3,scanned:3,checked:3,blocked:1,uncertain:0,scopeLimited:false,limited:false};
 expect(checkedQualityMeasurement(evidence(390,{reachability:{...r,checked:1}}),390)).toBeNull();
 const promise=measurePrivatePage({document,stage,surface,html:marked,device:qualityDevices[0],signal:new AbortController().signal,timeoutMs:100,settleMs:5});
 const frame=stage.querySelector('iframe');
 const send=data=>window.dispatchEvent(new MessageEvent('message',{source:frame.contentWindow,origin:'null',data}));
 send(evidence(390));send(evidence(390,{reachability:{...r,eligible:4}}));
 await delay(8);expect(stage.querySelector('iframe')).toBe(frame);
 send(evidence(390,{reachability:r}));const result=await promise;expect(result.status).toBe('failed');expect(result.issues).toContain('deep_blocked_target');expect(result.evidence.reachability).toEqual(r);
 const missing=await measurePrivatePage({document,stage,surface,html:marked,device:qualityDevices[0],signal:new AbortController().signal,timeoutMs:10,settleMs:5});expect(missing.status).toBe('unavailable');
 const uncertain=qualityOutcome(checkedQualityMeasurement(evidence(390,{reachability:{...r,blocked:0,checked:2,uncertain:1}}),390));expect(uncertain.warnings).toContain('deep_unmeasured');
});
