import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {analyzeDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {compileNamedArchitecture,normalizeNamedArchitecture,namedArchitectureRenderPlan,verifyNamedArchitecture} from '../named-architecture.mjs';
import {inspectPublicationSource} from '../publication.mjs';import {programState} from '../program-source.mjs';import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';import {ordersAllowed} from '../requirement-policy.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {randomUUID} from 'node:crypto';
import {cases,brief,journeyBlock,transferBrief,transport} from './fixtures/v15-named-architecture-fixtures.mjs';
const gen=(language,prompt)=>generateFromPrompt({name:'QA V15.2',language,prompt},transport);
for(const [language,c] of Object.entries(cases)){
 for(const variant of ['branch','linear'])test('named independent journeys scope actual generated navigation '+language+' '+variant,async()=>{
  const text=brief(language,variant),outline=analyzeDeepPromptOutline(text,language);assert(outline.active,JSON.stringify(outline.questions));const plan=outline.namedArchitecture,report=namedArchitectureRenderPlan(plan).pages;
  assert.equal(plan.flows.length,2);assert.equal(plan.pages.length,5);const price=plan.pages.find(x=>x.title===c.price).path,extra=plan.pages.find(x=>x.title===c.extra).path,contact=plan.pages.find(x=>x.title===c.contact).path,booking=plan.pages.find(x=>x.title===c.booking).path;
  assert.deepEqual(report['index.html'].map(g=>g.links.map(l=>l.path)),variant==='branch'?[[extra,price],[extra]]:[[price],[extra]]);
  assert.deepEqual(report[extra].map(g=>g.links.map(l=>l.path)),variant==='branch'?[[price],[booking]]:[[contact],[booking]]);
  assert(!report[contact]&&!report[booking]);
  const r=await gen(language,text);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
  assert(verifyNamedArchitecture(files,plan));assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,5);
  for(const p of plan.pages)assert(inspectPublicationSource(files,p.path).ok,p.path);
  assert.equal(programState(files,price).records.length,1);assert.equal(collectionSourceState(files).records[0].path,price);
  assert.deepEqual(websiteFeatures(files),{contact:true,booking:true,catalog:false});assert(!ordersAllowed(files));
  const html=files['index.html'],tampered=[
   html.replace('xs-named-journey xs-named-journey-1','xs-named-journey-1'),
   html.replace(c.one,'Wrong journey name'),
   html.replace('class="xs-journey-link" href="'+(variant==='branch'?extra:price)+'"','class="xs-journey-link" href="'+contact+'"'),
   html.replace('</main>','<a class="xs-journey-link" href="'+price+'">Forged</a></main>')
  ];
  for(const t of tampered){assert.notEqual(t,html);assert(!verifyNamedArchitecture({...files,'index.html':t},plan))}
 });
 const good=brief(language),bad=[
  good.replace('### '+c.two,'### '+c.one),
  good.replace([c.home,c.extra,c.price,c.contact].join(' → '),[c.home,'Missing',c.contact].join(' → ')),
  good.replace([c.home,c.extra,c.price,c.contact].join(' → '),[c.home,c.price,c.home].join(' → ')),
  good.replace([c.home,c.extra,c.booking].join(' → '),[c.price,c.home,c.booking].join(' → ')),
  good.replace([c.home,c.price,c.contact].join(' → '),[c.extra,c.price,c.contact].join(' → ')),
  good.replace([c.home,c.price,c.contact].join(' → '),[c.home,c.price].join(' → ')),
  good.replace([c.home,c.price,c.contact].join(' → '),[c.home,c.extra,c.price,c.contact].join(' → ')),
  good.replace([c.home,c.extra,c.booking].join(' → '),'https://example.invalid'),
  good+'\n### Empty flow',
  'Create a website.\n'+journeyBlock(c),
  good+'\n- Unrecognized step'
 ];
 for(const [i,p] of bad.entries())test('refuse ambiguous graph before either core '+language+' '+i,async()=>{
  let calls=0;const r=await generateFromPrompt({name:'QA invalid',language,prompt:p},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0);assert(!r.publicationAuthorized);
 });
 test('authenticated saved architecture survives reopening and detects source changes '+language,async t=>{
  const directory=await mkdtemp(join(tmpdir(),'xs-v152-'));let calls=0;const config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>{calls++;return generateFromPrompt(input,transport)}};
  let rt=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime:rt});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
  const send=(prompt,token='owner')=>fetch(origin+'/projects',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name:'QA V15.2',language,prompt})});
  assert.equal((await send(bad[1])).status,422);assert.equal((await send(good,'anonymous')).status,401);assert.equal(calls,0);
  const response=await send(good);assert.equal(response.status,201,await response.clone().text());const id=(await response.json()).job.id;
  const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const plan=analyzeDeepPromptOutline(good,language).namedArchitecture,memory=(await rt.getVersion('owner',id,1)).memory;
  assert.deepEqual(memory.origin.namedArchitecture,plan);assert.deepEqual(memory.analysis.namedArchitecture,{...plan,sourceMatches:true});await assert.rejects(rt.getVersion('other',id,1),/Not found/);
  const revised={...files,'index.html':files['index.html'].replace(c.one,'Revised name')};await rt.saveVersion('owner',id,revised,1);
  assert.equal((await rt.getVersion('owner',id,2)).memory.analysis.namedArchitecture.sourceMatches,false);
  assert.equal((await rt.getVersion('owner',id,1)).memory.analysis.namedArchitecture.sourceMatches,true);
  await rt.flushTraffic();const reopened=await createPersistentRuntime(config);try{const previous=await reopened.getVersion('owner',id,1);assert.deepEqual(previous.files,files);assert.deepEqual(previous.memory.origin.namedArchitecture,plan);assert(previous.memory.analysis.namedArchitecture.sourceMatches);assert(!(await reopened.getVersion('owner',id,2)).memory.analysis.namedArchitecture.sourceMatches)}finally{await reopened.flushTraffic()}
 });
}
test('invalid graph schema, branch bounds, cross-flow cycles and missing route',()=>{
 const pages=[{title:'Home',path:'index.html'},...['A','B','C','D'].map(x=>({title:x,path:x.toLowerCase()+'.html'}))];
 assert(compileNamedArchitecture([{title:'One',chains:[['Home','A'],['Home','B'],['Home','C'],['Home','D']]}],pages,'en').questions);
 assert(compileNamedArchitecture([{title:'One',chains:[['Home','A']]},{title:'Two',chains:[['A','Home']]}],pages,'en').questions);
 assert.throws(()=>normalizeNamedArchitecture({version:1,pages,flows:[{title:'X',chains:[['index.html','https://bad.invalid']]}]}));
});
test('named journeys require the actual numeric handoff edge; all three languages',async()=>{
 for(const language of ['en','sq','fr']){
  const {v,text:prompt}=transferBrief(language),r=await gen(language,prompt);assert.equal(r.status,'draft',JSON.stringify(r.questions));const bad=prompt.replace([v.home,v.price,v.contact].join(' → '),[v.home,v.contact,v.price].join(' → '));assert(analyzeDeepPromptOutline(bad,language).questions);
 }
});
