// Run from main checkout with fixture JSON from the independent engine's
// tests/v15-secure-execution-fixtures.mjs. No production network or user data.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';import {chromium} from 'playwright-core';
const fixtures=JSON.parse(await readFile(process.argv[2],'utf8')),root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
let traps=0;
const markup='<script>window.unreviewed=1;fetch("/trap")</script><img src="/trap" srcset="/trap 2x"><iframe src="/trap"></iframe><svg><a xlink:href="/trap"><text>Foreign</text></a></svg><object data="/trap"></object><meta http-equiv="refresh" content="0;url=/trap"><a href="/trap" ping="/trap" target="_top">Probe</a><template><img src="/trap"></template><form action="/trap"><input name="secret"></form>';
for(const q of fixtures){for(const path of new Set(['index.html',q.path]))q.files[path]=q.files[path].replace('</main>',markup+'</main>');q.files['design.css']='@import url("/trap");main{background-image:url("/trap")}\n'+q.files['design.css'];}
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 if(path==='/trap'){traps++;res.writeHead(204);return res.end()}
 if(path==='/fixtures'){res.setHeader('content-type','application/json');return res.end(JSON.stringify(fixtures))}
 if(path==='/'){res.setHeader('content-type','text/html');return res.end('<!doctype html><main id="stage"></main><script type="module">import {createBrowserPreview} from "/assets/js/xsus-web/workspace/browser-preview.mjs";const f=await (await fetch("/fixtures")).json();let preview;window.runPreview=(i,device)=>{preview?.dispose();const q=f[i];preview=createBrowserPreview({document,container:document.getElementById("stage"),files:q.files,initialPage:q.path,initialDevice:device,calculatorPreview:true,filterPreview:true,componentPreview:true});return preview.initial}</script>')}
 if(/^\/assets\/js\/xsus-web\/workspace\/[a-zA-Z0-9_-]+\.mjs$/.test(path)){try{res.setHeader('content-type','text/javascript');return res.end(await readFile(join(root,path)));}catch{}}
 res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await(await import('@sparticuz/chromium')).default.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage']};const browser=await chromium.launch({...spec,headless:true});const counts={views:0,isolated:0,calculationChecks:0,blockedExtras:0,reset:0,trapRequests:0};
try{
 const page=await browser.newPage();await page.goto(origin);await page.waitForFunction(()=>typeof window.runPreview==='function');
 for(const [i,q] of fixtures.entries())for(const device of ['mobile','tablet','desktop']){
  const result=await page.evaluate(([i,d])=>window.runPreview(i,d),[i,device]);assert(result.interactive,JSON.stringify({i,device,result}));
  const frame=page.frameLocator('iframe'),html=frame.locator('html');await html.waitFor();
  const evidence=await html.evaluate(e=>{let parentDenied=false;try{void parent.document.body}catch{parentDenied=true}return {parentDenied,origin:self.origin,lang:e.lang,unreviewed:typeof window.unreviewed,active:e.querySelectorAll('iframe,object,embed,svg,math,form,script[src],meta[http-equiv=refresh],a[href],img[src="/trap"],template').length,policy:e.querySelector('meta[http-equiv="Content-Security-Policy"]').content,overflow:e.scrollWidth>e.clientWidth+2}});
  assert.equal(evidence.lang,q.language);assert(evidence.parentDenied&&evidence.origin==='null',JSON.stringify(evidence));assert.equal(evidence.unreviewed,'undefined');assert.equal(evidence.active,0);assert(evidence.policy.includes("connect-src 'none'")&&evidence.policy.includes("frame-src 'none'"));counts.views++;counts.isolated++;
  if(q.kind==='configurator'){
   const fields=frame.locator('.xs-config-panel input'),total=frame.locator('[data-xs-config-total]');await fields.nth(0).click();await fields.nth(1).click();assert.equal(await total.textContent(),q.expected);counts.calculationChecks++;
   if((await frame.locator('.xs-config-panel').getAttribute('data-xs-config-max'))==='2'){assert(await fields.nth(2).isDisabled());counts.blockedExtras++}
   await frame.locator('[data-xs-config-reset]').click();assert.equal(await frame.locator('[data-xs-config-count]').textContent(),'0');counts.reset++;
  }else{
   const fields=frame.locator('[data-xs-program-input]');for(let j=0;j<q.vector.length;j++){const f=fields.nth(j),tag=await f.evaluate(e=>e.localName);if(tag==='select')await f.selectOption(String(q.vector[j]));else await f.fill(String(q.vector[j]));}
   const outputs=(await frame.locator('[data-xs-program-output]').allTextContents()).map(Number);assert.deepEqual(outputs,q.expected);counts.calculationChecks+=outputs.length;
  }
  assert.equal(traps,0);console.log('PASS',q.language,q.kind,device);
 }
 counts.trapRequests=traps;assert.equal(counts.views,18);console.log('XSUS_V158_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()})}
