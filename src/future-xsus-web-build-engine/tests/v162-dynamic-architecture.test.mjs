import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {generateFromPrompt} from '../intelligence.mjs';import {parseScenarioStories,scenarioAnalysis} from '../scenario-intelligence.mjs';import {pageWebsiteFeature} from '../website-operations.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {cases,prompt,transport} from './fixtures/v162-architecture-fixtures.mjs';
const gen=(l,text,cores=transport)=>generateFromPrompt({name:'QA dynamic architecture',language:l,prompt:text},cores);
const features=['contact','booking','catalog'];
for(const [l,c] of Object.entries(cases)){
 for(const variant of [0,1])test('scoped actual routes '+l+' '+variant,async()=>{
  const {text,routes}=prompt(l,variant),r=await gen(l,text);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(r.scenarioCoverage.covered,6);
  assert.deepEqual(r.scenarioCoverage.stories.slice(0,3).map(s=>s.expectedPath),routes);assert.deepEqual(r.scenarioCoverage.stories.slice(0,3).map(s=>s.route),routes);
  const files=r.result.project.files;assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,4);
  for(const [i,feature] of features.entries())assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')&&pageWebsiteFeature(p,files[p],feature)),[routes[i]]);
  assert(r.scenarioCoverage.stories.at(-1).deny);assert(!r.publicationAuthorized);
  const moved={...files,[routes[0]]:files[routes[0]].replace('data-xs-feature="contact"','data-xs-unused="contact"'),'index.html':files['index.html'].replace('</main>','<section data-xs-feature="contact"><h2>Unexpected</h2></section></main>')};
  assert(!scenarioAnalysis(moved,r.scenarioCoverage.stories).complete);
 });
 for(const bad of [
  text=>text.replace('"'+c.pages[1]+'"','"'+c.unknown+'"'),
  text=>text.replace(c.base,c.base.split('. ')[0]+'.'),
  text=>text.replace(c.pages[1],c.pages[2]),
  text=>text.replace(c.no,c.no+'\n'+text.split('\n')[1].replace(c.pages[1],c.pages[2]))
 ])test('reject invalid destination before core '+l,async()=>{
  let called=0;const r=await gen(l,bad(prompt(l).text),{interpret:async()=>{called++;throw Error()},plan:async()=>{called++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(called,0);
 });
}
test('persistent route contract, history and publication gate withstand drift',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v162-')),cfg={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)},rt=await createPersistentRuntime(cfg);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 for(const l of Object.keys(cases)){
  const {text,routes}=prompt(l),id=(await rt.generate('owner',{name:'QA '+l,language:l,prompt:text})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const v=await rt.getVersion('owner',id,1);assert.deepEqual(v.memory.origin.scenarioStories.slice(0,3).map(s=>s.expectedPath),routes);assert.equal(v.memory.analysis.scenarioCoverage.covered,6);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await rt.checkPublication('owner',id,opts)).ready);
  const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  const moved={...v.files,[routes[0]]:v.files[routes[0]].replace('data-xs-feature="contact"','data-xs-unused="contact"'),'index.html':v.files['index.html'].replace('</main>','<section data-xs-feature="contact"><h2>Unexpected</h2></section></main>')};await rt.saveVersion('owner',id,moved,1);
  assert.equal((await rt.getVersion('owner',id,2)).memory.analysis.scenarioCoverage.covered,5);
  const changed={...opts,sourceRevision:2,expectedRelease:release.release};const q=await rt.checkPublication('owner',id,changed);assert(!q.ready&&q.issues.includes('scenario_coverage_missing'));await assert.rejects(rt.mutatePublication('owner',id,{...changed,action:'publish',approved:true}),/Scenario coverage missing/);
  assert.equal((await rt.getPublication('owner',id)).release,release.release);assert.equal((await rt.getVersion('owner',id,1)).memory.analysis.scenarioCoverage.covered,6);
  await rt.mutatePublication('owner',id,{action:'unpublish',expectedRelease:release.release});
 }
});
test('structured outline preserves explicit page and section content alongside bindings',async()=>{
 const text='Create a botanical conservation laboratory.\n## Pages: 3\n### Home\n- Heading: Botanical lab\n### Estimates\n- Heading: Estimates\n### Visits\n- Heading: Visits\n## User stories\n- As a visitor, I want to obtain a quotation on page "Estimates".\n- As a visitor, I want to request an appointment on page "Visits".\n- As a visitor, I must not be able to submit an order request.';
 const r=await gen('en',text);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.deepEqual(r.scenarioCoverage.stories.slice(0,2).map(s=>s.route),['estimates.html','visits.html']);assert(r.result.project.files['index.html'].includes('Botanical lab'));
});
test('refuse explicit exclusions and no-extra-section conflict; comments do not prove functionality',async()=>{
 for(const extra of ['No contact forms.','No bookings.','No catalog.','No additional sections.'])assert.equal((await gen('en',prompt('en').text+'\n'+extra)).status,'clarification_required',extra);
 const r=await gen('en',prompt('en').text),path=r.scenarioCoverage.stories[0].route,files={...r.result.project.files};
 files[path]=files[path].replace(/(<section\b[^>]*data-xs-feature="contact"[^>]*>[\s\S]*?<\/section>)/u,'<!--$1-->');
 assert.equal(scenarioAnalysis(files,r.scenarioCoverage.stories).complete,false);
});
