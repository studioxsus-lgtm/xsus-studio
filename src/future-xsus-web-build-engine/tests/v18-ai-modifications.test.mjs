import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {componentState} from '../component-synthesis.mjs';
import {programState} from '../program-source.mjs';
import {filterSourceState} from '../filter-synthesis.mjs';
import {parseFunctionalComponentEdit} from '../functional-component-edits.mjs';
import {parseFilterEdit} from '../filter-edits.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {cases,prompt,command,configProof,transport} from './fixtures/v18-ai-modifications-fixtures.mjs';
const gen=l=>generateFromPrompt({name:'QA V18.6',language:l,prompt:prompt(l)},transport);
const propose=(files,prompt,language)=>createCoreRegeneration({transport,name:'QA V18.6',language})({files,prompt,executionAllowed:false,revision:1});
const kinds=['program-formula','program-range','component-table-cell','component-faq-answer','filter-reorder-entry','filter-edit-description','component-configurator-base'];
for(const [l,c] of Object.entries(cases))test('one complete multilingual transaction changes only requested functions and data '+l,async()=>{
 const base=await gen(l);assert.equal(base.status,'draft',JSON.stringify(base.questions));const files=base.result.project.files,before=structuredClone(files),r=await propose(files,command(l),l);
 assert.deepEqual(r.operations.map(o=>o.kind),kinds);assert.deepEqual(r.applicationEdit.changedPages,['index.html',c.path].sort());assert.deepEqual(r.applicationEdit.preservedPages,[c.recordPath]);assert.deepEqual(r.applicationEdit.sharedPaths,['xs-program.js']);
 const old=programState(files,'index.html').records[0],next=programState(r.files,'index.html').records[0];
 assert.equal(next.id,old.id);assert.equal(next.graph.inputs[0].domain.max,50);
 assert(next.graph.outputs[1].program.includes('min'));assert(next.graph.outputs[1].program.includes('max'));assert.equal(old.graph.inputs[0].domain.max,100);
 assert.deepEqual(programState(r.files,c.path).records.map(x=>x.graph),programState(files,c.path).records.map(x=>x.graph));
 const oldComponents=componentState(files,c.path).blocks,newComponents=componentState(r.files,c.path).blocks;
 const previous=kind=>oldComponents.find(b=>b.kind===kind),current=kind=>newComponents.find(b=>b.kind===kind);
 assert.deepEqual(current('table').columns,c.rich.columns);assert.deepEqual(current('table').rows,c.rich.rows.map((row,i)=>i===0?row.map((v,j)=>j===2?'20 EUR':v):row));assert(current('table').sortable);
 assert.deepEqual(current('faq').items,c.rich.questions.map((row,i)=>i===0?[row[0],c.newAnswer]:row));assert(current('faq').exclusive);
 assert.equal(current('configurator').configuration.base,configProof[l].newBase);assert.deepEqual(current('configurator').configuration.options,previous('configurator').configuration.options);
 for(const k of ['table','faq','configurator'])assert.equal(current(k).id,previous(k).id);
 const oldList=filterSourceState(files,c.path).blocks[0],list=filterSourceState(r.files,c.path).blocks[0];assert.equal(list.id,oldList.id);assert.equal(list.pageSize,2);
 assert.deepEqual(list.entries.map(x=>x.title),[oldList.entries[1],oldList.entries[0],...oldList.entries.slice(2)].map(x=>x.title));assert.notEqual(list.entries[0].body,oldList.entries[1].body);
 assert.deepEqual(list.entries.slice(1).map(({title,category,body})=>({title,category,body})),[oldList.entries[0],...oldList.entries.slice(2)].map(({title,category,body})=>({title,category,body})));
 for(const path of ['xs-table-sort.js','xs-configurator.js','xs-filter.js','design.css',c.recordPath])assert.equal(r.files[path],files[path]);
 assert.deepEqual(collectionSourceState(r.files).records,collectionSourceState(files).records);assert.deepEqual(files,before);assert.equal(r.focus,undefined);
 const reverse=await propose(files,command(l,{pageFirst:true}),l);assert.deepEqual(reverse.files,r.files);assert.deepEqual(reverse.applicationEdit,r.applicationEdit);
});
test('failed table, FAQ, list and program commands cannot partially save or infer scope',async()=>{
 const base=await gen('en');const f=base.result.project.files,before=structuredClone(f),c=cases.en,p=command('en');
 for(const bad of [
  p.replace('"Workshop B"','"Missing"'),p.replace('"Price"','"Missing"'),p.replace('"How do I choose?"','"Missing?"'),p.replace('"Service B"','"Unknown"'),p.replace('On page "Prices"','On page "Missing"'),p.replace('Base + band(Units, 2, 10)','Base + band(Units, 10, 2)'),p.replace('On page "Prices", '+c.faqAction,c.faqAction),p+'; On page "Prices", add a section "Extra": "One"; On page "Prices", add a section "Other": "Two"',
  p.replace('of table "Service comparison"','of this table'),p.replace('in list "Service directory"','in this list'),p.replace('of table "Service comparison"','of table "Service comparison" on page "Home"')
 ]){await assert.rejects(propose(f,bad,'en'),/Clarification required|Unsupported contextual edit/,bad);assert.deepEqual(f,before)}
});
test('suffix scopes bind exact named operations; conflicting named page cannot be overwritten',()=>{
 const cell='Change cell "Price" in row "Adult" of table "Tickets" to "25 EUR"';
 assert.deepEqual(parseFunctionalComponentEdit(cell+' on page "prices.html"'),{kind:'component-table-cell',type:'table',name:'Tickets',page:'prices.html',column:'Price',key:'Adult',value:'25 EUR'});
 assert.equal(parseFunctionalComponentEdit('Change cell "Price" in row "Adult" of table "Tickets" on page "Home" to "25 EUR" on page "Prices"'),null);
 const filter='Change the description of entry "Coins" in list "Directory" to "New description"';
 assert.equal(parseFilterEdit(filter+' on page "prices.html"').page,'prices.html');
 assert.equal(parseFilterEdit('Change the description of entry "Coins" in list "Directory" on page "Home" to "New description" on page "Prices"'),null);
});
for(const [l,c] of Object.entries(cases))test('real authenticated saved transaction, receipt, forged rejection and private records '+l,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v186-'));let forged='';
 const config={directory,verifyIdentity:async token=>({id:token}),generate:i=>generateFromPrompt(i,transport),regenerate:async r=>{const result=await createCoreRegeneration({transport,name:'QA V18.6',language:r.language})({...r,revision:r.expectedRevision});if(forged==='table')result.files[c.path]=result.files[c.path].replace('20 EUR','21 EUR');if(forged==='scope')result.files[c.recordPath]+='<p>Unauthorized</p>';if(forged==='report')result.applicationEdit.programOperationCount=3;return result}};
 const rt=await createPersistentRuntime(config);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate('owner',{name:'QA V18.6',language:l,prompt:prompt(l)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const col=(await rt.getCollections('owner',id)).collections[0];await rt.mutateCollections('owner',id,{action:'create',collectionId:col.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:c.record}});const initial=await rt.getCollections('owner',id);
 const req={prompt:command(l),language:l,expectedRevision:1,files,executionAllowed:false};
 for(const value of ['table','scope','report']){forged=value;await assert.rejects(rt.proposeVersion('owner',id,req),/Invalid application edit proposal/);assert.equal((await rt.listVersions('owner',id)).revision,1)}
 forged='';const p=await rt.proposeVersion('owner',id,req);assert(p.qualityVerification.required&&p.qualityVerification.staticPassed&&p.developmentCycle.readyForBrowser);
 await assert.rejects(rt.saveVersion('owner',id,p.files,1,p.proposalId),/Proposal verification required/);const q=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:1,files:p.files,paths:p.qualityVerification.pages});assert(q.qualityReceipt);
 await rt.saveVersion('owner',id,p.files,1,p.proposalId,q.qualityReceipt);assert.equal((await rt.listVersions('owner',id)).revision,2);await assert.rejects(rt.proposeVersion('owner',id,req),/Revision conflict/);assert.deepEqual((await rt.getCollections('owner',id)).collections,initial.collections);
 const resumed=await createPersistentRuntime(config);try{const v=await resumed.getVersion('owner',id,2);assert.deepEqual(v.files,p.files);assert.equal(v.memory.focus,null);assert.equal(v.memory.lastChange.operations.length,7);assert.deepEqual((await resumed.getVersion('owner',id,1)).files,files)}finally{await resumed.flushTraffic()}
});
test('named repeated components can be edited over two explicit pages without touching private source',async()=>{
 const c=cases.en,input=prompt('en')+'\n\n'+c.rich.tableCommand.replace('on page "Prices"','on page "Home"');
 const r=await generateFromPrompt({name:'QA repeated table',language:'en',prompt:input},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));const files=r.result.project.files;
 const edit=await propose(files,c.program+'; On pages "Home" and "Prices", '+c.tableAction,'en');assert.deepEqual(edit.operations.map(o=>o.kind),['program-formula','program-range','component-table-cell','component-table-cell']);
 for(const path of ['index.html','prices.html'])assert.equal(componentState(edit.files,path).blocks.find(b=>b.kind==='table').rows[0][2],'20 EUR');
 assert.equal(edit.files['requests.html'],files['requests.html']);
});
test('existing reviewed list pagination and FAQ behavior can change alongside a piecewise program',async()=>{
 const c=cases.en,r=await gen('en'),files=r.result.project.files;
 const edit=await propose(files,c.program+'; On page "Prices", Change page size in list "Service directory" to 3; On page "Prices", Allow multiple questions open in FAQ "Service questions"','en');
 assert.equal(filterSourceState(edit.files,c.path).blocks[0].pageSize,3);assert.equal(componentState(edit.files,c.path).blocks.find(b=>b.kind==='faq').exclusive,false);assert.equal(edit.files['xs-filter.js'],files['xs-filter.js']);assert.equal(edit.files['xs-table-sort.js'],files['xs-table-sort.js']);
});
