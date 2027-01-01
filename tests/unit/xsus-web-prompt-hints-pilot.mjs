// Browser check of the actual public layout and workspace module with a
// disposable in-memory empty workspace. No requests to the production API.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
const root=resolve(process.cwd());
const scripts=`<script type="module">
import {mountUnifiedView} from '/assets/js/xsus-web/workspace/unified-view.mjs?v=185';
const state={id:null,source:null,busy:false,dirty:false};
const drafts=new Map();
const view=mountUnifiedView({document,container:document.getElementById('xsus-ai-workspace'),app:{workspace:{snapshot:()=>state,subscribe:()=>()=>{}},list:async()=>[]},promptDrafts:drafts});
window.qaDrafts=drafts;
window.qaDispose=()=>view.dispose();
</script>`;
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://127.0.0.1'),path=resolve(root,'.'+url.pathname);
    assert(path.startsWith(root+'/'));
    let body=await readFile(path);
    if(url.pathname==='/web.html'){
      body=String(body).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace('id="xsus-ai-workspace" aria-label="AI Web Builder" hidden','id="xsus-ai-workspace" aria-label="AI Web Builder"').replace(/<html[^>]*lang="[^"]+"/,'<html lang="'+(['en','sq','fr'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'en')+'"').replace('</body>',scripts+'</body>');
    }
    res.writeHead(200,{'Content-Type':{'.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.mjs':'text/javascript;charset=utf-8','.js':'text/javascript;charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'}[extname(path)]??'application/octet-stream'});res.end(body);
  }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const errors=[];
try{
 const ctx=await browser.newContext({reducedMotion:'no-preference'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 const page=await ctx.newPage();page.on('pageerror',err=>errors.push(err.message));
 await page.clock.install();
 for(const lang of ['en','sq','fr'])for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:900});await page.goto(origin+'/web.html?lang='+lang);
  const prompt=page.locator('textarea[data-label-key="Website instructions"]');await prompt.waitFor();
  const base=await prompt.getAttribute('placeholder');await page.clock.fastForward(6100);
  assert.match(await prompt.getAttribute('placeholder'),{en:/e\.g\. Create/,sq:/P\.sh\. Krijo/,fr:/Ex\. Créez/}[lang]);
  assert.equal(await prompt.inputValue(),'');assert.equal(await page.evaluate(()=>window.qaDrafts.size),0);
  const box=await prompt.boundingBox();assert(box&&box.width>200&&box.x>=0&&box.x+box.width<=width+1);
  assert(await page.locator('.studio-intelligence').evaluate(el=>el.scrollWidth<=el.clientWidth+2));
  if(process.env.XSUS_HINT_CAPTURE&&lang==='sq'&&width===390)await page.screenshot({path:process.env.XSUS_HINT_CAPTURE});
  await prompt.focus();assert.equal(await prompt.getAttribute('placeholder'),base);
  await prompt.fill('A manual draft');await page.locator('[data-preset=restaurant]').focus();await page.clock.fastForward(18000);
  assert.equal(await prompt.inputValue(),'A manual draft');assert.equal(await page.evaluate(()=>window.qaDrafts.get(null)),'A manual draft');
  await prompt.fill('');await page.locator('[data-preset=restaurant]').focus();await page.clock.fastForward(6100);
  assert.notEqual(await prompt.getAttribute('placeholder'),base);
  await page.emulateMedia({reducedMotion:'reduce'});await page.clock.fastForward(6100);assert.equal(await prompt.getAttribute('placeholder'),base);
  await page.emulateMedia({reducedMotion:'no-preference'});await page.evaluate(()=>window.qaDispose());
  console.log('PROMPT_LAYOUT',lang,width);
 }
 assert.deepEqual(errors,[]);await ctx.close();
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()})}
