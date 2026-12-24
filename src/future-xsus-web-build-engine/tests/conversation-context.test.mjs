import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Generic'}]}],design:{palette:'studio'}}})};
const prompt='Create a website for a museum. I want a warm design. The primary goal is contact.\nWEBSITE SECTIONS:\n1. Hero\n- Heading: Original introduction\n- Text: Original copy.\n2. Services\n- Text: A description of the services.\n- Item: Alpha | Supplied first.\n- Item: Beta | Supplied second.\n3. About\n- Text: Original description.\n4. Contact';
const generate=async()=>generateFromPrompt({name:'QA Context',prompt,language:'en'},transport);
const edit=(files,command,focus,language='en')=>editWebsiteContextually(command,files,language,{focus});
const section=(name)=>({kind:'section',path:'index.html',name});
const card=(name)=>({kind:'card',path:'index.html',name});
for(const [language,command] of [
 ['en','Rename section About to Our story; then Change its text to "New text"; Make it more elegant'],
 ['sq','Riemërto seksionin About në Our story; pastaj Ndrysho tekstin e tij në "New text"; Bëje më elegante'],
 ['fr','Renommez la section About en Our story; puis Modifiez son texte en « New text »; Rendez-la plus élégante']
])test('multi-clause pronouns bind to the renamed exact section '+language,async()=>{
 const original=(await generate()).result.project.files,before=structuredClone(original);
 const out=edit(original,command,null,language);
 assert.deepEqual(out.operations.map(x=>x.kind),['rename-section','section-text','section-style']);
 assert.deepEqual(out.focus,section('Our story'));
 assert.match(out.files['index.html'],/<section id="about" class="[^"]*xs-assistant-tone-elegant[^"]*"[^>]*><h2[^>]*>Our story<\/h2><p>New text<\/p>/);
 assert.doesNotMatch(out.files['index.html'],/xs-creative-hero-poster/);
 assert.equal((out.files['index.html'].match(/xs-assistant-tone-elegant/g)||[]).length,1);
 assert.match(out.files['index.html'],/Supplied first\./);
 assert.equal(auditGeneratedWebsite(out.files).valid,true);
 assert.deepEqual(original,before);
});
test('saved focus carries across requests, exact scoped design and card content remain local',async()=>{
 const files=(await generate()).result.project.files;
 const first=edit(files,'Change the text of section Services to "Services for visitors."');
 assert.deepEqual(first.focus,section('Services'));assert.match(first.files['index.html'],/Services for visitors/);assert.match(first.files['index.html'],/Supplied first/);
 const second=edit(first.files,'Make it two columns',first.focus);assert.deepEqual(second.focus,section('Services'));
 const third=edit(second.files,'Add there a card "Gamma": "Information & <details>"',second.focus);assert.deepEqual(third.focus,card('Gamma'));
 assert.match(third.files['index.html'],/<article class="item"><h3>Gamma<\/h3><p>Information &amp; &lt;details&gt;<\/p><\/article>/);
 const fourth=edit(third.files,'Change its title to "Guided visit"; then Change its text to "A supplied new description"; Make it more elegant',third.focus);
 assert.deepEqual(fourth.focus,card('Guided visit'));assert.deepEqual(fourth.operations.map(x=>x.kind),['card-title','card-text','card-style']);
 assert.match(fourth.files['index.html'],/<article class="item xs-assistant-scoped xs-assistant-tone-elegant"><h3>Guided visit<\/h3><p>A supplied new description<\/p>/);
 assert.match(fourth.files['index.html'],/class="xs-flex-cards xs-ve-layout-two"/);
 assert.match(fourth.files['index.html'],/data-xs-feature="contact"/);
 assert.equal(fourth.files['xs-brief.js'],files['xs-brief.js']);assert.equal(auditGeneratedWebsite(fourth.files).valid,true);
});
test('explicit new scope overrides previous focus; explicit whole-site style clears focus',async()=>{
 const files=(await generate()).result.project.files;
 const first=edit(files,'Rename section About to Our story');
 const second=edit(first.files,'Rename card Alpha to Guided visit',first.focus);
 assert.deepEqual(second.focus,card('Guided visit'));
 const third=edit(second.files,'Make the website more elegant',second.focus);
 assert.equal(third.focus,undefined);assert.throws(()=>edit(third.files,'Change its text to "Mistake"'),/Contextual reference needs a target/);
});
test('missing/stale focus, wrong block type, conflicting target and unsupported commands fail atomically',async()=>{
 const files=(await generate()).result.project.files,before=structuredClone(files);
 for(const [cmd,focus,pattern] of [
  ['Change its text to "X"',undefined,/Contextual reference needs a target/],
  ['Change its text to "X"',section('Missing'),/Invalid contextual target/],
  ['Change its text to "X"',{...section('About'),extra:'ignore'},/Invalid contextual target/],
  ['Move it after section About',card('Alpha'),/Contextual reference needs a target/],
  ['Make it two columns',card('Alpha'),/Contextual reference needs a target/],
  ['Add there a card "Alpha": "Duplicate"',section('Services'),/Invalid contextual target/],
  ['Add there a card "New": "Not a business record"',section('Contact'),/Invalid contextual target/],
  ['Rename section About to New; Change its text to "X"; Move it before "Original introduction"',undefined,/Invalid contextual target/]
 ])assert.throws(()=>edit(files,cmd,focus),pattern,cmd);
 assert.deepEqual(files,before);
});
test('only actual scoped style overrides class; manual visual classes are respected and repeat is no-op',async()=>{
 const files=(await generate()).result.project.files;
 const changed=edit(files,'Make it more elegant',section('About'));
 assert.equal(changed.operations[0].kind,'section-style');
 assert.match(changed.files['index.html'],/id="about" class="[^"]*xs-assistant-tone-elegant/);
 assert.throws(()=>edit(changed.files,'Make it more elegant',changed.focus),/No changes/);
 const manual={...files,'index.html':files['index.html'].replace('id="about" class="','id="about" class="xs-ve-align-center ')};
 assert.throws(()=>edit(manual,'Make it more elegant',section('About')),/Invalid contextual target/);
});
test('actual authenticated HTTP proposal, no mutation before approval, focused request saved after acceptance, stale and unrelated owner blocked',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-ctx-http-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})});
 const created=await runtime.generate('owner',{name:'QA Context',prompt,language:'en'}),id=created.job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
 await runtime.saveVersion('owner',id,files,0);
 const gateway=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>gateway.server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{gateway.server.close(r);gateway.server.closeAllConnections()}));
 const base='http://127.0.0.1:'+gateway.server.address().port+'/projects/'+id;
 const call=(path,body,token='owner')=>fetch(base+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const req={name:'QA Context',language:'en',prompt:'Rename section About to Our story',files,expectedRevision:1,executionAllowed:false};
 assert.equal((await call('/regenerate',req,'other')).status,404);
 let response=await call('/regenerate',{...req,prompt:'Change its text to "New text"'});assert.equal(response.status,422);assert.equal((await response.json()).error,'Contextual reference needs a target');
 response=await call('/regenerate',req);assert.equal(response.status,200);const first=await response.json();assert.deepEqual(first.focus,section('Our story'));assert.equal(first.publicationAuthorized,false);assert.equal((await runtime.listVersions('owner',id)).revision,1);
 assert.equal((await call('/versions',{files:first.files,expectedRevision:1})).status,201);
 const nextReq={...req,files:first.files,expectedRevision:2,focus:first.focus,prompt:'Change its text to "Follow-up text"; Make it more elegant'};
 response=await call('/regenerate',nextReq);assert.equal(response.status,200);const next=await response.json();
 assert.deepEqual(next.focus,section('Our story'));assert.match(next.files['index.html'],/Follow-up text/);assert.equal((await runtime.listVersions('owner',id)).revision,2);assert.doesNotMatch((await runtime.getVersion('owner',id,2)).files['index.html'],/Follow-up text/);
 assert.equal((await call('/versions',{files:next.files,expectedRevision:2})).status,201);assert.equal((await call('/regenerate',nextReq)).status,409);
 const check={expectedRelease:null,sourceRevision:3,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};
 assert.equal((await runtime.checkPublication('owner',id,check)).ready,true);const preview=await runtime.previewPublication('owner',id,{...check,path:'index.html'});assert.match(preview.html,/Follow-up text/);assert.equal(preview.publicAccess,false);
});
