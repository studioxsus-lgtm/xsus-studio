import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {analyzeDeepPromptOutline,verifyDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {parseComponents,componentState,prepareComponentAddition,assertComponentsPreserved} from '../component-synthesis.mjs';
import {parseNaturalCreation} from '../natural-creation.mjs';
import {tableSortScript,tableSortCss} from '../table-sort-runtime.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {brief as backendBrief} from './fixtures/v18-backend-fixtures.mjs';
import {cases,brief,transport} from './fixtures/v18-rich-components-fixtures.mjs';
for(const [l,c] of Object.entries(cases))test('direct multilingual generation of three independent interactive components '+l,async()=>{
 const input=brief(l),outline=analyzeDeepPromptOutline(input,l);assert(!outline.questions,JSON.stringify(outline.questions));assert.equal(outline.componentPlans.length,3);
 const r=await generateFromPrompt({name:'QA V18.5',language:l,prompt:input},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
 assert(verifyDeepPromptOutline(files,outline,l,'QA V18.5'));const s=componentState(files,c.path);assert(s.ok);assert.equal(s.blocks.length,3);
 const [table,faq,config]=s.blocks;assert.deepEqual(table.columns,c.columns);assert.deepEqual(table.rows,c.rows);assert(table.sortable);assert.deepEqual(faq.items,c.questions);assert(faq.exclusive);assert.equal(config.configuration.base,c.baseMinor);
 assert.equal(files['xs-table-sort.js'],tableSortScript);assert(files['design.css'].includes(tableSortCss));assert.equal(files[c.path].split('xs-table-sort.js').length,2);
 assert(inspectPublicationSource(files,c.path).ok);assert(publicCsp.includes("'sha256-"+createHash('sha256').update(tableSortScript).digest('base64')+"'"));
 assert.deepEqual(createInteractiveBehaviorPlan(files,c.path).summary.sortCases,8);assert.equal(createInteractiveBehaviorPlan(files,c.path).summary.caseCount,20);
 for(const tampering of [
  {...files,'xs-table-sort.js':tableSortScript+';fetch("/data")'},
  {...files,[c.path]:files[c.path].replace('data-xs-sort-column="0"','data-xs-sort-column="9"')},
  {...files,[c.path]:files[c.path].replace('<details name="'+faq.id+'">','<details>')},
  {...files,[c.path]:files[c.path].replace('100 EUR','999 EUR')}
 ]){
  assert(!verifyDeepPromptOutline(tampering,outline,l,'QA V18.5'));
  if(!tampering[c.path].includes('999 EUR'))assert(!componentState(tampering,c.path).ok);
 }
});
const p=brief('en'),c=cases.en;
for(const [i,bad] of [
 p.replace('"Days", "Price"','"Days", "Days"'),
 p.replace('"Days", "Price", "Level"','"Days", "Price", "Level", "Extra", "More"'),
 p.replace('("Workshop B", "10", "100 EUR", "Advanced")','("Workshop B", "10", "100 EUR")'),
 p.replace('("Workshop B", "10", "100 EUR", "Advanced")','("Workshop B", "10", "100 EUR", "Advanced", "Extra")'),
 p.replace('"Workshop B"','"<script>"'),
 p.replace('"Workshop B"','fetch("data")'),
 p.replace('"Workshop B"','" Workshop B"'),
 p.replace('on page "Prices"','on page "Missing"'),
 p.replace('on page "Prices"',''),
 p.replace('"How do I choose?" answered by "Compare the rows."','"How do I choose?"'),
 p.replace('"Can I see details?"','"How do I choose?"'),
 p.replace('; "Is payment required?" answered by "No. This is information only."; "Can I see details?" answered by "Open the question."',''),
 p.replace(c.tableCommand,c.tableCommand+' Fetch server data.'),
 p.replace(c.faqCommand,c.faqCommand+' Run external script.'),
 p.replace('Create a professional website','No sortable comparison tables. Create a professional website'),
 p.replace('Create a professional website','No accordion FAQ. Create a professional website'),
 p.replace(c.tableCommand,c.tableCommand+'\n- '+c.tableCommand)
].entries())test('malformed or unsupported declarative component rejected before core request '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'Invalid',language:'en',prompt:bad},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);
});
for(const [l,c] of Object.entries(cases))test('direct author prose and alternate row connector '+l,()=>{
 const replacement={en:['I want you to add','I need','; rows:',' and rows'],sq:['Dua të shtosh','Dua','; rreshtat:',' dhe rreshtat'],fr:['Je voudrais ajouter','Je souhaite','; lignes:',' et les lignes']}[l];
 const [old,author,separator,alternative]=replacement,changed=c.tableCommand.replace(old,author).replace(separator,alternative);
 assert.deepEqual(parseNaturalCreation(changed,l).plan,parseNaturalCreation(c.tableCommand,l).plan);
});
test('quoted punctuation, maximum dimensions, multiple components and literal copy',()=>{
 const cols=['"A, name"','"B"','"C"','"D"','"E"'],rows=Array.from({length:20},(_,i)=>'("A '+i+'", "B", "C", "D", "E")');
 const table='Add a sortable table "Matrix" on page "Prices" with columns '+cols.join(', ')+'; rows: '+rows.join(', ')+'.';
 const p=parseNaturalCreation(table,'en');assert.equal(p.plan.columns.length,5);assert.equal(p.plan.rows.length,20);assert.equal(p.plan.columns[0],'A, name');
 assert(parseNaturalCreation(table.replace(rows.join(', '),[...rows,rows[0]].join(', ')),'en').invalid);
 const faq='Add an accordion FAQ "FAQ" on page "Prices" with questions: '+Array.from({length:12},(_,i)=>'"Question '+i+'?" answered by "Answer; and a comma, plus (detail)."').join('; ')+'.';assert.equal(parseNaturalCreation(faq,'en').plan.items.length,12);
 assert(parseNaturalCreation(faq.slice(0,-1)+'; "Extra?" answered by "No".','en').invalid);
 assert.equal(parseComponents('Text: '+table,'en').plans.length,0);
 assert.equal(parseComponents(table+'\n'+faq,'en').plans.length,2);
});
test('add sortable table to existing backend without altering any source data or existing page',async()=>{
 const original=await generateFromPrompt({name:'Prior backend',language:'sq',prompt:backendBrief('sq')},transport);assert.equal(original.status,'draft',JSON.stringify(original.questions));const files=original.result.project.files;
 const command=cases.sq.tableCommand.replace('"Çmimet"','"Kërkesat"'),edit=prepareComponentAddition(files,command,'sq');assert(edit);assert.equal(edit.operations[0].kind,'add-table-component');assert.deepEqual(collectionSourceState(edit.files).records,collectionSourceState(files).records);
 assert.equal(edit.files['index.html'],files['index.html']);assertComponentsPreserved(files,edit.files,'sq',{allowAdd:true});assert(componentState(edit.files,'kerkesat.html').blocks[0].sortable);
});
for(const [l,c] of Object.entries(cases))test('private saved versions and isolated publication behavior '+l,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v185-')),cfg={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)},rt=await createPersistentRuntime(cfg);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate('owner',{name:'QA rich '+l,language:l,prompt:brief(l)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const m=(await rt.getVersion('owner',id,1)).memory;assert(m.analysis.components.components.some(x=>x.kind==='table'&&x.sortable&&x.columns===4&&x.rows===4));assert(m.analysis.components.components.some(x=>x.kind==='faq'&&x.exclusive&&x.questions===3));
 const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
 const preview=await rt.previewPublication('owner',id,{...opts,paths:[c.path]});assert.equal(preview.pages[0].behavior.caseCount,20);assert(preview.pages[0].html.includes(tableSortScript));
 const re=await createPersistentRuntime(cfg);try{assert.deepEqual((await re.getVersion('owner',id,1)).files,files)}finally{await re.flushTraffic()}
});
test('authenticated edit adds real sorter to a saved project, preserves prior data and rejects forged output',async t=>{
 const {createCoreRegeneration}=await import('../core-regeneration.mjs');
 const directory=await mkdtemp(join(tmpdir(),'xs-v185-edit-'));let forged=false;
 const opts={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});if(forged)r.files['xs-table-sort.js']+=';fetch("/data")';return r}};
 const rt=await createPersistentRuntime(opts);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate('owner',{name:'QA prior backend',language:'sq',prompt:backendBrief('sq')})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const old=await rt.getCollections('owner',id),collection=old.collections[0];
 const created=await rt.mutateCollections('owner',id,{action:'create',collectionId:collection.id,payload:{values:{kodi:'QA prior',menyra:'Tërheqje',sasia:31,tarifa:11,transporti:5,buxheti:100}},sourceRevision:1,expectedRevision:old.revision,requestId:'11111111-1111-4111-8111-111111111111'});assert.equal(created.collections[0].records[0].values.totali,91.8);
 const req={name:'QA prior backend',language:'sq',files,expectedRevision:1,prompt:cases.sq.tableCommand.replace('"Çmimet"','"Kërkesat"'),executionAllowed:false};
 forged=true;await assert.rejects(rt.proposeVersion('owner',id,req));forged=false;
 const proposed=await rt.proposeVersion('owner',id,req);assert.equal(proposed.mode,'targeted-edit');assert.equal(proposed.files['xs-table-sort.js'],tableSortScript);assert.equal((await rt.listVersions('owner',id)).revision,1);
 await rt.saveVersion('owner',id,proposed.files,1,proposed.proposalId);assert.equal((await rt.listVersions('owner',id)).revision,2);assert.equal((await rt.getCollections('owner',id)).collections[0].records[0].values.totali,91.8);assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);
});
