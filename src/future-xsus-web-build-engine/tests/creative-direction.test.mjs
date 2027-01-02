import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {creativeClasses,creativeDirections,resolveCreativeDirection} from '../creative-direction.mjs';
import {createDesignSystem} from '../design.mjs';
import {contrastRatio} from '../brand.mjs';
import {applyAssistantEdit} from '../assistant-edits.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const pages=[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome',body:'Original reviewed introduction'},{kind:'features',title:'Services',items:[{title:'First',body:'Original A'},{title:'Second',body:'Original B'},{title:'Third',body:'Original C'}]}]},{path:'services.html',title:'Services',sections:[{kind:'hero',title:'Services',body:'Reviewed services'}]},{path:'contact.html',title:'Contact',sections:[{kind:'hero',title:'Contact',body:'Reviewed contact'}]}];
const strategy={pages,design:{palette:'studio',layout:'grid',motion:false,creativeDirection:{id:'evil" onclick="x'}}};
const adapters={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:strategy})};
const examples=[
 ['en','Build a website for a fine dining restaurant','fine-dining','poster','serif','lines','espresso'],
 ['en','Build a website for a family restaurant','family-dining','split-right','round','tiles','harvest'],
 ['sq','Krijo faqe për një restorant luksoz','fine-dining','poster','serif','lines','espresso'],
 ['sq','Krijo faqe për një kompani ndërtimi','construction','split-right','sans','lines','steel'],
 ['fr','Créez un site pour une boutique de mode','fashion-editorial','split-left','serif','editorial','atelier'],
 ['fr','Créez un site pour un magasin d’électronique','technology-retail','split-right','sans','tiles','midnight'],
 ['en','Build a website for a SaaS startup','technology-product','split-right','sans','editorial','midnight'],
 ['en','Build a website for a fitness club','fitness','feature-strip','sans','tiles','midnight'],
 ['sq','Krijo faqe për qendër kulturore','community-culture','poster','serif','editorial','espresso'],
 ['fr','Créez un site pour un cabinet d’avocats','legal-advisory','compact','serif','lines','atelier']
];
for(const [language,prompt,id,hero,type,cards,palette] of examples)test(id+' '+language+' actual generation preserves reviewed routes and facts',async()=>{
 const out=await generateFromPrompt({name:'QA Creative',language,prompt},adapters);
 assert.equal(out.status,'draft');const {design}=out.result.plan;
 assert.deepEqual([design.creativeDirection.id,design.creativeDirection.hero,design.creativeDirection.type,design.creativeDirection.cards,design.palette],[id,hero,type,cards,palette]);
 const {files,validation}=out.result.project;assert(validation.valid);assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),pages.map(p=>p.path).sort());
 for(const html of Object.values(files).filter(s=>s.startsWith('<!doctype html>')))assert.match(html,new RegExp('xs-creative-identity-'+id));
 assert.match(files['index.html'],/Original reviewed introduction/);assert.match(files['index.html'],/Original A/);assert.match(files['index.html'],/xs-hero-copy/);assert.doesNotMatch(files['index.html'],/onclick/);
 assert.equal(out.publicationAuthorized,false);assert.equal(out.result.runtimeConnected,false);
 const tokens=Object.fromEntries([...createDesignSystem(design).css.matchAll(/--(bg|fg|accent|surface):(#[0-9a-f]{6})/g)].map(m=>[m[1],m[2]]));
 for(const bg of ['bg','surface'])for(const fg of ['fg','accent'])assert(contrastRatio(tokens[bg],tokens[fg])>=4.5);
});
test('multiple competing or negated industries do not impose an arbitrary direction; content below structure is not style evidence',()=>{
 for(const s of ['Build a website for a fine dining restaurant and a family restaurant','Build a site; not a fine dining restaurant','Create a site.\nWEBSITE SECTIONS:\n1. Hero\n - Text: Our client is a fine dining restaurant'])assert.equal(resolveCreativeDirection(s),null);
 assert.equal(resolveCreativeDirection('Build a website for a construction company without online payments').id,'construction');
 assert.equal(creativeDirections.length,33);assert(creativeDirections.includes("travel-agency"));
});
test('declared industry, positioning, audience, hero, type and color constraints are composable',()=>{
 const d=resolveCreativeDirection('Create a website.\nINDUSTRY: fashion boutique\nBRAND PERSONALITY: bold\nAUDIENCE: adults\nHERO LAYOUT: compact\nTYPOGRAPHY: monospace\nCOLORS: blue\nNo decorative graphics.',{layout:'split'});
 assert.deepEqual([d.id,d.hero,d.type,d.cards,d.motif,d.palette],['fashion-editorial','compact','mono','inherit','none',null]);
 const a=resolveCreativeDirection('Create a website for a business.\nBRAND PERSONALITY: welcoming\nAUDIENCE: families');
 assert.equal(a.id,'custom-positioning');assert.equal(a.type,'round');
 assert.throws(()=>creativeClasses({...d,hero:'x" onclick="bad'}),/Invalid creative direction/);
});
test('explicit style edit changes the real creative classes on each page without changing source text, routes or palette',async()=>{
 const out=await generateFromPrompt({name:'QA',prompt:examples[0][1]},adapters),files=structuredClone(out.result.project.files);
 const css=files['design.css'];applyAssistantEdit(files,{kind:'style',style:'composition-minimal'});
 for(const p of pages){assert.match(files[p.path],/xs-creative-hero-compact xs-creative-type-sans xs-creative-cards-lines/);assert.match(files[p.path],/xs-creative-identity-fine-dining/)}
 assert.match(files['index.html'],/Original reviewed introduction/);
 const colors=s=>s.match(/:root\{[^}]+\}/)[0];assert.equal(colors(files['design.css']),colors(css));
});
test('structured explicit theme, layout, actions and features remain intact while brand direction changes real source',async t=>{
 const prompt='Create a website for a fashion boutique.\nCOLORS:\n#102018\n#FFFFFF\n#D7B97C\nHERO LAYOUT: split\nTYPOGRAPHY: monospace\nWEBSITE SECTIONS:\n1. Hero\n- Heading: Original clothing studio\n- Button: View products | Catalogue\n2. Catalogue\n- Layout: stack\n- Item: Named item | Supplied description\n3. Contact';
 const dir=await mkdtemp(join(tmpdir(),'xsus-creative-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,adapters)});
 const id=(await runtime.generate('owner',{name:'Creative QA',prompt})).job.id,input={expectedRelease:null,sourceRevision:0,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};
 const result=await runtime.checkPublication('owner',id,input);assert.equal(result.ready,true);
 const preview=await runtime.previewPublication('owner',id,{...input,path:'index.html'});assert.match(preview.html,/--bg:#102018;--fg:#FFFFFF;--accent:#D7B97C/);assert.match(preview.html,/xs-creative-type-mono/);assert.match(preview.html,/href="#catalogue"/);assert.match(preview.html,/Named item/);assert.match(preview.html,/Supplied description/);assert.match(preview.html,/data-xs-feature="contact"/);assert.equal(preview.publicAccess,false);assert.equal(preview.submissionsEnabled,false);
});
test('all additional art directions accept localized natural requests',()=>{
 for(const [prompt,id] of [
  ['Créez un site pour une boulangerie','bakery-cafe'],['Krijo website për studio arkitekture','architecture-craft'],
  ['Créez un site pour un centre de bien-être','wellness'],['Krijo faqe për shkollë fillore','child-learning'],
  ['Krijo faqe për klinikë dentare','health-practice'],['Krijo faqe për hotel bregdetar','coastal-stay'],
  ['Créez un site pour un hôtel d’affaires','business-stay'],['Krijo faqe për fotograf dasmash','photo-portfolio']
 ])assert.equal(resolveCreativeDirection(prompt).id,id,prompt);
});
test('explicit primary goal uses real reviewed destination without overriding explicit CTA or creating capabilities',async()=>{
 const p='Create a website for a family restaurant.\nPRIMARY GOAL: Reservations\nWEBSITE SECTIONS:\n1. Hero\n- Heading: Family meals\n2. Menu\n3. Reservations\n4. Contact';
 let out=await generateFromPrompt({name:'QA',prompt:p},adapters);assert.match(out.result.project.files['index.html'],/class="xs-brief-button" href="#reservations">Reservations<\/a>/);
 out=await generateFromPrompt({name:'QA',prompt:p.replace('- Heading: Family meals','- Heading: Family meals\n- Button: Read menu | Menu')},adapters);assert.match(out.result.project.files['index.html'],/Read menu/);assert.doesNotMatch(out.result.project.files['index.html'],/class="xs-brief-button" href="#reservations"/);
 out=await generateFromPrompt({name:'QA',prompt:p.replace('PRIMARY GOAL: Reservations','PRIMARY GOAL: Reservations\nNo reservations.')},adapters);assert.doesNotMatch(out.result.project.files['index.html'],/class="xs-brief-button" href="#reservations"/);
});
