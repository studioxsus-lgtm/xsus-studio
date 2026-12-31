import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';import {parseOutcomeJourneys,compileOutcomeArchitecture} from '../outcome-architecture.mjs';import {parseScenarioStories} from '../scenario-intelligence.mjs';import {verifyNamedArchitecture} from '../named-architecture.mjs';import {websiteFeatures} from '../website-operations.mjs';import {ordersAllowed} from '../requirement-policy.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';import {cases,words,narrative,naturalBrief,transport} from './fixtures/v18-natural-journey-fixtures.mjs';
for(const [l,c] of Object.entries(cases)){
 const v=words[l],pages=[{title:c.pages[0],path:'index.html'},...c.pages.slice(1).map((title,i)=>({title,path:c.paths[i]}))];
 for(const variant of [0,1])for(const branch of [false,true])test('natural path and merged branches '+l+' '+variant+' '+branch,async()=>{
  const b=naturalBrief(l,variant,branch),parsed=parseOutcomeJourneys(b.text,l);assert.equal(parsed.flows.length,1,JSON.stringify(parsed.questions));assert(!parsed.prompt.includes(b.journey));const stories=parseScenarioStories(parsed.prompt,l).stories;assert.equal(stories.length,7);
  const plan=compileOutcomeArchitecture(parsed.flows,stories,pages,l);assert.deepEqual(plan.flows[0].chains,b.chains);
  const r=await generateFromPrompt({name:'QA natural journeys',language:l,prompt:b.text},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(verifyNamedArchitecture(r.result.project.files,plan));assert.equal(r.scenarioCoverage.covered,7);assert(!r.publicationAuthorized);assert(!r.scenarioCoverage.paymentsEnabled);assert(!ordersAllowed(r.result.project.files));assert.deepEqual(websiteFeatures(r.result.project.files),{contact:true,booking:true,catalog:true});assert.equal(r.result.plan.design.siteArchitecture.pages['index.html'][0].links.length,branch?2:1);
 });
 const {text,prefix,journey}=naturalBrief(l,0,true),deny=[
  prefix+v.then+c.inbox, prefix+v.then+c.order, prefix+v.then+c.unknown,
  prefix+v.then+c.quote+v.or+c.booking, prefix+v.then+v.either+c.quote,
  prefix+v.then+v.either+c.quote+v.or+c.quote,
  prefix+v.then+v.either+c.quote+v.or+c.booking+v.then+c.quote,
  prefix+v.then+v.either+c.quote+v.or+c.booking+v.then+v.either+c.catalog+v.or+c.quote,
  prefix.replace('"'+c.pages[0]+'"','"Missing"')+v.then+c.quote,
  prefix+v.then+c.quote+v.then+v.goto+'"'+c.pages[0]+'"'
 ];
 for(const [i,invalid] of deny.entries())test('reject bad intent graph before either core '+l+' '+i,async()=>{
  let called=0;const r=await generateFromPrompt({name:'QA bad',language:l,prompt:text.replace(journey,invalid+'.')},{interpret:async()=>{called++;throw Error()},plan:async()=>{called++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(called,0);assert(!r.publicationAuthorized);
 });
 test('literal journey copy preserved '+l,()=>{const p=c.base+'\nText: '+journey;assert.deepEqual(parseOutcomeJourneys(p,l),{prompt:p,flows:[]})});
 test('quoted titles retain commas, periods, and sequencing words '+l,()=>{
  const name='QA, '+v.then.trim()+'. '+v.or.trim();const b=prefix.replace('"QA route"','"'+name+'"')+v.then+v.func+'"Tool, '+v.then.trim()+'.".';
  const parsed=parseOutcomeJourneys(c.base+'\n'+b,l);assert.equal(parsed.flows[0].title,name);assert.deepEqual(parsed.flows[0].chains[0].at(-1),{kind:'function',value:'Tool, '+v.then.trim()+'.'});
 });
 test('persist exact graph, refuse tampered links, verify real public routes '+l,async t=>{
  const dir=await mkdtemp(join(tmpdir(),'xs-v182-')),cfg={directory:dir,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)},rt=await createPersistentRuntime(cfg);
  const {server}=createPersistentGateway({runtime:rt});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(dir,{recursive:true,force:true})});
  const b=naturalBrief(l,1,true),gen=await fetch(origin+'/projects',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({name:'QA V18.2 '+l,language:l,prompt:b.text})});assert.equal(gen.status,201,await gen.clone().text());const id=(await gen.json()).job.id;
  const good=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,good,0);const v1=await rt.getVersion('owner',id,1);assert.deepEqual(v1.memory.origin.namedArchitecture.flows[0].chains,b.chains);assert(v1.memory.analysis.namedArchitecture.sourceMatches);assert(v1.memory.analysis.scenarioCoverage.complete);await assert.rejects(rt.getVersion('other',id,1),/Not found/);
  const bad={...good,'index.html':good['index.html'].replace(/(class="xs-journey-link" href=")[^"]+/,'$1index.html')};assert.notEqual(bad['index.html'],good['index.html']);await rt.saveVersion('owner',id,bad,1);
  const no=await rt.checkPublication('owner',id,{sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(!no.ready);assert(no.issues.includes('named_architecture_missing'));
  await rt.saveVersion('owner',id,good,2);const reloaded=await createPersistentRuntime(cfg);try{const v3=await reloaded.getVersion('owner',id,3);assert.deepEqual(v3.files,good);assert(v3.memory.analysis.namedArchitecture.sourceMatches);assert.deepEqual((await reloaded.getVersion('owner',id,2)).files,bad)}finally{await reloaded.flushTraffic()}
  let revision=0;const mutate=async(action,payload)=>{const s=await rt.mutateOperations('owner',id,{action,payload,sourceRevision:3,expectedRevision:revision,requestId:randomUUID()});revision=s.revision;return s};
  await mutate('booking.configure',{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}});await mutate('catalog.create',{name:'QA Instrument',description:'Synthetic',priceMinor:1200,currency:'EUR',stock:4});
  const opts={sourceRevision:3,operationsRevision:revision,expectedRelease:null,includeCatalog:true,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
  for(const path of ['index.html',...c.paths]){const r=await fetch(root+path);assert.equal(r.status,200);const h=await r.text();assert.equal(/<form\b[^>]*\bdata-xs-workflow-form="contact"/u.test(h),path===b.routes[0]);assert.equal(/<form\b[^>]*\bdata-xs-workflow-form="booking"/u.test(h),path===b.routes[1]);assert.equal(h.includes('QA Instrument'),path===b.routes[2]);assert(!/<form\b[^>]*\bdata-order(?:=|\s|>)/u.test(h))}
  await rt.mutatePublication('owner',id,{action:'unpublish',expectedRelease:release.release});for(const path of ['index.html',...c.paths])assert.equal((await fetch(root+path)).status,404);
 });
}
import {cases as formula,brief as formulaBrief} from './fixtures/v15-generative-code-fixtures.mjs';
import {story} from './fixtures/v16-story-fixtures.mjs';
for(const [l,c] of Object.entries(cases)){
 const v=words[l];
 test('natural three-way choice and no invented terminal links '+l,async()=>{
  const {text,routes}=narrative(l),choice={en:'choose between ',sq:'zgjidh midis ',fr:'choisissez entre '}[l],or={en:' or ',sq:' ose ',fr:' ou '}[l],j=v.intro+'"QA three"'+v.begin+'"'+c.pages[0]+'"'+v.then+choice+[c.quote,c.booking,c.catalog].join(or)+'.';
  const r=await generateFromPrompt({name:'QA three options',language:l,prompt:text+'\n'+j},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.deepEqual(r.result.plan.design.siteArchitecture.pages['index.html'][0].links.map(x=>x.path),routes);assert(routes.every(p=>!r.result.plan.design.siteArchitecture.pages[p]));
 });
 test('natural named calculator route links the declared tool and subsequent page '+l,async()=>{
  const k=formula[l],base=formulaBrief(l).split('\n## '+k.journeys)[0]+'\n'+story[l].calculator,j=v.altIntro+'"QA tool"'+v.altBegin+'"'+k.home+'"'+v.then+v.func+'"'+k.title+'"'+v.then+v.goto+'"'+k.contact+'".';
  const dir=await mkdtemp(join(tmpdir(),'xs-v182-tool-')),rt=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,transport)});
  try{const id=(await rt.generate('owner',{name:'QA natural calculator',language:l,prompt:base+'\n'+j})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);const v1=await rt.getVersion('owner',id,1);assert(v1.memory.analysis.namedArchitecture.sourceMatches);assert.equal(v1.memory.analysis.scenarioCoverage.covered,1);assert.equal(v1.memory.origin.namedArchitecture.flows[0].chains[0][1],k.path)}finally{await rt.flushTraffic();await rm(dir,{recursive:true,force:true})}
 });
 test('recognizable incomplete unquoted natural journey fails before core '+l,async()=>{
  let called=0;const r=await generateFromPrompt({name:'QA rejected',language:l,prompt:narrative(l).text+'\n'+v.intro+'QA route'+v.begin+'"'+c.pages[0]+'"'+v.then+c.quote+'.'},{interpret:async()=>{called++;throw Error()},plan:async()=>{called++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(called,0);
 });
}
for(const [l,c] of Object.entries(cases))test('two independent choices converge into four exact bounded paths '+l,async()=>{
 const v=words[l],extra={en:['Gallery','Team'],sq:['Galeria','Ekipi'],fr:['Galerie','Équipe']}[l],pathsExtra={en:['gallery.html','team.html'],sq:['galeria.html','ekipi.html'],fr:['galerie.html','equipe.html']}[l];
 const text=narrative(l).text.replace(/(?:exactly 4 pages|saktësisht 4 faqe|exactement 4 pages)/u,m=>m.replace('4','6')).replace(c.pages.slice(1).join(', ')+'.',c.pages.slice(1).concat(extra).join(', ')+'.');
 const j=v.intro+'"QA four paths"'+v.begin+'"'+c.pages[0]+'"'+v.then+v.either+c.quote+v.or+c.booking+v.then+v.either+v.goto+'"'+extra[0]+'"'+v.or+v.goto+'"'+extra[1]+'"'+v.then+v.end+'.';
 const parsed=parseOutcomeJourneys(text+'\n'+j,l);assert.equal(parsed.flows[0].chains.length,4);const r=await generateFromPrompt({name:'QA two choices',language:l,prompt:text+'\n'+j},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));const p=r.result.plan.design.siteArchitecture.pages;assert.deepEqual(p['index.html'][0].links.map(x=>x.path),c.paths.slice(0,2));for(const path of c.paths.slice(0,2))assert.deepEqual(p[path][0].links.map(x=>x.path),pathsExtra);for(const path of pathsExtra)assert.deepEqual(p[path][0].links.map(x=>x.path),[c.paths[2]]);assert(!p[c.paths[2]]);
});
