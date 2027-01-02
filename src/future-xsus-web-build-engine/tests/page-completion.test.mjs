import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {completeFlexiblePages,completeReviewedPages,completionSector,isCompletionBrief} from '../page-completion.mjs';
import {parseFlexibleBrief,compileFlexibleBrief} from '../flexible-brief.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {completionCases,completionTransport} from './fixtures/page-completion-fixtures.mjs';
const seed={imageSeed:'completion',colorSeed:'completion',typographySeed:'completion',brandSeed:'completion',componentSeed:'completion',animationSeed:'completion',depthSeed:'completion'};
const main=html=>html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]??'';
for(const c of completionCases)test('complete first-generation pages '+c.sector+' '+c.language,async()=>{
 const input={name:c.name,prompt:c.prompt,language:c.language,...seed};
 assert.equal(completionSector(c.prompt),c.sector,c.prompt);
 const r=await generateFromPrompt(input,completionTransport());assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
 const files=r.result.project.files;assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),[...c.paths].sort());
 assert(auditGeneratedWebsite(files).valid);
 for(const path of c.paths){
  const html=files[path],body=main(html);
  assert.match(body,/<p>[^<]{40,}<\/p>/,path);
  assert((body.match(/<h3\b/g)??[]).length>=3,path+' lacks the guide');
  assert(inspectPublicationSource(files,path).ok,path);
  assert.doesNotMatch(body,/lorem ipsum|New website|Website i ri|data-order|name="cardNumber"/i);
 }
 assert.equal(websiteFeatures(files).contact,true);
 assert.equal(websiteFeatures(files).booking,c.paths.some(p=>/reservations|rezervime/.test(p)));
 assert.equal(websiteFeatures(files).catalog,c.paths.some(p=>/products|catalogue|katalogu|menu/.test(p)));
 const texts=c.paths.map(path=>main(files[path]).match(/<p>([^<]+)<\/p>/)?.[1]);assert.equal(new Set(texts).size,texts.length);
 if(['hotel-room','hotel'].includes(r.visualIntelligence.imageIntelligence.id)||c.sector==='hospitality'){
  const gallery=c.paths.find(p=>/gallery|galeria|galerie/.test(p));assert.match(files[gallery],/xs-ai-stock/);
 }
});
test('explicit blank or single-section requests, owner copy, exclusions and exact source routes are protected',async()=>{
 for(const s of ['Leave the page blank','Krijo website me vetëm një seksion','Create a site.\nText: "Owner copy"','Créez un site sans contenu'])assert.equal(isCompletionBrief(s),false,s);
 assert.equal(isCompletionBrief('Create a store. No blank pages.'),true);
 assert.equal(completionSector('Create a website for a travel agency and hotel.'),'generic');
 const base='Create a modern website for an electronics shop.\nPages: Home, Products, Contact.\nNo online payments.';
 const m=compileFlexibleBrief(parseFlexibleBrief(base,'en'),'QA');
 m.pages[0].sections[0].heading='My authored heading';m.pages[0].sections[0].body=['Exact owner content'];m.pages[0].sections[0].items=[{title:'Real specification',body:'Exact fact'}];
 const next=completeFlexiblePages(m,{prompt:base,language:'en',name:'QA'});
 assert.deepEqual(next.pages[0].sections[0],m.pages[0].sections[0]);
 assert.deepEqual(next.pages.map(p=>p.path),m.pages.map(p=>p.path));
 const explicit=completeFlexiblePages(m,{prompt:base+'\nText: "Only this text"',language:'en',name:'QA'});assert.equal(explicit,m);
 const regular={pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]};
 const completed=completeReviewedPages(regular,{prompt:'Create a museum website.',language:'en',name:'QA',allowExtra:false});assert(completed.pages[0].sections[0].body.length>40);assert.equal(completed.pages[0].sections.length,1);
 const noPhotos=await generateFromPrompt({name:'QA hotel',language:'en',prompt:'Create a website for a hotel.\nPages: Home, Gallery, Contact.\nImages: none\nNo buttons.',...seed},completionTransport());assert.equal(noPhotos.status,'draft');
 for(const [path,html] of Object.entries(noPhotos.result.project.files).filter(([p])=>p.endsWith('.html'))){assert(!html.includes('xs-ai-stock'),path);assert.doesNotMatch(main(html),/class="xs-brief-button"/)}
});
