import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseComponents,componentState,prepareComponentAddition} from '../component-synthesis.mjs';
import {analyzeDeepPromptOutline,verifyDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {cases,brief,baseBrief,additions,transport} from './fixtures/v18-selection-block-fixtures.mjs';
for(const [l,c] of Object.entries(cases)){
 test('three selection blocks compile exact data and pinned runtime '+l,async()=>{
  const parsed=parseComponents(additions(l),l);assert.equal(parsed.status,'ready',JSON.stringify(parsed));assert.equal(parsed.plans.length,3);
  assert.deepEqual(parsed.plans[0].items,c.choices);
  assert.deepEqual(parsed.plans[1].steps,c.steps.map(([label,...options])=>({label,options})));
  assert.deepEqual(parsed.plans[2],parseComponents(c.command,l).plans[0]);
  const outline=analyzeDeepPromptOutline(brief(l),l);assert(!outline.questions,JSON.stringify(outline.questions));assert.equal(outline.componentPlans.length,3);
  const generate=async prompt=>{const r=await generateFromPrompt({name:'QA V18.9',language:l,prompt},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
  const files=await generate(brief(l));assert(verifyDeepPromptOutline(files,outline,l,'QA V18.9'));
  const state=componentState(files,c.path);assert(state.ok);assert.deepEqual(state.blocks.map(({id,html,...b})=>({...b,page:c.page})),parsed.plans);
  assert(inspectPublicationSource(files,c.path).ok);assert(createInteractiveBehaviorPlan(files,c.path).summary.caseCount>0);
  const original=await generate(baseBrief(l)),edit=prepareComponentAddition(original,additions(l),l);
  assert.equal(edit.operations.length,3);assert.equal(edit.files['index.html'],original['index.html']);
  assert.deepEqual(componentState(edit.files,c.path).blocks,state.blocks);
  assert.throws(()=>prepareComponentAddition(edit.files,additions(l),l));
 });
 test('invalid configuration, selection data and scopes fail closed '+l,async()=>{
  const bad=[
   c.choiceBlock.replace(c.scope,''),c.choiceBlock.replace(c.choices[1][0],c.choices[0][0]),c.choiceBlock.replace(c.choices[0][1],''),
   c.choiceBlock.replace(c.choices[0][1],'<script>'),c.wizardBlock.replace(c.scope,''),c.wizardBlock.replace(c.steps[0].slice(1).join(' | '),'Family'),
   c.wizardBlock.replace(c.steps[1][0],c.steps[0][0]),c.configBlock.replace(c.scope,''),c.configBlock.replace(c.currency,'XYZ'),
   c.configBlock.replace(c.min+' | '+c.max,'4 | 1'),c.configBlock.replace(c.options[1],c.options[0]),
   c.configBlock.replace(c.price+': '+c.options[0]+' | '+(c.prices[0]/100).toFixed(2).replace(l==='en'?/x/g:/\./g,','),c.price+': '+c.options[0]+' | -5'),
   c.configBlock+'\n'+c.scope,c.choiceBlock+'\n'+c.step+': Surprise | A | B'
  ];
  for(const block of bad){assert.equal(parseComponents(block,l).status,'clarification_required',block);let calls=0;
   const r=await generateFromPrompt({name:'Invalid',language:l,prompt:[baseBrief(l),'## '+c.components,'- '+block].join('\n')},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});
   assert.equal(r.status,'clarification_required',block);assert.equal(calls,0);
  }
  assert(analyzeDeepPromptOutline(brief(l).replace(c.scope,c.pageField+': Missing'),l).questions);
 });
 test('literal choice, wizard and priced option labels remain data '+l,()=>{
  const literal='Choose this. Add a sortable table; & more.';
  const block=c.choiceBlock.replace(c.choices[0][1],literal);
  assert.equal(parseComponents(block,l).plans[0].items[0][1],literal);
  assert.equal(parseComponents(c.wizardBlock.replace(c.steps[0][1],literal),l).plans[0].steps[0].options[0],literal);
  assert.equal(parseComponents(c.configBlock.replace(c.options[0],literal),l).plans[0].configuration.options[0].label,literal);
 });
}
test('authenticated proposal exact replay protects other files and versions',async t=>{
 const {mkdtemp,rm}=await import('node:fs/promises'),{join}=await import('node:path'),{tmpdir}=await import('node:os');
 const {createPersistentRuntime}=await import('../persistent-runtime.mjs'),{createCoreRegeneration}=await import('../core-regeneration.mjs'),{importArchive}=await import('../archive-import.mjs');
 const directory=await mkdtemp(join(tmpdir(),'xs-v189-'));let forged='';
 const rt=await createPersistentRuntime({directory,verifyIdentity:async t=>t==='owner'?{id:t}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{
  const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});
  if(forged==='mode')r.mode='replacement';
  if(forged==='content')r.files['index.html']=r.files['index.html'].replace('</main>','<p>Not authorized</p></main>');
  return r;
 }});
 t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 for(const [language,c] of Object.entries(cases)){
  const name='QA Selection blocks '+language,prompt=baseBrief(language);
  const id=(await rt.generate('owner',{name,language,prompt})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const req={name,language,prompt:additions(language),files,expectedRevision:1,executionAllowed:false};
  for(const fake of ['mode','content']){forged=fake;await assert.rejects(rt.proposeVersion('owner',id,req),/Invalid rich component addition proposal/)}
  forged='';await assert.rejects(rt.proposeVersion('other',id,req));const r=await rt.proposeVersion('owner',id,req);assert.equal(r.mode,'targeted-edit');assert.equal(r.operations.length,3);
  assert.equal((await rt.listVersions('owner',id)).revision,1);
  await rt.saveVersion('owner',id,r.files,1,r.proposalId);
  assert.equal((await rt.listVersions('owner',id)).revision,2);assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);
  const state=componentState((await rt.getVersion('owner',id,2)).files,c.path);assert(state.ok);assert.deepEqual(state.blocks.map(b=>b.kind),['choice','wizard','configurator']);
 }
});
