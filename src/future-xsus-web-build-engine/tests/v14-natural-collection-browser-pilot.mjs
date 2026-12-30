import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {cases,transport,payload,prompt as brief} from './fixtures/v14-natural-collection-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v145-pilot-')),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage();
await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')?r.continue():r.abort());
let views=0,submissions=0,withdrawn=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 for(const [language,c] of Object.entries(cases)){
  const prompt=brief(c).replace('private data collection','public request data collection').replace('koleksion privat','koleksion për kërkesa publike').replace('collection de données privée','collection de données de demandes publiques');
  const id=(await runtime.generate('owner',{name:'QA V14.5 '+language,language,prompt})).job.id;
  const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,JSON.stringify(proof));
  const site=origin+'/sites/'+id+'/',release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const path of ['index.html',c.path]){
    assert.equal((await page.goto(site+path)).status(),200);
    assert.equal(await page.locator('html').getAttribute('lang'),language);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));views++;
   }
   const form=page.locator('form[action*="/collect/"]');assert.equal(await form.locator('.xs-business-obligation').count(),2);
   for(const [v,expected] of [...c.valid.map(v=>[v,200]),...c.invalid.map(values=>[{values},422])]){
    const values=payload(c,v.values);assert.equal((await page.goto(site+c.path)).status(),200);
    const before=await runtime.getCollections('owner',id);
    await form.locator('[name="f_'+c.keys[0]+'"]').selectOption(values[c.keys[0]]);
    for(const k of c.keys.slice(1,5))await form.locator('[name="f_'+k+'"]').fill(values[k]===null?'':String(values[k]));
    await form.locator('[name=consent]').check();
    const response=page.waitForNavigation();await form.locator('button[type=submit]').click();assert.equal((await response).status(),expected);
    const after=await runtime.getCollections('owner',id);
    if(expected===422)assert.deepEqual(after,before);else{assert.equal(after.collections[0].records.length,before.collections[0].records.length+1);const saved=after.collections[0].records.at(-1).values;assert.deepEqual(c.outputs.map(k=>saved[k]),v.computed)}
    submissions++;

   }
  }
  await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const p of ['index.html',c.path]){assert.equal((await fetch(site+p)).status,404);withdrawn++}
  console.log('PASS',language,views,submissions,withdrawn)
 }
 assert.equal(views,18);assert.equal(submissions,54);assert.equal(withdrawn,6);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,submissions,withdrawn,errors:errors.length}));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
