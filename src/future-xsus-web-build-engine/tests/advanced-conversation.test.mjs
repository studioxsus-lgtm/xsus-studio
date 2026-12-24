import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Generic'}]}],design:{palette:'studio',layout:'grid'}}})};
const prompt='Create a museum website.\nAUDIENCE: researchers\nNo online payments.\nWEBSITE PAGES:\n1. Home\n- Heading: Museum archive\n- Text: Original introduction.\n- Button: Open archive | Archive\n2. Archive\n- Section: Collections\n- Item: Alpha | First confirmed text.\n- Item: Beta | Second confirmed text.\n- Item: Gamma | Third confirmed text.\n- Section: Background\n- Text: Original introduction.\n- Text: Second paragraph.\n3. Contact';
const generate=async()=>generateFromPrompt({name:'QA advanced',language:'en',prompt},transport);
const order=html=>[...html.matchAll(/<h3\b[^>]*>([^<>]+)<\/h3>/gi)].map(m=>m[1]);
const isClarification=e=>e.message==='Clarification required'&&Array.isArray(e.questions)&&e.questions.length===1;
test('compound card copy, move by pronoun, removal and extra paragraph are atomic and preserve unrelated files',async()=>{
 const original=(await generate()).result.project.files,before=structuredClone(original);
 const out=editWebsiteContextually('Duplicate card "Alpha" as "Delta" on page Archive; Move it after card "Gamma"; Remove card "Beta" on page Archive; Add paragraph to section "Background" on page Archive: "Added & confirmed."',original,'en');
 assert.deepEqual(order(out.files['archive.html']),['Alpha','Gamma','Delta']);assert.match(out.files['archive.html'],/<h3>Delta<\/h3><p>First confirmed text\.<\/p>/);
 assert.match(out.files['archive.html'],/Second paragraph\.<\/p><p>Added &amp; confirmed\.<\/p>/);
 assert.deepEqual(out.operations.map(x=>x.kind),['duplicate-card','move-card','remove-card','add-paragraph']);
 assert.deepEqual(out.focus,{kind:'section',path:'archive.html',name:'Background'});
 assert.deepEqual(original,before);for(const path of Object.keys(original).filter(p=>p!=='archive.html'))assert.equal(out.files[path],original[path]);
 assert(auditGeneratedWebsite(out.files).valid);assert.deepEqual(websiteFeatures(out.files),websiteFeatures(original));
});
test('literal replacement targets only confirmed plain paragraph in named page and supports explicit site-wide changes',async()=>{
 const original=(await generate()).result.project.files;
 assert.throws(()=>editWebsiteContextually('Replace "Original introduction." with "Changed."',original,'en'),isClarification);
 let r=editWebsiteContextually('Replace "Original introduction." with "New & approved." on page Archive',original,'en');
 assert.match(r.files['archive.html'],/New &amp; approved\./);assert.match(r.files['index.html'],/Original introduction\./);assert.deepEqual(r.operations,[{kind:'replace-copy',path:'archive.html'}]);
 r=editWebsiteContextually('Replace "Original introduction." with "New copy." throughout the website',original,'en');assert.match(r.files['archive.html'],/New copy\./);assert.match(r.files['index.html'],/New copy\./);assert.deepEqual(r.operations,[{kind:'replace-copy'}]);assert.equal(r.files['contact.html'],original['contact.html']);
 assert.throws(()=>editWebsiteContextually('Replace "Open archive" with "Wrong target" throughout the website',original,'en'),isClarification);
});
test('safe scope rejects linked/feature card, last card, no match and cross-grid order without changing source',async()=>{
 const original=(await generate()).result.project.files;
 for(const p of ['Move card "Alpha" before card "Missing"','Duplicate card "Alpha" as "Beta"','Remove card "Missing"','Add paragraph to section "Contact": "False opening hours"','Replace "Contact the owner" with "Fake" throughout the website','Remove card "Alpha"; Remove card "Beta"; Remove card "Gamma"']){
  const before=structuredClone(original);assert.throws(()=>editWebsiteContextually(p,original,'en'),isClarification,p);assert.deepEqual(original,before);
 }
 const linked=structuredClone(original);linked['archive.html']=linked['archive.html'].replace('<p>First confirmed text.</p>','<p>First confirmed text. <a href="index.html">Home</a></p>');assert.throws(()=>editWebsiteContextually('Remove card "Alpha"',linked,'en'),isClarification);
});
test('user-provided copy is escaped, quoted instructions are literal; page and section context propagate',async()=>{
 const original=(await generate()).result.project.files;
 let r=editWebsiteContextually('Add paragraph to section "Background": "<script>alert(1)</script>; Remove card Beta"',original,'en');
 assert.match(r.files['archive.html'],/&lt;script&gt;alert\(1\)&lt;\/script&gt;; Remove card Beta/);assert.deepEqual(order(r.files['archive.html']),['Alpha','Beta','Gamma']);
 r=editWebsiteContextually('Add paragraph there: "Second new paragraph."',r.files,'en',{focus:r.focus});assert.match(r.files['archive.html'],/Second new paragraph/);
 const focused=editWebsiteContextually('Rename page "Archive" to "Research archive"',original,'en');
 r=editWebsiteContextually('Replace "Original introduction." with "New text." on this page',focused.files,'en',{focus:focused.focus});assert.match(r.files['archive.html'],/New text\./);assert.equal(r.files['index.html'],focused.files['index.html']);
});
for(const [lang,p] of [['sq','Kopjo kartën "Alpha" si "Delta" në faqen Archive; Zhvendose pas kartës "Gamma"; Hiq kartën "Beta"; Shto paragraf në seksionin "Background": "Tekst i ri."'],['fr','Dupliquez la carte « Alpha » sous le nom « Delta » sur la page Archive ; Déplacez cette carte après la carte « Gamma » ; Supprimez la carte « Beta » ; Ajoutez un paragraphe dans la section « Background » : « Nouveau texte. »']])test('localized natural compound aliases '+lang,async()=>{
 const original=(await generate()).result.project.files;
 const r=editWebsiteContextually(p,original,lang);assert.deepEqual(order(r.files['archive.html']),['Alpha','Gamma','Delta']);assert.equal(r.operations.length,4);assert.match(r.files['archive.html'],lang==='sq'?/Tekst i ri/:/Nouveau texte/);
});
test('live HTTP contract on temporary server: clarification, private draft, receipt acceptance, restart and restore',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-advanced-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const config={directory,verifyIdentity:async token=>token==='owner'||token==='other'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})};
 const runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{server.close(r);server.closeAllConnections()}));
 const id=(await runtime.generate('owner',{name:'QA advanced',language:'en',prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const base='http://127.0.0.1:'+server.address().port,req={name:'QA advanced',language:'en',prompt:'Duplicate card "Alpha" as "Delta"; Move it after card "Gamma"; Remove card "Beta"',files,expectedRevision:1,executionAllowed:false};
 const call=(path,data,token='owner')=>fetch(base+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});
 let response=await call('/projects/'+id+'/regenerate',req);assert.equal(response.status,200,await response.clone().text());
 const proposal=await response.json();assert.equal(proposal.reviewRequired,true);assert.equal(proposal.publicationAuthorized,false);assert.equal((await runtime.listVersions('owner',id)).revision,1);
 assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);
 await assert.rejects(runtime.proposeVersion('other',id,req),/Not found/);
 response=await call('/projects/'+id+'/regenerate',{...req,prompt:'Remove card "Missing"'});assert.equal(response.status,422);assert.equal((await response.json()).error,'Clarification required');
 await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId);
 const restarted=await createPersistentRuntime(config);const v2=await restarted.getVersion('owner',id,2);assert.deepEqual(order(v2.files['archive.html']),['Alpha','Gamma','Delta']);assert(v2.memory.lastChange.operations.some(x=>x.kind==='remove-card'));
 const pre=await restarted.checkPublication('owner',id,{sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(pre.ready);
 await restarted.restoreVersion('owner',id,1,2);assert.deepEqual((await restarted.getVersion('owner',id,3)).files,files);
});
test('a legacy generic catalogue or reservations route cannot be edited as static cards',async()=>{
 const original=(await generate()).result.project.files;
 const generic={...original,'menu.html':original['archive.html'].replace(/\sdata-xs-flex(?=\s|>)/,'')};
 assert(websiteFeatures(generic).catalog);
 assert.throws(()=>editWebsiteContextually('Remove card "Alpha" on page menu.html',generic,'en'),isClarification);
});
test('remove only a static section, update generated anchor menus, block dependent CTA and business sections',async()=>{
 const original=(await generate()).result.project.files;
 const edit=editWebsiteContextually('Remove section "Background" on page Archive',original,'en');
 assert.doesNotMatch(edit.files['archive.html'],/id="background"|href="#background"/);assert.match(edit.files['archive.html'],/id="collections"/);
 assert(auditGeneratedWebsite(edit.files).valid);assert.deepEqual(websiteFeatures(edit.files),websiteFeatures(original));
 assert.deepEqual(edit.operations,[{kind:'remove-section',path:'archive.html'}]);
 assert.throws(()=>editWebsiteContextually('Remove section "Contact"',original,'en'),isClarification);
 assert.throws(()=>editWebsiteContextually('Remove section "Museum archive"',original,'en'),isClarification);
 const linked=structuredClone(original);linked['index.html']=linked['index.html'].replace('href="archive.html">Open archive','href="archive.html#background">Open archive');
 assert.throws(()=>editWebsiteContextually('Remove section "Background" on page Archive',linked,'en'),isClarification);
});
