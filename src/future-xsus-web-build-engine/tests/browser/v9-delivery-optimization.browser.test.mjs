import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {brotliCompressSync,constants} from 'node:zlib';
import {chromium} from 'playwright-core';import chromiumBinary from '@sparticuz/chromium';
import {createPublications,publicPage,publicCsp} from '../../publication.mjs';
import {generateUnifiedProject} from '../../pipeline.mjs';
import {orderScript} from '../../order-form.mjs';
test('page-specific runtime delivery: same pixels and basket/search behavior on three devices in EN/SQ/FR', {timeout:120000},async()=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-opt-')),browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true}),results=[];
 try{
  for(const lang of ['en','sq','fr']){
   const id=randomUUID(),sku=randomUUID(),store=createPublications({directory}),pages=['index','about','menu','contact'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p},...(['index','menu'].includes(p)?[{kind:'features',title:'Items',items:[{title:'One',body:'First'},{title:'Two',body:'Second'}]}]:[{kind:'cta',title:'Information',body:'QA information'}])]}));
   const files=generateUnifiedProject({name:'QA Restaurant',pages,language:lang,design:{visualProfile:'restaurant'}}).files,original=JSON.stringify(files);
   const item={id:sku,name:'QA Pizza',description:'QA',priceMinor:550,currency:'EUR',stock:4},operations={revision:1,capacity:null,catalog:[item]},input={files,sourceRevision:1,operations,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false};
   const report=await store.check('owner',id,input);assert.equal(report.ready,true,JSON.stringify(report.issues));assert(report.deliveryOptimization.savedBytes>10000);assert.equal(report.deliveryOptimization.afterBytes,report.publicHtmlBytes);
   await store.publish('owner',id,input);const release=await store.get(id),options={liveCatalog:[item]},measure={lang,views:0,basketCases:0,searchCases:0,rawBefore:0,rawAfter:0,brBefore:0,brAfter:0};
   const clean=s=>s.replace(/name="requestId" value="[^"]+"/g,'name="requestId" value="00000000-0000-4000-8000-000000000000"');
   for(const path of Object.keys(release.pages)){
    const before=clean(publicPage(release,path,undefined,{...options,optimizeDelivery:false})),after=clean(publicPage(release,path,undefined,options));
    const pageReport=report.deliveryOptimization.pages.find(p=>p.path===path);assert.equal(Buffer.byteLength(before)-Buffer.byteLength(after),pageReport.savedBytes);
    measure.rawBefore+=Buffer.byteLength(before);measure.rawAfter+=Buffer.byteLength(after);
    const br=s=>brotliCompressSync(s,{params:{[constants.BROTLI_PARAM_QUALITY]:4}}).length;measure.brBefore+=br(before);measure.brAfter+=br(after);
    if(path==='menu.html')assert(after.includes(orderScript));else assert(!after.includes(orderScript));
    if(['about.html','contact.html'].includes(path))assert(pageReport.removed.includes('search'));
    for(const width of [390,768,1280]){
     const errors=[];
     const snapshot=async html=>{
      const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});page.on('pageerror',e=>errors.push(e.message));
      await page.setContent(html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="'+publicCsp.split(';').filter(x=>!x.includes('frame-ancestors')&&!x.includes('sandbox')).join(';')+'">'));
      await page.evaluate(()=>document.fonts.ready);
      const state=await page.evaluate(()=>({body:document.body.innerText,nav:[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')),bounds:[...document.querySelectorAll('main,header,footer,h1,h2,input,button')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}),width:document.documentElement.scrollWidth}));
      const image=createHash('sha256').update(await page.screenshot({animations:'disabled'})).digest('hex');
      let basket=null,search=null;
      if(await page.locator('form[data-order] [data-basket-step="1"]').count()){await page.locator('form[data-order] [data-basket-step="1"]').first().click();await page.locator('form[data-order] [data-basket-step="1"]').first().click();basket=await page.locator('form[data-order] output').innerText();assert.match(basket,/11/)}
      if(await page.locator('[data-xs-search]').count()){await page.locator('[data-xs-search]').first().fill('One');search=await page.locator('.item:not([hidden])').count();}
      await page.close();return {state,image,basket,search};
     };
     const a=await snapshot(before),b=await snapshot(after);assert.deepEqual(b,a,path+' '+lang+' '+width);assert.equal(errors.length,0,errors.join(';'));measure.views++;if(b.basket!==null)measure.basketCases++;if(b.search!==null)measure.searchCases++;
    }
   }
   assert.equal(JSON.stringify(files),original);assert(measure.brAfter<measure.brBefore);results.push(measure);
  }
  console.log(JSON.stringify(results));
 }finally{await browser.close();await rm(directory,{force:true,recursive:true})}
});
