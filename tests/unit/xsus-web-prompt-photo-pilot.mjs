// Real browser + actual persistent engine, using disposable private QA accounts.
// Run: XSUS_ENGINE_CHECKOUT=/path/to/engine node tests/unit/xsus-web-prompt-photo-pilot.mjs
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const root=process.cwd(),engine=resolve(process.env.XSUS_ENGINE_CHECKOUT??'../xsus-photo-engine','src/future-xsus-web-build-engine');
const get=p=>import(pathToFileURL(join(engine,p)));
const {createPersistentRuntime}=await get('persistent-runtime.mjs'),{createPersistentGateway}=await get('persistent-gateway.mjs'),{generateUnifiedProject}=await get('pipeline.mjs'),{importArchive}=await get('archive-import.mjs'),{createAdmission}=await get('admission.mjs'),{validateProject}=await get('quality.mjs');
const dir=await mkdtemp(join(tmpdir(),'xsus-photo-pilot-')),owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const cases={sq:{page:'Rreth nesh',section:'Kush jemi',prompt:'Vendose këtë foto në faqen "Rreth nesh", në seksionin "Kush jemi", poshtë titullit.',width:390},en:{page:'About us',section:'Our story',prompt:'Place this photo on page "About us", in section "Our story", below the heading.',width:1280},fr:{page:'À propos',section:'Notre histoire',prompt:'Place cette photo sur la page "À propos", dans la section "Notre histoire", sous le titre.',width:768}};
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>[owner,other].includes(token)?{id:token}:null,generate:async input=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:input.name,language:input.language,pages:[{path:'index.html',title:{sq:'Kreu',en:'Home',fr:'Accueil'}[input.language],sections:[{kind:'hero',title:input.name,body:'QA'}]},{path:'about.html',title:cases[input.language].page,sections:[{kind:'features',title:cases[input.language].section,body:'Original content'}]}]})}}),publicOrigin:'https://engine.test'});
const g=createPersistentGateway({runtime,admission:createAdmission({limit:800,maxActive:12})}),server=g.server,handler=server.listeners('request')[0];server.removeListener('request',handler);
const web=await readFile(join(root,'web.html'),'utf8'),styles=[...web.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m=>'<link rel="stylesheet" href="/'+m[1]+'">').join('');
server.on('request',async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/studio'){
  const lang=['en','sq','fr'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'en';
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+styles+'</head><body><main><section id="xsus-ai-workspace"></section></main><script type="module">import {mountPublicWorkspace} from "/assets/js/xsus-web/workspace/public-bootstrap.mjs?v=186";const auth={getSession:async()=>({data:{session:{user:{id:"'+owner+'"},access_token:"'+owner+'"}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})};mountPublicWorkspace({document,container:document.querySelector("#xsus-ai-workspace"),auth,baseUrl:"https://engine.test",fetchImpl:(url,opts)=>fetch(url.pathname,opts)});</script></body></html>');return;
 }
 if(url.pathname.startsWith('/assets/')){
  const path=resolve(root,'.'+url.pathname);if(!path.startsWith(root+'/assets/')||!['.mjs','.js','.css','.png','.svg','.webp','.woff2'].includes(extname(path))){res.writeHead(404);res.end();return}
  try{const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'}[extname(path)];res.writeHead(200,{'Content-Type':mime});res.end(await readFile(path))}catch{res.writeHead(404);res.end()}return;
 }
 handler(req,res)
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await(await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};
const browser=await chromium.launch({...spec,headless:true}),counts={views:0,uploads:0,saves:0,privateChecks:0,blocked:0};
try{
 const sample=(await readFile(join(root,'tests/unit/xsus-web-prompt-photo.test.js'),'utf8')).match(/const DATA='data:image\/jpeg;base64,([^']+)'/)[1];
 for(const [lang,c] of Object.entries(cases)){
  const name='Photo QA '+lang,job=(await runtime.generate(owner,{name,prompt:'Photo QA',language:lang})).job,id=job.id;
  const before=importArchive((await runtime.download(owner,id)).archive).files;await runtime.saveVersion(owner,id,before,0);
  const ctx=await browser.newContext({viewport:{width:c.width,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
  await p.goto(base+'/studio?lang='+lang+'&project='+id);
  const box=p.locator('.studio-prompt-photo'),field=p.locator('textarea[data-label-key="Website instructions"]'),button=k=>box.locator('button[data-photo-copy="'+k+'"]');
  await button('add').waitFor({state:'visible'});
  if(lang==='en'){
   await field.evaluate((el,sample)=>{const bytes=Uint8Array.from(atob(sample),c=>c.charCodeAt(0)),dt=new DataTransfer();dt.items.add(new File([bytes],'business.jpg',{type:'image/jpeg'}));el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}))},sample);
  }else await box.locator('input[type=file]').setInputFiles({name:'business.jpg',mimeType:'image/jpeg',buffer:Buffer.from(sample,'base64')});
  await box.locator('.studio-photo-attachment img').waitFor({state:'visible'});
  await box.locator('input[type=text]').fill('QA business photo');await field.fill(c.prompt);
  await p.locator('button[data-copy="Propose changes"]').click();
  const review=box.locator('.studio-photo-review'),frame=review.locator('iframe').contentFrame();
  await frame.locator('img[alt="QA business photo"]').waitFor({state:'visible'});assert.equal(await frame.locator('img[alt="QA business photo"]').evaluate(e=>e.naturalWidth>0),true);
  assert.equal((await runtime.getMedia(owner,id)).items.length,0);assert.equal((await runtime.listVersions(owner,id)).revision,1);counts.privateChecks+=2;
  await button('approve').click();await p.waitForFunction(()=>document.querySelector('.studio-journey-state')?.textContent.endsWith(' 2'),null,{timeout:15000});
  const media=await runtime.getMedia(owner,id),saved=await runtime.getVersion(owner,id,2);assert.equal(media.items.length,1);assert.equal(media.publicAccess,false);assert.equal(saved.files['index.html'],before['index.html']);assert(saved.files['about.html'].includes(media.items[0].data));assert(validateProject(saved.files).valid);counts.uploads++;counts.saves++;
  assert.equal((await fetch(base+'/projects/'+id+'/media',{headers:{Authorization:'Bearer '+other}})).status,404);assert.equal((await fetch(base+'/sites/'+id+'/about.html')).status,404);counts.blocked+=2;
  await p.reload();await p.locator('.studio-primary-preview iframe').waitFor();await p.locator('.studio-preview-toolbar select').first().selectOption('about.html');
  await p.locator('.studio-primary-preview iframe').contentFrame().locator('img[alt="QA business photo"]').waitFor({state:'visible'});counts.views++;
  await ctx.close();console.log(lang,'saved and reopened');
 }
 console.log(JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rm(dir,{recursive:true,force:true})}
