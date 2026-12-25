import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {creativeClasses,resolveCreativeDirection} from '../creative-direction.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {applyAssistantEdit} from '../assistant-edits.mjs';
import {createDesignSystem} from '../design.mjs';
import {contrastRatio} from '../brand.mjs';
const fallback={en:['Home','Services','Contact'],sq:['Kreu','Shërbimet','Kontakti'],fr:['Accueil','Services','Contact']};
const names=['index.html','services.html','contact.html'];
const spec=language=>({design:{palette:'studio',layout:'grid',motion:false},pages:names.map((path,i)=>({path,title:fallback[language][i],sections:[{kind:'hero',title:fallback[language][i],body:'Owner-approved content '+i}, {kind:'features',title:'Owner-approved list',items:[{title:'First original item',body:'Exact original A'},{title:'Second original item',body:'Exact original B'},{title:'Third original item',body:'Exact original C'}]}]}))});
const generate=(prompt,language='en',reviewed=spec(language))=>generateFromPrompt({name:'Creative Layout QA',prompt,language},{interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:reviewed})});
const examples=[
 ['en','Create a website for a bicycle repair workshop','cycle-workshop','panorama','sans','lines','wheels'],
 ['sq','Krijo website për servis makinash','automotive-workshop','split-right','mono','tiles','gauges'],
 ['fr','Créez un site professionnel pour un fleuriste','floral-studio','gallery-wall','serif','editorial','petals'],
 ['sq','Krijo website për kompani pastrimi','cleaning-service','rail','round','tiles','shine'],
 ['en','Create a website for a bakery','bakery-cafe','split-left','serif','editorial','grain'],
 ['fr','Créez un site pour une agence d’architecture','architecture-craft','rail','serif','editorial','blueprint']
];
for(const [language,prompt,id,hero,type,cards,motif] of examples)test('new visual direction for '+id,async()=>{
 const original=spec(language),snapshot=structuredClone(original);
 const r=await generate(prompt,language,original);assert.equal(r.status,'draft');assert.deepEqual(original,snapshot);
 const d=r.result.plan.design.creativeDirection;
 assert.deepEqual([d.id,d.hero,d.type,d.cards,d.motif,d.rhythm],[id,hero,type,cards,motif,true]);
 const {files}=r.result.project;
 assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),names.slice().sort());
 assert(files['index.html'].includes('xs-creative-hero-'+hero));assert(files['index.html'].includes('xs-creative-motif-'+motif));assert(files['index.html'].includes('xs-creative-page-home'));
 assert(files['services.html'].includes('xs-creative-page-services'));assert(files['contact.html'].includes('xs-creative-page-contact'));
 assert(files['design.css'].includes('/* XSUS creative composition axes v2:'));assert(files['design.css'].includes('.xs-creative-motif-'+motif));
 for(const [i,path] of names.entries()){
  assert(files[path].includes('Owner-approved content '+i));assert(files[path].includes('Exact original A'));assert(files[path].includes('Exact original C'));
  assert(inspectPublicationSource(files,path).ok,path);
 }
 assert(auditGeneratedWebsite(files).valid);assert.equal(r.publicationAuthorized,false);
 const tokens=Object.fromEntries([...createDesignSystem(r.result.plan.design).css.matchAll(/--(bg|fg|accent|surface):(#[0-9a-f]{6})/g)].map(m=>[m[1],m[2]]));
 for(const bg of ['bg','surface'])for(const fg of ['fg','accent'])assert(contrastRatio(tokens[bg],tokens[fg])>=4.5);
});
test('same explicit color palette and reviewed content retain distinct geometry, not only colors',async()=>{
 const suffix='. Colors: #102018, #FFFFFF, #D7B97C.';
 const prompt1=examples[0][1]+suffix,prompt2=examples[2][1]+suffix;
 const [a,b]=await Promise.all([generate(prompt1+preamble(),'en'),generate(prompt2+preamble(),'en')]);
 function preamble(){return ' Three pages: Home, Services, Contact.'}
 for(const r of [a,b])assert.equal(r.status,'draft');
 assert.deepEqual(a.result.plan.design.inlineTheme,{bg:'#102018',fg:'#FFFFFF',accent:'#D7B97C'});assert.deepEqual(a.result.plan.design.inlineTheme,b.result.plan.design.inlineTheme);
 assert.equal(a.result.plan.design.creativeDirection.palette,null);
 assert.equal(b.result.plan.design.creativeDirection.palette,null);
 assert.equal(a.result.plan.design.creativeDirection.hero,'panorama');
 assert.equal(b.result.plan.design.creativeDirection.hero,'gallery-wall');
 assert.equal(a.result.plan.design.creativeDirection.motif,'wheels');
 assert.equal(b.result.plan.design.creativeDirection.motif,'petals');
});
test('explicit style, hero, column layout, font and no-graphic requests override inferred composition',()=>{
 const d=resolveCreativeDirection('Create a website for a florist.\nDESIGN STYLE: minimal\nHERO LAYOUT: compact\nTYPOGRAPHY: monospace\nNo decorative graphics.\nCOLORS: blue',{layout:'stack'});
 assert.deepEqual([d.id,d.hero,d.type,d.cards,d.motif,d.palette,d.rhythm],['floral-studio','compact','mono','inherit','none',null,false]);
 assert.throws(()=>creativeClasses({...d,hero:'x" onclick="bad'}),/Invalid creative direction/);
 assert.equal(resolveCreativeDirection('Create a website for a bicycle repair workshop.\nHERO LAYOUT: rail').hero,'rail');
 assert.equal(resolveCreativeDirection('Create a website for a bicycle repair workshop',{advancedStyle:'editorial'}).hero,'split-left');
 assert.equal(resolveCreativeDirection('Create a modern website for a bicycle repair workshop',{advancedStyle:'showcase'}).hero,'panorama');
});
test('explicit flexible content, feature and section layout remain intact; CSS-only artwork honors motion preference',async()=>{
 const prompt='Create a website for a florist.\nHero layout: gallery wall\nSubtle animations.\nWEBSITE SECTIONS:\n1. Hero\n- Heading: Original floral headline\n- Button: View information | Contact\n2. Services\n- Layout: stack\n- Item: Named bouquet | Approved description\n3. Contact';
 let r=await generate(prompt);assert.equal(r.status,'draft');let files=r.result.project.files;
 assert(files['index.html'].includes('xs-creative-hero-gallery-wall'));assert(files['index.html'].includes('xs-creative-motion'));assert(files['index.html'].includes('href="#contact"'));assert(files['index.html'].includes('xs-flex-stack'));
 assert(files['index.html'].includes('Original floral headline'));assert(files['index.html'].includes('Approved description'));assert(files['index.html'].includes('data-xs-feature="contact"'));
 assert(files['design.css'].includes('@media(prefers-reduced-motion:no-preference)'));assert(inspectPublicationSource(files,'index.html').ok);
 r=await generate(prompt.replace('Subtle animations.','No animations.'));assert.equal(r.status,'draft');assert(!r.result.project.files['index.html'].includes('xs-creative-motion'));
});
test('AI global style edit switches new hero classes without touching text, links, palette or data',async()=>{
 const r=await generate(examples[0][1]);const files=structuredClone(r.result.project.files),before=structuredClone(files);
 applyAssistantEdit(files,{kind:'style',style:'composition-minimal'});
 for(const p of names){
  assert(files[p].includes('xs-creative-hero-compact xs-creative-type-sans xs-creative-cards-lines'));
  assert(!files[p].includes('xs-creative-rhythm'));
  assert(files[p].includes('Owner-approved content'));
  assert.deepEqual([...files[p].matchAll(/href="([^"]+)"/g)].map(m=>m[1]),[...before[p].matchAll(/href="([^"]+)"/g)].map(m=>m[1]));
  assert(inspectPublicationSource(files,p).ok);
 }
 assert.equal(files['design.css'].match(/:root\{[^}]+\}/)[0],before['design.css'].match(/:root\{[^}]+\}/)[0]);
});
test('unrelated, ambiguous and negated industries do not impose new business art',()=>{
 for(const s of ['Create a website, not a florist','Create a website for a florist and a bakery','Create a website for a museum. Heading: "bicycle repair workshop"','Create a website for a florist and a restaurant'])assert(!['floral-studio','cycle-workshop','automotive-workshop','cleaning-service'].includes(resolveCreativeDirection(s)?.id),s);
});
