import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {generateFromPrompt} from '../intelligence.mjs';import {parseWorkbench,verifyWorkbench,workbenchCss} from '../adaptive-workbench.mjs';import {programState,recompileProgramSource} from '../program-source.mjs';import {inspectPublicationSource} from '../publication.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {cases,prompt,transport} from './fixtures/v17-adaptive-workbench-fixtures.mjs';
const gen=(l,p)=>generateFromPrompt({name:'QA V17.7',language:l,prompt:p},transport);
for(const l of Object.keys(cases)){
 test('adaptive functional composition preserves canonical HTML and code '+l,async()=>{
  const base=await gen(l,prompt(l,{mode:'off'})),r=await gen(l,prompt(l));assert.equal(base.status,'draft',JSON.stringify(base.questions));assert.equal(r.status,'draft',JSON.stringify(r.questions));
  const f=r.result.project.files,g=r.visualIntelligence.adaptiveWorkbench.groups;assert.equal(g.length,2);assert.deepEqual(g.map(x=>[x.inputs,x.outputs,x.composition,x.resultEmphasis]).sort(),[[2,2,'calculator','pair'],[3,3,'workbench','dense']]);assert(verifyWorkbench(f,g));
  for(const path of Object.keys(f)){
   const old=base.result.project.files[path];if(path==='design.css')assert.equal(f[path],old+workbenchCss);else if(path.endsWith('.html')){assert.equal(f[path].replace(' xs-v177-workbench',''),old);assert(programState(f,path).ok);assert(inspectPublicationSource(f,path).ok)}else assert.equal(f[path],old);
  }
  assert(!verifyWorkbench({...f,'design.css':f['design.css'].replace(workbenchCss,'')},g));assert(!verifyWorkbench({...f,'index.html':f['index.html'].replace(' xs-v177-workbench','')},g));assert(!verifyWorkbench(f,g.map(x=>({...x,inputs:9}))));
 });
 test('no functional tool means explicit adaptive design cannot be represented as success '+l,async()=>assert.equal((await gen(l,prompt(l,{withProgram:false}))).status,'clarification_required'));
}
test('invalid and contradictory styles rejected before interpretation',async()=>{for(const pref of ['Application design: random','Application design: adaptive\nApplication design: off']){let n=0;const r=await generateFromPrompt({name:'QA',prompt:'Create a museum website.\n'+pref,language:'en'},{interpret:async()=>{n++;throw Error()},plan:async()=>{n++;throw Error()}});assert.equal(r.status,'clarification_required');assert.equal(n,0)}});
test('runtime verifies source and keeps private archive through restart',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v177-')),config={directory,verifyIdentity:async token=>({id:token}),generate:i=>generateFromPrompt({...i,selectVisualVariant:undefined},transport)},rt=await createPersistentRuntime(config);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const q=await rt.generate('owner',{name:'QA Workbench',language:'sq',prompt:prompt('sq')}),id=q.job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await rt.checkPublication('owner',id,opts)).ready);const prev=await rt.previewPublication('owner',id,{...opts,paths:['index.html']});assert(prev.pages[0].html.includes('xs-v177-workbench'));assert.equal(prev.publicAccess,false);await assert.rejects(rt.getVersion('other',id,1),/Not found/);const restarted=await createPersistentRuntime(config);assert.deepEqual((await restarted.getVersion('owner',id,1)).files,files);await restarted.flushTraffic();
});

test('explicit natural-language instructions match declarations',()=>{
 for(const [l,phrase] of Object.entries({en:'Use adaptive application design.',sq:'Përdor dizajn adaptiv të aplikacionit.',fr:'Utilisez un design adaptatif pour l’application.'})){
  const s=parseWorkbench(prompt(l).replace(cases[l].mode,phrase),l);assert.equal(s.mode,'adaptive');assert.equal(s.prompt,parseWorkbench(prompt(l),l).prompt)
 }
});
test('existing explicit tool layout remains opt-out after a conversational edit',async()=>{
 const r=await gen('en',prompt('en')),f=r.result.project.files,g=r.visualIntelligence.adaptiveWorkbench.groups,record=programState(f,'index.html').records[0];
 const next=recompileProgramSource(f,[{id:record.id,graph:{...record.graph,layout:'stack'}}]);
 assert(next['index.html'].includes('xs-program-stack'));assert(programState(next,'index.html').ok);assert(!verifyWorkbench(next,g));assert.equal(next['design.css'].includes(workbenchCss),true);
});
