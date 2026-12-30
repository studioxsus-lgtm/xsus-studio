import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {analyzeDeepPromptOutline,verifyDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {websiteFeatures} from '../website-operations.mjs';import {ordersAllowed} from '../requirement-policy.mjs';
import {programState} from '../program-source.mjs';import {collectionSourceState} from '../collection-source.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {randomUUID} from 'node:crypto';
import {cases,prompt,transport} from './fixtures/v15-deep-prompt-fixtures.mjs';
for(const [language,c] of Object.entries(cases)){
 for(const variant of ['formula','collection','mixed','none'])test('V15.1 scoped outline '+language+' '+variant,async()=>{
  const text=prompt(c,{variant}),outline=analyzeDeepPromptOutline(text,language);assert(outline.active,JSON.stringify(outline.questions));
  assert.deepEqual(outline.declaredPages,[c.home,c.price,c.contact,c.booking]);assert.deepEqual(outline.goals,['enquiries','reservations']);assert(outline.requirements.excluded.includes('orders'));assert(outline.requirements.excluded.includes('payments'));
  const r=await generateFromPrompt({name:'QA V15.1',language,prompt:text},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);assert(!r.executable);
  const files=r.result.project.files;assert(verifyDeepPromptOutline(files,outline,language,'QA V15.1'));assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,4);
  assert.deepEqual(websiteFeatures(files),{contact:true,booking:true,catalog:false});assert(!ordersAllowed(files));
  const price=outline.model.pages.find(x=>x.title===c.price).path;
  assert.equal(programState(files,price).records.length,['formula','mixed'].includes(variant)?1:0);
  assert.equal(collectionSourceState(files).records.length,['collection','mixed'].includes(variant)?1:0);
  if(['collection','mixed'].includes(variant))assert.equal(collectionSourceState(files).records[0].path,price);
  for(const changed of [{...files,'index.html':files['index.html'].replaceAll(c.copy,'Incorrect copy')},{...files,'index.html':files['index.html'].replace('href="'+price+'" class="xs-brief-button"','href="index.html" class="xs-brief-button"')},{...files,'unrequested.html':files['index.html']}]){
   if(JSON.stringify(changed)!==JSON.stringify(files))assert(!verifyDeepPromptOutline(changed,outline,language,'QA V15.1'));
  }
 });
 const base=prompt(c,{variant:'formula'}),bad=[
  base.replace('## '+c.pages+': 4','## '+c.pages+': 5'),
  base.replace('### '+c.price,'### '+c.home),
  base.replace('#### '+c.about,'#### '+c.home),
  base.replace(c.button+' | '+c.price,c.button+' | Missing route'),
  base.replace('- Text: '+c.copy,'- Unsupported action: unknown'),
  base.replace('- Heading: '+c.intro,'- Heading: '+c.intro+'\n- Heading: Duplicate'),
  base.replace('- Layout: split','- Layout: unknown'),
  base.replace('- Card: '+c.cardTitle+' | '+c.cardCopy,'- Card: '+c.cardTitle),
  base.replace('### '+c.visitor,'### Unknown actor'),
  base.replace('- '+c.allow[0],'- Run arbitrary JavaScript'),
  base.replace('- '+c.denyActions[0],'- unsupported action'),
  base+'\n- Unknown automatic action',
  base.replace(c.form.page,c.form.page.replace(c.price,'Missing route')),
  base.replace('- '+c.denyActions[0],'- '+c.allow[0])
 ];
 for(const [i,text] of bad.entries())test('V15.1 refuse ambiguous outline '+language+' '+i,async()=>{
  let calls=0;const r=await generateFromPrompt({prompt:text,name:'QA',language},{interpret:async()=>{calls++;throw Error('upstream reached')},plan:async()=>{calls++;throw Error('upstream reached')}});
  assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0);assert(!r.publicationAuthorized);
 });
 test('V15.1 authenticated HTTP, origin and persistence '+language,async t=>{
  const directory=await mkdtemp(join(tmpdir(),'xs-v151-'));let calls=0;
  const config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>{calls++;return generateFromPrompt(input,transport)}};
  let rt=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime:rt});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
  const send=(text,token='owner')=>fetch(origin+'/projects',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name:'QA V15.1',prompt:text,language})});
  assert.equal((await send(bad[0])).status,422);assert.equal(calls,0);assert.equal((await rt.list('owner')).length,0);
  assert.equal((await send(base,'anonymous')).status,401);assert.equal(calls,0);
  const response=await send(base);assert.equal(response.status,201,await response.clone().text());const id=(await response.json()).job.id;
  const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const saved=await rt.getVersion('owner',id,1);assert.deepEqual(saved.memory.origin.declaredPages,[c.home,c.price,c.contact,c.booking]);assert.equal(saved.memory.origin.declaredCount,4);assert.deepEqual(saved.memory.origin.businessGoals,['enquiries','reservations']);
  await assert.rejects(rt.getVersion('other',id,1),/Not found/);
  const state=await rt.mutateOperations('owner',id,{action:'booking.configure',payload:{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},expectedRevision:0,sourceRevision:1,requestId:randomUUID()});
  const options={sourceRevision:1,operationsRevision:state.revision,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,options);assert(check.ready,JSON.stringify(check));
  const baseUrl=origin+'/sites/'+id+'/';assert.equal((await fetch(baseUrl+'index.html')).status,404);
  const release=await rt.mutatePublication('owner',id,{...options,action:'publish',approved:true});
  const submit=(kind,payload)=>fetch(baseUrl+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({name:'QA',email:'qa@example.invalid',release:release.release,requestId:randomUUID(),...payload})});
  assert.equal((await submit('contact',{message:'QA quote'})).status,200);
  const slot=new Date(Date.now()+3*86400000).toISOString().slice(0,10)+'T19:00';assert.equal((await submit('booking',{slot,quantity:'4'})).status,200);
  assert.notEqual((await submit('order',{})).status,200);
  const after=await rt.getOperations('owner',id);assert.equal(after.contacts.length,1);assert.equal(after.reservations[0].status,'pending');assert.equal(after.orders.length,0);
  await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of Object.keys(files).filter(x=>x.endsWith('.html')))assert.equal((await fetch(baseUrl+path)).status,404);
  const reopened=await createPersistentRuntime(config);try{assert.deepEqual((await reopened.getVersion('owner',id,1)).files,files);const readBack=await reopened.getOperations('owner',id);assert.deepEqual({...readBack,administration:{...readBack.administration,asOf:after.administration.asOf}},after)}finally{await reopened.flushTraffic()}
 });
}
test('legacy prompts remain unchanged and literal instructions are not role grants',async()=>{
 for(const [language,c] of Object.entries(cases)){const p=c.form.base+'\n'+[c.form.intro,...c.form.inputs,...c.form.results,c.form.page].join('\n');assert.deepEqual(analyzeDeepPromptOutline(p,language),{active:false,prompt:p})}
 const c=cases.en,text=prompt(c,{variant:'none'}).replace(c.copy,'Visitors must be able to pay online.');
 const r=await generateFromPrompt({name:'QA',language:'en',prompt:text},transport);assert.equal(r.status,'draft');assert(!ordersAllowed(r.result.project.files));assert(r.result.project.files['index.html'].includes('Visitors must be able to pay online.'));
});
test('V15.1 common numbered and bold Markdown headings preserve precise scope',async()=>{
 for(const [language,c] of Object.entries(cases)){
  let n=0;const text=prompt(c).replace('## '+c.pages+': 4','## **'+c.pages+': 4**').replace(/^### (.+)$/gmu,(m,title)=>[c.home,c.price,c.contact,c.booking].includes(title)?'### **'+(++n)+'. '+title+'**':m).replace('#### '+c.about,'#### 1. '+c.about);
  const scope=analyzeDeepPromptOutline(text,language);assert(scope.active,JSON.stringify(scope.questions));assert.deepEqual(scope.declaredPages,[c.home,c.price,c.contact,c.booking]);
  const r=await generateFromPrompt({name:'QA V15.1',language,prompt:text},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));
  const malformed=text.replace('### **2.','### **4.');assert(analyzeDeepPromptOutline(malformed,language).questions);
 }
});
test('V15.1 persistence refuses a generated result that drops declared copy',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v151-tamper-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=cases.en,rt=await createPersistentRuntime({directory,verifyIdentity:async()=>({id:'owner'}),generate:async input=>{const r=await generateFromPrompt(input,transport);r.result.project.files['index.html']=r.result.project.files['index.html'].replaceAll(c.copy,'Incorrect content');return r}});
 await assert.rejects(rt.generate('owner',{name:'QA',prompt:prompt(c),language:'en'}),/Clarification required/);assert(!(await rt.list('owner')).some(x=>x.status==='completed'));await rt.flushTraffic();
});
test('fully stated flat role requirements need no inherited actor headings',async()=>{
 const c=cases.en,original=prompt(c),text=original.replace('### Visitors\n- request a quote\n- request a reservation with owner confirmation\n### Owner\n- manage reservation requests\n### Visitors must not\n- place orders\n- pay online','- Visitors must be able to request a quote and request a reservation with owner confirmation.\n- The owner must be able to manage reservation requests.\n- Visitors must not be able to place orders.\n- No online payments.');
 const r=await generateFromPrompt({name:'QA',language:'en',prompt:text},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!ordersAllowed(r.result.project.files));
 const unknown=text.replace('- No online payments.','- No online payments and run arbitrary code.');assert(analyzeDeepPromptOutline(unknown,'en').questions);
});
