import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {calculationAnalysis} from '../calculation-edits.mjs';
import {filterSourceState,filterScript} from '../filter-synthesis.mjs';
import {calculationScript} from '../source-synthesis.mjs';

// Real local HTTP, persistence, generation, proposal, and publication pipeline.
// Upstream semantic transport and identity are intentionally isolated fixtures;
// this is not evidence that the remote cores or production login were exercised.
const transport={
 interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),
 plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})
};
const scenarios=[
 {language:'sq',name:'QA Muzeu',pages:['index.html','exhibitions.html','contact.html'],component:'exhibitions.html',title:'Mirë se vini',
  prompt:`Krijo website për muze me tri faqe: Kreu, Ekspozitat, Kontakt. Përdor dizajn editorial elegant me ngjyrat #0B0B0F, #FFFFFF, #D4AF37. Pa pagesa online.
Lista me filtra: Ekspozitat
Artikull: Piktura | Arti | Koleksioni i pikturave
Artikull: Monedha | Historia | Koleksioni i monedhave
Artikull: Skulptura | Arti | Koleksioni i gurit
Faqja e listës: exhibitions.html`,
  edit:'Bëje faqen e dytë më elegante. Ndrysho titullin kryesor e faqes Kreu në "Mirë se vini". Mos ndrysho asnjë nga faqet e tjera.',
  restore:'Rikthe titullin kryesor të faqes Kreu nga versioni 1',cases:7},
 {language:'en',name:'QA Repair',pages:['index.html','services.html','contact.html'],component:'services.html',title:'Workshop services',
  prompt:`Create a professional repair workshop website with three pages: Home, Services, Contact. No online payments.
Calculator: Repair estimate
Fields: hours=Hours; rate=Rate; parts=Parts
Formula: hours * rate + parts
Result: Estimate
Calculator page: services.html
Filter list: Services directory
Entry: Inspection | Diagnostics | Check the equipment.
Entry: Cable repair | Repairs | Replace damaged cable.
Entry: Maintenance | Diagnostics | Scheduled maintenance review.
Filter list page: services.html`,
  edit:'Make the second page more elegant. Change the heading on page Home to "Workshop services". Change the formula of calculator "Repair estimate" to "hours * rate + parts + 5". Do not change anything else.',
  restore:'Restore the heading on page Home from version 1',cases:11},
 {language:'fr',name:'QA Atelier',pages:['index.html','portfolio.html','galerie.html','contact.html'],component:'portfolio.html',title:'Atelier créatif',
  prompt:`Créez un site professionnel pour un atelier de photographie avec quatre pages: Accueil, Portfolio, Galerie, Contact. Style minimaliste et éditorial. Sans paiements en ligne.
Liste filtrable: Portfolio
Entrée: Portrait | Studio | Portrait artistique
Entrée: Paysage | Nature | Photographie de paysage
Entrée: Architecture | Studio | Étude des lignes
Page de la liste: portfolio.html`,
  edit:'Rendez la deuxième page plus élégante. Modifiez le titre principal de la page Accueil en "Atelier créatif". Ne modifiez pas les autres pages.',
  restore:'Restaurez le titre principal de la page Accueil depuis la version 1',cases:7}
];
for(const s of scenarios)test('integrated multilingual generation, editing, historical recovery, release and privacy: '+s.language,{timeout:30000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-edit-v2-acceptance-'));
 const options={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})};
 const runtime=await createPersistentRuntime(options),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:s.name,language:s.language,prompt:s.prompt}),id=created.job.id;
 const files=importArchive((await runtime.download('owner',id)).archive).files;
 assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),s.pages.toSorted());
 await runtime.saveVersion('owner',id,files,0);
 const base='http://127.0.0.1:'+server.address().port,path='/projects/'+id;
 const call=(suffix,body,token='owner')=>fetch(base+suffix,{method:body?'POST':'GET',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+token,Connection:'close',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const json=async(suffix,body,status=200,token='owner')=>{const r=await call(suffix,body,token);assert.equal(r.status,status,await r.clone().text());return r.json()};
 const input={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 assert.equal((await call(path+'/publication/preview',{...input,paths:s.pages},'other')).status,404);
 const batch=await json(path+'/publication/preview',{...input,paths:s.pages});
 const onPage=batch.pages.find(p=>p.path===s.component);assert.equal(batch.pages.length,s.pages.length);
 assert.equal(onPage.behavior.caseCount,s.cases);assert.equal(onPage.behavior.sourceProblems,0);
 assert.equal(onPage.behavior.version,2);assert(onPage.html.includes('xsus-behavior-v2'));
 const initialFilter=filterSourceState(files,s.component);assert(initialFilter.ok);
 if(s.language==='en')assert.equal(calculationAnalysis(files).calculators[0].formula,'((hours * rate) + parts)');
 const propose=(f,revision,prompt)=>({name:s.name,language:s.language,expectedRevision:revision,prompt,files:f,executionAllowed:false});
 const proposal=await json(path+'/regenerate',propose(files,1,s.edit));
 assert.equal(proposal.operations.length,s.language==='en'?3:2);
 assert.match(proposal.files['index.html'],new RegExp('>'+s.title+'</h2>'));
 assert.match(proposal.files[s.component],/xs-assistant-page-elegant/);
 assert.equal(proposal.files['contact.html'],files['contact.html']);
 assert.deepEqual(filterSourceState(proposal.files,s.component),initialFilter);
 assert.equal(proposal.files['xs-filter.js'],files['xs-filter.js']);
 if(s.language==='en')assert.equal(calculationAnalysis(proposal.files).calculators[0].formula,'(((hours * rate) + parts) + 5)');
 assert.equal((await runtime.listVersions('owner',id)).revision,1);
 assert.equal((await call(path+'/versions',{expectedRevision:1,proposalId:proposal.proposalId,files:{...proposal.files,'xs-filter.js':'// replaced'}})).status,409);
 await json(path+'/versions',{expectedRevision:1,proposalId:proposal.proposalId,files:proposal.files},201);
 const restore=await json(path+'/regenerate',propose(proposal.files,2,s.restore));
 assert.equal(restore.restoredFrom,1);assert.equal(restore.files['index.html'],files['index.html']);
 assert.equal(restore.files[s.component],proposal.files[s.component]);
 await json(path+'/versions',{expectedRevision:2,proposalId:restore.proposalId,files:restore.files},201);
 const saved=await json(path+'/versions/3');
 assert.equal(saved.memory.lastChange.restoredFrom,1);assert.deepEqual(saved.files,restore.files);
 const broken={...saved.files,[s.component]:saved.files[s.component].replace('<script src="xs-filter.js" defer></script>','')};
 assert.notEqual(broken[s.component],saved.files[s.component]);
 await runtime.saveVersion('owner',id,broken,3);
 const brokenInput={...input,sourceRevision:4};
 const check=await runtime.checkPublication('owner',id,brokenInput);assert.equal(check.ready,false);
 assert.equal((await call(path+'/publication',{...brokenInput,action:'publish',approved:true})).status,400);
 const repair=await json(path+'/regenerate',propose(broken,4,'Check and repair website errors'));
 assert.deepEqual(repair.files,saved.files);assert.equal(repair.repairReport.afterCount,0);
 await json(path+'/versions',{expectedRevision:4,proposalId:repair.proposalId,files:repair.files},201);
 const finalInput={...input,sourceRevision:5};
 const plan=createInteractiveBehaviorPlan(repair.files,s.component);
 assert.equal(plan.summary.caseCount,s.cases);assert.equal(plan.summary.sourceProblems,0);
 const single=await json(path+'/publication/preview',{...finalInput,path:s.component});
 assert(single.html.includes(filterScript));assert(!single.html.includes('xsus-behavior-v2'));
 if(s.language==='en')assert(single.html.includes(calculationScript));
 // Optional DOM execution uses the existing root devDependency jsdom.
 // Run XSUS_DOM_ACCEPTANCE=1 node --test <this file> after npm install.
 // JSDOM executes the exact rendered JS and events, but not real browser layout.
 if(process.env.XSUS_DOM_ACCEPTANCE==='1'){
  const {JSDOM}=await import('jsdom');
  const preview=await json(path+'/publication/preview',{...finalInput,paths:[s.component]});
  const dom=new JSDOM(preview.pages[0].html,{runScripts:'outside-only',pretendToBeVisual:true});
  try{
   const d=dom.window.document,messages=[];
   dom.window.postMessage=x=>messages.push(x);
   for(const script of d.querySelectorAll('script:not([src])'))dom.window.eval(script.textContent);
   await new Promise(resolve=>dom.window.setTimeout(resolve,80));
   const receipt=messages.find(x=>x.type==='xsus-behavior-v2');
   assert(receipt,JSON.stringify(messages));assert.equal(receipt.passed,s.cases);assert.equal(receipt.failed,0);
   const category=d.querySelector('[data-xs-filter-category]'),q=d.querySelector('[data-xs-filter-query]'),count=d.querySelector('[data-xs-filter-count]');
   category.value='c1';category.dispatchEvent(new dom.window.Event('change',{bubbles:true}));assert.equal(count.textContent,'2 / 3');
   q.value='__nomatch__';q.dispatchEvent(new dom.window.Event('input',{bubbles:true}));assert.equal(count.textContent,'0 / 3');
   if(s.language==='en'){
    for(const [key,value] of Object.entries({hours:3,rate:20,parts:15})){
     const el=d.querySelector('[data-xs-number="'+key+'"]');el.value=value;el.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
    }
    assert.equal(d.querySelector('[data-xs-calculation]').textContent,'80');assert.equal(count.textContent,'0 / 3');
   }
   t.diagnostic('DOM functional receipt: '+receipt.passed+'/'+receipt.caseCount);
  }finally{dom.window.close()}
 }
 assert.equal((await call('/sites/'+id+'/'+s.component)).status,404);
 // The server is loopback-only: verify actual local publication without making
 // any owner data or QA projects public on production.
 await json(path+'/publication',{...finalInput,action:'publish',approved:true});
 for(const page of s.pages){const result=await call('/sites/'+id+'/'+page);assert.equal(result.status,200);assert(!((await result.text()).includes('xsus-behavior-v2')))}
 const publicResponse=await call('/sites/'+id+'/'+s.component);
 assert.equal(publicResponse.status,200);const html=await publicResponse.text();
 assert(html.includes(filterScript));assert(!html.includes('xsus-behavior-v2'));
 assert(!/stripe\.com|paypal\.com/i.test(html));
 if(s.language==='en')assert(html.includes(calculationScript));
});
