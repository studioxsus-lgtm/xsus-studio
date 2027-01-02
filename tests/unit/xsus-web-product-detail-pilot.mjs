// Real browser + actual persistent engine, using disposable private QA accounts.
// Run: XSUS_ENGINE_CHECKOUT=/path/to/engine node tests/unit/xsus-web-product-detail-pilot.mjs
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const root=process.cwd(),engine=resolve(process.env.XSUS_ENGINE_CHECKOUT??'../xsus-unified-engine','src/future-xsus-web-build-engine');
const get=p=>import(pathToFileURL(join(engine,p)));
const {createPersistentRuntime}=await get('persistent-runtime.mjs'),{createPersistentGateway}=await get('persistent-gateway.mjs'),{generateUnifiedProject}=await get('pipeline.mjs'),{importArchive}=await get('archive-import.mjs'),{createAdmission}=await get('admission.mjs'),{validateProject}=await get('quality.mjs');
const dir=await mkdtemp(join(tmpdir(),'xsus-product-detail-pilot-')),owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const cases={sq:{page:'Rreth nesh',section:'Kush jemi',prompt:'Vendose këtë foto në faqen "Rreth nesh", në seksionin "Kush jemi", poshtë titullit.',width:390},en:{page:'About us',section:'Our story',prompt:'Place this photo on page "About us", in section "Our story", below the heading.',width:1280},fr:{page:'À propos',section:'Notre histoire',prompt:'Place cette photo sur la page "À propos", dans la section "Notre histoire", sous le titre.',width:768}};
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>[owner,other].includes(token)?{id:token}:null,generate:async input=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:input.name,language:input.language,pages:[{path:'index.html',title:{sq:'Kreu',en:'Home',fr:'Accueil'}[input.language],sections:[{kind:'hero',title:input.name,body:'QA'}]},{path:'products.html',title:{sq:'Katalogu',en:'Products',fr:'Produits'}[input.language],sections:[{kind:'features',title:'Catalogue',body:'Original content'}]}]})}}),publicOrigin:'https://engine.test'});
const g=createPersistentGateway({runtime,admission:createAdmission({limit:800,maxActive:12})}),server=g.server,handler=server.listeners('request')[0];server.removeListener('request',handler);
const web=await readFile(join(root,'web.html'),'utf8'),styles=[...web.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m=>'<link rel="stylesheet" href="/'+m[1]+'">').join('');
server.on('request',async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/studio'){
  const lang=['en','sq','fr'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'en';
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+styles+'</head><body><main><section id="xsus-ai-workspace"></section></main><script type="module">import {mountPublicWorkspace} from "/assets/js/xsus-web/workspace/public-bootstrap.mjs?v=194";const auth={getSession:async()=>({data:{session:{user:{id:"'+owner+'"},access_token:"'+owner+'"}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})};mountPublicWorkspace({document,container:document.querySelector("#xsus-ai-workspace"),auth,baseUrl:"https://engine.test",fetchImpl:(url,opts)=>fetch(url.pathname,opts)});</script></body></html>');return;
 }
 if(url.pathname.startsWith('/assets/')){
  const path=resolve(root,'.'+url.pathname);if(!path.startsWith(root+'/assets/')||!['.mjs','.js','.css','.png','.svg','.webp','.woff2'].includes(extname(path))){res.writeHead(404);res.end();return}
  try{const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'}[extname(path)];res.writeHead(200,{'Content-Type':mime});res.end(await readFile(path))}catch{res.writeHead(404);res.end()}return;
 }
 handler(req,res)
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await(await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};
const browser=await chromium.launch({...spec,headless:true}),counts={privateViews:0,publicViews:0,ordered:0,blocked:0};
try{
 const sample=(await readFile(join(root,'tests/unit/xsus-web-prompt-photo.test.js'),'utf8')).match(/const DATA='data:image\/jpeg;base64,([^']+)'/)[1];
 for(const [lang,c] of Object.entries(cases)){
  const name='Product detail QA '+lang,job=(await runtime.generate(owner,{name,prompt:'Private product catalogue QA',language:lang})).job,id=job.id;
  const before=importArchive((await runtime.download(owner,id)).archive).files;await runtime.saveVersion(owner,id,before,0);
  const photo=(await runtime.mutateMedia(owner,id,{action:'upload',expectedRevision:0,data:'data:image/jpeg;base64,'+sample,alt:'Approved product photo'})).items[0];
  const skuName={sq:'Bluzë QA',en:'Shirt QA',fr:'Chemise QA'}[lang];
  const p1={name:skuName,description:'QA detail and description',priceMinor:2290,currency:'EUR',stock:6,category:'QA',photoId:photo.id};
  let saved=await runtime.mutateOperations(owner,id,{action:'catalog.create',payload:p1,sourceRevision:1,expectedRevision:0,requestId:randomUUID()}),sku=saved.catalog[0].id;
  saved=await runtime.mutateOperations(owner,id,{action:'catalog.create',payload:{name:'Second product QA',description:'The other product',priceMinor:3000,currency:'EUR',stock:9},sourceRevision:1,expectedRevision:saved.revision,requestId:randomUUID()});
  const ctx=await browser.newContext({viewport:{width:c.width,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
  await p.goto(base+'/studio?lang='+lang+'&project='+id);await p.locator('.studio-primary-preview iframe').waitFor();
  await p.locator('.studio-preview-toolbar select').first().selectOption('products.html');
  const f=p.locator('.studio-primary-preview iframe').contentFrame(),card=f.locator('.xsus-catalog-card').filter({hasText:skuName});
  await card.locator('.xsus-product-detail-link').click();const detail=f.locator('[data-xs-preview-product-detail]');await detail.waitFor();
  assert.equal(await detail.locator('h1').innerText(),skuName);assert((await detail.innerText()).includes('QA detail and description'));assert.equal(await detail.locator('img').evaluate(e=>e.naturalWidth>0),true);
  assert.equal(await detail.locator('form').count(),0);assert(!(await detail.innerText()).includes('Second product QA'));counts.privateViews++;
  await p.locator('.studio-full-preview-button').click();const full=p.locator('dialog.xsus-full-preview iframe').contentFrame();await full.locator('[data-xs-preview-product-detail]').waitFor();assert.equal(await full.locator('h1').innerText(),skuName);await p.locator('.xsus-full-preview-close').click();counts.privateViews++;
  await detail.locator('.xsus-product-back').click();await f.locator('.xsus-catalog-card').filter({hasText:skuName}).waitFor();assert.equal(await f.locator('.xsus-catalog-card').count(),2);assert.deepEqual((await runtime.getVersion(owner,id,1)).files,before);
  assert.equal((await fetch(base+'/sites/'+id+'/products.html')).status,404);counts.blocked++;
  // Publication occurs on the disposable localhost fixture only. No external QA site.
  let pub=await runtime.mutatePublication(owner,id,{action:'publish',approved:true,includeCatalog:true,includeOrders:false,indexable:false,expectedRelease:null,sourceRevision:1,operationsRevision:saved.revision});
  await p.goto(base+'/sites/'+id+'/products.html');const publicCard=p.locator('.xsus-catalog-card').filter({hasText:skuName});await publicCard.locator('.xsus-product-detail-link').click();await p.locator('[data-xs-product-detail]').waitFor();assert.equal(await p.locator('[data-xs-product-detail] h1').innerText(),skuName);assert.equal(await p.locator('form[data-order]').count(),0);assert.equal(await p.locator('[data-xs-product-detail] img').evaluate(e=>e.naturalWidth>0),true);assert(await p.locator('[data-xs-product-detail]').evaluate(e=>e.scrollWidth<=document.documentElement.clientWidth+2));counts.publicViews++;
  await p.locator('.xsus-product-back').click();await publicCard.waitFor();
  pub=await runtime.mutatePublication(owner,id,{action:'publish',approved:true,includeCatalog:true,includeOrders:true,indexable:false,expectedRelease:pub.release,sourceRevision:1,operationsRevision:saved.revision});
  await p.reload();await publicCard.locator('.xsus-product-detail-link').click();await p.locator('[data-xs-product-detail]').waitFor();assert.equal(await p.locator('form[data-order] input[data-price]').count(),1);
  assert.equal(await p.locator('form[data-order] input[data-price]').getAttribute('name'),'qty-'+sku);
  await p.locator('.xsus-product-detail-action').click();const form=p.locator('form[data-order]');await form.locator('input[data-price]').fill('2');assert.match(await form.locator('output').innerText(),/45[.,]80/);await form.locator('input[name=name]').fill('QA synthetic');await form.locator('input[name=email]').fill('qa@example.invalid');await form.locator('input[name=consent]').check();await form.locator('button[type=submit]').click();await p.locator('h1').waitFor();assert.match(await p.locator('body').innerText(),new RegExp(skuName+' × 2'));counts.publicViews++;counts.ordered++;
  const actual=await runtime.getOperations(owner,id);assert.equal(actual.catalog[0].stock,4);assert.equal(actual.catalog[1].stock,9);assert.equal(actual.orders[0].totalMinor,4580);assert.equal(actual.payments.onlineEnabled,false);
  await runtime.mutatePublication(owner,id,{action:'unpublish',approved:true,expectedRelease:pub.release});assert.equal((await fetch(base+'/sites/'+id+'/products.html')).status,404);counts.blocked++;
  await ctx.close();console.log(lang,'private detail; read-only and order-enabled public detail verified');
 }
 console.log(JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rm(dir,{recursive:true,force:true})}
