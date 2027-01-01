import {mkdtemp,cp,rm} from 'node:fs/promises';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import {tmpdir} from 'node:os';import {request,Agent} from 'node:http';import {brotliDecompressSync} from 'node:zlib';import {performance} from 'node:perf_hooks';import assert from 'node:assert/strict';
const baseline=process.argv[2];if(!baseline)throw Error('Provide baseline engine folder (V20.5 checkout)');
const {createPersistentRuntime:oldRuntime}=await import(pathToFileURL(resolve(baseline,'persistent-runtime.mjs')));
const {createPersistentGateway:oldGateway}=await import(pathToFileURL(resolve(baseline,'persistent-gateway.mjs')));
import {createPersistentRuntime as newRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway as newGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {compositionCases} from '../tests/fixtures/v19-media-composition-fixtures.mjs';
const {createPublications:oldPub}=await import(pathToFileURL(resolve(baseline,'publication.mjs')));
import {createPublications as newPub} from '../publication.mjs';
const root=await mkdtemp(join(tmpdir(),'xs-v206-bench-')),oldDir=join(root,'old'),newDir=join(root,'new');
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const config={verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt({...input,...seed},compositionCases.find(c=>c.name===input.name).transport),publicOrigin:'https://verified.example.test'};
const old=await oldRuntime({...config,directory:oldDir}),projects=[];
for(const c of compositionCases){
 const {job}=await old.generate('owner',{name:c.name,prompt:c.prompt,language:c.language});
 const opts={action:'publish',approved:true,sourceRevision:0,expectedRelease:null,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};
 const result=await old.mutatePublication('owner',job.id,opts);assert(result.published,JSON.stringify(result));projects.push({id:job.id,release:result.release,language:c.language})
}
await old.flushTraffic();await cp(oldDir,newDir,{recursive:true});
const next=await newRuntime({...config,directory:newDir});
const make=async (runtime,factory)=>{const gateway=factory({runtime,admission:createAdmission({limit:10000,windowMs:60000,maxActive:64,maxRssBytes:2000000000})});await new Promise(r=>gateway.server.listen(0,'127.0.0.1',r));const agent=new Agent({keepAlive:true,maxSockets:4});return {runtime,gateway,agent,url:'http://127.0.0.1:'+gateway.server.address().port}};
const a=await make(old,oldGateway),b=await make(next,newGateway);
const staticPaths=projects.flatMap(p=>['index.html','menu.html'].map(path=>'/sites/'+p.id+'/'+path));
function call(server,path,method='GET',encoding='br'){const start=performance.now();return new Promise((resolve,reject)=>{const req=request(server.url+path,{method,agent:server.agent,headers:{'Accept-Encoding':encoding}},res=>{const parts=[];res.on('data',v=>parts.push(v));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(parts),ms:performance.now()-start}))});req.on('error',reject);req.end()})}
const median=values=>{const s=values.slice().sort((a,b)=>a-b);return s[Math.floor(s.length/2)]};
const percentile=(v,p)=>[...v].sort((a,b)=>a-b)[Math.min(v.length-1,Math.floor(v.length*p))];
async function trial(server,method,rounds){const times=[];let total=0;const start=performance.now();for(let i=0;i<rounds;i++){const results=await Promise.all(staticPaths.map(path=>call(server,path,method)));for(const r of results){assert.equal(r.status,200,JSON.stringify({method,status:r.status,body:r.body.toString(),rss:process.memoryUsage().rss,header:r.headers}));assert.equal(r.headers['content-encoding'],'br');times.push(r.ms);total+=r.body.length}if(method==='GET')await server.runtime.flushTraffic()}return {elapsed:performance.now()-start,median:median(times),p95:percentile(times,.95),total,requests:times.length}}
try{
 let bytes=0,compressed=0;for(const path of staticPaths){const x=await call(a,path),y=await call(b,path);assert.deepEqual(x.body,y.body);assert.deepEqual(brotliDecompressSync(x.body),brotliDecompressSync(y.body));assert.equal(x.headers['x-xsus-release'],y.headers['x-xsus-release']);bytes+=brotliDecompressSync(x.body).length;compressed+=x.body.length}
 // GET/HEAD both return the same representation; test fresh reservation form tokens.
 for(const p of projects){const path='/sites/'+p.id+'/reservations.html',x=await call(b,path),y=await call(b,path);const n=r=>brotliDecompressSync(r.body).toString().match(/name="requestId" value="([^"]+)"/)?.[1];assert(n(x)&&n(y)&&n(x)!==n(y));}
 const results={};
 for(const method of ['HEAD','GET']){
  const oldResults=[],newResults=[];
  for(let i=0;i<5;i++){
   const order=i%2?[['new',b],['old',a]]:[['old',a],['new',b]];
   for(const [name,server] of order){const r=await trial(server,method,5);(name==='old'?oldResults:newResults).push(r);}
  }
  results[method]={oldMs:median(oldResults.map(r=>r.elapsed)),newMs:median(newResults.map(r=>r.elapsed)),oldMedian:median(oldResults.map(r=>r.median)),newMedian:median(newResults.map(r=>r.median)),oldP95:median(oldResults.map(r=>r.p95)),newP95:median(newResults.map(r=>r.p95)),requests:oldResults[0].requests*5*2};
 }
 // compare direct on-disk read path separately using the identical release bytes
 const readers=[oldPub({directory:join(oldDir,'publications')}),newPub({directory:join(newDir,'publications')})];
 const reads=[[],[]];for(let round=0;round<5;round++){for(const i of round%2?[1,0]:[0,1]){const s=performance.now();for(let j=0;j<20;j++)for(const p of projects)assert((await readers[i].get(p.id,'owner')).published);reads[i].push(performance.now()-s)}}
 let visualViews=0;
 if(process.argv.includes('--browser')){
  const {chromium}=await import('playwright-core'),{default:pack}=await import('@sparticuz/chromium');
  const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
  try{for(const width of [390,768,1280]){
   const context=await browser.newContext({viewport:{width,height:800},reducedMotion:'reduce'}),page=await context.newPage();
   try{for(const path of staticPaths){
    const shots=[],geometry=[];for(const srv of [a,b]){
     const response=await page.goto(srv.url+path,{waitUntil:'load'});assert.equal(response.status(),200);
     await page.evaluate(async()=>{for(const img of document.images)img.loading='eager';await Promise.all([...document.images].map(img=>img.decode()));await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
     geometry.push(await page.evaluate(()=>({text:document.body.innerText,width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,images:[...document.images].map(i=>[i.complete,i.naturalWidth,i.naturalHeight]),boxes:[...document.querySelectorAll('main section, main img, main a, main button')].map(e=>{const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]})})));
     const png=await page.screenshot({fullPage:true,animations:'disabled'});shots.push(createHash('sha256').update(png).digest('hex'));visualViews++
    }
    assert.deepEqual(geometry[0],geometry[1],path+' geometry '+width+'px');
    assert.equal(shots[0],shots[1],path+' '+width+'px');
   }}finally{await context.close()}
  }}finally{await browser.close()}
 }
 console.log(JSON.stringify({bytes,compressed,staticPages:staticPaths.length,results,releaseReads:{oldMs:median(reads[0]),newMs:median(reads[1]),readsPerTrial:60},cache:b.gateway.deliveryDiagnostics(),visualViews},null,2));
}finally{for(const srv of [a,b]){srv.agent.destroy();await new Promise(r=>{srv.gateway.server.close(r);srv.gateway.server.closeAllConnections()})}await old.flushTraffic();await next.flushTraffic();await rm(root,{recursive:true,force:true})}
