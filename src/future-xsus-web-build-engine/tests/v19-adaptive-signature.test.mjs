import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {actualVisualIdentity} from '../design-diversity.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {runCollectionQA} from '../collection-qa.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {signatureGeometry,signatureLayoutCss,applySignatureLayout,verifySignatureLayout,clearSignatureLayout} from '../signature-layout.mjs';
import {applyAssistantEdit} from '../assistant-edits.mjs';
import {cases,transportFor} from './fixtures/v19-adaptive-signature-fixtures.mjs';
const mode='premium-precision-grid',s=(copy,attr='')=>'<section aria-labelledby="section-0" data-section-kind="hero"'+(attr?' '+attr:'')+'><div class="xs-hero-copy">'+copy+'</div><div class="xs-hero-art" aria-hidden="true"><span></span></div></section>';
const h='<h2 id="section-0">Our introduction</h2>',paragraph='<p>'+Array(65).fill('word').join(' ')+'</p>';
test('adaptive geometry is derived from actual content, not project name or randomness',()=>{
 assert.deepEqual(signatureGeometry({words:0,heading:15,paragraphs:0},mode,true),['xs-v192-compact','xs-v192-span-5','xs-v192-art-right']);
 assert.equal(signatureGeometry({words:24,heading:15,paragraphs:1},mode,true),null);
 for(const [w,n] of [[60,7],[125,8],[190,9],[900,9]])assert(signatureGeometry({words:w,heading:15,paragraphs:1},mode,true).includes('xs-v192-span-'+n));
 assert(signatureGeometry({words:0,heading:100,paragraphs:0},mode,true).includes('xs-v192-reading'));
 assert.deepEqual(signatureGeometry({words:100,heading:15,paragraphs:1},mode,false),['xs-v192-intro']);
 assert(signatureGeometry({words:100,heading:15,paragraphs:1},'premium-editorial-spread',true).includes('xs-v192-art-left'));
 assert(signatureGeometry({words:100,heading:15,paragraphs:1},'premium-cinema',true).includes('xs-v192-art-wide'));
});
test('all sections reconciled, forged marks rejected, manual and protected controls untouched',()=>{
 const original='<main>'+s(h)+s(h+paragraph,'class="xs-flex-stack"')+s(h+paragraph)+s(h+'<form><input></form>')+'<section data-section-kind="hero">'+h+paragraph+'</section></main>';
 const base={'index.html':original,'design.css':'body{color:black}','xs-program.js':'keep'};
 const a=applySignatureLayout(base,mode);
 assert.deepEqual(a.groups.map(g=>g.index),[0,2,4]);assert(verifySignatureLayout(a.files,mode,a.groups));assert(verifySignatureLayout({...a.files,'design.css':a.files['design.css']+'/* subsequent independent verified layer */'},mode,a.groups));
 assert.equal(clearSignatureLayout(a.files['index.html']),original);assert.equal(a.files['xs-program.js'],base['xs-program.js']);
 assert(!verifySignatureLayout({...a.files,'index.html':a.files['index.html'].replace('xs-v192-span-5','xs-v192-span-8')},mode,a.groups));
 assert(!verifySignatureLayout({...a.files,'design.css':a.files['design.css'].replace(signatureLayoutCss,'')},mode,a.groups));
});
for(const c of cases)test('complete generation with short, medium and rich content preserves approved program and collection '+c.language,async()=>{
 const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
 const results=[];
 for(const load of [0,1,3]){
  const r=await generateFromPrompt({...c,...seed},transportFor(c.language,load));assert.equal(r.status,'draft',JSON.stringify(r.questions));
  const f=r.result.project.files;
  const signature=r.visualIntelligence.signatureComposition;
  if(load===0||load===3){assert(signature);assert(verifySignatureLayout(f,signature.mode,signature.groups));assert(signature.groups.some(x=>x.classes.includes(load===0?'xs-v192-compact':'xs-v192-reading')))}else assert(!signature);
  assert(r.result.project.validation.valid);assert(!r.publicationAuthorized);
  assert.equal(collectionSourceState(f).records.length,1);results.push(f);
 }
 const records=f=>collectionSourceState(f).records.map(({index,...r})=>r);
 assert.deepEqual(records(results[0]),records(results[2]));assert.deepEqual(actualVisualIdentity(results[0]).axes,actualVisualIdentity(results[2]).axes);
 for(const p of Object.keys(results[0]).filter(p=>p.endsWith('.js')||p.endsWith('.json')))assert.equal(results[0][p],results[2][p],p);
 const qa=await runCollectionQA({files:results[2],projectId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sourceRevision:1,createRuntime:createPersistentRuntime});assert.equal(qa.status,'passed',JSON.stringify(qa.tests.filter(t=>t.status==='failed'||t.status==='inconclusive')));
 const manual={...results[2]};applyAssistantEdit(manual,{kind:'style',style:'composition-minimal'});assert(!manual['index.html'].includes('xs-v192-reading'));assert.deepEqual(records(manual),records(results[2]));
});
