import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {recognizeCreativeBusiness,composeCreativeFlexible} from '../creative-content.mjs';
import {parseFlexibleBrief,compileFlexibleBrief} from '../flexible-brief.mjs';
import {resolveImageIntelligence,stockImagePlan} from '../image-intelligence.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {travelCases,travelTransport} from './fixtures/travel-agency-fixtures.mjs';
const seeds={imageSeed:'live',colorSeed:'live',typographySeed:'live',brandSeed:'live',componentSeed:'live',animationSeed:'live',depthSeed:'live'};
for(const c of travelCases)test('travel first generation '+c.language,async()=>{
 const input={name:'BLUE HORIZON TRAVEL',language:c.language,prompt:c.prompt,...seeds};assert.equal(recognizeCreativeBusiness(c.prompt)?.id,'travel');
 const r=await generateFromPrompt(input,travelTransport(c));assert.equal(r.status,'draft',JSON.stringify(r.questions));const {files}=r.result.project;
 assert.equal(r.visualIntelligence.appliedDirection,'travel-agency');assert.equal(r.visualIntelligence.imageIntelligence.id,'travel-coast');assert(r.visualIntelligence.imageIntelligence.applied);assert(!r.visualIntelligence.depthIntelligence.applied);
 assert(files['index.html'].includes(c.hero));assert(files['index.html'].includes(c.cta));assert(files['index.html'].includes('href="'+c.paths[2]+'"'));assert(files['index.html'].includes('href="'+c.paths[4]+'"'));
 assert(files[c.paths[2]].includes(stockImagePlan('travel-mountains',c.language,'compact').alt));assert(files[c.paths[3]].includes(c.offer));assert(files[c.paths[4]].includes(c.booking));
 assert.deepEqual(websiteFeatures(files),{contact:true,booking:true,catalog:false});assert(auditGeneratedWebsite(files).valid);assert(!r.publicationAuthorized);
 assert(!files[c.paths[3]].includes('€'));for(const path of c.paths)assert(inspectPublicationSource(files,path).ok,path);
 const no=await generateFromPrompt({...input,prompt:c.prompt+'\nImages: none'},travelTransport(c));assert.equal(no.status,'draft',JSON.stringify(no.questions));assert(!Object.entries(no.result.project.files).filter(([p])=>p.endsWith('.html')).some(([,v])=>v.includes('xs-ai-stock')));assert.deepEqual(websiteFeatures(no.result.project.files),websiteFeatures(files));
});
test('negative and competing sectors refuse travel illustration; explicit subject remains compatible',()=>{
 const opts={seed:'seed',language:'en'};
 for(const p of ['Create a website for a travel agency and restaurant','Create a website for a travel agency or car repair','Create a website, not a travel agency','Create a website with title "travel agency"','Create a website for a travel agency with our actual photos','Create a website for a travel agency\nImages: none','Create a website for a travel agency.\nPages: Home, Destinations.\nNo photos.'])assert.equal(resolveImageIntelligence(p,opts).status,'retain',p);
 assert.equal(resolveImageIntelligence('Create a website for a travel agency\nImages: mountains',opts).id,'travel-mountains');
 assert.equal(resolveImageIntelligence('Create a website for a travel agency\nImages: pizza',opts).status,'retain');
});
test('explicit structure, copy and omitted actions are preserved',()=>{
 const p='Create a website for a travel agency. Pages: Home, Destinations and Contact. No buttons.';
 const model=compileFlexibleBrief(parseFlexibleBrief(p,'en'),'Agency',[]);
 model.pages[0].sections[0].heading='My unique headline';model.pages[0].sections[0].body=['My own travel copy'];
 const next=composeCreativeFlexible(model,{prompt:p,language:'en',implicitHeadings:true});
 assert.equal(next.pages[0].sections.length,1);assert.deepEqual(next.pages[0].sections[0],model.pages[0].sections[0]);assert.equal(next.pages[1].sections[0].actions.length,0);
});
