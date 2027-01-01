import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseScopedMedia,verifyScopedMedia,applyScopedMedia} from '../scoped-media.mjs';
import {mediaCompositionCss} from '../media-composition.mjs';
import {stockImagePlan,stockImageFigure} from '../image-intelligence.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {fixtures} from './fixtures/v19-scoped-media-fixtures.mjs';
import {optimizedCases} from './fixtures/v19-optimized-media-fixtures.mjs';
import {compositionCases} from './fixtures/v19-media-composition-fixtures.mjs';
const seeds={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const gen=(c,prompt=c.prompt)=>generateFromPrompt({...c,...seeds,prompt},c.transport);
test('multilingual page-specific compositions are isolated, bounded and reject contradictory or unsafe instructions',()=>{
 for(const c of compositionCases){const pref=parseScopedMedia(c.prompt,c.language);assert.equal(pref.requests.length,3);assert.deepEqual(pref.requests.map(x=>x.layout),['cinematic','editorial','framed']);assert(!pref.prompt.includes('Media layout on page')&&!pref.prompt.includes('Kompozimi i imazhit')&&!pref.prompt.includes('Composition de l’image'))}
 for(const prompt of [
 'Media layout on page "Home": cinema',
 'Media layout on page "Home": framed',
 'Image on page "Home": pizza\nMedia layout on page "Home": cinematic',
 'Image on page "Home": none\nMedia layout on page "Home": framed',
 'Image on page "Home": bistro table\nMedia layout on page "Home": framed\nMedia layout on page "HOME": editorial',
 'Image on page "Home": bistro table\nMedia layout on page "Other": framed',
 'Image on page "Home": bistro table\nMedia layout on page Home: framed',
 'Image on page "Home": bistro table\nMedia layout on page "Home": <script>'
 ])assert.equal(parseScopedMedia('Create a restaurant website.\n'+prompt).status,'clarification_required',prompt);
});
for(const c of compositionCases)test('explicit cinematic, editorial and framed designs preserve functional source: '+c.name,async()=>{
 const r=await gen(c);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);assert.equal(r.visualIntelligence.creativeConcept.applied,true);
 const f=r.result.project.files,pref=parseScopedMedia(c.prompt,c.language),pages=r.result.plan.pages,report=r.visualIntelligence.scopedMedia;
 assert.deepEqual(Object.fromEntries(report.map(x=>[x.path,x.composition])),c.compositions);
 assert(verifyScopedMedia(f,pref,pages,c.language,report));assert(report.some(x=>x.variant==='compact'));
 for(const m of report){
  assert.equal(m.placement,'editorial');assert(f[m.path].includes('xs-v195-media-'+m.composition));
  assert(f['design.css'].includes(mediaCompositionCss(m.composition)));
  assert(f[m.path].includes(stockImageFigure(stockImagePlan(m.id,c.language,m.variant),{scoped:true})));
  assert(inspectPublicationSource(f,m.path).ok);
  assert(!verifyScopedMedia({...f,[m.path]:f[m.path].replace('xs-v195-media-'+m.composition,'xs-v195-media-invalid')},pref,pages,c.language,report));
  assert(!verifyScopedMedia({...f,'design.css':f['design.css'].replace(mediaCompositionCss(m.composition),'')},pref,pages,c.language,report));
 }
 const old=await gen(c,c.basePrompt+'\nImages: none');assert.equal(old.status,'draft');
 const b=old.result.project.files;assert.deepEqual(websiteFeatures(f),websiteFeatures(b));
 const records=x=>collectionSourceState(x).records.map(({index,...rest})=>rest);assert.deepEqual(records(f),records(b));
 for(const path of Object.keys(b).filter(x=>/\.(?:js|json)$/.test(x)))assert.equal(f[path],b[path],path);
});
test('automatic compact images choose editorial or framed layouts without changing original or excluded pages',async()=>{
 const c=optimizedCases[3],r=await gen(c);assert.equal(r.status,'draft');const f=r.result.project.files,report=r.visualIntelligence.scopedMedia;
 assert(report.some(m=>m.variant==='compact'&&m.placement==='editorial'&&m.composition==='editorial'));
 assert(!f['contact.html'].includes('xs-v195-media-'));
 const base=await gen(fixtures[1]);assert.equal(base.status,'draft');assert(!base.result.project.files['index.html'].includes('xs-v195-media-'));
});
test('no rewrite of existing owner photos or nonrequested pages',async()=>{
 const c=compositionCases[0],r=await gen(c,c.basePrompt+'\nImages: none'),p=r.result.project,pref=parseScopedMedia(c.prompt,c.language),pages=r.result.plan.pages;
 const owner={...p,files:{...p.files,'menu.html':p.files['menu.html'].replace('</main>',stockImageFigure(stockImagePlan('family-dining',c.language))+'</main>')}};
 const before=structuredClone(owner.files);assert.equal(applyScopedMedia(owner,pref,pages,c.language,{seed:'fixed'}).status,'clarification_required');assert.deepEqual(owner.files,before);
});
