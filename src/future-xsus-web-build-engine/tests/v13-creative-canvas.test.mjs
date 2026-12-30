import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseCreativeCanvasPreference,compileCardSpans,applyCreativeCanvas,creativeCanvasCss,verifyCreativeCanvas} from '../creative-canvas.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {programState} from '../program-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {applyAssistantEdit} from '../assistant-edits.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {cases,fixture,transport} from './fixtures/v13-creative-canvas-fixtures.mjs';
const gen=(prompt,language='en')=>generateFromPrompt({name:'QA Creative Canvas',prompt,language},transport);
const strip=html=>html.replace(/ xs-v134-(?:canvas|grid|span-(?:[3-9]|1[0-2]))\b/g,'');
const spans=html=>[...html.matchAll(/<article\b[^>]*\bclass="[^"]*\bxs-v134-span-(\d+)\b[^"]*"/g)].map(m=>Number(m[1]));
test('content optimizer produces deterministic full rows and changes geometry with content, not sector',()=>{
 const make=arr=>arr.map(x=>({heading:'Topic',body:'x'.repeat(x)}));
 const inputs=[[50,50,50,50],[400,25,25,25],[25,400,25,25],[25,25,400,25],[20,20,20,20,20],[600,500,40,40,40,40]];
 const outputs=inputs.map(a=>compileCardSpans(make(a)));assert.equal(new Set(outputs.map(JSON.stringify)).size,inputs.length);
 for(const [i,out] of outputs.entries()){assert.equal(out.length,inputs[i].length);let row=0;for(const n of out){assert(n>=3&&n<=12);row+=n;assert(row<=12);if(row===12)row=0}assert.equal(row,0);assert.deepEqual(out,compileCardSpans(make(inputs[i])))}
 assert(outputs[1][0]>outputs[1][1]);assert(outputs[2][1]>outputs[2][0]);
 // Property check for a range of deterministic unseen reading loads.
 for(let count=3;count<=12;count++)for(let seed=1;seed<=20;seed++){const a=make(Array.from({length:count},(_,i)=>1+((seed*53+i*73)%600)));let row=0;for(const n of compileCardSpans(a)){row+=n;assert(row<=12);if(row===12)row=0}assert.equal(row,0)}
 assert.throws(()=>compileCardSpans([{heading:'One',body:'One'}]),/Invalid adaptive/);
});
for(const [language,c] of Object.entries(cases)){
 test('explicit content-specific composition preserves source and protected controls '+language,async()=>{
  const results=[];
  for(const lead of [0,1,2,-1]){
   const prompt=fixture(language,{lead}),r=await gen(prompt,language);
   assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
   const files=r.result.project.files,html=files['index.html'];assert(files['design.css'].includes(creativeCanvasCss));const groups=r.visualIntelligence.adaptiveCanvas.groups;assert.equal(groups.length,1);assert.deepEqual(spans(html),groups[0].spans);assert(verifyCreativeCanvas(files,groups));assert(!verifyCreativeCanvas({...files,'index.html':html.replace('xs-v134-span-','removed-span-')},groups));
   assert.equal(groups[0].spans.length,4);assert(!html.match(/<section[^>]*xs-flex-stack[^>]*xs-v134-canvas/));assert(programState(files,'index.html').ok);
   for(const p of Object.keys(files).filter(p=>p.endsWith('.html')))assert(inspectPublicationSource(files,p).ok,p);
   const regular=await gen(fixture(language,{lead,mode:'off'}),language);assert.equal(regular.status,'draft',JSON.stringify(regular.questions));
   assert.deepEqual(websiteFeatures(files),websiteFeatures(regular.result.project.files));
   assert.equal(strip(html),regular.result.project.files['index.html']);
   assert.equal(files['xs-program.js'],regular.result.project.files['xs-program.js']);
   results.push(JSON.stringify(groups[0].spans));
  }
  assert.equal(new Set(results).size,4);
 });
 test('automatic rich-card composition; explicit off and equal-content auto preserve old layout '+language,async()=>{
  const on=await gen(fixture(language,{mode:'auto'}),language);assert.equal(on.status,'draft');assert(on.visualIntelligence.adaptiveCanvas.groups.length);
  const equal=await gen(fixture(language,{mode:'auto',lead:-1}),language);assert.equal(equal.status,'draft');assert(!equal.visualIntelligence.adaptiveCanvas);
  const off=await gen(fixture(language,{mode:'off'}),language);assert.equal(off.status,'draft');assert(!off.visualIntelligence.adaptiveCanvas);
 });
}
test('explicit unknown, duplicate or contradictory directives fail before upstream calls',async()=>{
 for(const bad of ['Create a website.\nCreative composition: arbitrary','Create a website.\nCreative composition: adaptive\nCreative composition: off','Create a website.\nCreative composition: adaptive\nLayout: split']){
  let calls=0;const r=await generateFromPrompt({prompt:bad,name:'QA',language:'en'},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});
  assert.equal(r.status,'clarification_required',bad);assert.equal(calls,0);
 }
 const noCards=await gen('Create a website for a museum.\nCreative composition: adaptive');assert.equal(noCards.status,'clarification_required');
 const quoted='Create a website.\nText: Creative composition: adaptive';assert.equal(parseCreativeCanvasPreference(quoted).prompt,quoted);
});
test('global manual design clears synthesized geometry; code, links and explicit stack remain',async()=>{
 const r=await gen(fixture('en'));assert.equal(r.status,'draft');const files={...r.result.project.files},js=files['xs-program.js'];
 applyAssistantEdit(files,{kind:'style',style:'composition-minimal'});assert(!files['index.html'].includes('xs-v134-canvas'));assert(!files['index.html'].includes('xs-v134-span-'));
 assert.match(files['index.html'],/xs-flex-stack/);assert(programState(files,'index.html').ok);assert.equal(files['xs-program.js'],js);assert(inspectPublicationSource(files,'index.html').ok);
});
test('untrusted and functional markup are skipped, not rewritten',()=>{
 const cards='<div class="items">'+Array(3).fill('<article class="item"><h3>Title</h3><p>Body</p></article>').join('')+'</div>';
 for(const tag of ['<section data-xs-feature="catalog">','<section class="xs-flex-stack">','<section class="xs-ve-layout-one">','<section class="xs-assistant-scoped">']){
  const files={'index.html':'<main>'+tag+cards+'</section></main>','design.css':''};
  assert.deepEqual(applyCreativeCanvas({status:'draft',files},{mode:'auto',explicit:false}).project.files,files);
 }
 const bad={'index.html':'<main><section><button>Action</button>'+cards+'</section></main>','design.css':''};assert.deepEqual(applyCreativeCanvas({status:'draft',files:bad},{mode:'adaptive',explicit:false}).project.files,bad);
});
test('authenticated persisted source and private visitor preview keep the optimizer output',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v134-')),cfg={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 let rt=await createPersistentRuntime(cfg);const {server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const post=prompt=>fetch(origin+'/projects',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({name:'QA V13.4',language:'en',prompt})});
 const bad=await post(fixture('en').replace('adaptive','invalid'));assert.equal(bad.status,422);assert.equal((await rt.list('owner')).length,0);
 const r=await post(fixture('en'));assert.equal(r.status,201,await r.clone().text());const id=(await r.json()).job.id;
 const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await rt.checkPublication('owner',id,opts)).ready);
 const preview=await rt.previewPublication('owner',id,{...opts,path:'index.html'});assert.deepEqual(spans(preview.html),spans(files['index.html']));assert(!preview.publicAccess);assert.equal((await fetch(origin+'/sites/'+id+'/index.html')).status,404);
 await assert.rejects(rt.getVersion('other',id,1),/Not found/);await rt.flushTraffic();const restarted=await createPersistentRuntime(cfg);assert.deepEqual((await restarted.getVersion('owner',id,1)).files,files);await restarted.flushTraffic();
});
