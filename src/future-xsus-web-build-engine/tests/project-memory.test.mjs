import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createProposalReceipts,analyzeProject} from '../project-memory.mjs';
import {createVersionStore} from '../version-store.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm,readdir,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Generic'}]}],design:{palette:'studio'}}})};
const prompt='Create a website for a museum. With 3 pages: Home, Visits, Contact. Add reservations only after owner confirmation. No contact forms or online payments. Private QA instruction: unique note ALPHA-PRIVATE.';
const config=(directory)=>({directory,verifyIdentity:async token=>token==='session-a'||token==='session-b'?{id:'owner'}:token==='other'?{id:'other'}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})});
async function setup(t){const directory=await mkdtemp(join(tmpdir(),'xsus-project-memory-'));t.after(()=>rm(directory,{recursive:true,force:true}));const opts=config(directory),runtime=await createPersistentRuntime(opts);const created=await runtime.generate('session-a',{prompt,name:'QA Memory',language:'en'}),id=created.job.id,files=importArchive((await runtime.download('session-a',id)).archive).files;await runtime.saveVersion('session-a',id,files,0);return {directory,opts,runtime,id,files}}
const getReq=(files,revision,prompt,focus)=>({name:'QA Memory',language:'en',files,expectedRevision:revision,prompt,executionAllowed:false,...(focus!==undefined?{focus}:{})});
const page=(name,path='visits.html')=>({kind:'page',path,name});
const server=async(t,runtime)=>{
 const gateway=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>gateway.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+gateway.server.address().port;
 const close=()=>new Promise(r=>{gateway.server.close(r);gateway.server.closeAllConnections()});t.after(close);
 const call=(token,p,body)=>fetch(base+p,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 return {call,close,base};
};
test('existing website is analyzed from actual source and structured initial requirements without saving raw prompt',async t=>{
 const {runtime,id,directory}=await setup(t),v=await runtime.getVersion('session-a',id,1),m=v.memory;
 assert.equal(m.projectId,id);assert.equal(m.revision,1);assert.equal(m.focusManaged,true);assert.equal(m.focus,null);assert.equal(m.lastChange.kind,'generated');
 assert.deepEqual(m.origin.declaredPages,['Home','Visits','Contact']);assert.ok(m.origin.required.includes('booking'));assert.ok(m.origin.excluded.includes('contact'));assert.ok(m.origin.conditions.includes('booking'));assert.equal(m.analysis.pageCount,3);assert.equal(m.analysis.features.booking,true);assert.equal(m.analysis.features.contact,false);assert.ok(m.analysis.excluded.includes('contact'));assert.equal(m.analysis.valid,true);
 assert.equal(JSON.stringify(m).includes('ALPHA-PRIVATE'),false);assert.equal(m.publicAccess,false);
 const [owner]=await readdir(join(directory,'versions'));const disk=await readFile(join(directory,'versions',owner,id+'.json'),'utf8');assert.equal(disk.includes('ALPHA-PRIVATE'),false);
});
test('two independent credentials and a restarted server resume only accepted focus and scope on this page',async t=>{
 const {runtime,opts,id,files}=await setup(t);
 const first=await server(t,runtime),path='/projects/'+id;
 let response=await first.call('session-a',path+'/regenerate',getReq(files,1,'Rename page Visits to Guided visits'));assert.equal(response.status,200,await response.clone().text());
 const draft=await response.json();assert.match(draft.proposalId,/^[a-f0-9-]{36}$/);assert.deepEqual(draft.focus,page('Guided visits'));
 let one=await (await first.call('session-b',path+'/versions/1')).json();assert.equal(one.memory.focus,null);assert.equal(one.memory.lastChange.kind,'generated');assert.equal(one.files['visits.html'],files['visits.html']);
 response=await first.call('session-a',path+'/versions',{files:draft.files,expectedRevision:1,proposalId:draft.proposalId});assert.equal(response.status,201,await response.clone().text());const saved=await response.json();
 assert.deepEqual(saved.memory.focus,page('Guided visits'));assert.equal(saved.memory.lastChange.kind,'targeted-edit');assert.deepEqual(saved.memory.lastChange.operations,[{kind:'rename-page',path:'visits.html'}]);
 const restarted=await createPersistentRuntime(opts),second=await server(t,restarted);const v2=await (await second.call('session-b',path+'/versions/2')).json();
 assert.deepEqual(v2.memory.focus,page('Guided visits'));assert.match(v2.memory.analysis.pages.find(p=>p.path==='visits.html').title,/Guided visits/);
 response=await second.call('session-b',path+'/regenerate',getReq(v2.files,2,'Add a section "Opening details" on this page: "Supplied opening information."'));
 assert.equal(response.status,200,await response.clone().text());const follow=await response.json();assert.deepEqual(follow.focus,{kind:'section',path:'visits.html',name:'Opening details'});
 assert.match(follow.files['visits.html'],/Supplied opening information/);assert.equal(follow.files['index.html'],v2.files['index.html']);assert.equal(follow.files['contact.html'],v2.files['contact.html']);
 response=await second.call('session-b',path+'/versions',{files:follow.files,expectedRevision:2,proposalId:follow.proposalId});assert.equal(response.status,201);const final=await restarted.getVersion('session-a',id,3);assert.deepEqual(final.memory.focus,follow.focus);assert.ok(final.memory.analysis.pages.find(p=>p.path==='visits.html').sections.includes('Opening details'));
});
test('receipt binds candidate, owner, project and revision; reject, clear and restore do not leak stale focus',async t=>{
 const {runtime,id,files,opts}=await setup(t),{call}=await server(t,runtime),path='/projects/'+id;
 const initial=await (await call('session-a',path+'/regenerate',getReq(files,1,'Rename page Visits to Guided visits'))).json();
 assert.equal((await call('other',path+'/versions',{files:initial.files,expectedRevision:1,proposalId:initial.proposalId})).status,404);
 assert.equal((await call('session-a',path+'/versions',{files:{...initial.files,'visits.html':initial.files['visits.html'].replace('Guided visits','Changed without review')},expectedRevision:1,proposalId:initial.proposalId})).status,409);
 assert.equal((await runtime.listVersions('session-a',id)).revision,1);
 assert.equal((await call('session-a',path+'/versions',{files:initial.files,expectedRevision:1,proposalId:initial.proposalId})).status,201);
 const v2=await runtime.getVersion('session-b',id,2);
 const second=await (await call('session-b',path+'/regenerate',getReq(v2.files,2,'Make it more elegant'))).json();
 assert.equal((await call('session-a',path+'/memory/clear',{expectedRevision:2})).status,200);
 const clear=await runtime.getVersion('session-b',id,2);assert.equal(clear.memory.focus,null);assert.deepEqual(clear.files,v2.files);
 assert.equal((await call('session-b',path+'/versions',{files:second.files,expectedRevision:2,proposalId:second.proposalId})).status,409);
 assert.equal((await call('session-b',path+'/regenerate',getReq(v2.files,2,'Change its title to New'))).status,422);
 assert.equal((await call('session-b',path+'/regenerate',getReq(v2.files,2,'Make it more elegant',v2.memory.focus))).status,409);
 const next=await (await call('session-b',path+'/regenerate',getReq(v2.files,2,'Rename page Guided visits to Visits again'))).json();assert.equal((await call('session-b',path+'/versions',{files:next.files,expectedRevision:2,proposalId:next.proposalId})).status,201);
 await runtime.restoreVersion('session-a',id,1,3);
 const restored=await (await createPersistentRuntime(opts)).getVersion('session-b',id,4);
 assert.deepEqual(restored.files,files);assert.equal(restored.memory.focus,null);assert.equal(restored.memory.lastChange.kind,'restore');assert.equal(restored.memory.lastChange.restoredFrom,1);assert.deepEqual(restored.memory.origin.declaredPages,['Home','Visits','Contact']);
});
test('manual source saves clear focus but preserve initial requirements; independent project and trash access isolated',async t=>{
 const {runtime,id,files}=await setup(t);
 const draft=await runtime.proposeVersion('session-a',id,getReq(files,1,'Rename page Visits to Guided visits'));await runtime.saveVersion('session-a',id,draft.files,1,draft.proposalId);
 const manual={...draft.files,'visits.html':draft.files['visits.html'].replaceAll('Guided visits','Renamed manually')};await runtime.saveVersion('session-a',id,manual,2);
 const read=await runtime.getVersion('session-b',id,3);assert.equal(read.memory.focus,null);assert.equal(read.memory.lastChange.kind,'manual');assert.deepEqual(read.memory.origin.declaredPages,['Home','Visits','Contact']);assert.equal(read.memory.analysis.pages.find(p=>p.path==='visits.html').title,'Renamed manually');
 const other=await runtime.generate('session-a',{prompt,name:'QA Another',language:'en'}),otherFiles=importArchive((await runtime.download('session-a',other.job.id)).archive).files;await runtime.saveVersion('session-a',other.job.id,otherFiles,0);
 assert.equal((await runtime.getVersion('session-b',other.job.id,1)).memory.focus,null);
 await assert.rejects(runtime.getVersion('other',id,3),/Not found/);
 const job=await runtime.get('session-a',id);await runtime.manageProject('session-a',id,{action:'trash',expectedRevision:job.revision,approved:true});await assert.rejects(runtime.getVersion('session-b',id,3),/Not found/);
});
test('pending receipt expiry and memory integrity tampering are detected',async t=>{
 let clock=0;const receipts=createProposalReceipts({clock:()=>clock,ttlMs:100,max:2}),before={'index.html':'<html><title>A</title><body><main><h1>A</h1></main></body></html>'},files={'index.html':before['index.html'].replaceAll('>A<','>B<')};
 const result={baseRevision:1,files,mode:'targeted-edit',operations:[{kind:'rename-page',path:'index.html'}],focus:{kind:'page',path:'index.html',name:'B'},reviewRequired:true,executable:false,publicationAuthorized:false};
 const id=receipts.issue({owner:'owner',projectId:'p',revision:1,before,result});
 assert.equal(receipts.get(id,{owner:'owner',projectId:'p',revision:1,files}).focus.name,'B');clock=101;assert.throws(()=>receipts.get(id,{owner:'owner',projectId:'p',revision:1,files}),/Proposal expired/);
 const directory=await mkdtemp(join(tmpdir(),'xsus-memory-integrity-'));t.after(()=>rm(directory,{recursive:true,force:true}));const s=createVersionStore({directory,verifyIdentity:async()=>({id:'owner'})});
 await s.save('a','p',files,0,{kind:'targeted-edit',focus:result.focus,operations:result.operations,changedPaths:['index.html'],restoredFrom:null});
 const [owner]=await readdir(directory),path=join(directory,owner,'p.json'),disk=JSON.parse(await readFile(path,'utf8'));disk.versions[0].context.focus.name='Tampered';await writeFile(path,JSON.stringify(disk));await assert.rejects(s.get('a','p',1),/Integrity failure/);
});
test('legacy saved source without memory remains readable; static analysis ignores script labels',async()=>{
 const source={'index.html':'<!doctype html><html lang="en"><head><title>Home</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><main><h1>Home</h1><section><h2>Visible</h2><article><h3>Card</h3></article></section><script>const text="<h2>Fake</h2>"</script></main></body></html>'};
 const a=analyzeProject(source);assert.deepEqual(a.pages[0].sections,['Visible']);assert.deepEqual(a.pages[0].cards,['Card']);
});
test('a project saved by the old version format opens with derived analysis, no invented history',async t=>{
 const {runtime,opts,directory,id}=await setup(t);const [owner]=await readdir(join(directory,'versions'));const path=join(directory,'versions',owner,id+'.json');
 const disk=JSON.parse(await readFile(path,'utf8'));delete disk.tenantSeal;delete disk.origin;delete disk.initialDigest;delete disk.originSha256;delete disk.versions[0].context;delete disk.versions[0].contextSha256;await writeFile(path,JSON.stringify(disk));
 const reopened=await (await createPersistentRuntime(opts)).getVersion('session-b',id,1);assert.equal(reopened.memory.focusManaged,false);assert.equal(reopened.memory.focus,null);assert.equal(reopened.memory.lastChange,null);assert.equal(reopened.memory.origin,null);assert.equal(reopened.memory.analysis.pageCount,3);
});
