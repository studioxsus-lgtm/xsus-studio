// Real browser comparison of engine's audited public runtime and the
// independently emitted JS source from the downloadable website. Isolated
// runtime/storage and loopback publications; upstream cores are fixtures.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {createServer} from 'node:http';import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';
import {cases,transport} from './fixtures/v13-generative-code-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v133-pilot-')),exports=new Map();
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
const exportServer=createServer((req,res)=>{
 const [,id,...parts]=req.url.split('/'),path=parts.join('/'),files=exports.get(id);
 if(!files||!Object.hasOwn(files,path)){res.writeHead(404);res.end();return}
 const mime=path.endsWith('.html')?'text/html; charset=utf-8':path.endsWith('.css')?'text/css; charset=utf-8':path.endsWith('.js')?'application/javascript; charset=utf-8':'application/octet-stream';
 res.writeHead(200,{'Content-Type':mime});res.end(files[path]);
});
await Promise.all([new Promise(r=>server.listen(0,'127.0.0.1',r)),new Promise(r=>exportServer.listen(0,'127.0.0.1',r))]);
const origin='http://127.0.0.1:'+server.address().port,exportOrigin='http://127.0.0.1:'+exportServer.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'});
await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')||r.request().url().startsWith(exportOrigin+'/')?r.continue():r.abort());
const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,calculations=0,withdrawn=0;
const close=s=>new Promise(r=>{s.close(r);s.closeAllConnections()});
try{
 for(const [language,c] of Object.entries(cases))for(const [mode,expected] of [[c.progressive,[0,30,32,70,71,140]],[c.flat,[0,30,22,60,31,100]]]){
  const prompt=c.base+'\n'+c.tier.replace(c.progressive,mode)+'\n'+c.constants;
  const id=(await runtime.generate('owner',{name:'QA V13.3 '+language+' '+mode,language,prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
  exports.set(id,files);await runtime.saveVersion('owner',id,files,0);
  const options={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,options);assert(proof.ready,JSON.stringify(proof));
  const pubBase=origin+'/sites/'+id+'/';assert.equal((await fetch(pubBase+c.path)).status,404);
  const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true});
  for(const [type,base] of [['runtime',pubBase],['export',exportOrigin+'/'+id+'/']])for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   const checked=async(path)=>{
    assert.equal((await page.goto(base+path))?.status(),200);
    assert.equal(await page.locator('html').getAttribute('lang'),language);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'overflow '+type+' '+path+' '+width);
    if(type==='runtime')assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/\bnoindex\b/);
    if(type==='export')assert.equal(await page.locator('script[src="xs-program.js"]').count(),1);
    views++;
   };
   const value=page.locator('[data-xs-program-output=total]'),hours=page.locator('[data-xs-program-input=hours]'),quantity=page.locator('[data-xs-program-input=quantity]');
   await checked(c.path);
   const empty=await page.locator('[data-xs-program]').getAttribute('data-xs-program-empty');
   const verify=async(expected)=>{const actual=await value.textContent();if(typeof expected==='number')assert(Math.abs(Number(actual)-expected)<1e-8,JSON.stringify({actual,expected,type,language,mode,width}));else assert.equal(actual,expected);calculations++};
   await verify(empty);
   for(const [i,n] of [0,10,11,30,31,100].entries()){await hours.fill(String(n));await verify(expected[i])}
   for(const invalid of ['-1','1.5','101']){await hours.fill(invalid);await verify(empty)}
   await checked('index.html');
   await verify(empty);await hours.fill('2');
   for(const [n,expected] of [[9,64.5],[10,62.1],[11,66.15]]){await quantity.fill(String(n));await verify(expected)}
   for(const n of ['0','101','2.5']){await quantity.fill(n);await verify(empty)}
   await quantity.fill('10');await verify(62.1);await hours.fill('101');await verify(empty);
  }
  await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const p of ['index.html',c.path]){assert.equal((await fetch(pubBase+p)).status,404);withdrawn++}
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);
  console.log('PASS',language,mode,views,calculations,withdrawn);
 }
 assert.equal(views,72);assert.equal(calculations,684);assert.equal(withdrawn,12);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,calculations,withdrawn,errors:errors.length}));
}finally{await ctx.close();await browser.close();await Promise.all([close(server),close(exportServer)]);await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
