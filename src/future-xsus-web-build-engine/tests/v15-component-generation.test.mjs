import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {createHash} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';import {analyzeDeepPromptOutline,verifyDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {componentState,parseComponents,prepareComponentAddition,assertComponentsPreserved} from '../component-synthesis.mjs';
import {configuratorScript,configuratorCss,validConfigurator,parseConfigurator} from '../configurator-component.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';import {inspectPublicationSource,publicCsp} from '../publication.mjs';import {compareFunctionalImpact} from '../functional-impact.mjs';import {validateAssistantFocus} from '../assistant-edits.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';
import {cases,brief,transport} from './fixtures/v15-component-generation-fixtures.mjs';
import {brief as backendBrief} from './fixtures/v15-backend-generation-fixtures.mjs';import {collectionSourceState} from '../collection-source.mjs';
for(const [l,c] of Object.entries(cases))test('structured original components preserve exact data and architecture '+l,async()=>{
 const p=brief(l),o=analyzeDeepPromptOutline(p,l);assert(!o.questions,JSON.stringify(o.questions));assert.equal(o.componentPlans.length,2);
 const r=await generateFromPrompt({name:'QA V15.5',language:l,prompt:p},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
 assert(verifyDeepPromptOutline(files,o,l,'QA V15.5'));const s=componentState(files,c.path);assert(s.ok);assert.equal(s.blocks.length,1);const b=s.blocks[0];assert.equal(b.kind,'configurator');assert.equal(b.title,c.title);
 assert.deepEqual(b.configuration,{currency:c.currency,base:c.baseMinor,min:c.min,max:c.max,options:c.options.map((label,i)=>({label,price:c.prices[i]}))});
 assert(files['design.css'].includes(configuratorCss));assert.equal(files['xs-configurator.js'],configuratorScript);assert.equal(componentState(files,'index.html').blocks[0].title,c.faq);
 assert(inspectPublicationSource(files,c.path).ok);assert(publicCsp.includes("'sha256-"+createHash('sha256').update(configuratorScript).digest('base64')+"'"));
 assert.equal(createInteractiveBehaviorPlan(files,c.path).summary.caseCount,4);assert(!b.html.includes('<form'));assert(!componentState({...files,'xs-configurator.js':configuratorScript+'\n// custom'},c.path).ok);
 assert(!inspectPublicationSource({...files,'xs-configurator.js':configuratorScript+'\n// custom'},c.path).ok);
 assert(!componentState({...files,'design.css':files['design.css'].replace(configuratorCss,'')},c.path).ok);
 for(const changed of [files[c.path].replace('data-xs-config-min="'+c.min+'"','data-xs-config-min="9"'),files[c.path].replace('class="xs-config-price"','class="fake-price"'),files[c.path].replace('</main>','<input data-xs-config-option="7"></main>')])assert(!componentState({...files,[c.path]:changed},c.path).ok);
});
const p=brief('en');
for(const [i,bad] of [
 p.replace('with base 15 EUR','with base 15'),p.replace('with base 15 EUR','with base -15 EUR'),p.replace('with base 15 EUR','with base 15 BTC'),p.replace('2.25','2.255'),p.replace('2.25','1000001'),
 p.replace('select 0 to 3','select 4 to 3'),p.replace('select 0 to 3','select 0 to 8'),p.replace('select 0 to 3','select 0 to 0'),
 p.replace('"Binding" = 4.10','"Gloss paper" = 4.10'),p.replace('"Binding" = 4.10','"Binding"'),p.replace('"Gloss paper" = 2.25; "Binding" = 4.10; ',''),
 p.replace('"Binding" = 4.10','"<script>" = 4.10'),p.replace('"Binding" = 4.10','"Binding" = fetch()'),
 p.replace('on page "Prices"','on page "Missing"'),p.replace(' on page "Prices"',''),
 p.replace('## Interactive components','## Interactive components\n- Add a package configurator "Print quote" on page "Prices" with base 5 EUR, select 0 to 2 options: "A" = 1; "B" = 2.'),
 p.replace('Create a professional website','No package configurator. Create a professional website'),
 p.replace('## Interactive components','## Interactive components\n- Add a payment link to a processor.'),
 p.replace('## Pages: 2\n### Home\n### Prices\n','')
].entries())test('invalid or ambiguous configurator is refused before upstream '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',language:'en',prompt:bad},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);
});
test('existing structured backend and new component coexist; add a component through guarded edit on saved source',async()=>{
 const original=await generateFromPrompt({name:'QA backend',language:'sq',prompt:backendBrief('sq')},transport);assert.equal(original.status,'draft');const files=original.result.project.files,source=collectionSourceState(files);
 const command=cases.sq.command.replace('faqen "Çmimet"','faqen "Kërkesat"'),edit=prepareComponentAddition(files,command,'sq');assert(edit);assert.deepEqual(edit.operations,[{kind:'add-configurator-component',path:'kerkesat.html'}]);assert.deepEqual(validateAssistantFocus(edit.files,edit.focus),edit.focus);
 assert.deepEqual(collectionSourceState(edit.files).records.map(r=>r.schema),source.records.map(r=>r.schema));assertComponentsPreserved(files,edit.files,'sq',{allowAdd:true});assert.throws(()=>assertComponentsPreserved(edit.files,files,'sq'));
 const impact=compareFunctionalImpact(files,edit.files);assert.equal(impact.newIssueCount,0);assert(impact.changes.some(x=>x.kind==='configurator'&&x.change==='added'));
 const mixed=backendBrief('sq')+'\n## Komponentët interaktivë\n- '+command,generated=await generateFromPrompt({name:'Mixed',language:'sq',prompt:mixed},transport);assert.equal(generated.status,'draft',JSON.stringify(generated.questions));assert.equal(collectionSourceState(generated.result.project.files).records[0].schema.reports.length,3);assert.equal(componentState(generated.result.project.files,'kerkesat.html').blocks[0].kind,'configurator');
});
test('plain natural prompt remains valid, quote-only text is not treated as an instruction',()=>{
 const r=parseComponents('Create a website.\n'+cases.en.command,'en');assert.equal(r.status,'ready');assert.equal(r.plans.length,1);assert.equal(r.plans[0].configuration.base,1500);
 assert.equal(parseComponents('Create a website.\nText: '+cases.en.command,'en').plans.length,0);
 assert.equal(parseConfigurator('EUR','0',0,2,'"Free" = 0; "Paid" = 0.01').options[1].price,1);
});
test('authenticated saved source, runtime and memory persist after reopen; private preview contains four behavior cases',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v155-')),cfg={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)},rt=await createPersistentRuntime(cfg);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate('owner',{name:'QA Component',language:'sq',prompt:brief('sq')})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const m=(await rt.getVersion('owner',id,1)).memory;assert(m.analysis.namedArchitecture.sourceMatches);assert(m.analysis.components.components.some(x=>x.kind==='configurator'&&x.options===3&&x.min===1&&x.max===2));
 const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
 const preview=await rt.previewPublication('owner',id,{...opts,paths:['cmimet.html']});assert.equal(preview.pages[0].behavior.caseCount,4);assert(preview.pages[0].html.includes(configuratorScript));
 const re=await createPersistentRuntime(cfg);assert.deepEqual((await re.getVersion('owner',id,1)).files,files);await re.flushTraffic();
});
