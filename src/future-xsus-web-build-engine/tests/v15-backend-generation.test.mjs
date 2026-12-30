import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {analyzeDeepPromptOutline,verifyDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {collectionSourceState,validateCollectionValues,validCollectionSchema,schemaFingerprint} from '../collection-source.mjs';
import {collectionReportRows} from '../collection-reports.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {cases,brief,data,transport} from './fixtures/v15-backend-generation-fixtures.mjs';
const number=n=>Number(n.toPrecision(12)),expected=(c,approved,pending)=>[
 {id:c.reportId,rows:c.groups.map((group,i)=>({group,count:approved.includes(i)?1:0,value:approved.includes(i)?c.rows[i].total:0}))},
 {id:c.averageId,rows:[{group:null,count:approved.length,value:approved.length?number(approved.reduce((v,i)=>v+c.rows[i].total,0)/approved.length):null}]},
 {id:c.pendingId,rows:[{group:null,count:pending,value:pending}]}
];
for(const [l,c] of Object.entries(cases))test('new calculation and report definitions compile to canonical private schema '+l,async()=>{
 const p=brief(l),outline=analyzeDeepPromptOutline(p,l);assert(!outline.questions,JSON.stringify(outline.questions));const schema=outline.logic.collections[0].schema;
 assert(validCollectionSchema(schema));assert.equal(schema.reports.length,3);assert.equal(schema.reports[0].groupBy,c.fields[1]);assert.equal(schema.reports[0].field,schema.fields.at(-1).key);assert.equal(schema.fields.at(-1).program.at(-2),c.factor);
 for(const [i,row] of c.rows.entries())assert.equal(validateCollectionValues(schema,data(c,i))[schema.fields.at(-1).key],row.total);
 assert.throws(()=>validateCollectionValues(schema,{...data(c,0),[schema.fields.at(-1).key]:0}),/Invalid collection data/);
 const r=await generateFromPrompt({name:'QA V15.4',language:l,prompt:p},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
 assert(verifyDeepPromptOutline(files,outline,l,'QA V15.4'));const state=collectionSourceState(files);assert(state.ok);assert.deepEqual(state.records[0].schema,schema);assert.equal(state.records[0].path,c.path);
 assert.notEqual(schemaFingerprint(schema),schemaFingerprint(Object.fromEntries(Object.entries(schema).filter(([k])=>k!=='reports'))));
 const tampered={...files,[c.path]:files[c.path].replace(c.report,c.report+' changed')};assert(!collectionSourceState(tampered).ok);
});
const p=brief('en');
for(const [i,bad] of [
 p.replace('private data collection','public request data collection'),
 p.replace('summing Total','summing Code'),
 p.replace('summing Total','summing Missing'),
 p.replace('grouped by Method','grouped by Code'),
 p.replace('Method as a required choice','Method as an optional choice'),
 p.replace('for approved records','for unknown records'),
 p.replace('by summing Total','by executing SQL'),
 p.replace('Average approved','Approved totals'),
 p.replace('Pending count','constructor'),
 p.replace('Create an owner report called Pending count by counting pending records.','Create an owner report called Pending count by counting pending records.\n- Create an owner report called Fourth by counting approved records.'),
 p.replace('Create an owner report called Pending count by counting pending records.','Create an owner report called Pending count.'),
 p.replace('Use constant Factor = 0.9.','Use constant Factor = 0.9.\n- Use constant Factor = 1.1.'),
 p.replace('Use constant Factor = 0.9.','Use constant Rate = 0.9.').replace('* Factor.','* Rate.'),
 p.replace('* Factor.','* 0.9.'),
 p.replace('* Factor.','* fetch().'),
 p.replace('* Factor.','* Total.'),
 p.replace('Manage the collection on the Requests page.', 'Manage the collection on the Missing page.'),
 p.replace('Create an owner report called Approved totals by summing Total for approved records grouped by Method.','Create a public report called Approved totals by summing Total for approved records grouped by Method.')
].entries())test('invalid report or code rejects before upstream '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',language:'en',prompt:bad},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);
});
test('all supported report operations explicitly resolve status and grouping; no undefined numeric aggregate',()=>{
 const schema={version:1,title:'Report source',access:'private',fields:[{key:'amount',label:'Amount',type:'decimal',required:true,min:0,max:100},{key:'kind',label:'Kind',type:'choice',required:true,options:['A','B']}],unique:[],limit:10,reports:[{id:'min',title:'Min',operation:'minimum',field:'amount',status:'approved',groupBy:'kind'},{id:'max',title:'Max',operation:'maximum',field:'amount',status:'all',groupBy:null},{id:'avg',title:'Avg',operation:'average',field:'amount',status:'pending',groupBy:null}]};
 assert(validCollectionSchema(schema));
 const rows=[{status:'approved',values:{amount:4,kind:'A'}},{status:'approved',values:{amount:3,kind:'A'}},{status:'rejected',values:{amount:9,kind:'B'}}];
 assert.deepEqual(collectionReportRows(schema,schema.reports[0],rows),[{group:'A',count:2,value:3},{group:'B',count:0,value:null}]);
 assert.deepEqual(collectionReportRows(schema,schema.reports[1],rows),[{group:null,count:3,value:9}]);
 assert.deepEqual(collectionReportRows(schema,schema.reports[2],rows),[{group:null,count:0,value:null}]);
});
test('real owner-only HTTP report endpoints, guarded writes, approvals, persistence and public isolation in SQ/EN/FR',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v154-')),ids=Object.fromEntries(['owner','other','employee'].map(k=>[k,randomUUID()])),config={directory,verifyIdentity:async token=>ids[token]?{id:ids[token]}:null,generate:input=>generateFromPrompt(input,transport)};
 const rt=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime:rt,allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const request=(path,{token='owner',method='GET',body,headers={}}={})=>fetch(origin+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});
 for(const [l,c] of Object.entries(cases)){
  const generated=await request('/projects',{method:'POST',body:{name:'Backend QA '+l,language:l,prompt:brief(l)}});assert.equal(generated.status,201,await generated.clone().text());const id=(await generated.json()).job.id;
  const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const path='/projects/'+id+'/collections',get=async()=>await (await request(path)).json();let state=await get(),col=state.collections[0],total=col.schema.fields.at(-1).key;
  const route=path+'/'+col.id+'/reports/',run=async(report,token='owner')=>request(route+report,{token});
  const mutate=(action,payload,old=state)=>request(path,{method:'POST',body:{action,payload,collectionId:col.id,requestId:randomUUID(),sourceRevision:1,expectedRevision:old.revision}});
  assert.equal(state.backendReportVersion,1);assert.deepEqual(col.reports,expected(c,[],0));assert.equal((await run(c.reportId,null)).status,401);assert.equal((await run(c.reportId,'other')).status,404);assert.equal((await run('unknown_report')).status,404);assert.equal((await request(route+c.reportId,{method:'POST',body:{}})).status,405);assert.equal((await request(route+c.reportId,{headers:{Origin:'https://evil.invalid'}})).status,403);
  const invalid=await mutate('create',{values:{...data(c,0),[c.fields.at(-1)]:c.rows[0].total-1}});assert.equal(invalid.status,422);assert.deepEqual(await get(),state);
  const forged=await mutate('create',{values:{...data(c,0),[total]:0}});assert.equal(forged.status,400);assert.deepEqual(await get(),state);
  for(let i=0;i<3;i++){const res=await mutate('create',{values:data(c,i)});assert.equal(res.status,200,await res.clone().text());state=await res.json();assert.equal(state.collections[0].records[i].values[total],c.rows[i].total)}
  assert.deepEqual(state.collections[0].reports,expected(c,[],3));
  for(let i=0;i<2;i++){const res=await mutate('review',{id:state.collections[0].records[i].id,status:'approved'});assert.equal(res.status,200,await res.clone().text());state=await res.json()}
  assert.deepEqual(state.collections[0].reports,expected(c,[0,1],1));
  for(const [i,def] of col.schema.reports.entries()){const res=await run(def.id);assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');const report=await res.json();assert.deepEqual(report,{version:1,publicAccess:false,sourceRevision:1,revision:state.revision,collectionId:col.id,report:def,rows:expected(c,[0,1],1)[i].rows});assert(!JSON.stringify(report).includes(c.rows[0].input[0]))}
  const access=await rt.getAccess('owner',id);await rt.mutateAccess('owner',id,{action:'grant',accountId:ids.employee,role:'employee',collectionIds:[col.id],expectedRevision:access.revision,sourceRevision:1,approved:true});assert.equal((await run(c.reportId,'employee')).status,404);const portal=await rt.getPortal('employee',id);assert(!portal.collections[0].reports&&!portal.collections[0].schema.reports);
  await rt.flushTraffic();const reopened=await createPersistentRuntime(config);assert.deepEqual((await reopened.getCollections('owner',id)).collections,state.collections);await reopened.flushTraffic();
  const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),html=await (await request('/sites/'+id+'/'+c.path,{token:null})).text();assert(!html.includes(c.report)&&!html.includes(col.id)&&!html.includes(c.rows[0].input[0]));
  assert.equal((await request('/sites/'+id+'/collections/'+col.id+'/reports/'+c.reportId,{token:null})).status,404);await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});assert.equal((await request('/sites/'+id+'/'+c.path,{token:null})).status,404);
  const qa=await rt.testCollections('owner',id,{sourceRevision:1});assert.equal(qa.status,'passed',JSON.stringify(qa.tests));assert(qa.tests.some(r=>r.code==='owner-report-results'&&r.status==='passed'));assert(qa.tests.some(r=>r.code==='owner-report-access'&&r.status==='passed'));
 }
});
test('natural average synonyms and minimum or maximum specify exact numeric operation',()=>{
 for(const [l,from,to] of [['en','averaging Total','calculating the average of Total'],['sq','mesatarizuar Totali','llogaritur mesataren e Totali'],['fr','moyennant Total','calculant la moyenne de Total']]){
  const o=analyzeDeepPromptOutline(brief(l).replace(from,to),l);assert(!o.questions,JSON.stringify(o.questions));assert.equal(o.logic.collections[0].schema.reports[1].operation,'average')
 }
 for(const [from,to,operation] of [['averaging Total','finding the minimum of Total','minimum'],['averaging Total','finding the maximum of Total','maximum']]){const o=analyzeDeepPromptOutline(p.replace(from,to),'en');assert(!o.questions);assert.equal(o.logic.collections[0].schema.reports[1].operation,operation)}
});
