import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseComponents,componentState,prepareComponentAddition,assertComponentsPreserved} from '../component-synthesis.mjs';
import {wizardScript,wizardCss} from '../wizard-component.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {componentAnalysis} from '../project-memory.mjs';
import {createHash} from 'node:crypto';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const base='Create a website for a museum with two pages: Home, Visits. No online payments.';
const en='Add a step-by-step selector "Visit planner" on page "Visits": "Group" with options "Family", "School"; "Time" with options "Morning", "Afternoon".';
const sq='Shto një udhëzues me hapa "Planifiko vizitën" në faqen "Visits": "Grupi" me opsionet "Familje", "Shkollë"; "Koha" me opsionet "Mëngjes", "Pasdite".';
const fr='Ajoutez un assistant par étapes "Votre visite" sur la page "Visits": "Groupe" avec les options "Famille", "École"; "Heure" avec les options "Matin", "Après-midi".';
const generate=async(prompt,language='en')=>generateFromPrompt({name:'QA Wizard',prompt,language},transport);
const original=async()=>{const r=await generate(base);assert.equal(r.status,'draft');return r.result.project.files};
for(const [lang,prompt] of [['en',en],['sq',sq],['fr',fr]])test('compile independent exact visitor workflow '+lang,async()=>{
 const r=await generate(base+'\n'+prompt,lang);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
 const f=r.result.project.files,path='visits.html';const state=componentState(f,path);
 assert(state.ok);assert.equal(state.blocks[0].kind,'wizard');assert.equal(state.blocks[0].steps.length,2);
 assert.deepEqual(state.blocks[0].steps,parseComponents(prompt,lang).plans[0].steps);
 assert.equal(f['xs-wizard.js'],wizardScript);assert(!f['index.html'].includes('xs-wizard.js'));assert(f['design.css'].includes(wizardCss));assert(inspectPublicationSource(f,path).ok);
 assert.equal(createInteractiveBehaviorPlan(f,path).summary.caseCount,4);assert.equal(componentAnalysis(f).components[0].steps,2);
 assert.doesNotMatch(wizardScript,/fetch\(|localStorage|sessionStorage|XMLHttpRequest|\.submit\(|eval\(/);assert.match(publicCsp,new RegExp(createHash('sha256').update(wizardScript).digest('base64').replace(/[+]/g,'\\+')));
});
test('unknown pages, invalid step counts, duplicate steps/options, unsafe content and exclusions are rejected',async()=>{
 for(const bad of ['Add a step-by-step selector "Wizard"','Add a step-by-step selector "Wizard": "First" with options "A", "B".','Add a step-by-step selector "Wizard": "First" with options "A", "a"; "Second" with options "X", "Y".','Add a step-by-step selector "Wizard": "First" with options "A", "B"; "first" with options "X", "Y".','Add a step-by-step selector "Wizard": "First" with options "<script>", "B"; "Second" with options "X", "Y".','No step-by-step selector.\n'+en])assert.equal(parseComponents(bad,'en').status,'clarification_required',bad);
 const f=await original();assert.throws(()=>prepareComponentAddition(f,en.replace('Visits','Missing'),'en'),/Clarification required/);
});
test('changes preserve unrelated pages and dynamic data, reject forged controls and runtime',async()=>{
 const f=await original(),r=prepareComponentAddition(f,en,'en'),p='visits.html';
 assert.deepEqual(r.operations,[{kind:'add-wizard-component',path:p}]);assert.equal(r.files['index.html'],f['index.html']);assert.equal(compareFunctionalImpact(f,r.files).changes[0].kind,'wizard');
 assert.throws(()=>assertComponentsPreserved(r.files,f,'en'),/Clarification required/);
 for(const html of [r.files[p].replace('value="2"','value="9"'),r.files[p].replace('data-xs-wizard-nav="next" disabled','data-xs-wizard-nav="next"'),r.files[p].replace('</main>','<button type="button" data-xs-wizard-nav="next">Next</button></main>'),r.files[p].replace('<script src="xs-wizard.js" defer></script>','')]){
  assert.equal(inspectPublicationSource({...r.files,[p]:html},p).ok,false);
 }
 assert.equal(inspectPublicationSource({...r.files,'xs-wizard.js':'alert(1)'},p).ok,false);
 assert.equal(inspectPublicationSource({...r.files,'design.css':r.files['design.css'].replace(wizardCss,'')},p).ok,false);
});
test('private preview, approved isolated localhost publication and saved proposal carry exact trusted code',async t=>{
 const {mkdtemp,rm}=await import('node:fs/promises'),{join}=await import('node:path'),{tmpdir}=await import('node:os');
 const {createPersistentRuntime}=await import('../persistent-runtime.mjs'),{createPersistentGateway}=await import('../persistent-gateway.mjs'),{createCoreRegeneration}=await import('../core-regeneration.mjs'),{importArchive}=await import('../archive-import.mjs');
 const directory=await mkdtemp(join(tmpdir(),'xsus-wizard-'));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})});
 const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'QA Museum',language:'en',prompt:base}),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={name:'QA Museum',language:'en',files:f,expectedRevision:1,prompt:en,executionAllowed:false};
 const r=await runtime.proposeVersion('owner',id,req);assert.equal(r.focus.kind,'wizard');await runtime.saveVersion('owner',id,r.files,1,r.proposalId);
 const host='http://127.0.0.1:'+server.address().port,project='/projects/'+id,site='/sites/'+id+'/';
 const call=(path,data)=>fetch(host+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer owner',Connection:'close',...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const input={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const pre=await call(project+'/publication/preview',{...input,paths:['visits.html']});assert.equal(pre.status,200,await pre.clone().text());const page=(await pre.json()).pages[0];assert.equal(page.behavior.caseCount,4);assert.match(page.html,/wizard-summary/);assert(page.html.includes(wizardScript));assert.equal((await call(site+'visits.html')).status,404);
 const pub=await call(project+'/publication',{...input,action:'publish',approved:true});assert.equal(pub.status,200,await pub.clone().text());const release=await pub.json();assert.equal(release.features.orders,false);
 const html=await(await call(site+'visits.html')).text();assert(html.includes(wizardScript));assert.doesNotMatch(html,/xsus-behavior-v3/);
 await call(project+'/publication',{...input,action:'unpublish',expectedRelease:release.release});assert.equal((await call(site+'visits.html')).status,404);
});
test('two independent wizards share one reviewed runtime and retain separate radio groups',async()=>{
 const two=en+'\nAdd a step-by-step selector "Equipment" on page "Visits": "Bag" with options "Small", "Large"; "Time" with options "Morning", "Evening"; "Guide" with options "Self-guided", "Guided".';
 const result=await generate(base+'\n'+two);assert.equal(result.status,'draft');const f=result.result.project.files,p='visits.html';
 assert.equal(componentState(f,p).blocks.length,2);assert.equal(f[p].split('src="xs-wizard.js"').length-1,1);
 assert.match(f[p],/name="xs-wizard-1-1"/);assert.match(f[p],/name="xs-wizard-2-1"/);
 assert.equal(createInteractiveBehaviorPlan(f,p).summary.caseCount,8);assert(inspectPublicationSource(f,p).ok);
});
