import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseComponents,componentState,prepareComponentAddition,assertComponentsPreserved} from '../component-synthesis.mjs';
import {prepareFunctionalComponentEdits} from '../functional-component-edits.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {componentAnalysis} from '../project-memory.mjs';
import {choiceCss} from '../choice-component.mjs';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const base='Create a website for a museum with two pages: Home, Visits. No online payments.';
const original=async()=>{const r=await generateFromPrompt({name:'QA Museum',prompt:base,language:'en'},transport);assert.equal(r.status,'draft');return r.result.project.files};
const en='Add a package selector "Tickets" on page Visits with options "Basic" with "20 EUR" and "Plus" with "35 EUR".';
const sq='Shto një zgjedhës paketash "Biletat" në faqen Visits me opsionet "Bazë" me "20 EUR" dhe "Plus" me "35 EUR".';
const fr='Ajoutez un sélecteur de forfaits "Billets" sur la page Visits avec les options "Base" avec "20 EUR" et "Plus" avec "35 EUR".';
for(const [lang,prompt] of [['en',en],['sq',sq],['fr',fr]])test('natural selector creation preserves data and publication: '+lang,async()=>{
 const files=await original(),r=prepareComponentAddition(files,prompt,lang),path='visits.html';
 assert.deepEqual(r.operations,[{kind:'add-choice-component',path}]);assert.equal(r.files['index.html'],files['index.html']);assert.equal(Object.keys(r.files).length,Object.keys(files).length);
 const b=componentState(r.files,path).blocks[0];assert.equal(b.kind,'choice');assert.equal(b.items.length,2);assert.equal(b.items[1][1],'35 EUR');
 assert.equal(inspectPublicationSource(r.files,path).ok,true);assert.equal(createInteractiveBehaviorPlan(r.files,path).summary.caseCount,4);
 assert.equal(componentAnalysis(r.files).components[0].options,2);assert.equal(compareFunctionalImpact(files,r.files).changes[0].kind,'choice');
});
test('new selector can be generated within a complete website prompt',async()=>{
 const r=await generateFromPrompt({name:'QA Museum',prompt:base+'\n'+en,language:'en'},transport);
 assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(componentState(r.result.project.files,'visits.html').blocks[0].kind,'choice');
});
test('rejects missing data, duplicate choices, conflicting exclusions and unsafe details',async()=>{
 for(const bad of ['Add a package selector "Tickets"','Add an option selector "A" with options "One" with "Only"','Add an option selector "A" with options "One" with "1" and "one" with "2"','Add an option selector "A" with options "One" with "<script>" and "Two" with "Safe"','No package selectors.\n'+en])assert.equal(parseComponents(bad,'en').status,'clarification_required',bad);
 const f=await original();assert.throws(()=>prepareComponentAddition(f,en.replace('Visits','Missing'),'en'),/Clarification required/);
});
test('rejects tampered native selection and untrusted extra radio',async()=>{
 const f=prepareComponentAddition(await original(),en,'en').files,path='visits.html';
 for(const replacement of [f[path].replace(' checked',''),f[path].replace('value="2"','value="9"'),f[path].replace('</main>','<input type="radio" name="untrusted"></main>'),f[path].replace('</main>','<input type="radio" name="xs-choice-1" value="1" aria-label="Basic" checked></main>')])assert.equal(inspectPublicationSource({...f,[path]:replacement},path).ok,false);
 assert.equal(componentState({...f,'design.css':f['design.css'].replace(choiceCss,'')},path).ok,false);
});
test('add, change, remove options with exact focus; preserve all other files and reject ambiguous data',async()=>{
 const f=prepareComponentAddition(await original(),en,'en').files,path='visits.html';
 const r=prepareFunctionalComponentEdits(f,'Add option "Family" with details "50 EUR" to package selector "Tickets"','en');
 assert.equal(r.files['index.html'],f['index.html']);assert.equal(r.files['design.css'],f['design.css']);
 const r2=prepareFunctionalComponentEdits(r.files,'Change the details of option "Plus" in this selector to "40 EUR"','en',{focus:r.focus});
 assert.deepEqual(componentState(r2.files,path).blocks[0].items,[['Basic','20 EUR'],['Plus','40 EUR'],['Family','50 EUR']]);
 assert.deepEqual(compareFunctionalImpact(r.files,r2.files).changes[0].aspects,['choice-options']);
 const r3=prepareFunctionalComponentEdits(r2.files,'Remove option "Basic" from this selector','en',{focus:r2.focus});assert.equal(componentState(r3.files,path).blocks[0].items[0][0],'Plus');
 assert.throws(()=>prepareFunctionalComponentEdits(r3.files,'Remove option "Plus" from this selector','en',{focus:r3.focus}),/Clarification required/);
 assert.throws(()=>assertComponentsPreserved(f,r2.files,'en'),/Clarification required/);
});
test('authenticated proposal and local public release preserve actual native controls without scripts or payment',async t=>{
 const {mkdtemp,rm}=await import('node:fs/promises'),{join}=await import('node:path'),{tmpdir}=await import('node:os');
 const {createPersistentRuntime}=await import('../persistent-runtime.mjs'),{createPersistentGateway}=await import('../persistent-gateway.mjs'),{createCoreRegeneration}=await import('../core-regeneration.mjs'),{importArchive}=await import('../archive-import.mjs');
 const directory=await mkdtemp(join(tmpdir(),'xsus-choice-'));let forged=false;
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});if(forged)r.files['index.html']=r.files['index.html'].replace('</main>','<p>Not authorized</p></main>');return r}});
 const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'QA Museum',language:'en',prompt:base}),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={name:'QA Museum',language:'en',files:f,expectedRevision:1,prompt:en,executionAllowed:false};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid component edit proposal/);forged=false;
 const r=await runtime.proposeVersion('owner',id,req);await runtime.saveVersion('owner',id,r.files,1,r.proposalId);
 const host='http://127.0.0.1:'+server.address().port,project='/projects/'+id,site='/sites/'+id+'/';
 const call=(path,data)=>fetch(host+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer owner',Connection:'close',...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const input={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const pre=await call(project+'/publication/preview',{...input,paths:['visits.html']});assert.equal(pre.status,200,await pre.clone().text());const page=(await pre.json()).pages[0];assert.equal(page.behavior.caseCount,4);assert.match(page.html,/choice-switch/);assert.match(page.html,/type="radio" name="xs-choice-1" value="1" aria-label="Basic" checked/);
 assert.equal((await call(site+'visits.html')).status,404);
 const pub=await call(project+'/publication',{...input,action:'publish',approved:true});assert.equal(pub.status,200,await pub.clone().text());const release=await pub.json();assert.equal(release.features.orders,false);
 const html=await(await call(site+'visits.html')).text();assert.match(html,/type="radio" name="xs-choice-1" value="2" aria-label="Plus"/);assert.match(html,/input:checked~\.xs-choice-detail/);assert.doesNotMatch(html,/xsus-behavior-v3/);
 await call(project+'/publication',{...input,action:'unpublish',expectedRelease:release.release});assert.equal((await call(site+'visits.html')).status,404);
});
