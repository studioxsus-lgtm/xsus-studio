import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveImageIntelligence,applyImageIntelligence,stockImageInfo} from '../image-intelligence.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const selected=(prompt,language='en',seed='x')=>resolveImageIntelligence(prompt,{seed,language,originalComposition:true,premiumComposition:true});
test('explicit multilingual subject overrides seeded variation only when appropriate',()=>{
 const cases=[
 ['Restaurant for families.\nImages: pizza','en','family-dining'],
 ['Një restorant familjar.\nImazhet: tavolinë restoranti','sq','neighborhood-bistro'],
 ['Un restaurant pour les familles.\nImages : plat gastronomique','fr','fine-dining'],
 ['Create a website for a museum.\nWEBSITE PAGES:\n1. Home\nImage subject: classical sculpture','en','museum'],
 ['Krijo website për një muze.\nSubjekti i imazhit: galeri arti','sq','museum-gallery'],
 ['Créez un site pour un musée.\nSujet des images : œuvres d’art','fr','museum-gallery'],
 ['Create a website for a hotel.\nUse an illustration of hotel room.','en','hotel-room'],
 ['Krijo website për një furrë buke.\nImazhet: bukë dhe kroasantë','sq','bakery-bread'],
 ['Créez un site pour une boutique en ligne.\nImages : céramiques','fr','shop-homegoods']
 ];
 for(const [prompt,language,id] of cases)for(const seed of ['a','b','c']){
  const r=selected(prompt,language,seed);assert.equal(r.id,id,prompt);assert.equal(r.selection,'explicit-subject');assert.equal(r.sha256,stockImageInfo(id).sha256);
  assert(['preserve-detail','immersive'].includes(r.presentation));assert(r.caption.length>20);
 }
});
test('unsupported, conflicting, opt-out and owner-only briefs never invent media',()=>{
 for(const p of [
 'Create a restaurant website.\nImages: museum gallery',
 'Create a restaurant website.\nImages: pizza\nImages: sandwich',
 'Create a restaurant website.\nImages: pizza\nPhotos: none',
 'Create a restaurant website without photos.\nImages: pizza',
 'Create a restaurant website with our photos.\nImages: pizza',
 'Create a hotel website.\nImages: swimming pool',
 'Create a website for a museum.\nWEBSITE PAGES:\n1. Home\nImages: none',
 'Create a sushi restaurant website.\nImages: pizza',
 'Create a restaurant website.\nUse an illustration of a spaceship.'
 ])assert.equal(selected(p).status,'retain',p);
 // Electronics is now a supported, pinned illustrative subject. Preserve the refusal boundaries.
 assert.equal(selected('Créez un site pour une boutique informatique.','fr').id,'electronics-showroom');
 assert.equal(selected('Créez un site pour une boutique informatique.\nImages : aucune','fr').status,'retain');
 assert.equal(selected('Créez un site pour une boutique informatique.\nImages : sculpture','fr').status,'retain');
 assert.equal(selected('Create a website for a museum.\nWEBSITE PAGES:\n1. Home\nText: Images: none').status,'selected');
 assert.equal(selected('Un restaurant destiné aux parents avec enfants.\nImages : plat gastronomique','fr').id,'fine-dining');
 assert.equal(selected('Create a restaurant and museum website.\nImages: pizza').status,'retain');
});
test('premium output has actual media composition, distinct assets, unchanged business contracts and owner precedence',async()=>{
 const c=visualCases[0],base=c.prompt+'\nDESIGN STYLE: premium and minimalist';
 const input={...c,colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed'};
 const before=await generateFromPrompt({...input,prompt:base+'\nImages: none'},visualTransport);
 const a=await generateFromPrompt({...input,prompt:base+'\nImages: pizza'},visualTransport);
 const b=await generateFromPrompt({...input,prompt:base+'\nImages: bistro table'},visualTransport);
 for(const [r,id,mode] of [[a,'family-dining','preserve-detail'],[b,'neighborhood-bistro','immersive']]){
  assert.equal(r.status,'draft');assert.equal(r.visualIntelligence.imageIntelligence.id,id);assert(r.visualIntelligence.imageIntelligence.applied);
  const f=r.result.project.files;assert(f['design.css'].includes('media presentation: '+mode));assert(f['index.html'].includes(r.visualIntelligence.imageIntelligence.caption));
  assert.deepEqual(websiteFeatures(f),websiteFeatures(before.result.project.files));
  assert.deepEqual(collectionSourceState(f).records.map(({index,...rest})=>rest),collectionSourceState(before.result.project.files).records.map(({index,...rest})=>rest));
  assert(!r.publicationAuthorized);assert(r.result.project.validation.valid);
  assert.equal(applyImageIntelligence(r.result.project,r.visualIntelligence.imageIntelligence).project,r.result.project);
 }
 assert.notEqual(a.visualIntelligence.imageIntelligence.sha256,b.visualIntelligence.imageIntelligence.sha256);
 assert(!before.result.project.files['index.html'].includes('xs-ai-stock'));
 // A pre-existing owner image is never replaced by the stock planner.
 const src=a.result.project.files['index.html'].match(/<img src="([^"]+)"/)[1];
 const original=before.result.project,ownerImage='<figure class="xs-owner-cover"><img src="'+src+'" alt="Owner supplied test image"></figure>';
 const withOwner={...original,files:{...original.files,'index.html':original.files['index.html'].replace('</main>',ownerImage+'</main>')}};
 assert.equal(applyImageIntelligence(withOwner,b.visualIntelligence.imageIntelligence).project,withOwner);
});
