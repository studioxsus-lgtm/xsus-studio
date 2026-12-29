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
const pairs=[
 ['premium and minimal','quiet-luxury'],['editorial with warm','human-editorial'],
 ['technical and bold','precision-energy'],['editorial and elegant','refined-editorial'],
 ['minimal and technical','clear-precision'],['elegant and welcoming','intimate-elegance'],
 ['cinematic and elegant','cinematic-refinement'],['cinematic and bold','cinematic-momentum'],
 ['editorial and minimalist','clean-editorial'],['bold and friendly','welcoming-energy']
];
test('ten explicit concepts produce ten different real composition axes, in either word order',()=>{
 const found=new Set();
 for(const [style,id] of pairs){
  const c=resolveCreativeConcept(style);assert.equal(c?.id,id,style);assert.equal(resolveCreativeConcept(style.split(/ and | with /).reverse().join(' and ')).id,id);
  const a=resolveCreativeDirection('Create a website for a family restaurant.\nDESIGN STYLE: '+style,{},{diversityEligibility:true});
  assert.equal(a.concept,id);assert(!a.diversityEligible);found.add(JSON.stringify([a.hero,a.type,a.cards,a.nav]));
 }
 assert.equal(found.size,10);
});
test('reject unknown or conflicting style phrases and preserve user-specified geometry, typography, and nonvisual instructions',()=>{
 for(const s of ['premium or minimal','not elegant and minimal','premium and minimal and warm','"elegant and minimal"','elegant and <script>','warm and technical','premium and luxury',''])assert.equal(resolveCreativeConcept(s),null,s);
 const base='Create a website for a family restaurant.\nDESIGN STYLE: elegant and minimal\n';
 for(const extra of ['HERO LAYOUT: compact','TYPOGRAPHY: monospace','No decorative graphics.','Use two columns.'])assert(!resolveCreativeDirection(base+extra)?.concept,extra);
 assert.equal(resolveCreativeDirection(base+'COLORS: #102018 #FFFFFF #D7B97C').palette,null);
 assert(!resolveCreativeDirection('Create a website for a family restaurant.\nWEBSITE SECTIONS:\n1. Hero\n- Text: elegant and minimal')?.concept);
});
test('natural multilingual instructions and normal punctuation use the same concept',()=>{
 for(const request of [
  'Create a website for a family restaurant. I want it to look premium and minimalist.',
  'Krijo faqe për restorant familjar. Dua që faqja të duket elegante dhe minimaliste.',
  'Créez un site pour un restaurant familial. Je veux que le site soit élégant et minimaliste.'
 ])assert.equal(resolveCreativeDirection(request)?.concept,'quiet-luxury',request);
 assert.equal(resolveCreativeDirection('Create a website for a family restaurant.\nDESIGN STYLE: warm and editorial.')?.concept,'human-editorial');
});
const variants=[
 [0,'DESIGN STYLE: premium and minimalist','STYLE: warm and editorial'],
 [1,'STILI: elegant dhe minimalist','STILI: mikpritës dhe revistore'],
 [2,'STYLE: élégant et minimaliste','STYLE: chaleureux et éditorial']
];
for(const [i,first,second] of variants)test('compiled same business, different coherent layouts and unchanged backend '+visualCases[i].language,async()=>{
 const c=visualCases[i],files=[],identities=[];
 for(const suffix of [first,second]){
  const r=await generateFromPrompt({...c,prompt:c.prompt+'\n'+suffix,selectVisualVariant:()=>{throw Error('Explicit style must not be randomized')}},visualTransport);
  assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(r.visualIntelligence.creativeConcept?.applied,JSON.stringify(r.visualIntelligence));
  const f=r.result.project.files;assert(r.result.project.validation.valid);assert(!r.publicationAuthorized);
  assert.equal(Object.keys(f).filter(x=>x.endsWith('.html')).length,3);assert.equal(collectionSourceState(f).records.length,1);
  const qa=await runCollectionQA({files:f,projectId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sourceRevision:1,createRuntime:createPersistentRuntime});assert.equal(qa.status,'passed',JSON.stringify(qa.tests.filter(t=>t.status==='failed'||t.status==='inconclusive')));
  identities.push(actualVisualIdentity(f).axes);files.push(f);
 }
 assert.notDeepEqual(identities[0],identities[1]);assert.notEqual(files[0]['design.css'],files[1]['design.css']);
 // Source class names may have different lengths and shift the byte offset.
 // Keep exact stored-schema, path, ID and entire functional block equality.
 const records=f=>collectionSourceState(f).records.map(({index,...record})=>record);
 assert.deepEqual(records(files[0]),records(files[1]));
 for(const p of Object.keys(files[0]).filter(p=>p.endsWith('.js')||p.endsWith('.json')))assert.equal(files[0][p],files[1][p],p);
});
