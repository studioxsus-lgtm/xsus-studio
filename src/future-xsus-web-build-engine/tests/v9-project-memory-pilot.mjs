// Independent real browser run against the actual isolated HTTP publication,
// not the browser simulator; only semantic core transport uses a fixture.
import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import chromiumBinary from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {importArchive} from '../archive-import.mjs';import {generateFromPrompt} from '../intelligence.mjs';import {cases,transport} from './fixtures/v9-typed-program-fixtures.mjs';import {edits} from './fixtures/v9-conversation-fixtures.mjs';
const commands={en:'Restore input settings of tool "Rental estimate" from version 1',sq:'Rikthe parametrat e mjetit "Oferta" nga versioni 1',fr:'Restaurez les paramètres de l’outil « Estimation » de la version 1'};
const dir=await mkdtemp(join(tmpdir(),'xsus-v94-')),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA Editor',language:input.language})({...input,revision:input.expectedRevision})}),{server}=createPersistentGateway({runtime});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true}),results=[];
try{
 for(const [language,c] of Object.entries(cases)){
  const id=(await runtime.generate('owner',{name:'QA Editor '+language,language,prompt:c.prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
  const proposal=await runtime.proposeVersion('owner',id,{prompt:edits[language].command,language,expectedRevision:1,files,executionAllowed:false});
  assert(proposal.qualityVerification.staticPassed);const q=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:1,paths:proposal.qualityVerification.pages,files:proposal.files});
  await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId,q.qualityReceipt);
  const recall=await runtime.proposeVersion('owner',id,{prompt:commands[language],files:proposal.files,language,expectedRevision:2,executionAllowed:false});
  assert.equal(recall.programRestore.revision,1);const rq=await runtime.previewProposalQuality('owner',id,{proposalId:recall.proposalId,sourceRevision:2,paths:recall.qualityVerification.pages,files:recall.files});await runtime.saveVersion('owner',id,recall.files,2,recall.proposalId,rq.qualityReceipt);
  const options={sourceRevision:3,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
  const base=origin+'/sites/'+id+'/';assert.equal((await fetch(base+'index.html')).status,404);assert((await runtime.checkPublication('owner',id,options)).ready);
  const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true}),evidence=[];
  for(const width of [390,768,1280]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
   const response=await page.goto(base+'index.html');assert.equal(response.status(),200);
   const fields=c.keys.map(k=>page.locator('[data-xs-program-input="'+k+'"]')),out=page.locator('[data-xs-program-output]'),empty=await page.locator('[data-xs-program]').getAttribute('data-xs-program-empty');
   const verify=async(expected)=>assert.deepEqual(await out.allTextContents(),expected);
   await verify([empty,empty]);await fields[0].fill('3');await fields[1].selectOption('20');await fields[2].fill('2.5');await verify(['60','67.5']);
   await fields[1].selectOption('10');await verify(['30','37.5']);await fields[0].fill('1.5');await verify([empty,empty]);await fields[0].fill('31');await verify([empty,empty]);await fields[0].fill('30');await verify(['300','307.5']);await fields[2].fill('51');await verify([empty,empty]);await fields[2].fill('50');await verify(['300','355']);
   const geometry=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,selectHeight:document.querySelector('select[data-xs-program-input]').getBoundingClientRect().height}));assert(geometry.scroll<=geometry.w+2,JSON.stringify(geometry));assert(geometry.selectHeight>=44);
   assert.equal(errors.length,0,errors.join(';'));evidence.push({width,tests:8,geometry});await page.close();
  }
  await runtime.mutatePublication('owner',id,{...options,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(base+'index.html')).status,404);
  assert.equal((await runtime.getVersion('owner',id,2)).memory.analysis.programs.programs[0].inputs[0].domain.max,45);assert.equal((await runtime.getVersion('owner',id,3)).memory.decisionMemory.entries.at(-1).restoredFrom,1);
  results.push({language,evidence,withdrawn:true});
 }
 console.log(JSON.stringify(results,null,2))
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
