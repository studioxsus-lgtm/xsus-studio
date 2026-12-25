import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {generateFromPrompt} from '../intelligence.mjs';
import {filterScript,filterSourceState} from '../filter-synthesis.mjs';
import {createInteractiveBehaviorPlan,privateInteractiveScript} from '../filter-behavior.mjs';
import {diagnoseWebsite,repairWebsite} from '../automatic-repair.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const software={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a museum website with two pages: Home, Contact. No online payments.\nFilter list: Exhibitions\nEntry: École | Art | Gallery collection\nEntry: Coins | History | Historical collection\nEntry: Sculpture | Art | Stone collection\nFilter list page: index.html';
const generate=()=>generateFromPrompt({name:'QA Filter Quality',prompt,language:'en'},software);
function harness(plan,withRuntime=true){
 const rows=[['c1','ÉcoleArtGallery collection'],['c2','CoinsHistoryHistorical collection'],['c1','SculptureArtStone collection']].map(([key,textContent])=>({textContent,hidden:false,getAttribute:()=>key}));
 const listeners={},q={value:'',addEventListener:(event,fn)=>listeners.q=fn,dispatchEvent:()=>listeners.q?.()},category={value:'all',addEventListener:(event,fn)=>listeners.category=fn,dispatchEvent:()=>listeners.category?.()},out={textContent:'3 / 3'};
 const box={querySelector:s=>s.includes('query')?q:s.includes('category')?category:out,querySelectorAll:()=>rows};
 const messages=[];const ctx={document:{querySelectorAll:()=>[box],getElementById:()=>({closest:()=>box}),readyState:'complete'},parent:{postMessage:m=>messages.push(m)},Event:class{},getComputedStyle:el=>({display:el.hidden?'none':'block'})};
 if(withRuntime)runInNewContext(filterScript,ctx);runInNewContext(privateInteractiveScript(plan),ctx);
 return {message:messages[0],q,category,out};
}
test('independent filter behavior oracle measures seven real cases including reset and rejects inert controls',async()=>{
 const f=(await generate()).result.project.files,plan=createInteractiveBehaviorPlan(f,'index.html');
 assert.deepEqual(plan.summary,{version:2,calculators:0,filters:1,caseCount:7,sourceProblems:0,inconclusive:0});
 assert.deepEqual(plan.filterRecords[0].cases.map(c=>c.visible),[[0,1,2],[0,2],[1],[0],[0],[],[0,1,2]]);
 const live=harness(plan);assert.equal(live.message.passed,7);assert.equal(live.message.failed,0);assert.equal(live.message.caseCount,7);assert.equal(live.q.value,'');assert.equal(live.category.value,'all');assert.equal(live.out.textContent,'3 / 3');assert.equal(harness(plan,false).message.passed,2);
});
test('three supported source cases: missing link and missing reserved runtime repaired, modified definitions remain blocked',async()=>{
 const f=(await generate()).result.project.files;
 const link={...f,'index.html':f['index.html'].replace('<script src="xs-filter.js" defer></script>','')};
 assert.equal(inspectPublicationSource(link,'index.html').ok,false);
 assert(diagnoseWebsite(link).findings.some(x=>x.code==='filter_reference_missing'));assert.equal(createInteractiveBehaviorPlan(link,'index.html').summary.sourceProblems,1);
 const fixed=repairWebsite(link);assert.equal(fixed.status,'ready');assert.deepEqual(fixed.files,f);assert(fixed.changes.some(x=>x.code==='repair-filter-runtime'));
 const missing={...f};delete missing['xs-filter.js'];const rebuild=repairWebsite(missing);assert.equal(rebuild.status,'ready');assert.equal(rebuild.files['xs-filter.js'],filterScript);assert.equal(rebuild.files['index.html'],f['index.html']);
 const modified={...f,'xs-filter.js':'console.log("custom")'};const blocked=repairWebsite(modified);assert.equal(blocked.status,'unresolved');assert.deepEqual(blocked.files,modified);
 const definition={...f,'index.html':f['index.html'].replace('value="c1"','value="c9"')};assert.equal(repairWebsite(definition).status,'unresolved');assert.equal(filterSourceState(definition,'index.html').ok,false);
});
test('real private batch carries filter probe; normal preview contains only working runtime; repair is versioned',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-filter-quality-'));const opts={directory,verifyIdentity:async token=>token==='a'?{id:'owner'}:null,generate:input=>generateFromPrompt(input,software),regenerate:input=>createCoreRegeneration({transport:software,name:input.name,language:input.language})({...input,revision:input.expectedRevision})};
 const runtime=await createPersistentRuntime(opts);t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('a',{name:'QA',language:'en',prompt}),id=created.job.id;const f=importArchive((await runtime.download('a',id)).archive).files;await runtime.saveVersion('a',id,f,0);
 const input={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const batch=await runtime.previewPublication('a',id,{...input,paths:['index.html','contact.html']});
 assert.equal(batch.pages[0].behavior.version,2);assert.equal(batch.pages[0].behavior.caseCount,7);assert(batch.pages[0].html.includes('xsus-behavior-v2'));assert.equal(batch.pages[1].behavior.version,1);
 const single=await runtime.previewPublication('a',id,{...input,path:'index.html'});assert(single.html.includes(filterScript));assert(!single.html.includes('xsus-behavior-v2'));
 const broken={...f,'index.html':f['index.html'].replace('<script src="xs-filter.js" defer></script>','')};await runtime.saveVersion('a',id,broken,1);
 const check=await runtime.checkPublication('a',id,{...input,sourceRevision:2});assert.equal(check.ready,false);assert.equal(check.pages.find(x=>x.path==='index.html').reason,'invalid_filter_list');
 const repair=await runtime.proposeVersion('a',id,{name:'QA',language:'en',files:broken,expectedRevision:2,prompt:'Check and repair website errors',executionAllowed:false});
 assert.equal(repair.repairReport.afterCount,0);assert(repair.operations.some(o=>o.kind==='repair-filter-runtime'));assert.deepEqual(repair.files,f);assert.equal((await runtime.listVersions('a',id)).revision,2);
 await runtime.saveVersion('a',id,repair.files,2,repair.proposalId);
 const restored=await runtime.previewPublication('a',id,{...input,sourceRevision:3,paths:['index.html']});assert.equal(restored.pages[0].behavior.caseCount,7);assert.equal((await runtime.getPublication('a',id)).published,false);
});
