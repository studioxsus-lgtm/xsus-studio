import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {analyzeDeepPromptOutline,verifyDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {collectionSourceState,validCollectionSchema} from '../collection-source.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {importArchive} from '../archive-import.mjs';
import {cases,brief,transport} from './fixtures/v16-relations-fixtures.mjs';
for(const [l,c] of Object.entries(cases))test('multilingual many-to-many contract and grouped reports '+l,async()=>{
 const p=brief(l),o=analyzeDeepPromptOutline(p,l);assert(!o.questions,JSON.stringify(o.questions));
 const [a,b,x]=o.logic.collections.map(c=>c.schema);const [ak,bk,_,calc]=c.keys;
 assert(validCollectionSchema(x));assert.equal(x.fields[0].type,'reference');assert.equal(x.fields[1].type,'reference');assert.deepEqual(x.uniqueGroups,[[ak,bk]]);assert.equal(x.reports[0].groupBy,ak);assert.equal(x.reports[1].groupBy,bk);assert.deepEqual(x.fields.at(-1).program,['$'+c.keys[2],8,'min']);
 const r=await generateFromPrompt({name:'QA V16.5',language:l,prompt:p},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
 assert(verifyDeepPromptOutline(files,o,l,'QA V16.5'));const s=collectionSourceState(files);assert(s.ok);assert.equal(s.records.length,3);assert.equal(s.records.find(z=>z.schema.title===a.title).id,x.fields[0].target);assert.equal(s.records.find(z=>z.schema.title===b.title).id,x.fields[1].target);
});
const p=brief('en');
for(const [i,input] of [p.replace('required reference to Workshops','optional reference to Workshops'),p.replace('required reference to Tools by Code','required reference to Missing by Code'),p.replace('grouped by Workshop','grouped by Hours'),p.replace('grouped by Tool','grouped by Missing'),p.replace('private data collection called Assignments','public request data collection called Assignments'),p.replace('Make Code unique.','Make Missing unique.'),p.replace('Workshops by Code','Assignments by Code')].entries())test('invalid grouped relation rejected before upstream '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',language:'en',prompt:input},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0)
});
for(const [l,c] of Object.entries(cases))test('real authenticated many-to-many API, group totals, protected parents and persistence '+l,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v165-')),ids=Object.fromEntries(['owner','other','employee'].map(k=>[k,randomUUID()])),config={directory,verifyIdentity:async token=>ids[token]?{id:ids[token]}:null,generate:input=>generateFromPrompt(input,transport)};
 const rt=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:rt,admission:createAdmission({limit:500,maxActive:8})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const request=(path,{token='owner',method='GET',body,headers={}}={})=>fetch(origin+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});
 const generated=await request('/projects',{method:'POST',body:{name:'Relational QA '+l,language:l,prompt:brief(l)}});assert.equal(generated.status,201,await generated.clone().text());const id=(await generated.json()).job.id;
 const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const path='/projects/'+id+'/collections',get=async()=>await (await request(path)).json();let state=await get();
 const [a,b]=c.parents.map(title=>state.collections.find(x=>x.schema.title===title)),child=state.collections.find(x=>x.schema.title===c.child),[ak,bk,hk,ck]=c.keys,code=a.schema.fields[0].key;
 const cid=child.id,reportUrl=path+'/'+cid+'/reports/',run=(i,token='owner')=>request(reportUrl+c.reportIds[i],{token});
 const col=id=>state.collections.find(x=>x.id===id);
 const mutate=(id,action,payload,old=state,requestId=randomUUID())=>request(path,{method:'POST',body:{action,payload,collectionId:id,requestId,sourceRevision:1,expectedRevision:old.revision}});
 const write=async(id,action,payload)=>{const r=await mutate(id,action,payload);assert.equal(r.status,200,await r.clone().text());state=await r.json();return col(id)};
 const create=async(id,values)=>{const x=await write(id,'create',{values});return x.records.at(-1).id};
 const approve=(id,row)=>write(id,'review',{id:row,status:'approved'});
 const unchanged=async(id,action,payload,status)=>{const before=await get(),r=await mutate(id,action,payload);assert.equal(r.status,status,await r.clone().text());assert.deepEqual(await get(),before)};
 assert.equal((await run(0,null)).status,401);assert.equal((await run(0,'other')).status,404);
 assert.deepEqual(col(cid).reports.map(r=>r.rows),[[],[]]);
 const parents=[],tools=[];
 for(const n of ['A','B','C']){const row=await create(a.id,{[code]:'Workshop '+n});await approve(a.id,row);parents.push(row)}
 for(const n of ['X','Y','Z']){const row=await create(b.id,{[code]:'Tool '+n});await approve(b.id,row);tools.push(row)}
 const pending=await create(b.id,{[code]:'Pending tool'});
 const expected=(x,y)=>[{id:c.reportIds[0],rows:parents.map((group,i)=>({group,count:x[i][0],value:x[i][1]}))},{id:c.reportIds[1],rows:tools.map((group,i)=>({group,count:y[i],value:y[i]}))}];
 const empty=expected([[0,0],[0,0],[0,0]],[0,0,0]);assert.deepEqual(col(cid).reports,empty);
 const input=(i,j,n)=>({[ak]:parents[i],[bk]:tools[j],[hk]:n});
 await unchanged(cid,'create',{values:{...input(0,0,10),[bk]:pending}},409);
 await unchanged(cid,'create',{values:{...input(0,0,10),[bk]:parents[0]}},409);
 await unchanged(cid,'create',{values:{...input(0,0,10),[ck]:99}},400);
 const ax=await create(cid,input(0,0,10)),ay=await create(cid,input(0,1,3)),bx=await create(cid,input(1,0,5));
 assert.equal(col(cid).records[0].values[ck],8);
 assert.deepEqual(col(cid).reports,empty);await unchanged(cid,'create',{values:input(0,0,8)},409);
 for(const row of [ax,ay,bx])await approve(cid,row);
 const full=expected([[2,11],[1,5],[0,0]],[2,1,0]);assert.deepEqual(col(cid).reports,full);
 for(let i=0;i<2;i++){const res=await run(i);assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');const report=await res.json();assert.deepEqual(report.rows,full[i].rows);assert(!JSON.stringify(report).includes('Workshop A'))}
 await unchanged(a.id,'delete',{id:parents[0],approved:true},409);await unchanged(b.id,'delete',{id:tools[0],approved:true},409);
 await write(cid,'delete',{id:ax,approved:true});assert.deepEqual(col(cid).reports,expected([[1,3],[1,5],[0,0]],[1,1,0]));assert.equal(col(a.id).records.length,3);assert.equal(col(b.id).records.length,4);assert.deepEqual(col(cid).records.map(r=>r.id),[ay,bx]);await unchanged(b.id,'delete',{id:tools[0],approved:true},409);
 // Zero-group removal alters only the read model, not child rows.
 await write(b.id,'delete',{id:tools[2],approved:true});tools.pop();assert.deepEqual(col(cid).reports,expected([[1,3],[1,5],[0,0]],[1,1]));
 const access=await rt.getAccess('owner',id);await rt.mutateAccess('owner',id,{action:'grant',accountId:ids.employee,role:'employee',collectionIds:[a.id,b.id,cid],expectedRevision:access.revision,sourceRevision:1,approved:true});
 assert.equal((await run(0,'employee')).status,404);const portal=await rt.getPortal('employee',id);assert(portal.collections.every(x=>!x.reports&&!x.schema.reports));
 await rt.flushTraffic();const reopened=await createPersistentRuntime(config);assert.deepEqual((await reopened.getCollections('owner',id)).collections,state.collections);await reopened.flushTraffic();
 const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
 const html=await (await request('/sites/'+id+'/'+c.path,{token:null})).text();assert(!html.includes(cid)&&!html.includes(c.reportIds[0])&&!html.includes('Workshop A')&&!html.includes('Tool X'));
 await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});assert.equal((await request('/sites/'+id+'/'+c.path,{token:null})).status,404);
 const qa=await rt.testCollections('owner',id,{sourceRevision:1});assert.equal(qa.status,'passed',JSON.stringify(qa.tests));assert(qa.tests.some(r=>r.code==='owner-report-results'&&r.status==='passed'));
});
