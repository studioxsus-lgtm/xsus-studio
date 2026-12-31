import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseScenarioStories,scenarioAnalysis,normalizeScenarioStories} from '../scenario-intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {websiteFeatures} from '../website-operations.mjs';import {ordersAllowed} from '../requirement-policy.mjs';
import {story,briefs,addStories,transport} from './fixtures/v16-story-fixtures.mjs';
for(const [l,c] of Object.entries(story)){
 for(const spec of briefs(l))test('new scenario vocabulary '+l+' '+spec.kind,async()=>{
  const parsed=parseScenarioStories(spec.prompt,l);assert.equal(parsed.stories.length,spec.count,JSON.stringify(parsed.questions));
  const result=await generateFromPrompt({name:'QA fresh sector',language:l,prompt:spec.prompt},transport);assert.equal(result.status,'draft',JSON.stringify(result.questions));assert(!result.publicationAuthorized);const files=result.result.project.files;
  const report=result.scenarioCoverage;assert.equal(report.total,spec.count);assert.equal(report.covered,spec.count);assert(report.complete);assert(!report.configurationVerified&&!report.publicationAuthorized&&!report.paymentsEnabled);assert.deepEqual(report,scenarioAnalysis(files,parsed.stories));assert.deepEqual(normalizeScenarioStories(report.stories),parsed.stories);
  if(spec.kind==='business'){assert.deepEqual(websiteFeatures(files),{contact:true,booking:true,catalog:false});assert(!ordersAllowed(files));assert(report.stories.find(s=>s.deny).covered);}
  if(spec.kind==='component'){const bad={...files};delete bad['xs-configurator.js'];assert(!scenarioAnalysis(bad,parsed.stories).complete);}
  if(spec.kind==='program'){const bad={...files};delete bad['xs-program.js'];assert(!scenarioAnalysis(bad,parsed.stories).complete);}
  if(spec.kind==='backend'){const bad={...files,[spec.c.path]:files[spec.c.path].replace('data-xs-collection=','data-xs-missing=')};assert(!scenarioAnalysis(bad,parsed.stories).complete);}
 });
 for(const [i,prompt] of [
  c.business+'\n'+c.wrong,
  c.business+'\n'+c.inbox,
  c.business+'\n'+c.calculator,
  c.business+'\n'+c.report,
  c.business+'\n'+c.component,
  c.business+'\n'+c.quote+'\n'+c.quote,
  briefs(l)[1].prompt.replace(c.component,c.component.replace(/"[^"]+"/u,'"Missing"')),
  briefs(l)[3].prompt.replace(c.report,c.report.replace(/"[^"]+"/u,'"Missing"')),
  addStories(c.business,l,[c.quote,'unknown extra requirement'])
 ].entries())test('unknown, unbound or unauthorized scenario '+l+' '+i,async()=>{
  let calls=0;const r=await generateFromPrompt({name:'QA reject',language:l,prompt},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);assert(!r.publicationAuthorized);
 });
 test('no story instruction inside labeled copy '+l,()=>{const p=c.business+'\nText: '+c.quote;assert.deepEqual(parseScenarioStories(p,l),{prompt:p,stories:[]})});
}
test('real persistent generation independently verifies required stories and recomputes coverage from source after edit',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v161-')),cfg={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)},rt=await createPersistentRuntime(cfg);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 for(const l of Object.keys(story)){
  const s=briefs(l)[1],id=(await rt.generate('owner',{name:'QA scenario '+l,language:l,prompt:s.prompt})).job.id;
  const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);const v=await rt.getVersion('owner',id,1);assert.equal(v.memory.analysis.scenarioCoverage.covered,2);
  const reopened=await createPersistentRuntime(cfg);assert.deepEqual((await reopened.getVersion('owner',id,1)).memory.origin.scenarioStories,v.memory.origin.scenarioStories);await reopened.flushTraffic();
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await rt.checkPublication('owner',id,opts)).ready);const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  const bad={...v.files};delete bad['xs-configurator.js'];await rt.saveVersion('owner',id,bad,1);
  assert.equal((await rt.getVersion('owner',id,2)).memory.analysis.scenarioCoverage.covered,1);
  assert.equal((await rt.getVersion('owner',id,1)).memory.analysis.scenarioCoverage.covered,2);
  const changed={...opts,sourceRevision:2,expectedRelease:release.release};const blocked=await rt.checkPublication('owner',id,changed);assert(!blocked.ready&&blocked.issues.includes('scenario_coverage_missing'));await assert.rejects(rt.mutatePublication('owner',id,{...changed,action:'publish',approved:true}),/Scenario coverage missing/);assert.equal((await rt.getPublication('owner',id)).release,release.release);
  await rt.mutatePublication('owner',id,{action:'unpublish',expectedRelease:release.release});
 }
});
for(const [l,c] of Object.entries(story))test('inline multi-sentence story and bounded motivation '+l,async()=>{
 const reason={en:' so that I can plan my budget.',sq:' që të planifikoj buxhetin.',fr:' afin de préparer mon budget.'}[l];
 const text=c.business+' '+c.quote.slice(0,-1)+reason+' '+c.inbox;
 const parsed=parseScenarioStories(text,l);assert.equal(parsed.stories.length,2,JSON.stringify(parsed.questions));assert(parsed.stories[0].rationale);
 const r=await generateFromPrompt({name:'QA inline',language:l,prompt:text},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(r.scenarioCoverage.covered,2);
 const hidden={en:' so that I can send email.',sq:' që të dërgoj email.',fr:' afin de envoyer un email.'}[l];assert(parseScenarioStories(c.business+' '+c.quote.slice(0,-1)+hidden,l).questions);
});
