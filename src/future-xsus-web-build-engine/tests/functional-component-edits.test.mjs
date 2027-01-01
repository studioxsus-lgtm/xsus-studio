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
test('typed component focus follows multilingual relative references, not other components',async()=>{
 const original=await generate();
 const a=edit(original,'Enable sorting in table Tickets');
 assert.deepEqual(a.focus,{kind:'table',path:'index.html',name:'Tickets'});
 for(const [language,command] of [
  ['en','Change cell "Price" in row "Student" of this table to "9 EUR"'],
  ['sq','Ndrysho qelizën "Price" në rreshtin "Student" e kësaj tabele në "9 EUR"'],
  ['fr','Modifiez la cellule "Price" dans la ligne "Student" de ce tableau à "9 EUR"']
 ]){
  const next=prepareFunctionalComponentEdits(a.files,command,language,{focus:a.focus});
  assert.deepEqual(next.focus,a.focus);assert.equal(componentState(next.files,'index.html').blocks[1].rows[2][1],'9 EUR');
  assert.equal(componentState(next.files,'index.html').blocks[0].html,componentState(a.files,'index.html').blocks[0].html);
  assert.equal(next.files['visits.html'],a.files['visits.html']);
  assert.throws(()=>prepareFunctionalComponentEdits(a.files,command,language),/Clarification required/);
  assert.throws(()=>prepareFunctionalComponentEdits(a.files,command,language,{focus:{kind:'faq',path:'index.html',name:'Visitor questions'}}),/Clarification required/);
 }
 const b=prepareFunctionalComponentEdits(original,'Enable sorting in table Tickets. Add row "Senior | 7 EUR" to this table. Make FAQ Visitor questions open only one question at a time. Change the answer to question "Where are tickets?" in this FAQ to "At reception."','en');
 assert.deepEqual(b.focus,{kind:'faq',path:'index.html',name:'Visitor questions'});
 assert.equal(componentState(b.files,'index.html').blocks[0].items[1][1],'At reception.');
 assert.deepEqual(componentState(b.files,'index.html').blocks[1].rows.at(-1),['Senior','7 EUR']);
 for(const [lang,cmd] of [['sq','Lejo disa pyetje të hapura në këtë FAQ'],['fr','Autorisez plusieurs questions ouvertes dans cette FAQ']]){
  const c=prepareFunctionalComponentEdits(b.files,cmd,lang,{focus:b.focus});assert.equal(componentState(c.files,'index.html').blocks[0].exclusive,false);
 }
});
test('same named component on two pages requires explicit page before contextual followup',async()=>{
 const {prepareComponentAddition}=await import('../component-synthesis.mjs');
 const original=await generate();
 const added=prepareComponentAddition(original,'Comparison table: Tickets\nColumns: Type | Price\nRow: Adult | 20 EUR\nComponent page: Visits','en');
 assert.deepEqual(added.focus,{kind:'table',path:'visits.html',name:'Tickets'});
 assert.throws(()=>prepareFunctionalComponentEdits(added.files,'Enable sorting in table Tickets','en'),/Clarification required/);
 const sorted=prepareFunctionalComponentEdits(added.files,'Enable sorting in table Tickets on page Visits','en');
 assert.deepEqual(sorted.focus,added.focus);
 const changed=prepareFunctionalComponentEdits(sorted.files,'Change cell "Price" in row "Adult" of this table to "25 EUR"','en',{focus:sorted.focus});
 assert.equal(changed.files['index.html'],original['index.html']);
 assert.equal(componentState(changed.files,'visits.html').blocks[0].rows[0][1],'25 EUR');
 assert.throws(()=>prepareFunctionalComponentEdits(sorted.files,'Disable sorting in this table on page Home','en',{focus:sorted.focus}),/Clarification required/);
});
test('persisted exact typed focus survives restart, rejects forged focus and does not expose row values in inventory',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-component-memory-'));
 const opts={directory,verifyIdentity:async token=>['owner','other-session'].includes(token)?{id:'owner'}:{id:'another'},generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})};
 let runtime=await createPersistentRuntime(opts);t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'QA Museum',language:'en',prompt}),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={name:'QA Museum',language:'en',files:f,expectedRevision:1,prompt:'Enable sorting in table Tickets',executionAllowed:false};
 const r=await runtime.proposeVersion('owner',id,req);
 assert.equal((await runtime.getVersion('owner',id,1)).memory.focus,null);
 const saved=await runtime.saveVersion('owner',id,r.files,1,r.proposalId);
 assert.deepEqual(saved.memory.focus,r.focus);
 await runtime.flushTraffic();runtime=await createPersistentRuntime(opts);
 const v=await runtime.getVersion('other-session',id,2);assert.deepEqual(v.memory.focus,r.focus);
 assert.deepEqual(v.memory.analysis.components,{version:1,total:2,complete:true,components:[{path:'index.html',kind:'faq',title:'Visitor questions',exclusive:false,questions:2},{path:'index.html',kind:'table',title:'Tickets',sortable:true,rows:3,columns:2}]});
 assert(!JSON.stringify(v.memory.analysis.components).includes('10 EUR'));
 const next={...req,files:v.files,expectedRevision:2,prompt:'Change cell "Price" in row "Student" of this table to "9 EUR"'};
 await assert.rejects(runtime.proposeVersion('other-session',id,{...next,focus:{kind:'faq',path:'index.html',name:'Visitor questions'}}),/Revision conflict/);
 await assert.rejects(runtime.proposeVersion('attacker',id,next));
 const proposed=await runtime.proposeVersion('other-session',id,next);assert.deepEqual(proposed.focus,r.focus);
 await runtime.saveVersion('other-session',id,proposed.files,2,proposed.proposalId);
 assert.equal(componentState((await runtime.getVersion('owner',id,3)).files,'index.html').blocks[1].rows[2][1],'9 EUR');
});
test('self-repair restores missing sorter script and canonical link without changing component data',async()=>{
 const {repairWebsite,diagnoseWebsite,prepareRepairProposal}=await import('../automatic-repair.mjs');
 const original=prepareFunctionalComponentEdits(await generate(),'Enable sorting in table Tickets. Make FAQ Visitor questions open only one question at a time','en').files;
 const script='<script src="xs-table-sort.js" defer></script>';
 const corruptions=[['missing file',files=>{delete files['xs-table-sort.js']},'table_sort_runtime_missing'],['missing link',files=>{files['index.html']=files['index.html'].replace(script,'')},'table_sort_reference_missing'],['both',files=>{delete files['xs-table-sort.js'];files['index.html']=files['index.html'].replace(script,'')},'table_sort_runtime_missing']];
 for(const [label,damage,code] of corruptions){
  const files={...original};damage(files);const immutable={...files};assert(diagnoseWebsite(files).findings.some(x=>x.code===code),label);
  const repaired=repairWebsite(files);assert.equal(repaired.status,'ready',JSON.stringify(repaired.after));assert.deepEqual(repaired.files,original);assert.deepEqual(files,immutable);assert.equal(repaired.after.valid,true);
  const p=prepareRepairProposal(files,'en',{kind:'table',path:'index.html',name:'Tickets'});assert.deepEqual(p.focus,{kind:'table',path:'index.html',name:'Tickets'});assert(p.operations.some(o=>o.kind==='repair-table-sort-runtime'));assert.equal(p.repairReport.afterCount,0);
  assert.equal(repairWebsite(repaired.files).status,'clean');
 }
 // V18.7 provides new, narrowly scoped evidence for a damaged column index.
 // The original table data and complete canonical runtime must be restored.
 const controlDamage={...original};delete controlDamage['xs-table-sort.js'];
 controlDamage['index.html']=controlDamage['index.html'].replace('data-xs-sort-column="0"','data-xs-sort-column="4"');
 const restored=repairWebsite(controlDamage);assert.equal(restored.status,'ready');assert.deepEqual(restored.files,original);assert(restored.changes.some(c=>c.code==='repair-table-controls'));
 for(const damage of [
  files=>{files['xs-table-sort.js']='console.log("modified")'},
  files=>{files['index.html']=files['index.html'].replace(script,script+script)},
  files=>{files['index.html']=files['index.html'].replace(script,'<script src="xs-table-sort.js" async></script>')},
  files=>{delete files['xs-table-sort.js'];files['index.html']=files['index.html'].replace('data-xs-sort-column="0"','data-xs-sort-column="4" onclick="alert(1)"')},
  files=>{delete files['xs-table-sort.js'];files['index.html']=files['index.html'].replace('</main>','<button>Unknown action</button></main>')}
 ]){const files={...original};damage(files);const repaired=repairWebsite(files);assert.equal(repaired.status,'unresolved',JSON.stringify(repaired));assert.deepEqual(repaired.files,files);assert.deepEqual(repaired.changes,[])}
});
test('authenticated repair replay rejects forged data and persists only accepted exact recovery',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-sort-repair-'));let forged=false;
 const opts={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});if(forged)r.files['index.html']=r.files['index.html'].replace('10 EUR','99 EUR');return r}};
 const runtime=await createPersistentRuntime(opts);t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'QA Museum',language:'en',prompt}),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={name:'QA Museum',language:'en',files:f,expectedRevision:1,prompt:'Enable sorting in table Tickets',executionAllowed:false};
 const enabled=await runtime.proposeVersion('owner',id,req);await runtime.saveVersion('owner',id,enabled.files,1,enabled.proposalId);
 const broken={...enabled.files};delete broken['xs-table-sort.js'];broken['index.html']=broken['index.html'].replace('<script src="xs-table-sort.js" defer></script>','');
 await runtime.saveVersion('owner',id,broken,2);
 const repair={...req,files:broken,expectedRevision:3,prompt:'Check and repair website errors'};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,repair),/Invalid repair proposal/);forged=false;
 const candidate=await runtime.proposeVersion('owner',id,repair);assert.deepEqual(candidate.files,enabled.files);assert.equal((await runtime.listVersions('owner',id)).revision,3);
 const saved=await runtime.saveVersion('owner',id,candidate.files,3,candidate.proposalId);assert(saved.memory.lastChange.operations.some(o=>o.kind==='repair-table-sort-runtime'));
 const preview=await runtime.previewPublication('owner',id,{sourceRevision:4,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false,paths:['index.html']});
 assert(preview.pages[0].html.includes(tableSortScript));assert.equal(preview.pages[0].behavior.sortCases,4);assert.equal((await runtime.getPublication('owner',id)).published,false);
});
test('private component receipt waits for two layout frames and remains fail-closed on missing DOM',async()=>{
 const {privateInteractiveScript}=await import('../filter-behavior.mjs'),{runInNewContext}=await import('node:vm');
 const files=await generate(),plan=createInteractiveBehaviorPlan(files,'index.html'),messages=[],frames=[],timers=new Map();let seq=0,resolveFonts;
 const ready=new Promise(r=>resolveFonts=r);
 const ctx={document:{readyState:'complete',fonts:{ready},getElementById:()=>null},parent:{postMessage:v=>messages.push(v)},requestAnimationFrame:cb=>frames.push(cb),setTimeout:(cb)=>{timers.set(++seq,cb);return seq},clearTimeout:id=>timers.delete(id)};
 runInNewContext(privateInteractiveScript(plan),ctx);assert.equal(messages.length,0);assert.equal(frames.length,0);
 resolveFonts();await new Promise(r=>setImmediate(r));assert.equal(frames.length,1);frames.shift()();assert.equal(messages.length,0);frames.shift()();
 assert.equal(messages.length,1);assert.equal(messages[0].caseCount,plan.summary.caseCount);assert(messages[0].failed>0);assert(messages[0].componentFailures.includes('table-bounds'));
 for(const cb of timers.values())cb();assert.equal(messages.length,1);
});
test('Albanian possessive named table target is recognized independently of saved focus',async()=>{
 const original=await generate(),cmd='Ndrysho qelizën "Price" në rreshtin "Adult" e tabelës Tickets në "13 EUR". Mos ndrysho asgjë tjetër.';
 const r=edit(original,cmd,'sq');assert.equal(componentState(r.files,'index.html').blocks.find(b=>b.kind==='table').rows[0][1],'13 EUR');
 const mixed=await createCoreRegeneration({transport,name:'QA Museum',language:'sq'})({files:original,prompt:'Ndrysho qelizën "Price" në rreshtin "Adult" e tabelës Tickets në "13 EUR". Ndrysho titullin kryesor e faqes index.html në "Vizitat".',executionAllowed:false,revision:1});
 assert.deepEqual(mixed.operations.map(x=>x.kind),['component-table-cell','headline']);
});
