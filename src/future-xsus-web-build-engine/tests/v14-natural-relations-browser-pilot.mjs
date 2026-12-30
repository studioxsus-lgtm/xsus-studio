import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {cases} from './fixtures/v14-natural-relations-fixtures.mjs';
import {transport} from './fixtures/v14-natural-collection-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v146-pilot-')),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage();
await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')?r.continue():r.abort());
let views=0,transitions=0,withdrawn=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 for(const [language,c] of Object.entries(cases)){
  const id=(await runtime.generate('owner',{name:'QA V14.6 '+language,language,prompt:c.prompt})).job.id;
  const path='/projects/'+id+'/collections',get=async()=>await (await fetch(origin+path,{headers:{Authorization:'Bearer owner'}})).json();let state=await get();
  const collection=title=>state.collections.find(x=>x.schema.title===title);
  const mutate=async(title,action,payload)=>{const res=await fetch(origin+path,{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({action,collectionId:collection(title).id,payload,sourceRevision:0,expectedRevision:state.revision,requestId:randomUUID()})});assert.equal(res.status,200,await res.clone().text());state=await res.json();return collection(title).records.at(-1)?.id};
  const item=await mutate(c.product,'create',{values:{[c.code]:'QA-SECRET-STOCK',[c.stock]:5,[c.price]:12.5}});await mutate(c.product,'review',{id:item,status:'approved'});
  const request=await mutate(c.request,'create',{values:{[c.code]:'QA-SECRET-REQUEST',[c.p]:item,[c.q]:3}});await mutate(c.request,'review',{id:request,status:'approved'});
  const order=collection(c.order).records[0];assert.equal(order.values[c.total],37.5);await mutate(c.order,'review',{id:order.id,status:'approved'});
  assert.equal(collection(c.product).records[0].availability[c.stock].available,2);assert.equal(collection(c.dispatch).records[0].values[c.amount],37.5);
  const paths=['index.html',collection(c.order).path,collection(c.dispatch).path];
  assert.equal(new Set(paths).size,3);
  const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,JSON.stringify(proof));
  const site=origin+'/sites/'+id+'/',release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.equal((await page.goto(site+paths[0])).status(),200);
   for(const [i,p] of paths.entries()){
    if(i){
      // Actual generated navigation must point to destination; never force routing.
      const direct=page.locator('a[href="'+p+'"],a[href$="/'+p+'"]').first();assert(await direct.count(),JSON.stringify(await page.locator('a').evaluateAll(nodes=>nodes.map(a=>[a.textContent,a.getAttribute('href')]))));
      if(!await direct.isVisible()){const menu=page.locator('header details summary').first();assert(await menu.isVisible());await menu.click()}await direct.click({timeout:8000});await page.waitForURL(u=>u.pathname.endsWith('/'+p),{timeout:8000});transitions++;
    }
    assert.equal(await page.locator('html').getAttribute('lang'),language);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));
    const html=await page.content();for(const secret of ['QA-SECRET-STOCK','QA-SECRET-REQUEST',item,request,order.id,'data-xs-collection='])assert(!html.includes(secret),secret);
    assert.equal(await page.locator('form[action*="/collect/"]').count(),0);
    views++;
   }
  }
  await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const p of paths){assert.equal((await fetch(site+p)).status,404);withdrawn++}
  console.log('PASS',language,views,transitions,withdrawn)
 }
 assert.equal(views,27);assert.equal(transitions,18);assert.equal(withdrawn,9);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,transitions,withdrawn,errors:errors.length}));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
