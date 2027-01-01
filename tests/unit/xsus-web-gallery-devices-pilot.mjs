// Actual static gallery exports captured in Chromium; never generate or publish projects.
// Run: node tests/unit/xsus-web-gallery-devices-pilot.mjs [--capture]
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
const root=resolve(process.cwd()),gallery=join(root,'assets/xsus-web/gallery'),data=JSON.parse(await readFile(join(gallery,'evidence.json'),'utf8')),capture=process.argv.includes('--capture');
const server=createServer(async(req,res)=>{try{const file=resolve(root,'.'+new URL(req.url,'http://127.0.0.1').pathname);assert(file.startsWith(root+'/'));let body=await readFile(file);if(file.endsWith('/web.html'))body=String(body).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace('id="xsus-ai-workspace" aria-label="AI Web Builder" hidden','id="xsus-ai-workspace" aria-label="AI Web Builder"');res.writeHead(200,{'Content-Type':{'.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.js':'text/javascript;charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'}[extname(file)]??'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});const context=await browser.newContext({reducedMotion:'reduce'});const page=await context.newPage();const errors=[];page.on('pageerror',err=>errors.push(err.message));await context.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
try{
 for(const sample of data.examples){
  const id=sample.preset;await page.setViewportSize({width:390,height:844});assert.equal((await page.goto(origin+'/assets/xsus-web/gallery/'+id+'/index.html')).status(),200);await page.evaluate(()=>document.fonts.ready);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),id+' mobile page overflows');
  if(id==='verde'){const fields=page.locator('[data-xs-program-input]');await fields.nth(0).fill('3');await fields.nth(1).selectOption('220');await fields.nth(2).fill('50');assert.deepEqual((await page.locator('[data-xs-program-output]').allTextContents()).map(Number),[660,710]);await page.locator('.xs-program').scrollIntoViewIfNeeded()}
  if(capture)await page.screenshot({path:join(gallery,id+'-mobile.jpg'),type:'jpeg',quality:84,animations:'disabled'});
  console.log('MOBILE_CAPTURE',id,await page.title());
 }
 // Verify actual gallery CSS at each language and width, both levels of disclosure.
 if(!capture){await page.goto(origin+'/web.html');for(const lang of ['en','sq','fr'])for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:900});await page.evaluate(l=>document.documentElement.lang=l,lang);assert.equal(await page.locator('.studio-gallery-card:visible').count(),3);const more=page.locator('.studio-gallery-more');await more.locator('summary').click();assert.equal(await page.locator('.studio-gallery-card:visible').count(),9);for(const card of await page.locator('.studio-gallery-card:visible').all()){const frame=card.locator('.studio-gallery-image');await frame.scrollIntoViewIfNeeded();await frame.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));const sizes=await frame.evaluate(e=>{const box=e.getBoundingClientRect();return [...e.querySelectorAll('img')].map(img=>{const b=img.getBoundingClientRect();return {width:b.width,height:b.height,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,contained:b.left>=box.left-.5&&b.right<=box.right+.5&&b.top>=box.top-.5&&b.bottom<=box.bottom+.5}})});assert.equal(sizes.length,2);assert.deepEqual(sizes.map(({naturalWidth,naturalHeight})=>[naturalWidth,naturalHeight]),[[1200,675],[390,844]]);assert(sizes.every(x=>x.contained&&x.width>39&&x.height>39));assert.equal(await frame.getAttribute('href'),await card.locator('.gallery-actions a').first().getAttribute('href'));}assert(await page.locator('#studio-gallery').evaluate(e=>e.scrollWidth<=e.clientWidth+2));await more.locator('summary').click();console.log('GALLERY_LAYOUT',lang,width)}
  if(process.env.XSUS_GALLERY_CAPTURE){await page.setViewportSize({width:1280,height:900});await page.evaluate(()=>document.documentElement.lang='sq');await page.locator('#studio-gallery').scrollIntoViewIfNeeded();await page.screenshot({path:process.env.XSUS_GALLERY_CAPTURE})}
 }
 assert.deepEqual(errors,[]);
}finally{await context.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()})}
