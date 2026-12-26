import {test} from 'node:test';import assert from 'node:assert/strict';import {generateFromPrompt} from '../intelligence.mjs';import {prepareProgramEdit} from '../program-edits.mjs';import {programState,programCss,programLayoutCss,recompileProgramSource} from '../program-source.mjs';import {collectionSourceState} from '../collection-source.mjs';import {repairWebsite,diagnoseWebsite,prepareRepairProposal} from '../automatic-repair.mjs';import {inspectPublicationSource} from '../publication.mjs';import {compareFunctionalImpact} from '../functional-impact.mjs';
const a={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Kreu',sections:[{kind:'hero',title:'QA'}]},{path:'matjet.html',title:'Matjet',sections:[{kind:'hero',title:'Matjet'}]}]}})};
const prompt='Krijo website për servis me 2 faqe: Kreu, Matjet. Pa pagesa online.\nMjet interaktiv: Oferta\nFushat: Orët; Tarifa\nRezultatet: Baza = Orët shumëzuar me Tarifa; Totali = Baza plus 10\nMjet interaktiv: Sipërfaqja\nFushat: Gjatësia; Gjerësia\nRezultatet: Sipërfaqja = Gjatësia shumëzuar me Gjerësia; Perimetri = (Gjatësia plus Gjerësia)*2\nFaqja e mjetit: matjet.html\nKoleksion të dhënash: Kërkesat\nFushat: Emri = tekst; Email = email\nAksesi: privat\nRregullat: unik Email; maksimum 30';
async function fixture(){const r=await generateFromPrompt({name:'QA Repair',prompt,language:'sq'},a);assert.equal(r.status,'draft',JSON.stringify(r.questions));return prepareProgramEdit(r.result.project.files,'Ndrysho programin "Oferta": Paraqitja me një kolonë.','sq').files}
const script='<script src="xs-program.js" defer></script>',style='<link rel="stylesheet" href="design.css">';
function damaged(good){return {...good,'index.html':good['index.html'].replace(/ data-xs-program="[^"]*"/,'').replace(/data-xs-collection="[^"]*"/,'data-xs-collection="broken"').replace(script,'').replace(style,''),'matjet.html':good['matjet.html'].replace(script,script+script),'xs-program.js':'/* QA corrupted program */','design.css':good['design.css'].replace(programLayoutCss,'')}}
test('restore six independently corrupted generated resources from exact prior evidence; preserve byte-equivalent source and schema',async()=>{
 const good=await fixture(),bad=damaged(good);assert(!diagnoseWebsite(bad).valid);assert.equal(inspectPublicationSource(bad,'index.html').ok,false);
 const r=repairWebsite(bad,{language:'sq',history:{revision:1,files:good}});assert.equal(r.status,'ready',JSON.stringify(r.after));assert(r.generatedRecovery);assert.equal(r.historyRevision,1);assert.equal(r.after.findings.length,0);
 assert.deepEqual(new Set(r.changes.map(x=>x.code)),new Set(['repair-program-definition','repair-collection-definition','repair-program-runtime','repair-program-reference','repair-program-style-reference','repair-program-style']));
 assert.deepEqual(r.files,good);
 const p=prepareRepairProposal(bad,'sq',null,{revision:1,files:good});assert.equal(p.operations[0].kind,'repair-generated-code');assert.equal(p.repairReport.generatedRecovery,true);assert.equal(p.repairReport.historyRevision,1);
 assert.equal(compareFunctionalImpact(bad,p.files).newIssueCount,0);
});
test('reconstruct missing generated JS and complete absent styles without prior history; preserve custom CSS',async()=>{
 const good=await fixture(),bad={...good,'design.css':good['design.css'].replace(programCss,'').replace(programLayoutCss,'')+'\n/* user CSS */\nbody{line-height:1.55}'};
 delete bad['xs-program.js'];bad['index.html']=bad['index.html'].replace(script,'');
 const p=prepareRepairProposal(bad,'en');assert.equal(p.repairReport.historyRevision,undefined);assert.equal(p.files['xs-program.js'],good['xs-program.js']);assert(p.files['design.css'].includes('/* user CSS */'));assert(p.files['design.css'].includes(programCss));assert(p.files['design.css'].includes(programLayoutCss));assert.equal(programState(p.files,'index.html').ok,true);assert.deepEqual(p.files['matjet.html'],good['matjet.html']);
});
test('new valid program declaration is preserved and stale known old artifact recompiled; arbitrary modified JS without evidence refused',async()=>{
 const good=await fixture(),graph=structuredClone(programState(good,'index.html').records[0].graph);graph.outputs.find(o=>o.key==='totali').program=['$baza',15,'+'];
 const newer=recompileProgramSource(good,[{id:'xs-program-1',graph}]),bad={...newer,'xs-program.js':good['xs-program.js']};const p=prepareRepairProposal(bad,'en',null,{revision:1,files:good});assert.equal(p.files['index.html'],newer['index.html']);assert.equal(p.files['xs-program.js'],newer['xs-program.js']);
 const unsafe={...good,'xs-program.js':'fetch("https://example.invalid")'};assert.equal(repairWebsite(unsafe).status,'unresolved');assert.deepEqual(repairWebsite(unsafe).files,unsafe);
 const changedBoth={...newer,'xs-program.js':'fetch("https://example.invalid")'};assert.equal(repairWebsite(changedBoth,{history:{revision:1,files:good}}).status,'unresolved');
});
test('invalid metadata without exact historical match remains unresolved, never invent a formula/schema',async()=>{
 const good=await fixture();for(const html of [
 good['index.html'].replace(/data-xs-program="[^"]*"/,'data-xs-program="bad"').replace('Orët<input','Changed input<input'),
 good['index.html'].replace(/ data-xs-collection="[^"]*"/,'').replace('Kërkesat</h2>','Changed collection</h2>'),
 good['index.html'].replace(script,'<script src="xs-program.js" defer>console.log(1)</script>'),
 ]){const bad={...good,'index.html':html},r=repairWebsite(bad,{history:{revision:1,files:good}});assert.equal(r.status,'unresolved');assert.deepEqual(r.files,bad)}
 const noPrior={...good,'index.html':good['index.html'].replace(/ data-xs-collection="[^"]*"/,'')};assert.equal(collectionSourceState(noPrior).ok,false);assert.equal(inspectPublicationSource(noPrior,'index.html').ok,false);assert.equal(repairWebsite(noPrior).status,'unresolved');
});
test('a valid newer collection schema with stale identity is not silently reverted',async()=>{
 const good=await fixture(),bad={...good,'index.html':good['index.html'].replace('&quot;limit&quot;:30','&quot;limit&quot;:31')};assert.equal(collectionSourceState(bad).ok,false);
 const r=repairWebsite(bad,{history:{revision:1,files:good}});assert.equal(r.status,'unresolved');assert.deepEqual(r.files,bad);
});
test('restore only damaged collection identity from exact historical declaration; refuse changed fields or missing evidence',async()=>{
 const good=await fixture(),record=collectionSourceState(good).records[0],id='xs-collection-'+record.id;
 for(const replacement of ['id="xs-collection-000000000000000000000000"','']){
  const bad={...good,[record.path]:good[record.path].replace(' id="'+id+'"',replacement?' '+replacement:'')};
  assert.equal(collectionSourceState(bad).ok,false);
  const fixed=repairWebsite(bad,{history:{revision:1,files:good}});
  assert.equal(fixed.status,'ready');assert.deepEqual(fixed.files,good);
  assert(fixed.changes.some(f=>f.code==='repair-collection-identity'&&f.componentId===id));
  assert.equal(repairWebsite(bad).status,'unresolved');
  const changed={...bad,[record.path]:bad[record.path].replace('&quot;limit&quot;:30','&quot;limit&quot;:31')};
  assert.equal(repairWebsite(changed,{history:{revision:1,files:good}}).status,'unresolved')
 }
});
