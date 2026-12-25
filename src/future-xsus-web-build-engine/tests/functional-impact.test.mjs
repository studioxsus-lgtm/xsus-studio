import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {compareSourceDependencies} from '../source-dependencies.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a museum website with two pages: Home, Visits. No online payments.\nCalculator: Estimate\nFields: hours=Hours; rate=Rate\nFormula: hours * rate\nResult: Total\nFAQ component: Visitor questions\nQuestion: Where are tickets? | Owner-only test answer.\nQuestion: Reservations? | Contact us.\nComponent page: Home\nComparison table: Tickets\nColumns: Type | Price\nRow: Adult | 10 EUR\nRow: Child | 5 EUR\nComponent page: Home\nCalculator: Other\nFields: amount=Amount\nFormula: amount * 2\nResult: Total\nCalculator page: visits.html\nFilter list: Exhibitions\nEntry: Paintings | Art | Gallery collection\nEntry: Coins | History | Historical collection\nFilter list page: visits.html';
const input={name:'Impact QA',language:'en',prompt};
const generate=async()=>{const r=await generateFromPrompt(input,transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const propose=(original,cmd,language='en')=>createCoreRegeneration({transport,name:input.name,language})({files:original,prompt:cmd,executionAllowed:false,revision:1});
const rule='Set rule for calculator "Estimate": if hours >= 3 then "hours * rate * 0.9" else "hours * rate" and show FAQ "Visitor questions" when true';
const retarget='Vendos rregullin e kalkulatorit "Estimate": nëse hours >= 5 atëherë "hours * rate * 0.8" përndryshe "hours * rate" dhe shfaq tabelën "Tickets" kur kushti plotësohet; Shto artikullin "Maps" me kategori "History" dhe përshkrim "Old maps" në listën "Exhibitions". Mos ndrysho asgjë tjetër.';
const c3={field:'hours',compare:'>=',threshold:3},c5={field:'hours',compare:'>=',threshold:5};
test('semantic impact identifies link addition and shared runtime on other unchanged page',async()=>{
 const original=await generate(),candidate=(await propose(original,rule)).files,r=compareFunctionalImpact(original,candidate);
 assert.equal(r.complete,true);assert.equal(r.beforeCount,5);assert.equal(r.afterCount,5);assert.equal(r.unchangedDefinitionCount,4);
 assert.equal(r.changedCount,1);assert.deepEqual(r.changes[0].aspects,['formula','condition','visibility-link']);assert.deepEqual(r.changes[0].conditionChange,{before:null,after:c3});
 assert.equal(r.relationshipCount,1);assert.deepEqual(r.relationships.map(x=>[x.controller.title,x.target.title,x.effect,x.condition]),[['Estimate','Visitor questions','attached',c3]]);
 assert.deepEqual(r.runtimeEffects.map(x=>[x.path,x.title,x.runtime]),[['index.html','Estimate','xs-calculation.js'],['visits.html','Other','xs-calculation.js']]);
 assert.equal(candidate['visits.html'],original['visits.html']);assert.deepEqual(r.reviewPages,['index.html','visits.html']);
 assert.equal(r.newIssueCount,0);assert(!JSON.stringify(r).includes('Owner-only test answer'));
});
test('retargeting a rule reports both old and new downstream effects, exact condition, filter change, no invented effects',async()=>{
 const base=(await propose(await generate(),rule)).files,candidate=(await propose(base,retarget,'sq')).files,r=compareFunctionalImpact(base,candidate);
 assert.equal(r.complete,true);assert.equal(r.changedCount,2);assert.equal(r.unchangedDefinitionCount,3);
 assert.deepEqual(r.changes.map(x=>[x.path,x.title,x.aspects]),[['index.html','Estimate',['formula','condition','visibility-link']],['visits.html','Exhibitions',['filter-entries']]]);
 assert.deepEqual(r.changes[0].conditionChange,{before:c3,after:c5});
 assert.deepEqual(r.relationships.map(x=>[x.effect,x.target.title,x.condition]),[['detached','Visitor questions',c3],['attached','Tickets',c5]]);
 assert.equal(r.runtimeEffectCount,0);assert.equal(r.capabilityChangeCount,0);assert.deepEqual(r.reviewPages,['index.html','visits.html']);assert(!JSON.stringify(r).includes('Old maps'));
 const other=await propose(candidate,'Change cell "Price" in row "Adult" of table Tickets to "12 EUR"');
 const dependent=compareFunctionalImpact(candidate,other.files);assert.equal(dependent.changedCount,1);assert.equal(dependent.relationships[0].effect,'target-definition-changed');assert.equal(dependent.relationships[0].target.title,'Tickets');
 const condition=await propose(candidate,'Set rule for calculator "Estimate": if hours >= 6 then "hours * rate * 0.8" else "hours * rate"');
 const linked=compareFunctionalImpact(candidate,condition.files);assert.equal(linked.relationships[0].effect,'condition-changed');assert.deepEqual(linked.relationships[0].previousCondition,c5);
});
test('invalid functional link is detected independently of ordinary file dependencies',async()=>{
 const base=(await propose(await generate(),rule)).files,invalid={...base,'index.html':base['index.html'].replace('&quot;xs-component-1&quot;','&quot;xs-component-9&quot;')};
 assert.equal(compareSourceDependencies(base,invalid).newIssueCount,0);
 const report=compareFunctionalImpact(base,invalid);assert.equal(report.complete,false);assert.equal(report.newIssueCount,1);
 assert.equal(compareFunctionalImpact(invalid,invalid).newIssueCount,0);
 const repaired=compareFunctionalImpact(invalid,base);assert.equal(repaired.afterIssueCount,0);assert.equal(repaired.beforeIssueCount,1);assert.equal(repaired.complete,false);
});
test('unrelated copy yields no functional change and backend declarations are reported without claiming activation',async()=>{
 const base=await generate(),candidate=(await propose(base,'Change the heading on page Home to "Visitor information"')).files,report=compareFunctionalImpact(base,candidate);
 assert.equal(report.changedCount,0);assert.equal(report.relationshipCount,0);assert.equal(report.unchangedDefinitionCount,5);assert.equal(report.complete,true);
 const next={...candidate,'visits.html':candidate['visits.html'].replace('</main>','<section data-xs-feature="booking"><h2>Bookings</h2></section></main>')};
 const capabilities=compareFunctionalImpact(candidate,next);assert.deepEqual(capabilities.capabilityChanges,[{path:'visits.html',feature:'booking',change:'added'}]);
});
test('authenticated proposal report is independently derived; bad functional references block entire proposal',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-impact-'));let forged='';
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'||token==='other'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{
  const result=await createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision});
  result.functionalImpact={complete:true,changedCount:0};
  if(forged==='invalid'){
   result.files['index.html']=result.files['index.html'].replace('&quot;xs-component-1&quot;','&quot;xs-component-9&quot;');
   // A malicious regeneration provider claims replacement, not known edits.
   result.mode='replacement-draft';result.operations=[];delete result.focus;
  }
  return result
 }});
 const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const base='http://127.0.0.1:'+server.address().port+'/projects/'+id;
 const call=(req,token='owner')=>fetch(base+'/regenerate',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(req)});
 const req={...input,files:f,expectedRevision:1,prompt:rule,executionAllowed:false};
 assert.equal((await call(req,'other')).status,404);
 const response=await call(req);assert.equal(response.status,200,await response.clone().text());const r=await response.json();assert.deepEqual(r.functionalImpact,compareFunctionalImpact(f,r.files));
 assert.equal((await runtime.listVersions('owner',id)).revision,1);
 await runtime.saveVersion('owner',id,r.files,1,r.proposalId);
 assert.equal((await runtime.listVersions('owner',id)).revision,2);
 forged='invalid';
 // Inject after a benign text proposal against the now-saved linked rule. No
 // file references break, but the semantic target no longer exists.
 const rejected=await call({...req,files:r.files,expectedRevision:2,prompt:'Change the heading on page Home to "Visitors"'});assert.equal(rejected.status,422,await rejected.clone().text());assert.equal((await rejected.json()).error,'New invalid functional dependencies');assert.equal((await runtime.listVersions('owner',id)).revision,2);
});
