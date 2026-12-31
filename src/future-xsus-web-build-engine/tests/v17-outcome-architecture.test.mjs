import {test} from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';import {parseOutcomeJourneys,compileOutcomeArchitecture} from '../outcome-architecture.mjs';import {parseScenarioStories} from '../scenario-intelligence.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {verifyNamedArchitecture} from '../named-architecture.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {cases,transport,lead,outcomeBrief} from './fixtures/v17-outcome-architecture-fixtures.mjs';
for(const [l,c] of Object.entries(cases)){
 for(const variant of [0,1])test('action-driven architecture '+l+' '+variant,async()=>{
  const {text,chain}=outcomeBrief(l,variant),parsed=parseOutcomeJourneys(text,l),stories=parseScenarioStories(parsed.prompt,l).stories;
  assert.equal(stories.length,7);
  const pages=[{title:c.pages[0],path:'index.html'},...c.pages.slice(1).map((title,i)=>({title,path:c.paths[i]}))];
  const plan=compileOutcomeArchitecture(parsed.flows,stories,pages,l);assert.deepEqual(plan.flows[0].chains,[chain]);
  const result=await generateFromPrompt({name:'QA outcome',language:l,prompt:text},transport);assert.equal(result.status,'draft',JSON.stringify(result.questions));assert(verifyNamedArchitecture(result.result.project.files,plan));assert.equal(result.scenarioCoverage.covered,7);
  assert(!result.publicationAuthorized);
  const files={...result.result.project.files};files[chain[0]]=files[chain[0]].replace(/(class="xs-journey-link" href=")[^"]+/, '$1nonexistent.html');assert(!verifyNamedArchitecture(files,plan));
 });
 test('two explicit branches '+l,async()=>{
  const {text,journey}=outcomeBrief(l),start='"'+c.pages[0]+'"';
  const input=text.replace(journey,[lead(l,'QA path')+start+' → '+c.catalog+' → '+c.quote,lead(l,'QA path')+start+' → '+c.booking].join('\n'));
  const r=await generateFromPrompt({name:'QA branches',language:l,prompt:input},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(r.result.plan.design.siteArchitecture.pages['index.html'][0].links.length,2);
 });
 for(const [i,body] of [c.order,c.inbox,c.unknown,'"Missing" → '+c.quote,c.quote+' → '+c.quote,c.quote+' → '+c.booking+' → '+c.quote].entries())test('rejects unsafe journey before cores '+l+' '+i,async()=>{
  const {text,journey}=outcomeBrief(l);let calls=0;
  const r=await generateFromPrompt({name:'QA rejected',language:l,prompt:text.replace(journey,lead(l)+'"'+c.pages[0]+'" → '+body)},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});
  assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);
 });
 test('named visitor function vs private owner function '+l,()=>{
  const func={en:'function',sq:'funksioni',fr:'fonction'}[l];
  const pages=[{title:c.pages[0],path:'index.html'},{title:c.pages[1],path:c.paths[0]}];
  const parsed=parseOutcomeJourneys(lead(l)+'"'+c.pages[0]+'" → '+func+' "QA Tool"\n'+c.base,l);
  const stories=[{role:'visitor',kind:'program',title:'QA Tool',target:c.pages[1]}];
  assert.deepEqual(compileOutcomeArchitecture(parsed.flows,stories,pages,l).flows[0].chains,[['index.html',c.paths[0]]]);
  assert(compileOutcomeArchitecture(parsed.flows,[{...stories[0],role:'owner'}],pages,l).questions);
  assert(compileOutcomeArchitecture(parsed.flows,[...stories,...stories],pages,l).questions);
 });
 test('literal text unchanged '+l,()=>{const text='Text: '+lead(l)+'"'+c.pages[0]+'" → '+c.quote;assert.deepEqual(parseOutcomeJourneys(text,l),{prompt:text,flows:[]})});
 test('persistent source verification and gate '+l,async()=>{
  const directory=await mkdtemp(join(tmpdir(),'xs-v172-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,transport)});
  try{
   const {text,chain}=outcomeBrief(l),id=(await runtime.generate('owner',{name:'QA path '+l,language:l,prompt:text})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
   await runtime.saveVersion('owner',id,files,0);
   let v=await runtime.getVersion('owner',id,1);assert(v.memory.analysis.namedArchitecture.sourceMatches);assert.deepEqual(v.memory.origin.namedArchitecture.flows[0].chains,[chain]);
   await assert.rejects(runtime.getVersion('other',id,1),/Not found/);
   const broken={...files,[chain[0]]:files[chain[0]].replace(/(class="xs-journey-link" href=")[^"]+/,'$1'+chain[2])};
   assert.notEqual(broken[chain[0]],files[chain[0]]);
   await runtime.saveVersion('owner',id,broken,1);v=await runtime.getVersion('owner',id,2);assert(!v.memory.analysis.namedArchitecture.sourceMatches);assert(v.memory.analysis.scenarioCoverage.complete);
   const opts={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
   const report=await runtime.checkPublication('owner',id,opts);assert(!report.ready);assert(report.issues.includes('named_architecture_missing'));
   await assert.rejects(runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),/Named architecture coverage missing/);
   const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));
   try{
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/projects/'+id+'/publication',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({...opts,action:'publish',approved:true})});
    assert.equal(response.status,422);assert.equal((await response.json()).error,'Named architecture coverage missing');
   }finally{await new Promise(r=>server.close(r))}
   assert(!(await runtime.getPublication('owner',id)).published);
   assert((await runtime.getVersion('owner',id,1)).memory.analysis.namedArchitecture.sourceMatches);
  }finally{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})}
 });
}
import {cases as formula,brief as formulaBrief} from './fixtures/v15-generative-code-fixtures.mjs';
import {cases as component,brief as componentBrief} from './fixtures/v15-component-generation-fixtures.mjs';
import {story} from './fixtures/v16-story-fixtures.mjs';
for(const l of Object.keys(formula))for(const type of ['formula','component'])test('named functional compiler and persistent journey '+l+' '+type,async()=>{
 const c=type==='formula'?formula[l]:component[l],b=type==='formula'?formulaBrief(l):componentBrief(l),func={en:'function',sq:'funksioni',fr:'fonction'}[l];
 const text=b.split('\n## '+c.journeys)[0]+'\n'+story[l][type==='formula'?'calculator':'component']+'\n'+lead(l)+'"'+c.home+'" → '+func+' "'+c.title+'"'+(type==='formula'?' → "'+c.contact+'"':'');
 const directory=await mkdtemp(join(tmpdir(),'xs-v172-named-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,transport)});
 try{
  const id=(await runtime.generate('owner',{name:'QA named '+l,language:l,prompt:text})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
  const v=await runtime.getVersion('owner',id,1);assert(v.memory.analysis.namedArchitecture.sourceMatches);assert.equal(v.memory.analysis.scenarioCoverage.covered,1);
  assert.equal(v.memory.origin.namedArchitecture.flows[0].chains[0][1],c.path);
 }finally{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})}
});
