import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseScenarioStories,scenarioAnalysis} from '../scenario-intelligence.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {ordersAllowed} from '../requirement-policy.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {cases,transport} from './fixtures/v17-open-narrative-fixtures.mjs';
const a={"en":{"author":"I want visitors to ","second":"while the owner needs to ","negative":"I don't want customers to ","comma":", ","last":", and "},"sq":{"author":"Dua që vizitorët të ","second":"ndërsa pronari të ","negative":"Nuk dua që klientët të ","comma":", ","last":", dhe të "},"fr":{"author":"Je souhaite que les visiteurs puissent ","second":"tandis que le propriétaire puisse ","negative":"Je ne veux pas que les clients puissent ","comma":", ","last":", et "}};
export function authorBrief(language,scoped=true){
 const c=cases[language],v=a[language],withPage=(action,i)=>scoped?action+c.scope+'"'+c.pages[i]+'"':action;
 const sentence=v.author+withPage(c.quote,1)+v.comma+withPage(c.booking,2)+v.last+withPage(c.catalog,3)+', '+v.second+[c.inbox,c.review,c.stock].join(c.join)+'.';
 return [scoped?c.base:c.base.split(/\. (?:With|Me|Avec)/u)[0]+'.',sentence,v.negative+c.order+'.',c.payment].join(' ');
}
for(const [l,c] of Object.entries(cases)){
 for(const scoped of [true,false])test('author centred narrative routes explicit roles and exclusions '+l+' '+scoped,async()=>{
  const text=authorBrief(l,scoped),p=parseScenarioStories(text,l);
  assert.equal(p.stories?.length,7,JSON.stringify(p.questions));
  assert.deepEqual(p.stories.map(x=>[x.role,x.action,x.deny]),[['visitor','quote',false],['visitor','booking',false],['visitor','catalog',false],['owner','inbox',false],['owner','reviewBooking',false],['owner','stock',false],['visitor','order',true]]);
  if(scoped)assert.deepEqual(p.stories.slice(0,3).map(x=>x.target),c.pages.slice(1));
  const result=await generateFromPrompt({name:'V18 author narrative QA',language:l,prompt:text},transport);
  assert.equal(result.status,'draft',JSON.stringify(result.questions));assert.equal(result.scenarioCoverage.covered,7);assert(!result.scenarioCoverage.paymentsEnabled);assert(!result.publicationAuthorized);
  const files=result.result.project.files;assert.deepEqual(websiteFeatures(files),{contact:true,booking:true,catalog:true});assert(!ordersAllowed(files));
  if(scoped){assert.deepEqual(result.scenarioCoverage.stories.slice(0,3).map(x=>x.route),c.paths);const removed={...files};delete removed[c.paths[0]];assert(!scenarioAnalysis(removed,result.scenarioCoverage.stories).complete)}
 });
 for(const [i,body] of [a[l].author+c.unknown+'.',a[l].author+c.quote+c.alternative+c.booking+'.',a[l].author+c.quote+', '+a[l].second+c.stock+'.',a[l].author+c.order+'. '+a[l].negative+c.order+'.',a[l].author+c.quote+', '+c.quote+'.',a[l].author+c.quote+c.scope+'"Missing".'].entries())test('author narrative rejects ambiguous/unsupported requests '+l+' '+i,async()=>{
  let called=0;const r=await generateFromPrompt({name:'QA refused',language:l,prompt:c.base+'\n'+a[l].author+c.booking+c.scope+'"'+c.pages[2]+'".\n'+body},{interpret:async()=>{called++;throw Error('must not interpret')},plan:async()=>{called++;throw Error('must not plan')}});
  assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert(!r.publicationAuthorized);assert.equal(called,0);
 });
 test('literal website copy is unchanged '+l,()=>{const p=c.base+'\nText: '+a[l].author+c.quote+c.comma+a[l].second+c.stock+'.';assert.deepEqual(parseScenarioStories(p,l),{prompt:p,stories:[]})});
 test('real HTTP production candidate and private owner workflow from natural prose '+l,async t=>{
  const dir=await mkdtemp(join(tmpdir(),'xs-v181-')),rt=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
  const {server}=createPersistentGateway({runtime:rt});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(dir,{recursive:true,force:true})});
  const response=await fetch(origin+'/projects',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({name:'V18 natural prose '+l,language:l,prompt:authorBrief(l)})});
  assert.equal(response.status,201,await response.clone().text());const id=(await response.json()).job.id;
  const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  assert.equal((await rt.getVersion('owner',id,1)).memory.analysis.scenarioCoverage.covered,7);
  const b=await rt.mutateOperations('owner',id,{action:'booking.configure',payload:{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},sourceRevision:1,expectedRevision:0,requestId:randomUUID()});
  const catalog=await rt.mutateOperations('owner',id,{action:'catalog.create',payload:{name:'Synthetic QA instrument',description:'QA',priceMinor:1200,currency:'EUR',stock:4},sourceRevision:1,expectedRevision:b.revision,requestId:randomUUID()});
  const opts={sourceRevision:1,operationsRevision:catalog.revision,expectedRelease:null,includeCatalog:true,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
  for(const [i,path] of c.paths.entries()){const r=await fetch(root+path);assert.equal(r.status,200);const h=await r.text();assert.equal(/<form\b[^>]*\bdata-xs-workflow-form="contact"/u.test(h),i===0);assert.equal(/<form\b[^>]*\bdata-xs-workflow-form="booking"/u.test(h),i===1);assert.equal(h.includes('Synthetic QA instrument'),i===2);assert(!/<form\b[^>]*\bdata-order(?:=|\s|>)/u.test(h))}
  const person={name:'QA Visitor',email:'qa@example.invalid'},submit=(kind,data)=>fetch(root+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({release:release.release,requestId:randomUUID(),...data})});
  assert.equal((await submit('contact',{...person,message:'Synthetic estimate'})).status,200);const slot=new Date(Date.now()+3*86400000).toISOString().slice(0,10)+'T19:00';assert.equal((await submit('booking',{...person,slot,quantity:'4'})).status,200);
  let state=await rt.getOperations('owner',id);assert.equal(state.contacts[0].message,'Synthetic estimate');assert.equal(state.reservations[0].status,'pending');state=await rt.mutateOperations('owner',id,{action:'booking.status',payload:{id:state.reservations[0].id,status:'confirmed'},expectedRevision:state.revision,sourceRevision:1,requestId:randomUUID()});assert.equal(state.reservations[0].status,'confirmed');assert.equal((await submit('booking',{...person,slot,quantity:'1'})).status,409);assert.equal(state.orders.length,0);await assert.rejects(rt.getOperations('other',id),/Not found/);await assert.rejects(rt.getOperations('unknown',id),/Unauthorized/);
  await rt.mutatePublication('owner',id,{action:'unpublish',expectedRelease:release.release});for(const path of c.paths)assert.equal((await fetch(root+path)).status,404);
 });
}
test('legacy numeric quantity author requests remain unchanged',()=>{
 for(const [l,p] of [['en','Create a shop. I want visitors to enter the number of items. Each item costs 5 EUR.'],['sq','Krijo website. Dua që vizitorët të vendosin numrin e biletave. Çdo biletë kushton 5 EUR.']])assert.deepEqual(parseScenarioStories(p,l),{prompt:p,stories:[]});
});
test('explicit contrast cannot bypass role authorization',()=>{
 for(const p of ['I want visitors to request a quote, while employees need to manage stock.','I want visitors to request a quote, while manage stock.','I do not want visitors to request a quote, while the owner needs to review quote requests.'])assert(parseScenarioStories('Create a website. '+p,'en').questions);
});

test('quoted comma in a named visitor tool is never split',()=>{
 const r=parseScenarioStories('Create a workshop. I want visitors to use the calculator "Cost, estimate" on the page "Prices".','en');
 assert.equal(r.stories?.length,1,JSON.stringify(r.questions));assert.equal(r.stories[0].title,'Cost, estimate');assert.equal(r.stories[0].target,'Prices');
});
test('explicit initial negative plus positive contrast is refused, not silently granted',()=>{
 const r=parseScenarioStories('Create a workshop. I do not want visitors to request a quote while the owner needs to review quote requests.','en');
 assert(r.questions);
});

test('legacy business-goal and design language retain their original route',()=>{
 for(const [l,p] of [
  ['en','Create a shop. I want customers to be able to browse products, but not place orders or pay online.'],
  ['sq','Krijo faqe. Faqja duhet të lejojë që klientët të eksplorojnë produktet dhe çmimet, ndërsa dua që pronari të mund të ndryshojë stokun. Mos lejo që klientët të bëjnë porosi.'],
  ['fr','Créez un site. Je veux que les clients puissent passer une commande sans paiement en ligne et que le propriétaire puisse modifier le stock.'],
  ['sq','Krijo faqe për një muze. Dua që faqja të duket elegante. Dua që vizitorët të na kontaktojnë.']
 ])assert.deepEqual(parseScenarioStories(p,l),{prompt:p,stories:[]});
});
