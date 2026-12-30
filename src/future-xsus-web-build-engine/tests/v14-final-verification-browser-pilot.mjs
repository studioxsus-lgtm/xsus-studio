import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {matrix} from './fixtures/v14-final-verification-fixtures.mjs';
import {createSandbox,exercise} from './fixtures/v14-final-runtime.mjs';
import {programState} from '../program-source.mjs';
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const counts={projects:0,views:0,calculations:0,transfers:0,refusals:0,backend:0,withdrawn:0,errors:0};
const proof=[];
try{
 for(const c of matrix){
  const box=await createSandbox(),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];
  try{
   page.on('pageerror',e=>errors.push(String(e.message)));
   await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(box.origin+'/sites/')?r.continue():r.abort());
   const {id,currentFiles,sourceRevision,state,checks}=await exercise(c,box);counts.backend+=checks;
   const paths=Object.keys(currentFiles).filter(p=>p.endsWith('.html')).sort(),root=box.origin+'/sites/'+id+'/';
   const opts={sourceRevision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},preflight=await box.rt.checkPublication('owner',id,opts);
   assert(preflight.ready,JSON.stringify(preflight.issues));for(const p of paths)assert.equal((await fetch(root+p)).status,404);
   const release=await box.rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
   const field=k=>page.locator('[data-xs-program-input='+k+']'),result=k=>page.locator('[data-xs-program-output='+k+']');
   const eq=(actual,expected)=>{assert.equal(actual,expected,c.id);counts.calculations++};
   const verify=async()=>{assert.equal(await page.locator('html').getAttribute('lang'),c.language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts.views++};
   const nav=async p=>{assert.equal((await page.goto(root+p)).status(),200);await verify()};
   for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:900});
    for(const p of paths){await nav(p);
      if(['collection','workflow'].includes(c.kind)){const html=await page.content();for(const secret of ['FINAL-stock','FINAL-history','FINAL-ok','QA street','QA Rruga','QA rue'])assert(!html.includes(secret));assert.equal(await page.locator('form[action*="/collect/"]').count(),0)}
    }
    if(['formula','tier'].includes(c.kind)){
     await nav(c.path);const empty=await page.locator('[data-xs-program]').getAttribute('data-xs-program-empty');
     for(const key of c.outputs)eq(await result(key).textContent(),empty);
     for(const v of c.edited??c.vectors){for(const [i,key] of c.keys.entries())await field(key).fill(String(v.input[i]));for(const [i,key] of c.outputs.entries())eq(Number(await result(key).textContent()),v.expected[i])}
     await field(c.invalid[0]).fill(c.invalid[1]);for(const k of c.outputs)eq(await result(k).textContent(),empty);counts.refusals++;
    }
    if(c.kind==='handoff'){
     const src=programState(currentFiles,'index.html').records[0].graph,dst=programState(currentFiles,c.path).records[0].graph,go=page.locator('.xs-program-transfer-go');
     for(const v of c.vectors){await nav('index.html');assert(!(await go.isVisible()));counts.refusals++;
      for(const [j,key] of c.sourceFields.entries())await field(key).fill(String(v.source[j]));
      for(const [j,o] of src.outputs.entries())eq(Number(await result(o.key).textContent()),v.outputs[j]);
      assert(await go.isVisible());const u=new URL(await go.getAttribute('href'),root+'index.html');assert.equal(u.href.split('#')[0],root+c.path);
      await Promise.all([page.waitForURL(u.href),go.click()]);await verify();counts.transfers++;
      for(const [j,key] of c.destFields.slice(0,2).entries())eq(Number(await field(key).inputValue()),v.copied[j]);
      await field(c.destFields[2]).fill(String(v.manual));for(const [j,o] of dst.outputs.entries())eq(Number(await result(o.key).textContent()),v.final[j]);
      const broken=new URLSearchParams(u.hash.slice(1));broken.set(c.destFields[1],'999999');await nav('index.html');await nav(c.path+'#'+broken);for(const k of c.destFields.slice(0,2))assert.equal(await field(k).inputValue(),'');counts.refusals++;
     }
    }
   }
   await box.rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const p of paths){assert.equal((await fetch(root+p)).status,404);counts.withdrawn++}
   assert.deepEqual(errors,[]);counts.projects++;proof.push({id:c.id,language:c.language,kind:c.kind,pages:paths.length,backend:checks,status:'passed'});console.log('PASS',c.id,JSON.stringify(counts));
  }finally{await ctx.close();await box.close()}
 }
 assert.equal(counts.projects,matrix.length);console.log('XSUS_V14_FINAL_EVIDENCE '+JSON.stringify({counts,proof}));
}finally{await browser.close()}
