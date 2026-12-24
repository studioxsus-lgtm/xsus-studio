import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveCreativeDirection} from '../creative-direction.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Generic'}]}],design:{palette:'studio'}}})};
const brief='\nWEBSITE SECTIONS:\n1. Hero\n- Heading: Original introduction\n- Text: Original copy.\n2. Services\n- Item: Alpha | Supplied first.\n- Item: Beta | Supplied second.\n- Item: Gamma | Supplied third.\n3. About\n- Text: Original description.\n4. Contact';
const basePrompt='Create a website for a museum. I want it to look warm and welcoming. The main goal is to receive contact inquiries.'+brief;
const generate=async(prompt=basePrompt,language='en')=>await generateFromPrompt({name:'QA Creative Conversation',prompt,language},transport);
for(const [language,prompt,hero,type,goal] of [
 ['en','Create a website for a museum. I want it to look warm and welcoming. The main goal is to receive contact inquiries.','split-right','round','inquiry'],
 ['sq','Krijo faqe për një muze. Dua që faqja të duket elegante. Dua që vizitorët të na kontaktojnë.','poster','serif','inquiry'],
 ['fr','Créez un site pour un musée. Je veux que le site soit élégant. L’objectif principal est de recevoir des demandes de devis.','poster','serif','inquiry']
])test('natural positioning and goal work through generation '+language,async()=>{
 const out=await generate(prompt+brief,language),design=out.result.plan.design.creativeDirection;
 assert.deepEqual([design.hero,design.type,design.goal],[hero,type,goal]);
 const {files}=out.result.project;
 assert.match(files['index.html'],new RegExp('xs-creative-hero-'+hero));assert.match(files['index.html'],/class="xs-brief-button" href="#contact"/);
 assert.match(files['index.html'],/Original introduction/);assert.match(files['index.html'],/Supplied first/);assert.equal(auditGeneratedWebsite(files).valid,true);
});
test('explicit preferences supersede natural hints, audience alone helps unknown sector',()=>{
 const d=resolveCreativeDirection('Create a website for a museum. I want it to look warm. Intended for families. The primary goal is to book a table.\nSTYLE: elegant\nPRIMARY GOAL: contact\nHERO LAYOUT: compact');
 assert.deepEqual([d.hero,d.type,d.goal],['compact','serif','inquiry']);
 assert.equal(resolveCreativeDirection('Create a website for a museum. Designed for families.').type,'round');
 assert.equal(resolveCreativeDirection('Créez un site pour un musée. Destiné aux familles.').type,'round');
 assert.equal(resolveCreativeDirection('Krijo një faqe. I drejtohet familjeve.').type,'round');
});
test('no tone inferred from quoted copy, incidental product descriptors, negations or conflicting instructions',()=>{
 for(const p of ['Create a website. I want to sell luxury products.','Create a website. Use "I want it to look elegant" as a slogan.','Create a website. I do not want it to look elegant.','Create a website. I want it to look warm. I want it to look elegant.','Create a website. WEBSITE SECTIONS:\n1. Hero\n - Text: I want it to look elegant.'])assert.equal(resolveCreativeDirection(p),null,p);
 const d=resolveCreativeDirection('Create a site. The main goal is to book a table. The main goal is to receive contact inquiries.');assert.equal(d,null);
});
for(const [language,command] of [
 ['en','Make the website more elegant; move section "About" before section "Services"; rename section "About" to "Our story"; Change the text of section "Our story" to "Updated only."'],
 ['sq','Bëje faqen më elegante; Zhvendos seksionin "About" para seksionit "Services"; Riemërto seksionin "About" në "Our story"; Ndrysho tekstin e seksionit "Our story" në "Updated only."'],
 ['fr','Rendez le site plus élégant; Déplacez la section « About » avant la section « Services »; Renommez la section « About » en « Our story »; Modifiez le texte de la section « Our story » en « Updated only. »']
])test('compound natural edits preserve content, stable anchors and navigation '+language,async()=>{
 const original=(await generate()).result.project.files,before=structuredClone(original);
 const result=editWebsiteContextually(command,original,language),html=result.files['index.html'];
 assert.deepEqual(result.operations.map(o=>o.kind),['style','move-section','rename-section','section-text']);
 assert.deepEqual(original,before);assert.match(html,/xs-creative-hero-poster xs-creative-type-serif/);
 assert.match(html,/<section id="about"[^>]*>.*?<h2 id="section-2">Our story<\/h2><p>Updated only\.<\/p>/);
 assert(html.indexOf('<section id="about"')<html.indexOf('<section id="services"'));
 for(const nav of html.matchAll(/<nav\b[^>]*>(.*?)<\/nav>/g)){const x=nav[1];assert(x.indexOf('href="#about"')<x.indexOf('href="#services"'));assert.match(x,/href="#about">Our story<\/a>/)}
 assert.match(html,/Supplied first/);assert.match(html,/Supplied second/);assert.match(html,/data-xs-feature="contact"/);
 assert.equal(auditGeneratedWebsite(result.files).valid,true);
 assert.equal(result.files['xs-brief.js'],original['xs-brief.js']);
});
test('flexible section card layout actually changes source and responsive CSS',async()=>{
 const original=(await generate()).result.project.files;
 const {files}=editWebsiteContextually('Set section "Services" on page Home to two columns',original,'en');
 assert.match(files['index.html'],/class="xs-flex-cards xs-ve-layout-two"/);
 assert.match(files['design.css'],/xs-flex-cards\.xs-ve-layout-two\{display:grid!important;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
 assert.match(files['design.css'],/@media\(max-width:640px\)\{body \.xs-flex-cards:is/);
 assert.equal(auditGeneratedWebsite(files).valid,true);
});
test('ambiguous targets, cross-page placement, hero relocation and mixed unsupported operations refuse entire proposal',async()=>{
 const original=(await generate()).result.project.files,before=structuredClone(original);
 for(const cmd of ['Move "Services" before "Original introduction"','Move "Original introduction" after "Services"','Move "About" after "Missing"','Rename section "About" to "Services"','Make the website more elegant; Move "About" after "Missing"','Move "About" before "About"'])assert.throws(()=>editWebsiteContextually(cmd,original,'en'),/Invalid contextual target/,cmd);
 const duplicate={...original,'second.html':original['index.html']};assert.throws(()=>editWebsiteContextually('Rename section "About" to "New title"',duplicate,'en'),/Invalid contextual target/);
 assert.deepEqual(original,before);
});
test('authenticated persisted workflow: owner-only proposal, unchanged revision, save, preflight, restart, exact restore',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-natural-edit-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const config={directory,verifyIdentity:async token=>token?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})};
 const runtime=await createPersistentRuntime(config),id=(await runtime.generate('owner',{name:'QA Creative Conversation',language:'en',prompt:basePrompt})).job.id;
 const files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const req={name:'QA Creative Conversation',language:'en',prompt:'Make the website more elegant; Move "About" before "Services"; Rename section "About" to "Our story"',files,expectedRevision:1,executionAllowed:false};
 await assert.rejects(runtime.proposeVersion('other',id,req),/Not found/);
 const proposal=await runtime.proposeVersion('owner',id,req);assert.equal(proposal.reviewRequired,true);assert.equal(proposal.publicationAuthorized,false);assert.equal((await runtime.listVersions('owner',id)).revision,1);
 assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);
 await runtime.saveVersion('owner',id,proposal.files,1);
 await assert.rejects(runtime.proposeVersion('owner',id,req),/Revision conflict/);
 const restarted=await createPersistentRuntime(config);
 const check={expectedRelease:null,sourceRevision:2,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};
 assert.equal((await restarted.checkPublication('owner',id,check)).ready,true);
 const preview=await restarted.previewPublication('owner',id,{...check,path:'index.html'});assert.match(preview.html,/Our story/);assert.equal(preview.publicAccess,false);
 await restarted.restoreVersion('owner',id,1,2);assert.deepEqual((await restarted.getVersion('owner',id,3)).files,files);
});
