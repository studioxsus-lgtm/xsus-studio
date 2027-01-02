// Real browser + actual persistent engine, using disposable private QA accounts.
// Run: XSUS_ENGINE_CHECKOUT=/path/to/engine node tests/unit/xsus-web-inline-business-pilot.mjs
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
const dir=await mkdtemp(join(tmpdir(),'xsus-inline-business-pilot-')),owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const cases={sq:{page:'Rreth nesh',section:'Kush jemi',prompt:'Vendose këtë foto në faqen "Rreth nesh", në seksionin "Kush jemi", poshtë titullit.',width:390},en:{page:'About us',section:'Our story',prompt:'Place this photo on page "About us", in section "Our story", below the heading.',width:1280},fr:{page:'À propos',section:'Notre histoire',prompt:'Place cette photo sur la page "À propos", dans la section "Notre histoire", sous le titre.',width:768}};
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>[owner,other].includes(token)?{id:token}:null,generate:async input=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:input.name,language:input.language,pages:[{path:'index.html',title:{sq:'Kreu',en:'Home',fr:'Accueil'}[input.language],sections:[{kind:'hero',title:input.name,body:'QA'}]},{path:'products.html',title:{sq:'Katalogu',en:'Products',fr:'Produits'}[input.language],sections:[{kind:'features',title:'Catalogue',body:'Original content'}]}]})}}),publicOrigin:'https://engine.test'});
const g=createPersistentGateway({runtime,admission:createAdmission({limit:800,maxActive:12})}),server=g.server,handler=server.listeners('request')[0];server.removeListener('request',handler);
const web=await readFile(join(root,'web.html'),'utf8'),styles=[...web.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m=>'<link rel="stylesheet" href="/'+m[1]+'">').join('');
server.on('request',async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/studio'){
  const lang=['en','sq','fr'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'en';
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+styles+'</head><body><main><section id="xsus-ai-workspace"></section></main><script type="module">import {mountPublicWorkspace} from "/assets/js/xsus-web/workspace/public-bootstrap.mjs?v=190";const auth={getSession:async()=>({data:{session:{user:{id:"'+owner+'"},access_token:"'+owner+'"}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})};mountPublicWorkspace({document,container:document.querySelector("#xsus-ai-workspace"),auth,baseUrl:"https://engine.test",fetchImpl:(url,opts)=>fetch(url.pathname,opts)});</script></body></html>');return;
 }
 if(url.pathname.startsWith('/assets/')){
  const path=resolve(root,'.'+url.pathname);if(!path.startsWith(root+'/assets/')||!['.mjs','.js','.css','.png','.svg','.webp','.woff2'].includes(extname(path))){res.writeHead(404);res.end();return}
  try{const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'}[extname(path)];res.writeHead(200,{'Content-Type':mime});res.end(await readFile(path))}catch{res.writeHead(404);res.end()}return;
 }
 handler(req,res)
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await(await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};
const browser=await chromium.launch({...spec,headless:true}),counts={views:0,saves:0,privateChecks:0,blocked:0,catalogViews:0,photos:0};
try{
 const sample=(await readFile(join(root,'tests/unit/xsus-web-prompt-photo.test.js'),'utf8')).match(/const DATA='data:image\/jpeg;base64,([^']+)'/)[1];
 for(const [lang,c] of Object.entries(cases)){
  const name='Inline business QA '+lang,job=(await runtime.generate(owner,{name,prompt:'Private product catalogue QA',language:lang})).job,id=job.id;
  const before=importArchive((await runtime.download(owner,id)).archive).files;await runtime.saveVersion(owner,id,before,0);
  const ctx=await browser.newContext({viewport:{width:c.width,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
  await p.goto(base+'/studio?lang='+lang+'&project='+id);
  const field=p.locator('textarea[data-label-key="Website instructions"]'),submit=p.locator('button[data-copy="Propose changes"]'),panel=p.locator('[data-inline-business=true]');
  const command={sq:'Shto produktin "Biçikletë urbane", përshkrim "Biçikletë për përdorim në qytet", çmim 350 EUR, stok 8 copë, kategori "Biçikleta".',en:'Add product "City bicycle", description "City bicycle", price 350 EUR, stock 8 units, category "Bikes".',fr:'Ajoute le produit "Vélo urbain", description "Vélo de ville", prix 350 EUR, stock 8 unités, catégorie "Vélos".'}[lang];
  const edit={sq:'Ndrysho çmimin e "Biçikletë urbane" në 320 EUR dhe stokun në 6 copë.',en:'Set price of "City bicycle" to 320 EUR and stock to 6 units.',fr:'Modifie le prix de "Vélo urbain" à 320 EUR et le stock à 6 unités.'}[lang];
  await submit.waitFor({state:'visible'});await field.fill(command);await submit.click();const approve=panel.locator('input[type=checkbox]'),apply=panel.locator('article button').first();await approve.waitFor();assert(await apply.isDisabled());assert((await panel.innerText()).includes('350.00 EUR'));assert.equal((await runtime.getOperations(owner,id)).catalog.length,0);counts.privateChecks++;
  await approve.check();await apply.click();await p.waitForFunction(()=>['Business records saved on the server.','Të dhënat e biznesit u ruajtën në server.','Données métier enregistrées sur le serveur.'].some(s=>document.querySelector('[data-inline-business=true]')?.textContent.includes(s)));assert.equal(await field.inputValue(),'');assert.equal((await runtime.getOperations(owner,id)).catalog[0].stock,8);counts.saves++;
  const pages=p.locator('.studio-preview-toolbar select').first(),frame=p.locator('.studio-primary-preview iframe').contentFrame();
  await pages.selectOption('products.html');const card=frame.locator('.xsus-catalog-card');await card.waitFor({state:'visible'});assert(/350/.test(await card.innerText()));assert(/8/.test(await card.innerText()));counts.catalogViews++;
  await field.fill(edit);await submit.click();await approve.waitFor();assert((await panel.innerText()).includes('350.00 EUR → 320.00 EUR'));assert((await panel.innerText()).includes('8 → 6'));assert.equal((await runtime.getOperations(owner,id)).catalog[0].stock,8);counts.privateChecks++;
  await approve.check();await apply.click();await p.waitForFunction(()=>['Business records saved on the server.','Të dhënat e biznesit u ruajtën në server.','Données métier enregistrées sur le serveur.'].some(s=>document.querySelector('[data-inline-business=true]')?.textContent.includes(s)));const saved=await runtime.getOperations(owner,id);assert.equal(saved.catalog[0].stock,6);assert.equal(saved.catalog[0].priceMinor,32000);assert.equal(saved.payments.onlineEnabled,false);assert.deepEqual((await runtime.getVersion(owner,id,1)).files,before);counts.saves++;
  await card.filter({hasText:'320'}).waitFor({state:'visible'});assert(/6/.test(await card.innerText()));counts.catalogViews++;
  const image=(await runtime.mutateMedia(owner,id,{action:'upload',expectedRevision:0,data:'data:image/jpeg;base64,'+sample,alt:'Linked product photo'})).items[0];
  const entry=saved.catalog[0];await runtime.mutateOperations(owner,id,{sourceRevision:1,expectedRevision:saved.revision,requestId:randomUUID(),action:'catalog.update',payload:{id:entry.id,name:entry.name,description:entry.description,category:entry.category,priceMinor:entry.priceMinor,currency:entry.currency,stock:entry.stock,photoId:image.id}});
  await p.locator('.studio-preview-toolbar button[data-copy="Preview"]').click();await card.locator('img[alt="Linked product photo"]').waitFor({state:'visible'});await card.locator('img').evaluate(e=>e.decode());counts.photos++;
  await p.locator('.studio-full-preview-button').click();const modal=p.locator('dialog.xsus-full-preview iframe').contentFrame();await modal.locator('.xsus-catalog-card').waitFor({state:'visible'});assert(/320/.test(await modal.locator('.xsus-catalog-card').innerText()));counts.catalogViews++;await p.locator('.xsus-full-preview-close').click();
  assert.equal((await fetch(base+'/projects/'+id+'/operations',{headers:{Authorization:'Bearer '+other}})).status,404);assert.equal((await fetch(base+'/sites/'+id+'/products.html')).status,404);counts.blocked+=2;
  await p.reload();await p.locator('.studio-primary-preview iframe').waitFor();await p.locator('.studio-preview-toolbar select').first().selectOption('products.html');await p.locator('.studio-primary-preview iframe').contentFrame().locator('.xsus-catalog-card').filter({hasText:'320'}).waitFor({state:'visible'});counts.catalogViews++;const dash=p.locator('details.studio-operations').filter({has:p.locator('[data-ops-tab=editor]')});await dash.locator('summary').first().click();await p.locator('[data-ops-tab=catalog]').waitFor();await p.locator('[data-ops-tab=catalog]').click();const catalog=p.locator('[data-ops-panel=catalog]');await catalog.locator('strong').filter({hasText:saved.catalog[0].name}).waitFor();assert(/320[.,]00/.test(await catalog.innerText()));counts.views++;
  await ctx.close();console.log(lang,'saved and reopened');
 }
 console.log(JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rm(dir,{recursive:true,force:true})}
