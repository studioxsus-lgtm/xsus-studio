import {test} from 'node:test';import assert from 'node:assert/strict';
import {JSDOM,VirtualConsole} from 'jsdom';
import {generateFromPrompt} from '../../intelligence.mjs';import {createCoreRegeneration} from '../../core-regeneration.mjs';import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {importArchive} from '../../archive-import.mjs';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Kreu',sections:[{kind:'hero',title:'QA'}]},{path:'matjet.html',title:'Matjet',sections:[{kind:'hero',title:'Matjet'}]}]}})};
test('actual generated JS, reviewed private preview, quality gate and preserved backend records agree after atomic edit',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-edit-browser-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA Editor',language:'sq'})({...input,revision:input.expectedRevision})});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const prompt='Krijo website për servis me 2 faqe: Kreu, Matjet. Pa pagesa online.\nMjet interaktiv: Oferta\nFushat: Orët; Tarifa; Materialet\nRezultatet: Totali = Nëntotali plus TVSH; Nëntotali = Orët shumëzuar me Tarifa plus Materialet; TVSH = Nëntotali shumëzuar me 20%\nMjet interaktiv: Sipërfaqja\nFushat: Gjatësia; Gjerësia\nRezultatet: Sipërfaqja = Gjatësia shumëzuar me Gjerësia; Perimetri = (Gjatësia plus Gjerësia)*2\nFaqja e mjetit: matjet.html\nKoleksion të dhënash: Kërkesat\nFushat: Emri = tekst; Email = email\nAksesi: kërkesa publike\nRregullat: unik Email; maksimum 30';
 const {job}=await runtime.generate('owner',{name:'QA Editor',prompt,language:'sq'}),id=job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const collection=(await runtime.getCollections('owner',id)).collections[0];await runtime.mutateCollections('owner',id,{action:'create',collectionId:collection.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:{emri:'Private QA',email:'qa-edit@example.invalid'}}});
 const options={operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 function dom(html,beforeParse){const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));const d=new JSDOM(html,{url:'https://example.invalid/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse});t.after(()=>d.window.close());return {d,errors}}
 function prove({d,errors},values,expected){const box=d.window.document.querySelector('[data-xs-program]'),inputs=[...box.querySelectorAll('input[data-xs-program-input]')],outputs=[...box.querySelectorAll('output[data-xs-program-output]')];values.forEach((v,i)=>{inputs[i].value=String(v);inputs[i].dispatchEvent(new d.window.Event('input',{bubbles:true}))});assert.deepEqual(outputs.map(x=>x.textContent),expected);assert.deepEqual(errors,[])}
 const original=await runtime.previewPublication('owner',id,{...options,sourceRevision:1,path:'index.html'});prove(dom(original.html),[3,20,10],['84','70','14']);
 const command='Ndrysho programin "Oferta" në faqen "Kreu": Ndrysho formulën e "TVSH" në "Nëntotali shumëzuar me 10%"; Shto rezultatin "Zbritja" me formulën "Nëntotali shumëzuar me 5%"; Ndrysho formulën e "Totali" në "Nëntotali plus TVSH minus Zbritja"; Paraqitja me një kolonë.';
 const proposal=await runtime.proposeVersion('owner',id,{prompt:command,language:'sq',expectedRevision:1,files,executionAllowed:false});
 assert.equal(proposal.files['matjet.html'],files['matjet.html']);assert(proposal.qualityVerification.staticPassed);
 assert.equal((await runtime.getVersion('owner',id,1)).files['xs-program.js'],files['xs-program.js']);
 const exported=proposal.files['index.html'].replace('<script src="xs-program.js" defer></script>',()=>'<script>'+proposal.files['xs-program.js']+'</script>');prove(dom(exported),[3,20,10],['73.5','70','7','3.5']);
 const candidate=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:1,paths:proposal.qualityVerification.pages,files:proposal.files});
 assert(candidate.qualityReceipt);for(const page of candidate.pages){
  let resolve;const receipt=new Promise(r=>resolve=r);const rendered=dom(page.html,w=>{w.postMessage=data=>{if(data?.type==='xsus-behavior-v1'||data?.type==='xsus-behavior-v3')resolve(data)}});let timer;
  const report=await Promise.race([receipt,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Missing QA receipt')),3000)})]).finally(()=>clearTimeout(timer));assert.equal(report.failed,0,JSON.stringify(report));assert.equal(report.passed,page.path==='index.html'?12:8);
  assert.doesNotMatch(page.html,/qa-edit@example.invalid|Private QA/);
  if(page.path==='index.html'){assert(rendered.d.window.document.querySelector('.xs-program-stack'));prove(rendered,[3,20,10],['73.5','70','7','3.5'])}
  else prove(rendered,[4,5],['20','18']);
 }
 await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId,candidate.qualityReceipt);
 const saved=await runtime.previewPublication('owner',id,{...options,sourceRevision:2,path:'index.html'});prove(dom(saved.html),[4,25,5],['110.25','105','10.5','5.25']);
 const persisted=await runtime.getCollections('owner',id);assert.equal(persisted.collections[0].records[0].values.email,'qa-edit@example.invalid');assert.equal(persisted.revision,1);assert.equal(persisted.sourceRevision,2);
});
