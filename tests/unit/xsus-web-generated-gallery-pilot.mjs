// Run with installed playwright-core and @sparticuz/chromium. Local static copies only.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,extname,join} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
const root=resolve(process.cwd()),gallery=join(root,'assets/xsus-web/gallery'),capture=process.argv.includes('--capture');
const server=createServer(async(req,res)=>{try{const file=resolve(root,'.'+new URL(req.url,'http://127.0.0.1').pathname);assert(file.startsWith(root+'/'));const body=await readFile(file);res.writeHead(200,{'Content-Type':{'.html':'text/html;charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.jpg':'image/jpeg','.txt':'text/plain;charset=utf-8','.zip':'application/zip'}[extname(file)]??'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});const context=await browser.newContext({reducedMotion:'reduce'});const page=await context.newPage();const errors=[];page.on('pageerror',err=>errors.push(err.message));await context.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
const counts={models:0,pages:0,views:0,protectedForms:0,calculations:0};
try{
 for(const id of ['ember','lumen','verde']){
  const base=origin+'/assets/xsus-web/gallery/'+id+'/';await page.setViewportSize({width:1200,height:675});assert.equal((await page.goto(base+'index.html')).status(),200);await page.evaluate(()=>document.fonts.ready);if(capture){if(id==='verde'){const fields=page.locator('[data-xs-program-input]');await fields.nth(0).fill('3');await fields.nth(1).selectOption('220');await fields.nth(2).fill('50');await page.locator('.xs-program').scrollIntoViewIfNeeded()}await page.screenshot({path:join(gallery,id+'.jpg'),type:'jpeg',quality:88,animations:'disabled'})};
  const paths=await page.locator('nav a[href]').evaluateAll(as=>[...new Set(as.map(a=>a.getAttribute('href')))]);assert(paths.includes('index.html'));for(const path of paths){assert(/^[a-z0-9-]+\.html$/.test(path));for(const width of [390,768,1280]){await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+path)).status(),200);await page.evaluate(()=>document.fonts.ready);assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex,follow');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),id+' '+path+' '+width);if(await page.locator('form').count()){assert(await page.locator('form').getAttribute('inert')!==null);assert.equal(await page.locator('form fieldset').getAttribute('disabled'),'');counts.protectedForms++}counts.views++}counts.pages++}
  if(id==='verde'){await page.goto(base+'index.html');const fields=page.locator('[data-xs-program-input]');await fields.nth(0).fill('3');await fields.nth(1).selectOption('220');await fields.nth(2).fill('50');assert.deepEqual((await page.locator('[data-xs-program-output]').allTextContents()).map(Number),[660,710]);counts.calculations+=2}
  counts.models++;console.log('PASS',id,JSON.stringify(counts));
 }
 assert.deepEqual(errors,[]);console.log('GENERATED_GALLERY_BROWSER',JSON.stringify(counts));
}finally{await context.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()})}
