import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createAdmission} from '../admission.mjs';
import {importArchive} from '../archive-import.mjs';
import {cases,transport,sample} from './fixtures/v13-tier-conversation-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v139-pilot-')),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA V13.9',language:input.language??'en'})({...input,revision:input.expectedRevision})});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage();
await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')?r.continue():r.abort());
let views=0,calculations=0,changes=0,withdrawn=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 for(const [language,c] of Object.entries(cases))for(const [mode,kind] of [[c.progressive,'progressive'],[c.flat,'flat']]){
  const prompt=c.base+'\n'+c.tier.replace(c.progressive,mode)+'\n'+c.constants+'\n'+c.collection,id=(await runtime.generate('owner',{name:'QA V13.9 '+language+' '+kind,language,prompt})).job.id;
  const original=importArchive((await runtime.download('owner',id)).archive).files;let files=original;await runtime.saveVersion('owner',id,files,0);
  const collection=(await runtime.getCollections('owner',id)).collections[0];await runtime.mutateCollections('owner',id,{action:'create',collectionId:collection.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:c.record}});const initial=await runtime.getCollections('owner',id);
  const commands={en:['Restore rate of tier 2 in tool "'+c.title+'" from version 1','Restore tier schedule of tool "'+c.title+'" from version 1'],sq:['Rikthe tarifën e nivelit 2 në mjetin "'+c.title+'" nga versioni 1','Rikthe tarifimin me nivele të mjetit "'+c.title+'" nga versioni 1'],fr:['Restaurez le tarif de la tranche 2 dans l’outil "'+c.title+'" de la version 1','Restaurez le barème de l’outil "'+c.title+'" de la version 1']}[language];
  const schedules=[[{threshold:10,rate:3},{threshold:30,rate:2},{threshold:null,rate:1}],[{threshold:12,rate:3},{threshold:30,rate:4},{threshold:null,rate:1}],[{threshold:12,rate:3},{threshold:30,rate:4},{threshold:null,rate:2}],[{threshold:12,rate:3},{threshold:30,rate:2},{threshold:null,rate:2}],[{threshold:10,rate:3},{threshold:30,rate:2},{threshold:null,rate:1}]];
  let revision=1;for(let stage=0;stage<5;stage++){
   if(stage>0){
    if(stage===3){for(;revision<21;revision++)await runtime.saveVersion('owner',id,files,revision);await assert.rejects(runtime.getVersion('owner',id,1),/Version not found/);const m=(await runtime.getVersion('owner',id,21)).memory.decisionMemory;assert.equal(m.entries[0].sourceRetained,false);assert(m.entries[0].programs.some(p=>p.tierRecallable));}
    const proposal=await runtime.proposeVersion('owner',id,{prompt:stage===1?c.command:stage===2?c.follow:commands[stage-3],language,expectedRevision:revision,files,executionAllowed:false});
    assert(proposal.qualityVerification.required&&proposal.qualityVerification.staticPassed);
    const quality=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:revision,paths:proposal.qualityVerification.pages,files:proposal.files});
    await runtime.saveVersion('owner',id,proposal.files,revision,proposal.proposalId,quality.qualityReceipt);files=proposal.files;changes++;revision++;if(stage>=3){assert.equal(proposal.restoredFrom,1);assert.equal((await runtime.getVersion('owner',id,revision)).memory.lastChange.restoredFrom,1)}
    assert.equal(files['index.html'],original['index.html']);assert.deepEqual((await runtime.getCollections('owner',id)).collections,initial.collections);
   }
   const opts={sourceRevision:revision,operationsRevision:0,expectedRelease:(await runtime.getPublication('owner',id)).release,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,JSON.stringify(proof));
   const site=origin+'/sites/'+id+'/',release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
   for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:900});
    assert.equal((await page.goto(site+c.path)).status(),200);views++;
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));const input=page.locator('[data-xs-program-input=hours]'),total=page.locator('[data-xs-program-output=total]');
    for(const n of [0,10,11,12,13,30,31,100]){await input.fill(String(n));assert.equal(Number(await total.textContent()),sample(kind,n,schedules[stage]));calculations++}
    const empty=await page.locator('[data-xs-program]').getAttribute('data-xs-program-empty');for(const n of ['-1','1.5','101']){await input.fill(n);assert.equal(await total.textContent(),empty);calculations++}
    assert.equal((await page.goto(site+'index.html')).status(),200);views++;
    await page.locator('[data-xs-program-input=quantity]').fill('10');await page.locator('[data-xs-program-input=hours]').fill('2');assert.equal(Number(await page.locator('[data-xs-program-output=total]').textContent()),62.1);calculations++;
    assert(!(await page.locator('body').textContent()).includes('qa@example.invalid'));
   }
   await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
   for(const p of ['index.html',c.path]){assert.equal((await fetch(site+p)).status,404);withdrawn++}
  }
  assert.equal(files[c.path],original[c.path]);console.log('PASS',language,kind,views,calculations,changes)
 }
 assert.equal(views,180);assert.equal(calculations,1080);assert.equal(changes,24);assert.equal(withdrawn,60);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,calculations,changes,withdrawn,errors:errors.length}));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
