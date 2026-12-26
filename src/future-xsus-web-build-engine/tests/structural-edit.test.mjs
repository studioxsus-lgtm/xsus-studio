import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {validateProject} from '../quality.mjs';
import {auditWebsiteSeo} from '../seo.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Generic'}]}],design:{palette:'studio'}}})};
const prompt='Create a website for a museum. I want a warm design. The primary goal is contact.\nWEBSITE SECTIONS:\n1. Hero\n- Heading: Original introduction\n- Text: Original copy.\n- Button: Discover more | About\n2. Services\n- Text: A description of the services.\n- Item: Alpha | Supplied first.\n- Item: Beta | Supplied second.\n3. About\n- Text: Original description.\n4. Contact';
const fixture=async()=>(await generateFromPrompt({name:'QA Structure',prompt,language:'en'},transport)).result.project.files;
const edit=(files,command,focus,lang='en')=>editWebsiteContextually(command,files,lang,{focus});
const page=(name,path='visits.html')=>({kind:'page',path,name});
const nav=html=>[...html.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/gi)].map(m=>m[1]);
for(const [lang,cmd] of [
 ['en','Add page Visits: "Visit information."'],
 ['sq','Shto faqen Visits: "Visit information."'],
 ['fr','Ajoutez une page « Visits » : « Visit information. »']
])test('add real page to single-page structured website and preserve working cross-page anchors '+lang,async()=>{
 const original=await fixture(),before=structuredClone(original);
 const out=edit(original,cmd,null,lang);
 assert.deepEqual(out.operations,[{kind:'add-page',path:'visits.html'}]);assert.deepEqual(out.focus,page('Visits'));
 assert.deepEqual(original,before);assert.equal(out.files['design.css'],original['design.css']);
 assert.match(out.files['visits.html'],/href="index.html#about"/);
 assert.match(out.files['visits.html'],/href="visits.html" aria-current="page"/);
 for(const body of nav(out.files['index.html']))assert.match(body,/href="visits.html">Visits/);
 assert.equal(websiteFeatures(out.files).contact,true);
 assert.match(out.files['index.html'],/data-xs-feature="contact"/);
 assert.doesNotMatch(out.files['visits.html'],/<form|data-xs-feature=/);
 assert.equal(validateProject(out.files).valid,true);assert.equal(auditGeneratedWebsite(out.files).valid,true);
 assert.ok(auditWebsiteSeo(out.files).every(p=>!p.issues.includes('link')));
});
test('page follow-ups edit only last accepted page, maintain name and add sections',async()=>{
 const original=await fixture(),created=edit(original,'Add page "Visits": "Original visit copy."');
 const revised=edit(created.files,'Change its title to "Guided visits"; Change its text to "New visit information."; Make it more elegant',created.focus);
 assert.deepEqual(revised.focus,page('Guided visits'));
 assert.deepEqual(revised.operations.map(x=>x.kind),['rename-page','text','page-style']);
 assert.match(revised.files['visits.html'],/xs-assistant-page-elegant/);
 assert.match(revised.files['visits.html'],/<h1>Guided visits<\/h1>/);
 assert.match(revised.files['visits.html'],/New visit information/);
 assert.match(revised.files['index.html'],/href="visits.html">Guided visits/);
 assert.doesNotMatch(revised.files['index.html'],/xs-assistant-page-elegant|New visit information/);
 const section=edit(revised.files,'Add there a section "Opening details": "Owner-provided details."',revised.focus);
 assert.deepEqual(section.focus,{kind:'section',path:'visits.html',name:'Opening details'});
 assert.match(section.files['visits.html'],/Owner-provided details/);
 assert.equal(auditGeneratedWebsite(section.files).valid,true);
 assert.throws(()=>edit(section.files,'Change its title to "X"',page('Stale')),/Invalid contextual target/);
});
test('navigation works after moving pages and renaming/reordering/adding home sections',async()=>{
 const original=await fixture();
 const first=edit(original,'Add page Visits: "A"; Add page Workshops: "B"; Move page Workshops before page Visits');
 for(const path of ['index.html','visits.html','workshops.html'])for(const body of nav(first.files[path])){
  assert.ok(body.indexOf('workshops.html')<body.indexOf('visits.html'),path);
 }
 const second=edit(first.files,'Rename section About to Our story; Move section Our story before section Services; Add a section "News" on page Home: "News copy."');
 for(const body of nav(second.files['visits.html'])){
  assert.match(body,/href="index.html#about">Our story/);
  assert.ok(body.indexOf('#about')<body.indexOf('#services'));assert.match(body,/href="index.html#xsus-assistant-block-0">News/);
 }
 assert.equal(auditGeneratedWebsite(second.files).valid,true);
});
test('retarget and rename existing CTA, to existing page or exact section; unsupported link cannot mutate files',async()=>{
 const original=await fixture(),created=edit(original,'Add page Visits: "Visit info."');
 const cta=edit(created.files,'Link button "Discover more" on page Home to page Visits; Change the text of the button "Discover more" on page Home to "Plan a visit"');
 assert.match(cta.files['index.html'],/<a class="xs-brief-button" href="visits.html">Plan a visit<\/a>/);
 const back=edit(cta.files,'Link button "Plan a visit" on page Home to page Visits to section Visits');
 assert.match(back.files['index.html'],/class="xs-brief-button" href="visits.html#information"/);
 assert.equal(back.files['visits.html'],cta.files['visits.html']);
 const before=structuredClone(back.files);
 for(const cmd of ['Link button "Plan a visit" on page Home to page Missing','Link button "Plan a visit" on page Home to page Visits to section Missing','Link button "Plan a visit" on page Home to page https://bad.test','Add page Visits: "duplicate"','Move page Visits before page Missing']){
  assert.throws(()=>edit(back.files,cmd),/Invalid contextual target|Unsupported contextual edit|Page already exists/,cmd);
 }
 assert.deepEqual(back.files,before);
 const bad={...back.files,'index.html':back.files['index.html'].replace('visits.html#information','visits.html#missing')};
 assert.equal(validateProject(bad).valid,false);assert.equal(auditGeneratedWebsite(bad).valid,false);
});
test('authenticated proposal remains private and real publication renderer serves cross-page anchors and preserves contact',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-struct-http-'));let runtime,gateway;t.after(async()=>{if(gateway?.server.listening)await new Promise(r=>{gateway.server.close(r);gateway.server.closeAllConnections()});await runtime?.flushTraffic();await rm(directory,{recursive:true,force:true,maxRetries:3})});
 runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})});
 const created=await runtime.generate('owner',{name:'QA Structure',prompt,language:'en'}),id=created.job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
 await runtime.saveVersion('owner',id,files,0);
 gateway=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>gateway.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+gateway.server.address().port,call=(p,body,token='owner')=>fetch(base+'/projects/'+id+p,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const req={name:'QA Structure',language:'en',prompt:'Add page Visits: "Visit info."; Link button "Discover more" on page Home to page Visits',files,expectedRevision:1,executionAllowed:false};
 assert.equal((await call('/regenerate',req,'other')).status,404);
 let response=await call('/regenerate',req);assert.equal(response.status,200);const out=await response.json();assert.equal(out.publicationAuthorized,false);
 assert.equal((await runtime.listVersions('owner',id)).revision,1);
 assert.equal((await call('/versions',{files:out.files,expectedRevision:1})).status,201);
 assert.equal((await call('/regenerate',req)).status,409);
 const check={expectedRelease:null,sourceRevision:2,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};
 const result=await runtime.checkPublication('owner',id,check);assert.equal(result.ready,true,JSON.stringify(result));
 const pv=await runtime.previewPublication('owner',id,{...check,path:'visits.html'});assert.match(pv.html,/Visit info/);assert.equal(pv.publicAccess,false);
 assert.equal((await fetch(base+'/sites/'+id+'/index.html')).status,404);
 await runtime.mutatePublication('owner',id,{action:'publish',approved:true,...check});
 const visit=await fetch(base+'/sites/'+id+'/visits.html');assert.equal(visit.status,200);assert.match(await visit.text(),new RegExp('/sites/'+id+'/index.html#about'));
 const home=await (await fetch(base+'/sites/'+id+'/index.html')).text();assert.match(home,new RegExp('/sites/'+id+'/visits.html'));assert.match(home,/<button type="submit">/);
});
for(const [lang,cmd] of [
 ['sq','Shto faqen "Vizita": "Përshkrimi."; Shto aty seksionin "Informacion": "Teksti yt."'],
 ['fr','Ajoutez une page « Vizita » : « Description. » ; Ajoutez ici une section « Informacion » : « Texte fourni. »']
])test('add section to newly created page by contextual reference '+lang,async()=>{
 const out=edit(await fixture(),cmd,null,lang);
 assert.deepEqual(out.focus,{kind:'section',path:'vizita.html',name:'Informacion'});
 assert.match(out.files['vizita.html'],/<h2 id="xsus-assistant-0">Informacion<\/h2>/);
});
for(const [lang,cmd] of [
 ['sq','Lidhe butonin "Discover more" në faqen Kreu me faqen "Visits" tek seksioni "Visits"'],
 ['fr','Reliez le bouton « Discover more » sur la page Accueil à la page « Visits » vers la section « Visits »']
])test('button destination exact section '+lang,async()=>{
 const created=edit(await fixture(),'Add page Visits: "Visit information."');
 const out=edit(created.files,cmd,null,lang);
 assert.match(out.files['index.html'],/href="visits.html#information"/);
 assert.equal(auditGeneratedWebsite(out.files).valid,true);
});
test('explicit page design overrides previous focus but not other pages',async()=>{
 const original=await fixture(),created=edit(original,'Add page Visits: "Visit information."; Add page Workshops: "Workshop information."');
 const out=edit(created.files,'Bëje faqen Visits më moderne',created.focus,'sq');
 assert.deepEqual(out.focus,page('Visits'));assert.match(out.files['visits.html'],/xs-assistant-page-showcase/);assert.equal(out.files['workshops.html'],created.files['workshops.html']);
});
