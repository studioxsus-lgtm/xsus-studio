import assert from 'node:assert/strict';import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {tmpdir} from 'node:os';import {createServer} from 'node:http';import {chromium} from 'playwright-core';import chromiumBinary from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {importArchive} from '../archive-import.mjs';import {collectionSourceState} from '../collection-source.mjs';import {componentState} from '../component-synthesis.mjs';import {filterAnalysis} from '../filter-synthesis.mjs';import {programAnalysis} from '../program-source.mjs';import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';import {createTransferBehaviorPlan,transferCaseCount} from '../transfer-behavior.mjs';import {sourceDigest} from '../project-memory.mjs';import {productionCases} from './fixtures/v9-production-verification-fixtures.mjs';import {transport} from './fixtures/v9-typed-program-fixtures.mjs';import {evaluateV9ProductionBenchmark} from '../v9-production-verification-gate.mjs';
const main=resolve(process.argv[2]??'/tmp/xsus-v912-main'),output=resolve(process.argv[3]??'/tmp/xsus-v912-report.json'),only=process.argv[4],dir=await mkdtemp(join(tmpdir(),'xsus-v912-'));
const config={directory:dir,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name??'QA',language:input.language})({...input,revision:input.expectedRevision})},rt=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:rt,maxBodyBytes:1048576});
const host=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.setHeader('content-type','text/html');res.end('<!doctype html><html lang="en"><head><title>QA</title></head><body></body></html>');return}if(!/^\/assets\/js\/xsus-web\/workspace\/[a-zA-Z0-9_-]+\.mjs$/.test(u.pathname)){res.writeHead(404);res.end();return}res.setHeader('content-type','text/javascript');res.end(await readFile(join(main,u.pathname)))}catch{res.writeHead(404);res.end()}});
await Promise.all([new Promise(r=>server.listen(0,'127.0.0.1',r)),new Promise(r=>host.listen(0,'127.0.0.1',r))]);const origin='http://127.0.0.1:'+server.address().port,ui='http://127.0.0.1:'+host.address().port,browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true}),rows=[];
const pathsOf=files=>Object.keys(files).filter(p=>p.endsWith('.html')).sort();
function contract(files){
 const paths=pathsOf(files),programs=programAnalysis(files),collections=collectionSourceState(files),components=paths.flatMap(p=>componentState(files,p).blocks),filters=filterAnalysis(files);
 assert(collections.ok);assert(!programs||programs.complete);assert(filters.every(f=>f.connected));
 return {pageCount:paths.length,programs:programs?.total??0,collections:collections.total,components:components.length,filters:filters.length,linked:(programs?.programs??[]).filter(p=>p.link?.direction==='send').length};
}
function verifyExpected(files,c){const actual=contract(files);for(const [k,v] of Object.entries(actual))assert.equal(v,c.expected[k],c.id+' '+k);return actual}
function expectedCases(files){let functions=0,transfers=0;for(const path of pathsOf(files)){const plan=createInteractiveBehaviorPlan(files,path);assert.equal(plan.summary.sourceProblems,0);assert.equal(plan.summary.inconclusive,0);functions+=plan.summary.caseCount*3;for(const edge of createTransferBehaviorPlan(files,path)?.edges??[])transfers+=transferCaseCount(edge)*3;}return {functions,transfers}}
function options(revision,release=null){return {sourceRevision:revision,operationsRevision:0,expectedRelease:release,includeCatalog:false,includeOrders:false,indexable:false}}
async function json(response,status){assert.equal(response.status,status,await response.clone().text());return response.json()}
function request(id,path,body,token='owner'){return fetch(origin+'/projects/'+id+'/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})}
async function propose(id,c,files,revision,prompt){return json(await request(id,'regenerate',{name:c.name,prompt,language:c.language,expectedRevision:revision,files,executionAllowed:false,verifyProposal:true}),200)}
async function browserCandidate(id,c,candidate,revision,prompt,original){
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(ui);
 try{
  await page.exposeFunction('fetchDevelopmentQA',async(qid,body)=>{assert.equal(qid,id);return json(await request(id,'regenerate/quality',{proposalId:body.proposalId,sourceRevision:body.sourceRevision,paths:body.paths,files:candidate.files}),200)});
  await page.exposeFunction('getDevelopmentVersions',async()=>rt.listVersions('owner',id));await page.exposeFunction('getDevelopmentVersion',async revision=>rt.getVersion('owner',id,revision));
  await page.exposeFunction('saveDevelopmentVersion',async(files,expectedRevision,proposalId,qualityReceipt)=>json(await request(id,'versions',{files,expectedRevision,proposalId,qualityReceipt}),201));
  const result=await page.evaluate(async({id,original,prompt,candidate,language,revision})=>{
   document.documentElement.lang=language;const {createWorkspaceController}=await import('/assets/js/xsus-web/workspace/workspace-controller.mjs'),{mountQualityAudit}=await import('/assets/js/xsus-web/workspace/quality-audit-view.mjs'),{proposalQualityPassed,qualityInput}=await import('/assets/js/xsus-web/workspace/proposal-quality.mjs');
   const ws=createWorkspaceController({versions:{list:()=>window.getDevelopmentVersions(),get:(_,r)=>window.getDevelopmentVersion(r),save:(_,f,e,p,q)=>window.saveDevelopmentVersion(f,e,p,q)},propose:async()=>candidate});
   await ws.open(id);await ws.prepare(prompt);const s=ws.snapshot(),proposal=s.proposal,input=qualityInput(proposal,revision);
   const audit=await new Promise(resolve=>{const view=mountQualityAudit({document,fetchBatch:window.fetchDevelopmentQA,onUpdate:r=>{if(r.status!=='running'){resolve(r);view.dispose()}}});view.start({id,input,pages:proposal.qualityVerification.pages})});
   const passed=proposalQualityPassed(proposal,id,revision,audit),unchanged=JSON.stringify(ws.snapshot().source.files)===JSON.stringify(original);if(!passed)return {passed,audit,unchanged};
   const saved=await ws.acceptAndSave(proposal.baseRevision,audit);return {passed,unchanged,audit,revision:saved.revision,evidence:saved.memory.lastChange.development};
  },{id,original,prompt,candidate,language:c.language,revision});
  assert(result.passed,JSON.stringify(result.audit?.rows.filter(r=>r.status!=='passed')).slice(0,2000));assert(result.unchanged);assert.equal(result.revision,revision+1);assert.equal(result.evidence.candidateDigest,sourceDigest(candidate.files));assert.equal(result.evidence.backendChecks,candidate.developmentCycle.backend.counts.passed);assert.equal(errors.length,0,errors.join(';'));
  const counts=expectedCases(candidate.files),views=result.audit.rows.length,functions=result.audit.rows.reduce((n,r)=>n+(r.behavior?.passed??0),0),transfers=result.audit.rows.flatMap(r=>r.transferChecks??[]).reduce((n,r)=>n+r.passed,0);
  assert.equal(views,c.expected.pageCount*3);assert.equal(functions,counts.functions);assert.equal(transfers,counts.transfers);
  return {views,viewsPassed:result.audit.rows.filter(r=>r.status==='passed').length,functions,expectedFunctions:counts.functions,transfers,expectedTransfers:counts.transfers,browserErrors:errors.length};
 }finally{await page.close()}
}
async function execute(c){
 const row={id:c.id,sector:c.sector,family:c.family,language:c.language,status:'failed',stage:'generate'},id=(await rt.generate('owner',c)).job.id,source=importArchive((await rt.download('owner',id)).archive).files;
 row.pages=pathsOf(source).length;verifyExpected(source,c);await rt.saveVersion('owner',id,source,0);
 const prior=await rt.getVersion('owner',id,1);assert.equal(prior.memory.origin.declaredCount,c.expected.pageCount);assert(prior.memory.analysis.valid);assert(prior.memory.origin.excluded.includes('payments'));
 const records=(await rt.getCollections('owner',id)).collections;
 row.stage='original-backend';const originalCheck=await rt.checkPublication('owner',id,options(1));assert(originalCheck.ready,JSON.stringify(originalCheck.issues));assert.equal(originalCheck.backendVerification.status,'passed');row.originalBackendPassed=true;
 row.stage='candidate';const candidate=await propose(id,c,source,1,c.edit);assert(candidate.developmentCycle.readyForBrowser,JSON.stringify(candidate.qualityVerification));assert.equal(candidate.developmentCycle.sourceDigest,sourceDigest(source));assert.equal(candidate.developmentCycle.candidateDigest,sourceDigest(candidate.files));assert(candidate.operations.some(o=>o.kind===c.expected.operation));verifyExpected(candidate.files,c);
 const schemas=f=>collectionSourceState(f).records.map(({id,schema,path,block})=>({id,schema,path,block}));assert.deepEqual(schemas(candidate.files),schemas(source));
 if(c.expected.operation==='program-range'){assert(programAnalysis(candidate.files).programs.some(p=>p.inputs.some(i=>i.domain?.max===25)));}else{assert(pathsOf(candidate.files).some(p=>componentState(candidate.files,p).blocks.some(b=>b.kind==='table'&&b.sortable)))}
 const backend=candidate.developmentCycle.backend;assert.equal(backend.status,'passed');assert.equal(backend.collections,c.expected.collections);assert(backend.counts.passed>=c.expected.minBackend);
 Object.assign(row,{contractPreserved:true,backendStatus:backend.status,backendPassed:backend.counts.passed,backendFailed:backend.counts.failed,backendInconclusive:backend.counts.inconclusive});
 const denied=await request(id,'versions',{expectedRevision:1,proposalId:candidate.proposalId,files:candidate.files});assert.equal(denied.status,409);row.prematureSaveDenied=true;
 row.stage='browser-candidate';Object.assign(row,await browserCandidate(id,c,candidate,1,c.edit,source));row.candidateSaved=true;
 const saved=await rt.getVersion('owner',id,2);assert.deepEqual(saved.files,candidate.files);assert.equal(saved.memory.lastChange.development.candidateDigest,sourceDigest(candidate.files));row.sealedEvidence=true;assert.deepEqual((await rt.getVersion('owner',id,1)).files,source);row.originalPreserved=true;
 let final=2;
 if(c.expected.linked){
  row.stage='repair';const sender=programAnalysis(candidate.files).programs.find(p=>p.link?.direction==='send'),anchor=candidate.files[sender.path].match(/<a class="xs-program-transfer-go"[^>]*>[^<]+<\/a>/)[0];const damaged={...candidate.files,[sender.path]:candidate.files[sender.path].replace(anchor,anchor.replace(/href="[^"]+"/,'href="#"'))};await rt.saveVersion('owner',id,damaged,2);
  const repaired=await propose(id,c,damaged,3,'Check and repair website errors');assert.equal(repaired.repairCycle.after.findingCount,0);assert.deepEqual(repaired.files,candidate.files);const proof=await browserCandidate(id,c,repaired,3,'Check and repair website errors',damaged);
  row.repair={before:repaired.repairCycle.before.findingCount,after:0,exactSource:true,views:proof.views,functions:proof.functions,expectedFunctions:proof.expectedFunctions,transfers:proof.transfers,expectedTransfers:proof.expectedTransfers};final=4;
 }
 row.stage='isolated-release';const finalFiles=(await rt.getVersion('owner',id,final)).files,paths=pathsOf(finalFiles);const status=await rt.getPublication('owner',id);assert(!status.published);
 const release=await rt.mutatePublication('owner',id,{...options(final),action:'publish',approved:true});assert.equal(release.verification.sourceRevision,final);assert.equal(release.verification.backend.status,'passed');
 row.publicHead=0;row.publicGet=0;row.publicWithdrawn=0;const base=origin+'/sites/'+id+'/';
 try{for(const path of paths){const head=await fetch(base+path,{method:'HEAD'});assert.equal(head.status,200);assert.equal(head.headers.get('x-xsus-release'),release.release);row.publicHead++;const get=await fetch(base+path);assert.equal(get.status,200);assert.equal(get.headers.get('x-xsus-release'),release.release);assert.match(await get.text(),/noindex,follow/);row.publicGet++;}}
 finally{await rt.mutatePublication('owner',id,{action:'unpublish',expectedRelease:release.release})}
 for(const path of paths){assert.equal((await fetch(base+path)).status,404);row.publicWithdrawn++}
 row.paymentsDisabled=prior.memory.origin.excluded.includes('payments');row.stage='rollback';await rt.restoreVersion('owner',id,1,final);const restored=await rt.getVersion('owner',id,final+1);assert.deepEqual(restored.files,source);assert.equal(restored.memory.lastChange.development,undefined);row.rollbackVerified=true;assert.deepEqual((await rt.getCollections('owner',id)).collections,records);row.privateDataUnchanged=true;row.stage='complete';row.status='passed';return row;
}
try{
 for(const c of productionCases.filter(c=>!only||c.id.includes(only))){
  try{const row=await execute(c);rows.push(row);console.log(JSON.stringify({id:row.id,status:row.status,backend:row.backendPassed,views:row.views,functions:row.functions,transfers:row.transfers,repair:row.repair?.after??null}));}
  catch(e){rows.push({id:c.id,language:c.language,sector:c.sector,family:c.family,status:'failed',error:String(e.message).slice(0,3000)});console.error(c.id,e.stack?.slice(0,3500));}
  await writeFile(output,JSON.stringify({rows,gate:evaluateV9ProductionBenchmark(rows,productionCases)},null,2));
 }
 const gate=evaluateV9ProductionBenchmark(rows,productionCases),total=k=>rows.reduce((n,r)=>n+(r[k]??0),0),summary={requested:30,completed:rows.length,passed:rows.filter(r=>r.status==='passed').length,views:total('views'),functions:total('functions'),transfers:total('transfers'),backend:total('backendPassed'),publicRoutes:total('publicHead'),repairs:rows.filter(r=>r.repair).length,repairViews:rows.reduce((n,r)=>n+(r.repair?.views??0),0),repairFunctions:rows.reduce((n,r)=>n+(r.repair?.functions??0),0),repairTransfers:rows.reduce((n,r)=>n+(r.repair?.transfers??0),0),gate};
 await writeFile(output,JSON.stringify({summary,rows,gate},null,2));console.log(JSON.stringify(summary,null,2));if(!only&&!gate.ready)process.exitCode=1;
}finally{await browser.close();await Promise.all([new Promise(r=>{server.close(r);server.closeAllConnections()}),new Promise(r=>{host.close(r);host.closeAllConnections()})]);await rt.flushTraffic();await rm(dir,{recursive:true,force:true})}
