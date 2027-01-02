import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {stockImageIds,stockImagePlan,stockImageInfo,stockImageFigure} from '../image-intelligence.mjs';
import {coverImageDimensions} from '../embedded-image.mjs';
import {scopedMediaCandidates,verifyScopedMedia,parseScopedMedia} from '../scoped-media.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {fixtures} from './fixtures/v19-scoped-media-fixtures.mjs';
import {optimizedCases} from './fixtures/v19-optimized-media-fixtures.mjs';
const seeds={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const gen=(c,prompt=c.prompt)=>generateFromPrompt({...c,...seeds,prompt},c.transport);
test('all stock derivatives are real bounded JPEGs, pinned and localized; originals unchanged',()=>{
 for(const id of stockImageIds)for(const language of ['en','sq','fr']){
  const original=stockImagePlan(id,language),compact=stockImagePlan(id,language,'compact'),figure=stockImageFigure(compact,{scoped:true}),src=/src="([^"]+)"/.exec(figure)[1];
  assert.deepEqual(coverImageDimensions(src),{width:384,height:256});
  assert.equal(createHash('sha256').update(Buffer.from(src.split(',')[1],'base64')).digest('hex'),compact.sha256);
  assert(compact.bytes<=18000&&compact.bytes<original.bytes*.5);assert.equal(compact.alt,original.alt);assert.equal(compact.caption,original.caption);
  assert.equal(stockImageInfo(id).width,720);assert.equal(stockImageInfo(id).height,480);
  assert.equal(stockImageFigure({...compact,sha256:original.sha256},{scoped:true}),null);
  assert.equal(stockImagePlan(id,language,'external'),null);
 }
});
for(const c of optimizedCases)test('high-pressure scoped media preserves the requested signature and functionality: '+c.name,async()=>{
 const r=await gen(c);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(r.visualIntelligence.creativeConcept.applied,true);assert(!r.publicationAuthorized);
 const f=r.result.project.files,pref=parseScopedMedia(c.prompt,c.language),pages=r.result.plan.pages,report=r.visualIntelligence.scopedMedia;
 assert.deepEqual(Object.fromEntries(report.map(x=>[x.path,x.id])),c.expected);assert(report.some(x=>x.variant==='compact'));assert(verifyScopedMedia(f,pref,pages,c.language,report));
 assert(Buffer.byteLength(JSON.stringify({files:f,expectedRevision:0}))<=248000);
 for(const m of report){assert(inspectPublicationSource(f,m.path).ok);if(!m.id)continue;const plan=stockImagePlan(m.id,c.language,m.variant);assert(f[m.path].includes(stockImageFigure(plan,{scoped:true})));assert.equal(m.sha256,plan.sha256);}
 const compact=report.find(x=>x.variant==='compact');
 assert(!verifyScopedMedia(f,pref,pages,c.language,report.map(x=>x===compact?{...x,variant:'original'}:x)));
 assert(!verifyScopedMedia(f,pref,pages,c.language,report.map(x=>x===compact?{...x,sha256:stockImageInfo(x.id).sha256}:x)));
 assert(!verifyScopedMedia({...f,[compact.path]:f[compact.path].replace(stockImageFigure(stockImagePlan(compact.id,c.language,'compact'),{scoped:true}),stockImageFigure(stockImagePlan(compact.id,c.language),{scoped:true}))},pref,pages,c.language,report));
 if(c.basePrompt){
  assert.equal(report.find(x=>x.path==='index.html').variant,undefined,'Home keeps original if a successful candidate can do so');
  const baseline=await gen(c,c.basePrompt+'\nImages: none');assert.equal(baseline.status,'draft');const b=baseline.result.project.files;
  assert.deepEqual(websiteFeatures(f),websiteFeatures(b));
  const records=x=>collectionSourceState(x).records.map(({index,...rest})=>rest);assert.deepEqual(records(f),records(b));
  for(const path of Object.keys(b).filter(x=>/\.(?:js|json)$/.test(x)))assert.equal(f[path],b[path],path);
 }
});
test('unconstrained original imagery remains intact; candidates are independent and reject owner photos',async()=>{
 const c=fixtures[1],r=await gen(c);const m=r.visualIntelligence.scopedMedia.find(x=>x.id);
 assert.equal(m.variant,undefined);assert.equal(m.sha256,stockImageInfo(m.id).sha256);
 const c2=fixtures[0],base=await gen(c2,c2.basePrompt+'\nImages: none'),p=base.result.project,pref=parseScopedMedia(c2.prompt,c2.language),pages=base.result.plan.pages;
 const snapshot=structuredClone(p.files),owner={...p,files:{...p.files,'menu.html':p.files['menu.html'].replace('</main>',stockImageFigure(stockImagePlan('family-dining',c2.language))+'</main>')}};
 const candidates=[...scopedMediaCandidates(p,pref,pages,c2.language,{seed:'fixed'})];assert(candidates.length>1);assert.deepEqual(p.files,snapshot);assert.equal([...scopedMediaCandidates(owner,pref,pages,c2.language,{seed:'fixed'})].length,0);
});
