import assert from 'node:assert/strict';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {tmpdir} from 'node:os';import {createServer} from 'node:http';import {chromium} from 'playwright-core';import chromiumBinary from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';import {transport} from './fixtures/v9-typed-program-fixtures.mjs';import {productionCases} from './fixtures/v9-production-verification-fixtures.mjs';
import {createAdmission} from '../admission.mjs';
const main=resolve(process.argv[2]??'/tmp/xsus-v101-main'),dir=await mkdtemp(join(tmpdir(),'xsus-v101-')),rt=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)}),{server}=createPersistentGateway({runtime:rt,admission:createAdmission({limit:500})});
const host=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.setHeader('content-type','text/html');res.end('<!doctype html><html lang="en"><head><title>QA</title></head><body><main id="container"></main></body></html>');return}if(!/^\/assets\/js\/xsus-web\/workspace\/[a-zA-Z0-9_-]+\.mjs$/.test(u.pathname)){res.writeHead(404);res.end();return}res.setHeader('content-type','text/javascript');res.end(await readFile(join(main,u.pathname)))}catch{res.writeHead(404);res.end()}});
await Promise.all([new Promise(r=>server.listen(0,'127.0.0.1',r)),new Promise(r=>host.listen(0,'127.0.0.1',r))]);const origin='http://127.0.0.1:'+server.address().port,ui='http://127.0.0.1:'+host.address().port,browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true}),results=[];
const labels={en:{button:'Check and publish saved version',done:'Smart publishing completed. Public routes verified.',unpublish:'Unpublish website',private:'Not published',blocked:'Smart publishing stopped before publication. Review the checks.'},sq:{button:'Kontrollo dhe publiko versionin e ruajtur',done:'Publikimi inteligjent përfundoi. Faqet publike u verifikuan.',unpublish:'Hiq website-in nga publikimi',private:'I papublikuar',blocked:'Publikimi inteligjent u ndal para publikimit. Kontrollo rezultatet.'},fr:{button:'Vérifier et publier la version enregistrée',done:'Publication intelligente terminée. Routes publiques vérifiées.',unpublish:'Dépublier le site',private:'Non publié',blocked:'Publication intelligente arrêtée avant publication. Vérifiez les contrôles.'}};
async function execute(c,broken=false){
 const id=(await rt.generate('owner',c)).job.id,original=importArchive((await rt.download('owner',id)).archive).files,files={...original};
 if(broken){const path=Object.keys(files).find(p=>files[p].includes('class="xs-program-transfer-go" href="'));files[path]=files[path].replace(/(class="xs-program-transfer-go" href=")[^"]+"/,'$1#"')}
 await rt.saveVersion('owner',id,files,0);
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(ui);
 try{
  await page.exposeFunction('backend',async(method,suffix,body)=>{const response=await fetch(origin+'/projects/'+id+suffix,{method,headers:{Authorization:'Bearer owner','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const result=await response.json();requests.push({method,suffix,body,status:response.status,error:result.error});return {status:response.status,body:result}});
  await page.exposeFunction('headPublic',async path=>{const r=await fetch(origin+path,{method:'HEAD'});return {status:r.status,headers:Object.fromEntries(r.headers.entries())}});
  await page.evaluate(async({id,files,language})=>{
   document.documentElement.lang=language;const {mountPublication}=await import('/assets/js/xsus-web/workspace/publication-view.mjs'),{verifyPublicRoutes}=await import('/assets/js/xsus-web/workspace/publication-verification.mjs');
   const call=async(method,suffix,body)=>{const r=await window.backend(method,suffix,body);if(r.status>=400)throw Object.assign(Error(r.body.error),{status:r.status});return r.body},s={id,revision:1,source:{files},dirty:false,busy:false};
   mountPublication({document,container:document.getElementById('container'),app:{workspace:{snapshot:()=>s,subscribe:()=>()=>{}},operations:{get:()=>call('GET','/operations')},publication:{get:()=>call('GET','/publication'),check:(_,q)=>call('POST','/publication/check',q),preview:(_,q)=>call('POST','/publication/preview',q),qualityPreview:(_,q)=>call('POST','/publication/preview',q),mutate:(_,q)=>call('POST','/publication',q),url:(_,p)=>'https://example.test'+p,verifyPublicRelease:(_,state,prior)=>verifyPublicRoutes({baseUrl:'https://example.test',id,state,prior,fetchImpl:async url=>{const result=await window.headPublic(new URL(url).pathname);return new Response(null,{status:result.status,headers:result.headers})}})}}});
   const root=document.querySelector('.studio-publication');root.open=true;root.dispatchEvent(new Event('toggle'));
  },{id,files,language:c.language});
  const label=labels[c.language],button=page.getByRole('button',{name:label.button,exact:true});
  try{await page.waitForFunction(text=>[...document.querySelectorAll('button')].some(b=>b.textContent===text&&!b.disabled),label.button,{timeout:30000})}catch(e){console.log(JSON.stringify({language:c.language,errors,requests:requests.map(r=>({suffix:r.suffix,status:r.status,body:r.body})),body:await page.locator("body").innerText()},null,2));throw e}
  assert.equal((await fetch(origin+'/sites/'+id+'/index.html')).status,404);await button.click();
  const statusText=broken?label.blocked:label.done;await page.getByText(statusText,{exact:true}).waitFor({state:'visible',timeout:85000});
  if(broken){assert.equal(requests.filter(r=>r.body?.action==='smart-publish').length,0);assert(!(await rt.getPublication('owner',id)).published);assert.equal(errors.length,0);return {language:c.language,blocked:true}}
  const status=await rt.getPublication('owner',id),proof=status.verification.smartPublishing;
  assert(status.published&&proof);assert.equal(requests.filter(r=>r.body?.action==='smart-publish').length,1);const paths=status.verification.paths;assert.equal(proof.renderedPages,paths.length);assert.equal(status.indexable,false);assert.equal(status.features.orders,false);
  for(const path of paths){const r=await fetch(origin+'/sites/'+id+'/'+path,{method:'HEAD'});assert.equal(r.status,200);assert.equal(r.headers.get('x-xsus-release'),status.release)}
  const views=await page.locator('.studio-pub-quality [role=status]').innerText();await page.getByRole('button',{name:label.unpublish,exact:true}).click();
  await page.waitForFunction(text=>document.querySelector('.studio-publication')?.textContent.includes(text),label.private,{timeout:15000});
  for(const path of paths)assert.equal((await fetch(origin+'/sites/'+id+'/'+path)).status,404);
  assert.equal(errors.length,0,errors.join(';'));return {language:c.language,publicPages:paths.length,views,oneCommit:true,withdrawn:true};
 }finally{await page.close()}
}
try{
 for(const c of productionCases.filter(c=>['equipment-rental-sq','museum-en','museum-fr'].includes(c.id))){results.push(await execute(c));console.log(JSON.stringify(results.at(-1)));await new Promise(r=>setTimeout(r,3000))}
 results.push(await execute(productionCases.find(c=>c.id==='equipment-rental-en'),true));
 console.log(JSON.stringify(results,null,2))
}finally{await browser.close();await Promise.all([new Promise(r=>server.close(r)),new Promise(r=>host.close(r))]);await rt.flushTraffic();await rm(dir,{recursive:true,force:true})}
