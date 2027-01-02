// Real browser + actual persistent engine, using disposable private QA accounts.
// Run: XSUS_ENGINE_CHECKOUT=/path/to/engine node tests/unit/xsus-web-catalog-models-pilot.mjs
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
const dir=await mkdtemp(join(tmpdir(),'xsus-catalog-models-pilot-')),owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const cases={
 sq:{width:390,body:'Udhëtimi yt i radhës fillon këtu',name:'Pushime në bregdet',path:'ofertat.html',title:'Ofertat'},
 en:{width:1280,body:'LUMINA HOTEL',name:'Single room',path:'rooms.html',title:'Rooms'},
 fr:{width:768,body:'Restaurant MIRA',name:'Pizza aux légumes',path:'menu.html',title:'Menu'}
};
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>[owner,other].includes(token)?{id:token}:null,generate:async input=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:input.name,language:input.language,pages:[{path:'index.html',title:{sq:'Kreu',en:'Home',fr:'Accueil'}[input.language],sections:[{kind:'hero',title:input.name,body:cases[input.language].body}]},{path:cases[input.language].path,title:cases[input.language].title,sections:[{kind:'features',title:cases[input.language].title,body:'Original content'}]}]})}}),publicOrigin:'https://engine.test'});
const g=createPersistentGateway({runtime,admission:createAdmission({limit:800,maxActive:12})}),server=g.server,handler=server.listeners('request')[0];server.removeListener('request',handler);
const web=await readFile(join(root,'web.html'),'utf8'),styles=[...web.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m=>'<link rel="stylesheet" href="/'+m[1]+'">').join('');
server.on('request',async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/studio'){
  const lang=['en','sq','fr'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'en';
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+styles+'</head><body><main><section id="xsus-ai-workspace"></section></main><script type="module">import {mountPublicWorkspace} from "/assets/js/xsus-web/workspace/public-bootstrap.mjs?v=192";const auth={getSession:async()=>({data:{session:{user:{id:"'+owner+'"},access_token:"'+owner+'"}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})};mountPublicWorkspace({document,container:document.querySelector("#xsus-ai-workspace"),auth,baseUrl:"https://engine.test",fetchImpl:(url,opts)=>fetch(url.pathname,opts)});</script></body></html>');return;
 }
 if(url.pathname.startsWith('/assets/')){
  const path=resolve(root,'.'+url.pathname);if(!path.startsWith(root+'/assets/')||!['.mjs','.js','.css','.png','.svg','.webp','.woff2'].includes(extname(path))){res.writeHead(404);res.end();return}
  try{const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'}[extname(path)];res.writeHead(200,{'Content-Type':mime});res.end(await readFile(path))}catch{res.writeHead(404);res.end()}return;
 }
 handler(req,res)
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await(await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};
const browser=await chromium.launch({...spec,headless:true}),counts={models:0,loadedPhotos:0,reopened:0,blocked:0};
try{
 for(const [lang,c] of Object.entries(cases)){
  const name='Sector models QA '+lang,job=(await runtime.generate(owner,{name,prompt:'Private sector models QA',language:lang})).job,id=job.id;
  const before=importArchive((await runtime.download(owner,id)).archive).files;await runtime.saveVersion(owner,id,before,0);
  const ctx=await browser.newContext({viewport:{width:c.width,height:900}}),p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
  await p.goto(base+'/studio?lang='+lang+'&project='+id);
  await p.locator('.studio-primary-preview iframe').waitFor();
  await p.locator('.studio-preview-toolbar select').first().selectOption(c.path);
  const frame=p.locator('.studio-primary-preview iframe').contentFrame(),cards=frame.locator('[data-xs-preview-model="1"]');
  await cards.first().waitFor({state:'visible'});assert.equal(await cards.count(),6);assert((await cards.first().innerText()).includes(c.name));
  for(const image of await frame.locator('[data-xs-preview-model] img').all()){await image.scrollIntoViewIfNeeded();await image.evaluate(e=>e.decode());assert(await image.evaluate(e=>e.naturalWidth===320));counts.loadedPhotos++}
  counts.models+=6;assert.equal((await runtime.getOperations(owner,id)).catalog.length,0);
  await p.locator('.studio-full-preview-button').click();const modal=p.locator('dialog.xsus-full-preview iframe').contentFrame();await modal.locator('[data-xs-preview-model="1"]').first().waitFor();assert.equal(await modal.locator('[data-xs-preview-model="1"]').count(),6);await p.locator('.xsus-full-preview-close').click();
  assert.deepEqual((await runtime.getVersion(owner,id,1)).files,before);
  assert.equal((await runtime.getOperations(owner,id)).catalog.length,0);
  assert.equal((await runtime.getOperations(owner,id)).payments.onlineEnabled,false);
  assert.equal((await fetch(base+'/projects/'+id+'/operations',{headers:{Authorization:'Bearer '+other}})).status,404);
  assert.equal((await fetch(base+'/sites/'+id+'/'+c.path)).status,404);counts.blocked+=2;
  await p.reload();await p.locator('.studio-primary-preview iframe').waitFor();await p.locator('.studio-preview-toolbar select').first().selectOption(c.path);
  await p.locator('.studio-primary-preview iframe').contentFrame().locator('[data-xs-preview-model="1"]').first().waitFor();
  assert.equal(await p.locator('.studio-primary-preview iframe').contentFrame().locator('[data-xs-preview-model="1"]').count(),6);
  counts.reopened+=6;
  await ctx.close();console.log(lang,'6 models displayed and reopened without changing source');
 }
 console.log(JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rm(dir,{recursive:true,force:true})}
