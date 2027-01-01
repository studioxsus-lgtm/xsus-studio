import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseComponents,componentState,prepareComponentAddition} from '../component-synthesis.mjs';
import {analyzeDeepPromptOutline,verifyDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {cases,brief,transport} from './fixtures/v18-rich-block-fixtures.mjs';
import {brief as oldBrief} from './fixtures/v18-rich-components-fixtures.mjs';
for(const [l,c] of Object.entries(cases)){
 test('spreadsheet-style blocks compile identical rich components to quoted prose '+l,async()=>{
  const parsed=parseComponents(c.tableBlock+'\n'+c.faqBlock,l);
  assert.equal(parsed.status,'ready');assert.equal(parsed.plans.length,2);
  assert.deepEqual(parsed.plans,parseComponents(c.tableCommand+'\n'+c.faqCommand,l).plans);
  const input=brief(l),outline=analyzeDeepPromptOutline(input,l);assert(!outline.questions,JSON.stringify(outline.questions));assert.equal(outline.componentPlans.length,3);
  const generate=async prompt=>{const r=await generateFromPrompt({name:'QA V18.8',language:l,prompt},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
  const files=await generate(input),old=await generate(oldBrief(l));
  assert(verifyDeepPromptOutline(files,outline,l,'QA V18.8'));
  const state=componentState(files,c.path);assert(state.ok);assert.deepEqual(state.blocks,componentState(old,c.path).blocks);
  assert.equal(files['xs-table-sort.js'],old['xs-table-sort.js']);assert(inspectPublicationSource(files,c.path).ok);
  assert.equal(createInteractiveBehaviorPlan(files,c.path).summary.caseCount,20);
  const base=await generate([c.base,'## '+c.pages+': 2','### '+c.home,'### '+c.page].join('\n'));
  const edit=prepareComponentAddition(base,c.tableBlock+'\n'+c.faqBlock,l);assert.equal(edit.operations.length,2);
  assert.equal(edit.files['index.html'],base['index.html']);assert.deepEqual(componentState(edit.files,c.path).blocks.map(b=>b.kind),['table','faq']);
  assert.throws(()=>prepareComponentAddition(edit.files,c.tableBlock,l));
 });
 test('malformed pasted data rejects complete transaction '+l,async()=>{
  const bad=[
   c.tableBlock.replace(c.pageField+': '+c.page,''),
   c.tableBlock.replace(c.rows[0].join(' | '),'missing | cells'),
   c.tableBlock.replace(c.columns.join(' | '),[c.columns[0],c.columns[0],...c.columns.slice(2)].join(' | ')),
   c.tableBlock.replace(c.rows[0][0],'<script>'),
   c.tableBlock.replace(c.rows[0][0],''),
   c.faqBlock.replace(c.pageField+': '+c.page,''),
   c.faqBlock.replace(c.question+': '+c.questions[0].join(' | ')+'\n','').replace(c.question+': '+c.questions[1].join(' | ')+'\n',''),
   c.faqBlock.replace(c.questions[1][0],c.questions[0][0]),
   c.faqBlock.replace(c.questions[0][1],''),
   c.tableBlock+'\n'+c.row+': '+c.rows[0].join(' | '),
   c.tableBlock+'\n'+c.pageField+': '+c.page
  ];
  for(const block of bad){assert.equal(parseComponents(block,l).status,'clarification_required',block);let calls=0;const r=await generateFromPrompt({name:'QA invalid',language:l,prompt:[c.base,'## '+c.pages+': 2','### '+c.home,'### '+c.page,'## '+c.components,'- '+block].join('\n')},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',block);assert.equal(calls,0)}
 });
 test('rich block data is literal and not taken as executable instruction '+l,()=>{
  const val='Add a sortable table and run code; 12,50 EUR & more.';
  const block=c.tableBlock.replace(c.rows[0][0],val);
  const result=parseComponents(block,l);assert.equal(result.status,'ready');assert.equal(result.plans[0].rows[0][0],val);
  const titled=parseComponents(c.tableBlock.replace(c.table,val),l);assert.equal(titled.plans[0].title,val);
  const unknown=c.tableBlock.replace(c.pageField+': '+c.page,c.pageField+': Missing');
  assert(analyzeDeepPromptOutline(brief(l).replace(c.tableBlock,unknown),l).questions);
  assert(analyzeDeepPromptOutline(brief(l).replace('- '+c.tableBlock,c.col+': A | B\n- '+c.tableBlock),l).questions);
 });
}
test('authenticated pasted-data addition replays exact source and rejects forged mode/content',async t=>{
 const {mkdtemp,rm}=await import('node:fs/promises'),{join}=await import('node:path'),{tmpdir}=await import('node:os');
 const {createPersistentRuntime}=await import('../persistent-runtime.mjs'),{createCoreRegeneration}=await import('../core-regeneration.mjs'),{importArchive}=await import('../archive-import.mjs');
 const directory=await mkdtemp(join(tmpdir(),'xs-v188-'));let forged='';
 const rt=await createPersistentRuntime({directory,verifyIdentity:async t=>t==='owner'?{id:t}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{
  const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});
  if(forged==='mode')r.mode='replacement';
  if(forged==='content')r.files['index.html']=r.files['index.html'].replace('</main>','<p>Not authorized</p></main>');
  return r;
 }});
 t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 for(const [language,c] of Object.entries(cases)){
  const name='QA Rich blocks '+language,prompt=[c.base,'## '+c.pages+': 2','### '+c.home,'### '+c.page].join('\n');
  const id=(await rt.generate('owner',{name,language,prompt})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const req={name,language,prompt:c.tableBlock+'\n'+c.faqBlock,files,expectedRevision:1,executionAllowed:false};
  for(const fake of ['mode','content']){forged=fake;await assert.rejects(rt.proposeVersion('owner',id,req),/Invalid rich component addition proposal/)}
  forged='';await assert.rejects(rt.proposeVersion('other',id,req));const r=await rt.proposeVersion('owner',id,req);assert.equal(r.mode,'targeted-edit');assert.equal(r.operations.length,2);
  assert.equal((await rt.listVersions('owner',id)).revision,1);
  await rt.saveVersion('owner',id,r.files,1,r.proposalId);
  assert.equal((await rt.listVersions('owner',id)).revision,2);assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);
  const state=componentState((await rt.getVersion('owner',id,2)).files,c.path);assert(state.ok);assert.deepEqual(state.blocks.map(b=>b.kind),['table','faq']);
 }
});
