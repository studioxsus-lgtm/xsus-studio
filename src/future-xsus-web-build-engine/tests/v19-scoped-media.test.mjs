import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseScopedMedia,verifyScopedMedia,applyScopedMedia} from '../scoped-media.mjs';
import {stockImageInfo,stockImagePlan,stockImageFigure,resolveImageIntelligence} from '../image-intelligence.mjs';
import {premiumMediaCss} from '../premium-media.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {runCollectionQA} from '../collection-qa.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {fixtures} from './fixtures/v19-scoped-media-fixtures.mjs';
const seeds={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
test('scoped directives are bounded, distinct and isolated from copy; ambiguity fails closed',()=>{
 const base='Create a restaurant website.';
 for(const spec of ['Image on page Home: pizza','Image on page "Home": https://example.com/image.jpg','Image on page "Home": pizza\nImage on page "HOME": bistro table','Images: pizza\nImage on page "Menu": pizza','Image on page "Home": pizza\nImage on page "Menu": pizza\nImage on page "Contact": pizza\nImage on page "Gallery": pizza'])assert(parseScopedMedia(base+'\n'+spec).questions,spec);
 assert.deepEqual(parseScopedMedia(base+'\nText: Image on page "Home": pizza').requests,[]);
 for(const c of fixtures){const parsed=parseScopedMedia(c.prompt,c.language);assert.equal(parsed.requests.length,Object.keys(c.expected).length);assert(!parsed.prompt.includes('xs-v193'));assert(!parsed.questions)}
});
test('new culturally neutral stock is pinned, localized, selected only with compatible evidence',()=>{
 for(const [language,prompt] of [['en','Create a website for a cultural center.'],['sq','Krijo website për një qendër kulturore.'],['fr','Créez un site pour un centre culturel.']]){
  const a=resolveImageIntelligence(prompt,{seed:'x',language,premiumComposition:true});assert.equal(a.id,'culture-workshop');assert.equal(a.sha256,stockImageInfo(a.id).sha256);assert(stockImageFigure(stockImagePlan(a.id,language),{scoped:true}).includes(a.caption));
  assert.equal(resolveImageIntelligence(prompt+'\nImages: none',{seed:'x',language}).status,'retain');
 }
 assert.equal(resolveImageIntelligence('Create a restaurant website.\nImages: cultural workshop',{seed:'x'}).status,'retain');
 assert.equal(resolveImageIntelligence('Create a website, not a cultural center.',{seed:'x'}).status,'retain');
 assert.equal(stockImageInfo('culture-workshop').bytes,41013);
});
for(const c of fixtures)test('exact scoped media, source protection and public sanitizer '+c.name,async()=>{
 const r=await generateFromPrompt({...c,...seeds},c.transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const f=r.result.project.files;
 const pref=parseScopedMedia(c.prompt,c.language),pages=r.result.plan.pages,report=r.visualIntelligence.scopedMedia;
 assert(verifyScopedMedia(f,pref,pages,c.language,report));assert.deepEqual(Object.fromEntries(report.map(x=>[x.path,x.id])),c.expected);
 for(const [path,id] of Object.entries(c.expected)){
  assert(inspectPublicationSource(f,path).ok,path);if(id){const plan=stockImagePlan(id,c.language,report.find(x=>x.path===path).variant);assert(f[path].includes(stockImageFigure(plan,{scoped:true})));assert(f['design.css'].includes(premiumMediaCss(plan.presentation,{scoped:true})))}else assert(!f[path].includes('xs-ai-stock'));
 }
 const p=report.find(x=>x.id);assert(!verifyScopedMedia({...f,[p.path]:f[p.path].replace('xs-v193-scoped','')},pref,pages,c.language,report));
 assert(!verifyScopedMedia({...f,'design.css':f['design.css'].replace(premiumMediaCss(stockImagePlan(p.id,c.language).presentation,{scoped:true}),'')},pref,pages,c.language,report));
 if(c.basePrompt){
  const before=await generateFromPrompt({...c,...seeds,prompt:c.basePrompt+'\nImages: none'},c.transport);assert.equal(before.status,'draft');
  assert.deepEqual(websiteFeatures(f),websiteFeatures(before.result.project.files));
  const records=x=>collectionSourceState(x).records.map(({index,...rest})=>rest);assert.deepEqual(records(f),records(before.result.project.files));
  for(const path of Object.keys(f).filter(p=>p.endsWith('.js')||p.endsWith('.json')))assert.equal(f[path],before.result.project.files[path],path);
  const qa=await runCollectionQA({files:f,projectId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sourceRevision:1,createRuntime:createPersistentRuntime});assert.equal(qa.status,'passed',JSON.stringify(qa.tests.filter(t=>t.status==='failed'||t.status==='inconclusive')));
  // Existing content, including owner media, is not replaced.
  const owner=before.result.project,plan=stockImagePlan('family-dining',c.language),withOwner={...owner,files:{...owner.files,'menu.html':owner.files['menu.html'].replace('</main>',stockImageFigure(plan,{scoped:false})+'</main>')}};
  const media=applyScopedMedia(withOwner,pref,pages,c.language,{seed:'fixed'});assert.equal(media.status,'clarification_required');assert.equal(withOwner.files['index.html'],owner.files['index.html']);
 }
});
test('unresolved page or incompatible image is not silently omitted',async()=>{
 const c=fixtures[0],base=c.basePrompt;
 for(const add of ['Image on page "Unknown": pizza','Image on page "Home": museum gallery','Image on page "Home": pizza\nImage on page "index.html": bistro table','Image on page "Home": pizza\nPhotos: none'])assert.equal((await generateFromPrompt({...c,...seeds,prompt:base+'\n'+add},c.transport)).status,'clarification_required',add);
});
