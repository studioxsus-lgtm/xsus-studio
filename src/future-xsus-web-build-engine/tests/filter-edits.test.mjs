import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {prepareFilterEdits} from '../filter-edits.mjs';
import {filterSourceState} from '../filter-synthesis.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a museum website with two pages: Home, Contact. No online payments.\nCalculator: Estimate\nFields: hours=Hours; rate=Rate\nFormula: hours * rate\nResult: Total\nFilter list: Exhibitions\nEntry: Paintings | Art | Gallery collection\nEntry: Coins | History | Historical collection\nEntry: Sculpture | Art | Stone collection\nFilter list page: index.html\nFilter list: Workshops\nEntry: Drawing | Art | Drawing class\nEntry: Research | History | Research class';
const generate=async()=>{const r=await generateFromPrompt({name:'QA Filter Edit',prompt,language:'en'},transport);assert.equal(r.status,'draft');return r.result.project.files};
const get=(files,name='Exhibitions',path='index.html')=>filterSourceState(files,path).blocks.find(x=>x.title===name);
const edit=(files,prompt,lang='en',focus)=>prepareFilterEdits(files,prompt,lang,focus);
for(const [lang,cmd,follow] of [
 ['en','Add entry "Maps" with category "History" and description "Old maps" to list "Exhibitions".','Change the description of entry "Maps" in this list to "Maps & plans"'],
 ['sq','Shto artikullin "Maps" me kategori "History" dhe përshkrim "Old maps" në listën "Exhibitions".','Ndrysho përshkrimin e artikullit "Maps" në këtë listë në "Maps & plans"'],
 ['fr','Ajoutez entrée « Maps » avec catégorie « History » et description « Old maps » dans la liste « Exhibitions ».','Modifiez la description de l’entrée "Maps" dans cette liste en "Maps & plans"']
])test('add and contextual follow up in '+lang,async()=>{
 const original=await generate(),r=edit(original,cmd,lang);
 assert.equal(get(r.files).rows,4);assert.deepEqual(get(r.files,'Workshops'),get(original,'Workshops'));
 assert.equal(r.files['contact.html'],original['contact.html']);assert.equal(r.files['design.css'],original['design.css']);
 assert.equal(r.files['xs-calculation.js'],original['xs-calculation.js']);assert.equal(r.files['xs-filter.js'],original['xs-filter.js']);
 assert.deepEqual(r.focus,{kind:'filter',path:'index.html',name:'Exhibitions'});
 const next=edit(r.files,follow,lang,r.focus);assert.equal(get(next.files).entries.at(-1).body,'Maps & plans');
 assert(next.files['index.html'].includes('Maps &amp; plans'));assert.equal(get(original).rows,3);
 assert.deepEqual(createInteractiveBehaviorPlan(next.files,'index.html').summary,{version:2,filters:2,calculators:1,caseCount:18,sourceProblems:0,inconclusive:0});
});
test('atomic list-only batch renames, moves, updates and removes while preserving exact independent source',async()=>{
 const f=await generate();const r=edit(f,'Rename entry "Coins" in list "Exhibitions" to "Coins & medals". Change the category of entry "Sculpture" in this list to "History". Rename category "History" in this list to "Heritage". Remove entry "Sculpture" from this list. Do not change anything else.');
 assert.equal(r.operations.length,4);assert.deepEqual(get(r.files).entries.map(({title,category})=>[title,category]),[['Paintings','Art'],['Coins & medals','Heritage']]);
 assert.equal(r.files['index.html'].replace(get(r.files).html,get(f).html),f['index.html']);assert.deepEqual(get(r.files,'Workshops'),get(f,'Workshops'));
});
test('clarifies ambiguous, invalid, duplicate, destructive and mixed intents atomically',async()=>{
 const f=await generate(),before=JSON.stringify(f);
 for(const cmd of ['Add entry "Coins" with category "History" and description "Duplicate" to list "Exhibitions"','Remove entry "Coins" from list "Exhibitions"','Rename category "History" in list "Exhibitions" to "Art"','Change the description of entry "Coins" in list "Missing" to "New"','Change the description of entry "Coins" in this list to "New"','Change the description of entry "Coins" in list "Exhibitions" to "<script>bad</script>"','Rename entry "Coins" in list "Exhibitions" to "Coins2". Make the website more elegant.','Rename entry "Coins" in list "Exhibitions" to "Coins2". Remove entry "Paintings" from this list. Remove entry "Sculpture" from this list.'])assert.throws(()=>edit(f,cmd),/Clarification required/,cmd);
 assert.equal(JSON.stringify(f),before);
 assert.throws(()=>edit({...f,'xs-filter.js':'// modified'},'Rename entry "Coins" in list "Exhibitions" to "Coins2"'),/Clarification required/);
});
test('authenticated proposal remains private and exact; saved focus enables later edit; malicious candidate blocked',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-edit-filter-'));
 let malicious=false;
 const opts={directory,verifyIdentity:async token=>token==='a'?{id:'owner'}:token==='b'?{id:'other'}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});if(malicious)r.files['contact.html']=r.files['contact.html'].replace('</main>','<p>Not authorized</p></main>');return r}};
 let runtime=await createPersistentRuntime(opts);t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('a',{name:'QA Filter Edit',language:'en',prompt}),id=created.job.id;const f=importArchive((await runtime.download('a',id)).archive).files;await runtime.saveVersion('a',id,f,0);
 const req={name:'QA Filter Edit',language:'en',files:f,expectedRevision:1,prompt:'Add entry "Maps" with category "History" and description "Old maps" to list "Exhibitions"',executionAllowed:false};
 await assert.rejects(runtime.proposeVersion('b',id,req));
 malicious=true;await assert.rejects(runtime.proposeVersion('a',id,req),/Invalid filter edit proposal/);malicious=false;
 const proposal=await runtime.proposeVersion('a',id,req);assert.equal(proposal.operations[0].kind,'filter-add-entry');assert.equal((await runtime.listVersions('a',id)).revision,1);
 await assert.rejects(runtime.saveVersion('a',id,{...proposal.files,'xs-filter.js':'// changed'},1,proposal.proposalId));
 await runtime.saveVersion('a',id,proposal.files,1,proposal.proposalId);
 runtime=await createPersistentRuntime(opts);
 const next=await runtime.proposeVersion('a',id,{...req,files:proposal.files,expectedRevision:2,prompt:'Change the description of entry "Maps" in this list to "New text"'});
 assert.equal(get(next.files).entries.at(-1).body,'New text');await runtime.saveVersion('a',id,next.files,2,next.proposalId);
 const preview=await runtime.previewPublication('a',id,{sourceRevision:3,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false,paths:['index.html']});assert.equal(preview.pages[0].behavior.caseCount,18);assert.equal((await runtime.getPublication('a',id)).published,false);
});

test('same list name on two pages requires an exact page; quoted punctuation remains literal',async()=>{
 const source=prompt+'\nFilter list: Exhibitions\nEntry: Boats | Art | Boat art\nEntry: Photos | History | Historical photos\nFilter list page: contact.html';
 const r=await generateFromPrompt({name:'QA Duplicate',prompt:source,language:'en'},transport);assert.equal(r.status,'draft');
 const f=r.result.project.files;
 assert.throws(()=>edit(f,'Change the description of entry "Coins" in list "Exhibitions" to "New"'),/Clarification required/);
 const e=edit(f,'Change the description of entry "Coins" in list "Exhibitions" on page "index.html" to "New. More; details & notes"');
 assert.equal(get(e.files).entries.find(x=>x.title==='Coins').body,'New. More; details & notes');assert.equal(e.files['contact.html'],f['contact.html']);
});

test('filter focus is distinct from an identical ordinary section heading',async()=>{
 const original=await generate();
 const f={...original,'index.html':original['index.html'].replace(/<h2([^>]*)>[^<]+<\/h2>/,'<h2$1>Exhibitions</h2>')};
 assert.equal((f['index.html'].match(/>Exhibitions<\/h2>/g)||[]).length,2);
 const r=edit(f,'Add entry "Maps" with category "History" and description "Old maps" to list "Exhibitions"');
 assert.deepEqual(r.focus,{kind:'filter',path:'index.html',name:'Exhibitions'});
 const next=edit(r.files,'Change the description of entry "Maps" in this list to "Maps and plans"','en',r.focus);
 assert.equal(get(next.files).entries.at(-1).body,'Maps and plans');assert.equal(next.files['index.html'].replace(get(next.files).html,get(f).html),f['index.html']);
});
