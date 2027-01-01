import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCreativeConcept} from '../creative-concept.mjs';
import {resolveCreativeDirection} from '../creative-direction.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {actualVisualIdentity} from '../design-diversity.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {runCollectionQA} from '../collection-qa.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const axes=c=>[c.hero,c.type,c.cards,c.nav];
test('V19 signature supports fourteen coherent briefs, independently composed axes, deterministic order',()=>{
 const all=[];
 for(const spatial of ['cinematic','editorial']){
  for(const finish of ['minimal','elegant'])for(const character of ['warm','bold','technical']){
   const words=[spatial,finish,character],a=resolveCreativeConcept(words.join(', '));
   assert(a?.id.startsWith('signature-'),words.join('/'));
   assert.deepEqual(a,resolveCreativeConcept(words.reverse().join(' and ')));
   all.push(a);
  }
  const restrained=resolveCreativeConcept(spatial+', minimal and elegant');assert(restrained);all.push(restrained);
 }
 assert.equal(new Set(all.map(c=>c.id)).size,14);
 assert.equal(new Set(all.map(c=>JSON.stringify(axes(c)))).size,14);
});
test('original cultural-center brief and multilanguage Oxford lists retain semantic equivalence',()=>{
 const a=resolveCreativeConcept('Premium, minimalist, cinematic and elegant');
 for(const s of ['elegant, minimalist, and cinematic','minimaliste, cinématique et élégant','minimaliste, kinematografike dhe elegante'])assert.deepEqual(resolveCreativeConcept(s),a,s);
 assert.equal(a.hero,'premium-cinema');assert.equal(a.cards,'premium-plates');assert.equal(a.nav,'premium-pill');
});
test('unsupported choices, malicious text and conflicts do not invent a signature',()=>{
 for(const s of ['cinematic, editorial, elegant','cinematic, warm, bold','premium and minimal and warm','cinematic or elegant and minimal','cinematic, not minimal and elegant','cinematic,, minimal and elegant','cinematic and minimal and minimal','cinematic and minimal and <script>','cinematic and minimal and elegant and bold'])assert.equal(resolveCreativeConcept(s),null,s);
 const base='Create a restaurant website.\nDESIGN STYLE: cinematic, minimal and elegant\n';
 for(const extra of ['HERO LAYOUT: compact','TYPOGRAPHY: monospace','No decorative graphics.','Use two columns.'])assert(!resolveCreativeDirection(base+extra)?.concept,extra);
 assert.equal(resolveCreativeDirection(base+'COLORS: #0B0B0F #FFFFFF #D4AF37').palette,null);
});
test('natural language honors cinematic-first declarations without interpreting quoted content as a directive',()=>{
 for(const req of ['Create a website for a restaurant. I want it to look cinematic, minimalist and elegant.','Krijo faqe për restorant. Dua që faqja të duket kinematografike, minimaliste dhe elegante.','Créez un site pour un restaurant. Je veux que le site soit cinématique, minimaliste et élégant.'])assert.equal(resolveCreativeDirection(req)?.concept,'signature-cinematic-elegant-minimal',req);
 assert(!resolveCreativeDirection('A restaurant website.\nWEBSITE SECTIONS:\n1. Hero\n- Text: cinematic and minimalist and elegant')?.concept);
});
const styles=[['premium, minimalist, cinematic and elegant','editorial, minimal and technical'],['kinematografike, minimaliste dhe elegante','revistore, elegante dhe mikpritëse'],['cinématique, minimaliste et élégant','éditorial, minimaliste et technique']];
for(const [i,[first,second]] of styles.entries())test('signature source and functional invariance '+visualCases[i].language,async()=>{
 const c=visualCases[i],files=[],identities=[];
 for(const style of [first,second]){
  const r=await generateFromPrompt({...c,prompt:c.prompt+'\nDESIGN STYLE: '+style,colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed',selectVisualVariant:()=>{throw Error('Explicit style must not be randomized')}},visualTransport);
  assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(r.visualIntelligence.creativeConcept?.applied,JSON.stringify(r.visualIntelligence.creativeConcept));
  const f=r.result.project.files;assert(r.result.project.validation.valid);assert(!r.publicationAuthorized);
  const a=actualVisualIdentity(f).axes;assert.deepEqual(a.slice(0,4),axes(resolveCreativeConcept(style)));
  assert.equal(collectionSourceState(f).records.length,1);
  const qa=await runCollectionQA({files:f,projectId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sourceRevision:1,createRuntime:createPersistentRuntime});assert.equal(qa.status,'passed',JSON.stringify(qa.tests.filter(t=>t.status==='failed'||t.status==='inconclusive')));
  files.push(f);identities.push(a);
 }
 assert.notDeepEqual(identities[0],identities[1]);assert.notEqual(files[0]['design.css'],files[1]['design.css']);
 const records=f=>collectionSourceState(f).records.map(({index,...record})=>record);assert.deepEqual(records(files[0]),records(files[1]));
 for(const p of Object.keys(files[0]).filter(p=>p.endsWith('.js')||p.endsWith('.json')))assert.equal(files[0][p],files[1][p],p);
});
