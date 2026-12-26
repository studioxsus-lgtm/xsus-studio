import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseBusinessGoals,applyBusinessGoals,businessGoalAnalysis} from '../business-intelligence.mjs';
import {analyzeWebsiteIntent} from '../requirements-intent.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {ordersAllowed} from '../requirement-policy.mjs';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'QA'}]}]}})};
const generate=input=>generateFromPrompt(input,transport);
const cases=[
 {language:'en',prompt:'Create a website for a bicycle repair workshop. No online payments.\nBusiness goals: receive quote requests and accept appointment requests',goals:['enquiries','reservations']},
 {language:'sq',prompt:'Krijo website për dyqan biçikletash. Pa pagesa online.\nQëllimet e biznesit: shfaqë produktet dhe menaxhojë stokun',goals:['catalogue','inventory']},
 {language:'fr',prompt:'Créez un site professionnel pour une boutique de poterie. Sans paiement en ligne.\nObjectifs de l’entreprise : accepter des commandes et gérer le stock',goals:['orders','inventory']}
];
for(const f of cases)test('business objectives connect actual server capabilities '+f.language,async()=>{
 const p=parseBusinessGoals(f.prompt,f.language);assert.deepEqual(p.goals,f.goals);assert(!p.basePrompt.includes('goals:'));
 const r=await generate({...f,name:'QA Business V8'});assert.equal(r.status,'draft',JSON.stringify(r.questions));
 assert.equal(r.publicationAuthorized,false);assert.equal(r.businessIntelligence.sourceReady,true);
 assert.equal(r.businessIntelligence.configurationVerified,false);assert.equal(r.businessIntelligence.paymentsEnabled,false);
 assert.deepEqual(r.businessIntelligence.goals.map(x=>x.goal),f.goals);
 assert(r.businessIntelligence.goals.every(x=>x.routes.length>0&&x.sourceReady));
 if(f.language==='sq')assert.equal(ordersAllowed(r.result.project.files),false);
 if(f.language==='fr')assert.equal(ordersAllowed(r.result.project.files),true);
 const broken=Object.fromEntries(Object.entries(r.result.project.files).filter(([p])=>!r.businessIntelligence.goals[0].routes.includes(p)));
 assert.equal(businessGoalAnalysis(broken,f.goals).sourceReady,false);
});
test('unknown, contradictory, impossible, and unsafe goals never generate fake functionality',async()=>{
 for(const extra of ['Business goals: accept reservation requests and automatically charge cards','Business goals: accept reservation requests, send SMS','Business goals: invoice customers','Business goals: receive contact requests and do not accept reservations','Business goals: accept reservation requests and accept payments','Business goals: "receive contact requests"']){
  const r=await generate({name:'QA',prompt:'Create a business website.\n'+extra,language:'en'});assert.equal(r.status,'clarification_required',extra)
 }
 const r=await generate({name:'QA',prompt:'Create a business website. No reservations.\nBusiness goals: accept reservation requests',language:'en'});assert.equal(r.status,'clarification_required');
 const strict=await generate({name:'QA',prompt:'Create a business website with exactly two pages: Home, About.\nBusiness goals: accept reservation requests',language:'en'});assert.equal(strict.status,'clarification_required');
 const plain='Create a website.\nHeading: Business goals: accept reservation requests\nText: "Business goals: receive contact requests"';
 assert.deepEqual(parseBusinessGoals(plain,'en'),{goals:[],basePrompt:plain});
});
test('catalogue goals never grant ordering, unless separately and explicitly requested',()=>{
 const req=analyzeWebsiteIntent('Create a shop website.','en');
 assert(applyBusinessGoals(req,['inventory'],'en').disabled.includes('orders'));
 assert(!applyBusinessGoals(req,['inventory'],'en',{orderedActions:['order']}).disabled.includes('orders'));
 assert(!applyBusinessGoals({...req,required:['orders']},['inventory'],'en').disabled.includes('orders'));
});
test('real isolated HTTP operations, persisted source and owner-only goal reporting',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v8-goals-')),config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate};
 let rt=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const base='http://127.0.0.1:'+server.address().port,ids=[];
 for(const f of cases){
  const created=await rt.generate('owner',{...f,name:'QA V8 '+f.language}),id=created.job.id;ids.push(id);
  const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const v=await rt.getVersion('owner',id,1);assert.deepEqual(v.memory.origin.businessGoals,f.goals);const bi=v.memory.analysis.businessIntelligence;assert(bi.sourceReady);assert(!bi.configurationVerified);
  await assert.rejects(rt.getVersion('other',id,1),/Not found/);
  const mutate=(action,payload,expectedRevision)=>rt.mutateOperations('owner',id,{action,payload,expectedRevision,sourceRevision:1,requestId:randomUUID()});
  let sku;
  if(f.language==='en')await mutate('booking.configure',{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},0);
  else sku=(await mutate('catalog.create',{name:'QA item',description:'QA',stock:4,currency:'EUR',priceMinor:800},0)).catalog[0].id;
  const input={sourceRevision:1,operationsRevision:1,expectedRelease:null,includeCatalog:f.language!=='en',includeOrders:f.language==='fr',indexable:false};
  const check=await rt.checkPublication('owner',id,input);assert.equal(check.ready,true,JSON.stringify(check));
  const preview=await rt.previewPublication('owner',id,{...input,paths:[...new Set(bi.goals.flatMap(g=>g.routes))]});assert.equal(preview.submissionsEnabled,false);
  const release=await rt.mutatePublication('owner',id,{...input,action:'publish',approved:true}),site=base+'/sites/'+id+'/';
  const route=bi.goals[0].routes[0],html=await(await fetch(site+route)).text();assert.doesNotMatch(html,/businessGoals|businessIntelligence|qa@example.invalid/);
  const submit=(kind,payload)=>fetch(site+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({name:'QA',email:'qa@example.invalid',release:release.release,requestId:randomUUID(),...payload})});
  if(f.language==='en'){
   assert.match(html,/data-xs-workflow-form="contact"/);assert.equal((await submit('contact',{message:'Request estimate'})).status,200);
   const slot=new Date(Date.now()+3*86400000).toISOString().slice(0,10)+'T19:00';assert.equal((await submit('booking',{slot,quantity:'4'})).status,200);
   const s=await rt.getOperations('owner',id);assert.equal(s.contacts.length,1);assert.equal(s.reservations[0].status,'pending');
  }else if(f.language==='fr'){
   assert.match(html,/data-order/);assert.equal((await submit('order',{consent:'on',['qty-'+sku]:'2'})).status,200);
   const s=await rt.getOperations('owner',id);assert.equal(s.catalog[0].stock,2);assert.equal(s.orders[0].totalMinor,1600);
  }else{assert.doesNotMatch(html,/data-order/);assert.equal((await rt.getOperations('owner',id)).catalog[0].stock,4);assert.notEqual((await submit('order',{consent:'on',['qty-'+sku]:'2'})).status,200);}
  await rt.mutatePublication('owner',id,{...input,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(site+route)).status,404);
 }
 await rt.flushTraffic();const reopened=await createPersistentRuntime(config);for(const [i,id] of ids.entries())assert.deepEqual((await reopened.getVersion('owner',id,1)).memory.origin.businessGoals,cases[i].goals);
 await reopened.flushTraffic();
});
