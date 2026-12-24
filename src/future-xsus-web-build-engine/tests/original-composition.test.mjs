import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {planOriginalComposition,applyOriginalComposition} from '../original-composition.mjs';
import {applyAssistantEdit} from '../assistant-edits.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const spec={pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome',body:'Reviewed text'}]}],design:{palette:'studio',layout:'grid',originalComposition:{version:1,pages:{'index.html':['evil']}}}};
const adapters={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:spec})};
const long='The collection contains material identified by the owner. Visitors can read the supplied descriptions and consult the index at their own pace. The information is organised in clearly labelled sections. Each section offers a distinct way to navigate the available material and learn about its context without inventing new details.';
const brief='\nWEBSITE SECTIONS:\n1. Hero\n- Heading: Museum of local history\n- Text: A place to explore the collection.\n- Button: Explore | Exhibitions\n2. Exhibitions\n- Item: Textile | Regional textiles\n- Item: Pottery | Ceramic vessels\n- Item: Documents | Historical notes\n3. About us\n- Text: '+long+'\n4. Catalogue\n- Layout: stack\n- Item: Books | Historical books\n5. FAQ\n- Question: When? | Please consult the owner.\n6. Contact';
const prompt=(audience)=>'Build a museum website for visitors.\nAUDIENCE: '+audience+'\nNo online payments.'+brief;
const generate=(p,language='en')=>generateFromPrompt({name:'Museum QA',prompt:p,language},adapters);
const tokens=html=>[...html.matchAll(/\bxs-original-([a-z-]+)\b/g)].map(m=>m[1]);
test('same sector and exact same sections compose different content structures by explicit audience',async()=>{
 const outputs=await Promise.all(['families','researchers','customers'].map(a=>generate(prompt(a))));
 const results=outputs.map(o=>o.result.project.files);
 for(const o of outputs){assert.equal(o.status,'draft');assert(o.result.project.validation.valid);assert.deepEqual(websiteFeatures(o.result.project.files),{booking:false,catalog:true,contact:true});assert.equal(o.publicationAuthorized,false);}
 assert.deepEqual(tokens(results[0]['index.html']),['hero-explore','lead-grid','split-reading','question-list']);
 assert.deepEqual(tokens(results[1]['index.html']),['hero-reading','index-grid','split-reading','question-list']);
 assert.deepEqual(tokens(results[2]['index.html']),['hero-action','lead-grid','split-reading','question-list']);
 const strip=s=>s.replace(/ xs-original-[a-z-]+/g,'');
 // Art direction may also choose different type, but no visitor-facing copy,
 // requested section order, anchor or capability changes.
 for(const f of results){assert.match(f['index.html'],/Museum of local history/);assert.match(f['index.html'],/href="#exhibitions"/);assert.match(f['index.html'],/Regional textiles/);assert.match(f['index.html'],/xs-flex-stack/);assert.match(f['index.html'],/data-xs-feature="contact"/);assert(auditGeneratedWebsite(f).valid);assert(!f['index.html'].includes('evil'));}
 assert.deepEqual(results.map(f=>[...f['index.html'].matchAll(/<section id="([^"]+)"/g)].map(m=>m[1])),Array(3).fill(['hero','exhibitions','about-us','catalogue','faq','contact']));
 assert(!strip(results[0]['index.html']).includes('xs-original-'));
});
test('localized natural audience and goal choose composition independent of sector',()=>{
 const pages=[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Title'},{kind:'features',title:'Information',items:[{title:'A',body:'A'},{title:'B',body:'B'},{title:'C',body:'C'}]}]}];
 for(const [p,hero] of [['Krijo faqe. Publiku është studiues.','hero-reading'],['Krijo faqe. I drejtohet familjeve.','hero-explore'],['Créez un site. Public cible est chercheurs.','hero-reading'],['Create a site. The primary goal is to contact the owner.','hero-action'],['Créez un site. L’objectif principal est de découvrir les collections.','hero-explore']]){
  assert.equal(planOriginalComposition(p,pages,{layout:'grid'}).pages['index.html']?.[0],hero,p);
 }
});
test('content evidence changes layout even when no audience was supplied; explicit card columns win',()=>{
 const sections=[{kind:'features',title:'Information',body:long},{kind:'features',title:'Compare',items:[{title:'One',body:'short'},{title:'Two',body:'short'}]},{kind:'features',title:'A detailed index',items:[{title:'One',body:'x'.repeat(240)},{title:'Two',body:'short'}]}],pages=[{path:'index.html',title:'Home',sections}];
 assert.deepEqual(planOriginalComposition('Create a website',pages).pages['index.html'],['split-reading','equal-grid','index-grid']);
 assert.deepEqual(Object.keys(planOriginalComposition('Create a website',pages,{layout:'split'}).pages),[]);
});
test('explicit hero layout, negated and contradictory positioning and body copy never override choices',()=>{
 const pages=[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Title'},{kind:'features',title:'Short',body:'Review this text.'}]}];
 for(const p of ['AUDIENCE: researchers\nHERO LAYOUT: split','AUDIENCE: researchers and families','AUDIENCE: not researchers','Create a site.\nWEBSITE SECTIONS:\n1. Hero\n- Text: AUDIENCE: researchers'])assert.equal(planOriginalComposition(p,pages).pages['index.html'][0],null,p);
 assert.throws(()=>applyOriginalComposition('<main><section></section></main>','index.html',{version:1,pages:{'index.html':['x" onclick="bad']}}),/Invalid original/);
});
test('manual global design change removes synthesized layout without deleting visitor content or explicit layout',async()=>{
 const out=await generate(prompt('researchers')),files=structuredClone(out.result.project.files);applyAssistantEdit(files,{kind:'style',style:'composition-minimal'});
 assert.deepEqual(tokens(files['index.html']),[]);assert.match(files['index.html'],/Museum of local history/);assert.match(files['index.html'],/xs-flex-stack/);assert(auditGeneratedWebsite(files).valid);
});
test('actual private publication preserves section-specific layout and real capabilities',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-original-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,adapters)});
 const id=(await runtime.generate('owner',{name:'Museum QA',prompt:prompt('researchers'),language:'en'})).job.id;
 const input={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 assert((await runtime.checkPublication('owner',id,input)).ready);
 const preview=await runtime.previewPublication('owner',id,{...input,path:'index.html'});assert.match(preview.html,/xs-original-index-grid/);assert.match(preview.html,/xs-original-hero-reading/);assert.match(preview.html,/xs-flex-stack/);assert.match(preview.html,/button type="submit" disabled/);assert.equal(preview.publicAccess,false);assert.equal(preview.submissionsEnabled,false);
});
test('multiple pages compose independently without changing nested sections, navigation, brand or declared layout',async()=>{
 const p='Build a museum for researchers.\nAUDIENCE: researchers\nCOLORS:\n#102018\n#FFFFFF\n#D7B97C\nWEBSITE PAGES:\n1. Home\n- Heading: Museum archive\n- Button: Open archive | Archive\n2. Archive\n- Section: Collections\n- Item: Textile | Regional textiles\n- Item: Ceramic | Historical pottery\n- Item: Documents | Historical notes\n- Section: Background\n- Text: '+long+'\n3. Contact';
 const out=await generate(p),f=out.result.project.files;
 assert.equal(out.status,'draft');assert.deepEqual(Object.keys(f).filter(k=>k.endsWith('.html')).sort(),['archive.html','contact.html','index.html']);
 assert.match(f['index.html'],/xs-original-hero-reading/);assert.match(f['index.html'],/href="archive.html">Open archive/);
 assert.match(f['archive.html'],/xs-original-index-grid/);assert.match(f['archive.html'],/xs-original-split-reading/);assert.match(f['archive.html'],/href="#collections"/);
 assert.match(f['design.css'],/--bg:#102018;--fg:#FFFFFF;--accent:#D7B97C/);assert(auditGeneratedWebsite(f).valid);
});
test('generic upstream columns do not suppress a flexible brief, but explicit global columns do',()=>{
 const flexible={pages:[{path:'index.html',title:'Home',sections:[{role:'hero',heading:'Title',title:'Home',body:[],items:[]},{role:'custom',heading:'Items',title:'Items',items:[{title:'A',body:'A'},{title:'B',body:'B'},{title:'C',body:'C'}]}]}]};
 assert.deepEqual(planOriginalComposition('AUDIENCE: researchers',[],{layout:'split'},flexible).pages['index.html'],['hero-reading','index-grid']);
 assert.deepEqual(Object.keys(planOriginalComposition('AUDIENCE: researchers\nLAYOUT: split',[],{layout:'split'},flexible).pages),[]);
});
