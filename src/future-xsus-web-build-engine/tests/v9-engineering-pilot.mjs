// Real Chromium + disposable HTTP engine; independent cores use a test fixture.
import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import chromiumBinary from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';import {programAnalysis} from '../program-source.mjs';
import {cases} from './fixtures/v6-dynamic-database-fixtures.mjs';import {samples,generate} from './fixtures/program-transfer-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xsus-engineering-v9-')),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generate(input.prompt,input.language)}),{server}=createPersistentGateway({runtime});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true}),results=[];
try{
 for(const [language,c] of Object.entries(cases)){
  const prompt=c.prompt+'\n'+samples[language].split('\n').slice(1).join('\n').replace(language==='en'?'Tool page: Estimate':language==='sq'?'Faqja e mjetit: Oferta':'Page de l’outil: Devis',language==='en'?'Tool page: Quotes':language==='sq'?'Faqja e mjetit: Porositë':'Page de l’outil: Devis');
  const id=(await runtime.generate('owner',{name:'QA plan '+language,language,prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
  const plan=(await runtime.getVersion('owner',id,1)).memory.analysis.engineeringPlan;assert(plan.sourceMatches);assert.deepEqual(plan.collections.map(t=>t.title),[c.client,c.product,c.order]);assert.equal(plan.programs[1].dependsOn[0],plan.programs[0].id);
  const options={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
  const check=await runtime.checkPublication('owner',id,options);assert(check.ready,JSON.stringify(check));
  const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true}),base=origin+'/sites/'+id+'/';
  const [send,receive]=[...programAnalysis(files).programs].sort((a,b)=>a.link.direction==='send'?-1:1);
  let views=0;
  for(const width of [390,768,1280]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   async function inspect(){const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert(size.scroll<=size.w+2,JSON.stringify(size));assert.equal(await page.locator('[data-xs-collection]').count(),0);assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/\bnoindex\b/);views++}
   assert.equal((await page.goto(base+send.path)).status(),200);await inspect();
   const fields=page.locator('section[data-xs-program] input'),outputs=page.locator('section[data-xs-program] output');await fields.nth(0).fill('3');await fields.nth(1).fill('20');assert.deepEqual(await outputs.allTextContents(),['60','72']);
   const go=page.locator('.xs-program-transfer-go');assert(await go.isVisible());await Promise.all([page.waitForNavigation(),go.click()]);assert(new URL(page.url()).pathname.endsWith('/'+receive.path));await inspect();
   assert.equal(await fields.nth(0).inputValue(),'72');assert.equal(await fields.nth(2).inputValue(),'3');await fields.nth(1).fill('8');assert.deepEqual(await outputs.allTextContents(),['80','91']);
   assert.equal(errors.length,0,errors.join(';'));await page.close();
  }
  await runtime.mutatePublication('owner',id,{...options,expectedRelease:release.release,action:'unpublish'});for(const path of plan.actualPages)assert.equal((await fetch(base+path)).status,404);
  results.push({language,views,sourceMatches:true,collectionOrder:plan.collections.map(t=>t.title),results:[60,72,80,91],withdrawn:true});
 }
 console.log(JSON.stringify(results,null,2))
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
