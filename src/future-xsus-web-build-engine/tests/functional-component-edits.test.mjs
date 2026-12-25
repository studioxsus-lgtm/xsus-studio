import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {prepareFunctionalComponentEdits} from '../functional-component-edits.mjs';
import {componentState} from '../component-synthesis.mjs';
import {tableSortScript} from '../table-sort-runtime.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {createHash} from 'node:crypto';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a website for a museum with two pages: Home, Visits. No online payments.\nFAQ component: Visitor questions\nQuestion: Does it require reservation? | Ask the owner.\nQuestion: Where are tickets? | Ask on arrival.\nComparison table: Tickets\nColumns: Type | Price\nRow: Adult | 10 EUR\nRow: Child | 5 EUR\nRow: Student | 8 EUR';
const generate=async()=>{const r=await generateFromPrompt({name:'QA Museum',prompt,language:'en'},transport);assert.equal(r.status,'draft');return r.result.project.files};
const edit=(files,prompt,lang='en')=>prepareFunctionalComponentEdits(files,prompt,lang);
for(const [lang,prompt] of [
 ['en','Enable sorting in table Tickets. Make FAQ Visitor questions open only one question at a time.'],
 ['sq','Aktivizo renditjen në tabelën Tickets. Bëje FAQ Visitor questions të hapë vetëm një pyetje njëherësh.'],
 ['fr','Activez le tri dans le tableau Tickets. Rendez la FAQ Visitor questions ouvrir une seule question à la fois.']
])test('atomic multilingual behavior change: '+lang,async()=>{
 const original=await generate(),r=edit(original,prompt,lang),state=componentState(r.files,'index.html');
 assert.deepEqual(r.operations.map(o=>o.kind),['component-table-sort','component-faq-mode']);assert.equal(state.blocks[0].exclusive,true);assert.equal(state.blocks[1].sortable,true);
 assert.deepEqual(state.blocks[1].rows,componentState(original,'index.html').blocks[1].rows);
 assert.equal(r.files['visits.html'],original['visits.html']);assert.equal(r.files['xs-brief.js'],original['xs-brief.js']);assert.equal(r.files['xs-table-sort.js'],tableSortScript);
 assert.equal(inspectPublicationSource(r.files,'index.html').ok,true);assert(publicCsp.includes(createHash('sha256').update(tableSortScript).digest('base64')));
 const plan=createInteractiveBehaviorPlan(r.files,'index.html');assert.equal(plan.summary.sortCases,4);assert.equal(plan.summary.caseCount,12);
 assert.deepEqual(plan.componentRecords[1].sortCases[2],{column:1,asc:true,indices:[1,2,0]});
 assert.deepEqual(plan.componentRecords[1].sortCases[3],{column:1,asc:false,indices:[0,2,1]});
});
test('functional source edit preserves other component, supports data edits and disables sorting',async()=>{
 const original=await generate(),r=edit(original,'Enable sorting in table Tickets'),e=edit(r.files,'Change cell "Price" in row "Adult" of table Tickets to "12 EUR". Add row "Senior | 7 EUR" to table Tickets. Change the answer to question "Where are tickets?" in FAQ Visitor questions to "At reception."');
 const state=componentState(e.files,'index.html');assert.equal(state.blocks[1].rows[0][1],'12 EUR');assert.deepEqual(state.blocks[1].rows.at(-1),['Senior','7 EUR']);assert.equal(state.blocks[0].items[1][1],'At reception.');
 const next=edit(e.files,'Disable sorting in table Tickets. Remove row "Student" from table Tickets');assert.equal(next.files['xs-table-sort.js'],undefined);assert.equal(componentState(next.files,'index.html').blocks[1].sortable,false);assert.equal(inspectPublicationSource(next.files,'index.html').ok,true);
 const faq=edit(edit(next.files,'Make FAQ Visitor questions open only one question at a time').files,'Allow multiple questions open in FAQ Visitor questions');assert.equal(componentState(faq.files,'index.html').blocks[0].exclusive,false);
});
test('invalid and forged changes never alter original source',async()=>{
 const original=await generate(),before=JSON.stringify(original);
 for(const cmd of ['Enable sorting in table Missing','Enable sorting in table Tickets. Remove row "Missing" from table Tickets','Add row "Duplicate | 5 EUR | Extra" to table Tickets','Change cell "Missing" in row "Adult" of table Tickets to "12 EUR"','Enable sorting in table Tickets. Change heading on page Home to "Other"'])assert.throws(()=>edit(original,cmd),/Clarification required/,cmd);
 assert.equal(JSON.stringify(original),before);const r=edit(original,'Enable sorting in table Tickets');
 assert.equal(inspectPublicationSource({...r.files,'xs-table-sort.js':'evil()'},'index.html').ok,false);
 assert.equal(inspectPublicationSource({...r.files,'index.html':r.files['index.html'].replace('data-xs-sort-column="0"','data-xs-sort-column="4"')},'index.html').ok,false);
});
test('authenticated proposal exact replay blocks unauthorized source and requires acceptance',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-functional-components-'));let forged=false;
 const opts={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});if(forged)r.files['visits.html']=r.files['visits.html'].replace('</main>','<p>Not authorized</p></main>');return r}};
 const runtime=await createPersistentRuntime(opts);t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'QA Museum',language:'en',prompt}),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={name:'QA Museum',language:'en',files:f,expectedRevision:1,prompt:'Enable sorting in table Tickets. Make FAQ Visitor questions open only one question at a time.',executionAllowed:false};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid component edit proposal/);forged=false;
 const r=await runtime.proposeVersion('owner',id,req);assert.equal((await runtime.listVersions('owner',id)).revision,1);
 await runtime.saveVersion('owner',id,r.files,1,r.proposalId);
 const preview=await runtime.previewPublication('owner',id,{sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false,paths:['index.html']});
 assert.equal(preview.pages[0].behavior.caseCount,12);assert(preview.pages[0].html.includes(tableSortScript));assert.match(preview.pages[0].html,/<details name="xs-component-1">/);assert.equal((await runtime.getPublication('owner',id)).published,false);
 const reverse=await runtime.proposeVersion('owner',id,{...req,files:r.files,expectedRevision:2,prompt:'Disable sorting in table Tickets. Allow multiple questions open in FAQ Visitor questions'});
 assert.deepEqual(reverse.removedPaths,['xs-table-sort.js']);assert.equal(reverse.files['xs-table-sort.js'],undefined);assert.equal(componentState(reverse.files,'index.html').blocks[0].exclusive,false);
 await runtime.saveVersion('owner',id,reverse.files,2,reverse.proposalId);assert.equal((await runtime.getVersion('owner',id,3)).files['xs-table-sort.js'],undefined);

});
test('private table probe compares layout widths, not transformed rects, and rejects real clipped cells',async()=>{
 const {browserComponentProbe}=await import('../filter-behavior.mjs');
 const cell=(text)=>({textContent:text,clientWidth:100,scrollWidth:100,getBoundingClientRect:()=>({width:50})});
 const headers=[cell('Type'),cell('Price')],data=[cell('Adult'),cell('10 EUR')],row={querySelectorAll:()=>data};
 const table={offsetWidth:202,querySelector:s=>s==='caption'?{textContent:'Tickets'}:null,querySelectorAll:s=>s==='thead th[scope="col"]'?headers:s==='tbody tr'?[row]:[...headers,...data]};
 const box={clientWidth:220,querySelector:()=>table};
 const prior=global.document;global.document={getElementById:()=>({closest:()=>box})};
 try{
  const records=[{kind:'table',id:'xs-component-1',title:'Tickets',columns:['Type','Price'],rows:[['Adult','10 EUR']]}];
  assert.deepEqual(browserComponentProbe(records),{passed:4,failed:0,measured:4,failures:[]});
  data[0].scrollWidth=140;assert.deepEqual(browserComponentProbe(records).failures,['table-bounds']);
  data[0].scrollWidth=100;table.offsetWidth=290;assert.deepEqual(browserComponentProbe(records).failures,['table-bounds']);
 }finally{if(prior===undefined)delete global.document;else global.document=prior}
});
