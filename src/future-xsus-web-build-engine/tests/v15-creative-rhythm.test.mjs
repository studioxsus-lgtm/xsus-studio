import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {generateFromPrompt} from '../intelligence.mjs';import {parseVisualRhythm,compileRhythm,applyVisualRhythm,verifyVisualRhythm,visualRhythmCss} from '../creative-rhythm.mjs';
import {inspectPublicationSource} from '../publication.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {componentState} from '../component-synthesis.mjs';import {programState} from '../program-source.mjs';import {applyAssistantEdit} from '../assistant-edits.mjs';import {websiteFeatures} from '../website-operations.mjs';
import {cases,prompt,interactivePrompt,transport} from './fixtures/v15-creative-rhythm-fixtures.mjs';
const gen=(l,p)=>generateFromPrompt({prompt:p,name:'QA Creative Rhythm',language:l},transport);
const stripping=html=>html.replace(/ xs-v156-(?:rhythm|hero|story|feature|focus|w(?:8|9|10|11|12)|s[2-6]|r[4-8]|p[3-7])\b/g,'');
for(const [l,c] of Object.entries(cases)){
 test('named visual emphasis changes geometry, preserves source and calculator '+l,async()=>{
  const results=[];
  const old=await gen(l,prompt(l,{mode:'off'}));assert.equal(old.status,'draft');
  for(const focus of ['hero','feature','auto']){
   const p=prompt(l,{focus}),r=await gen(l,p);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
   const files=r.result.project.files,g=r.visualIntelligence.creativeRhythm.groups;assert(g.length>=2);assert(files['design.css'].includes(visualRhythmCss));assert(verifyVisualRhythm(files,g,parseVisualRhythm(p,l),r.result.plan.pages));
   const on=g.filter(x=>x.path==='index.html'&&x.focused);assert.equal(on.length,1);if(focus!=='auto')assert.equal(on[0].heading,focus==='hero'?c.heading:c.section);
   for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){assert.equal(stripping(files[path]),old.result.project.files[path]);assert(inspectPublicationSource(files,path).ok)}
   assert.equal(files['xs-program.js'],old.result.project.files['xs-program.js']);assert(programState(files,'index.html').ok);assert.deepEqual(websiteFeatures(files),websiteFeatures(old.result.project.files));
   assert(!files['index.html'].match(/<section[^>]*xs-flex-stack[^>]*xs-v156-rhythm/));assert(!verifyVisualRhythm({...files,'index.html':files['index.html'].replace('xs-v156-focus','xs-v156-w8')},g,parseVisualRhythm(p,l),r.result.plan.pages));
   assert(!verifyVisualRhythm({...files,'design.css':files['design.css'].replace(visualRhythmCss,'')},g,parseVisualRhythm(p,l),r.result.plan.pages));results.push(g);
  }
  assert.notDeepEqual(results[0],results[1]);assert.equal(results[0].find(x=>x.heading===c.heading).width,12);assert.equal(results[1].find(x=>x.heading===c.section).width,12);
 });
 test('dynamic hero and story with V15.5 FAQ, configurator and named architecture '+l,async()=>{
  const p=interactivePrompt(l),r=await gen(l,p);assert.equal(r.status,'draft',JSON.stringify(r.questions));const files=r.result.project.files,g=r.visualIntelligence.creativeRhythm.groups;assert(g.some(x=>x.type==='hero'));assert(g.some(x=>x.type==='story'));
  const conf=componentState(files,c.interactive.path);assert(conf.ok);assert.equal(conf.blocks[0].kind,'configurator');assert.equal(componentState(files,'index.html').blocks[0].kind,'faq');
  assert(!conf.blocks[0].html.includes('xs-v156-rhythm'));assert(verifyVisualRhythm(files,g,parseVisualRhythm(p,l),r.result.plan.pages));assert(inspectPublicationSource(files,c.interactive.path).ok);
 });
 test('unknown focus and protected fixed section request require clarification '+l,async()=>{
  for(const focus of ['Missing section',c.locked])assert.equal((await gen(l,prompt(l,{focus}))).status,'clarification_required');
 });
}
test('content-derived geometry bounded, deterministic and varies by text burden—not random choice',()=>{
 const base={load:10,titleLength:10,type:'hero'};const a=compileRhythm(base,false),b=compileRhythm({...base,load:300,titleLength:80},false),c=compileRhythm(base,true);assert(a.width<b.width);assert(a.ratio<b.ratio);assert(a.scale>b.scale);assert(c.width===12&&c.focused);
 for(let load=0;load<=2000;load+=20)for(let len=1;len<=160;len+=8){const r=compileRhythm({load,titleLength:len},false);assert(r.width>=8&&r.width<=12);assert(r.ratio>=4&&r.ratio<=8);assert(r.scale>=2&&r.scale<=6);assert(r.pad>=3&&r.pad<=7)}
});
for(const p of ['Visual rhythm: custom','Visual rhythm: adaptive\nVisual rhythm: off','Visual rhythm: off\nVisual focus on page "Home": "X"','Visual focus on page Home: X','Visual focus on page "Home": "X"\nVisual focus on page "Home": "Y"','Visual rhythm: adaptive\nLayout: split'])test('invalid request rejected before upstream '+p,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',prompt:'Create a museum website.\n'+p,language:'en'},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required');assert.equal(calls,0)
});
test('manual composition overrides rhythm without deleting functional code',async()=>{const r=await gen('en',prompt('en')),files={...r.result.project.files},js=files['xs-program.js'];applyAssistantEdit(files,{kind:'style',style:'composition-minimal'});assert(!files['index.html'].includes('xs-v156-rhythm'));assert(programState(files,'index.html').ok);assert.equal(files['xs-program.js'],js);assert(inspectPublicationSource(files,'index.html').ok)});
test('real authenticated persistence, private preview, source integrity and unauthorized access',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v156-')),config={directory,verifyIdentity:async token=>({id:token}),generate:i=>generateFromPrompt(i,transport)},rt=await createPersistentRuntime(config);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const p=interactivePrompt('sq'),q=await rt.generate('owner',{name:'QA Rhythm',language:'sq',prompt:p}),id=q.job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);assert(files['index.html'].includes('xs-v156-rhythm'));assert(componentState(files,'cmimet.html').ok);
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await rt.checkPublication('owner',id,opts)).ready);const prev=await rt.previewPublication('owner',id,{...opts,paths:['index.html','cmimet.html']});assert(prev.pages.every(x=>x.html.includes('xs-v156-rhythm')));assert(!prev.publicAccess);await assert.rejects(rt.getVersion('other',id,1),/Not found/);
 const restarted=await createPersistentRuntime(config);assert.deepEqual((await restarted.getVersion('owner',id,1)).files,files);await restarted.flushTraffic();
});
