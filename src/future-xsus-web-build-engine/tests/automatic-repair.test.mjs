import {test} from 'node:test';
import assert from 'node:assert/strict';
import {diagnoseWebsite,repairWebsite,prepareRepairProposal,isRepairRequest} from '../automatic-repair.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {validateProject} from '../quality.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Generic'}]}],design:{palette:'studio',layout:'grid'}}})};
const prompt='Create a museum website.\nNo online payments.\nWEBSITE PAGES:\n1. Home\n- Heading: Museum archive\n- Button: Open archive | Archive\n2. Archive\n- Section: Collections\n- Item: Alpha | First confirmed text.\n- Item: Beta | Second confirmed text.\n- Section: Background\n- Text: Original introduction.\n3. Contact';
const generated=async()=>generateFromPrompt({name:'QA repair',language:'en',prompt},transport);
const broken=original=>({...original,'index.html':original['index.html'].replace('<meta charset="utf-8">','').replace(/<meta name="viewport"[^>]*>/,'').replace('href="archive.html">Open archive','href="ARCHIVE.html">Open archive'),'archive.html':original['archive.html'].replace('href="#background"','href="#BACKGROUND"').replace('href="design.css"','href="DESIGN.css"').replace(/<title>[^<]+<\/title>/,'')});
test('repairs actual missing metadata, wrong-case route and section, stylesheet and preserves content',async()=>{
 const original=(await generated()).result.project.files,damaged=broken(original),before=structuredClone(damaged);
 assert(!validateProject(damaged).valid);assert(!diagnoseWebsite(damaged).valid);
 const out=repairWebsite(damaged,{language:'en'});assert.equal(out.status,'ready',JSON.stringify(out.after));assert(out.after.valid);
 assert.deepEqual(damaged,before);assert(out.changes.some(x=>x.code==='MISSING_CHARSET'));assert(out.changes.some(x=>x.code==='MISSING_VIEWPORT'));assert(out.changes.some(x=>x.code==='MISSING_TITLE'));assert.equal(out.changes.filter(x=>x.code==='repair-link').length,2);assert.equal(out.changes.filter(x=>x.code==='repair-resource').length,1);
 assert.match(out.files['index.html'],/href="archive.html">Open archive/);assert.match(out.files['archive.html'],/href="#background"/);assert.match(out.files['archive.html'],/href="design.css"/);assert.match(out.files['archive.html'],/Original introduction/);assert.deepEqual(websiteFeatures(out.files),websiteFeatures(original));
 assert.equal(out.files['contact.html'],original['contact.html']);assert.equal(out.files['design.css'],original['design.css']);assert.equal(out.files['xs-brief.js'],original['xs-brief.js']);
 assert(validateProject(out.files).valid);assert(auditGeneratedWebsite(out.files).valid);assert.equal(repairWebsite(out.files).status,'clean');
});
test('exact label and unique existing route or section may recover a lost internal link, not an external or ambiguous one',async()=>{
 const original=(await generated()).result.project.files,changed={...original,'index.html':original['index.html'].replace('href="archive.html"','href="no-longer-present.html"'),'archive.html':original['archive.html'].replace('href="#background">Background','href="#old-id">Background')};
 const r=repairWebsite(changed);assert.equal(r.status,'ready',JSON.stringify(r.after));assert.match(r.files['index.html'],/href="archive.html"[^>]*>Archive/);assert.match(r.files['archive.html'],/href="#background">Background/);
 const external={...original,'index.html':original['index.html'].replace('href="archive.html"','href="https://example.invalid/archive.html"')};assert.equal(repairWebsite(external).status,'unresolved');
 const ambiguous={...changed,'copy/archive.html':original['archive.html']};assert.equal(repairWebsite(ambiguous).status,'unresolved');
});
test('never repairs unsafe script, broken JS/CSS, duplicate IDs, missing file or ambiguous targets; no partial mutation',async()=>{
 const original=(await generated()).result.project.files;
 for(const f of [
 {...broken(original),'bad.js':'const ='},
 {...broken(original),'design.css':original['design.css']+'a{'},
 {...broken(original),'index.html':original['index.html'].replace('<body','<body onclick="alert(1)"')},
 {...broken(original),'archive.html':original['archive.html'].replace('id="background"','id="collections"')},
 {...broken(original),'archive.html':original['archive.html'].replace('href="design.css"','href="unknown.css"')},
 {...broken(original),'index.html':original['index.html'].replace('href="archive.html">Open archive','href="gone.html">Open archive')},
 ]){const before=structuredClone(f),r=repairWebsite(f);assert.equal(r.status,'unresolved',JSON.stringify(r.after));assert.deepEqual(r.files,before);assert.deepEqual(r.changes,[]);assert.deepEqual(f,before)}
});
test('repair never changes quoted prose or script contents and handles missing language conservatively',async()=>{
 const original=(await generated()).result.project.files;
 const f={...original,'index.html':original['index.html'].replace('lang="en"','').replace('href="archive.html">Open archive','href="ARCHIVE.html">Open archive').replace('</main>','<p>Text about href=&quot;ARCHIVE.html&quot;</p></main>')};
 const r=repairWebsite(f,{language:'en'});assert.equal(r.status,'ready',JSON.stringify(r.after));assert.match(r.files['index.html'],/<html\s+lang="en">/);assert.match(r.files['index.html'],/Text about href=&quot;ARCHIVE.html&quot;/);
});
test('recognizes localized repair commands, status clean and issue explanation without fake actions',async()=>{
 const original=(await generated()).result.project.files;
 for(const p of ['Kontrollo dhe riparo gabimet','Check and repair website errors','Vérifiez et réparez les erreurs'])assert(isRepairRequest(p));
 assert(!isRepairRequest('Repair errors; delete page Contact'));
 assert.throws(()=>prepareRepairProposal(original,'sq',null),/No repair needed/);
 const f={...original,'bad.js':'const ='};assert.throws(()=>prepareRepairProposal(f,'sq',null),e=>e.message==='Clarification required'&&e.questions.some(x=>x.includes('bad.js')&&x.includes('JavaScript')));
 const out=prepareRepairProposal(broken(original),'en',{kind:'page',path:'archive.html',name:'Archive'});
 assert.equal(out.repairReport.afterCount,0);assert(out.repairReport.beforeCount>0);assert.equal(out.focus.path,'archive.html');assert.deepEqual(out.operations.map(x=>x.kind),['repair-metadata','repair-link','repair-resource']);
});
test('generation boundary automatically repairs exact resource path from reviewed output while rejecting truly missing target',()=>{
 const input={name:'QA',pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome'}],components:[{kind:'products',props:{products:[{name:'Look',description:'Original text',price:'12',href:'ARCHIVE.html'}]}}]},{path:'archive.html',title:'Archive',sections:[{kind:'features',title:'Content'}]}]};
 const r=generateUnifiedProject(input);assert.equal(r.status,'draft',JSON.stringify(r.validation));assert.match(r.files['index.html'],/href="archive.html">View product/);
 const bad=structuredClone(input);bad.pages[0].components[0].props.products[0].href='missing.html';assert.equal(generateUnifiedProject(bad).status,'validation_failed');
});
test('real HTTP: draft repair is bound to saved revision and owner, accept restores preflight, history preserved and records unchanged',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-repair-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'||token==='other'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})});
 const {server}=createPersistentGateway({runtime,maxBodyBytes:1048576});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{server.close(r);server.closeAllConnections()}));
 const id=(await runtime.generate('owner',{name:'QA repair',language:'en',prompt})).job.id,original=importArchive((await runtime.download('owner',id)).archive).files;
 await runtime.saveVersion('owner',id,original,0);const damaged=broken(original);await runtime.saveVersion('owner',id,damaged,1);
 const ops=await runtime.getOperations('owner',id),pre={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 assert.equal((await runtime.checkPublication('owner',id,pre)).ready,false);
 const req={name:'QA repair',language:'en',prompt:'Check and repair website errors',files:damaged,expectedRevision:2,executionAllowed:false};
 const base='http://127.0.0.1:'+server.address().port,call=(p,body,token='owner')=>fetch(base+p,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 let response=await call('/projects/'+id+'/regenerate',req,'other');assert.equal(response.status,404);
 response=await call('/projects/'+id+'/regenerate',req);assert.equal(response.status,200,await response.clone().text());const proposal=await response.json();assert.equal(proposal.repairReport.afterCount,0);assert(proposal.proposalId);
 assert.deepEqual((await runtime.getVersion('owner',id,2)).files,damaged);assert.equal((await runtime.listVersions('owner',id)).revision,2);assert.equal((await call('/sites/'+id+'/index.html')).status,404);
 await assert.rejects(runtime.saveVersion('owner',id,{...proposal.files,'index.html':proposal.files['index.html']+' '},2,proposal.proposalId),/Proposal mismatch/);
 await runtime.saveVersion('owner',id,proposal.files,2,proposal.proposalId);const checked=await runtime.checkPublication('owner',id,{...pre,sourceRevision:3});assert(checked.ready,JSON.stringify(checked));
 assert.deepEqual((await runtime.getVersion('owner',id,2)).files,damaged);const now=await runtime.getOperations('owner',id);assert.deepEqual(now.contacts,ops.contacts);assert.deepEqual(now.features,ops.features);
 const preview=await runtime.previewPublication('owner',id,{...pre,sourceRevision:3,path:'index.html'});assert.match(preview.html,/Open archive/);assert.equal(preview.publicAccess,false);assert.equal(preview.submissionsEnabled,false);
 response=await call('/projects/'+id+'/regenerate',{...req,files:proposal.files,expectedRevision:3});assert.equal(response.status,422);assert.equal((await response.json()).error,'No repair needed');
});
test('corrects accessibility targets only by a unique existing ID and blocks malformed HTML',async()=>{
 const original=(await generated()).result.project.files;
 const f={...original,'archive.html':original['archive.html'].replace('aria-labelledby="section-0"','aria-labelledby="SECTION-0"')};
 const r=repairWebsite(f);assert.equal(r.status,'ready',JSON.stringify(r.after));assert.match(r.files['archive.html'],/aria-labelledby="section-0"/);assert(r.changes.some(x=>x.code==='repair-accessibility'));
 const broken={...original,'archive.html':original['archive.html'].replace('</section>','</article>')};
 assert.equal(repairWebsite(broken).status,'unresolved');assert(diagnoseWebsite(broken).findings.some(x=>x.code==='invalid_html_structure'));
});
test('uses the real publication sanitizer for unsupported markup or unsafe stylesheet, no fake clean result',async()=>{
 const original=(await generated()).result.project.files;
 const unsupported={...original,'index.html':original['index.html'].replace('</main>','<marquee>Unsupported</marquee></main>')};
 assert.equal(repairWebsite(unsupported).status,'unresolved');assert(diagnoseWebsite(unsupported).findings.some(x=>x.code==='publication_unsupported_source'));
 const css={...original,'design.css':original['design.css']+'body{background:url(https://example.invalid/asset)}'};
 assert.equal(repairWebsite(css).status,'unresolved');assert(diagnoseWebsite(css).findings.some(x=>x.code==='publication_unsafe_stylesheet'));
});
test('reconnects a known script by exact filename and canonicalizes ./ references without changing JS',async()=>{
 const original=(await generated()).result.project.files;
 const f={...original,'index.html':original['index.html'].replace('href="archive.html">Open archive','href="./archive.html">Open archive').replace('src="xs-brief.js"','src="XS-BRIEF.js"')};
 const r=repairWebsite(f);assert.equal(r.status,'ready',JSON.stringify(r.after));assert.match(r.files['index.html'],/src="xs-brief.js"/);assert.match(r.files['index.html'],/href="archive.html">Open archive/);assert.equal(r.files['xs-brief.js'],original['xs-brief.js']);
});
