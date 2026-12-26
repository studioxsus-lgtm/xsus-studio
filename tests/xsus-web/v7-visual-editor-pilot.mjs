// Real browser pilot of the production visual editor modules, isolated
// version adapter, real pointer / touch / keyboard / inline edit events.
// No user account, production data or public releases.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../..',import.meta.url))),artifact=resolve(process.argv[2]||'/tmp/xsus-v712-pilot');
const table='<section data-xs-component="table" aria-labelledby="xs-component-1"><h2 id="xs-component-1">Prices</h2><table><thead><tr><th>Adult</th><th>Child</th></tr></thead><tbody><tr><td>10 EUR</td><td>5 EUR</td></tr></tbody></table></section>';
const collection='<section data-xs-collection="{&quot;version&quot;:3}"><h2>Requests</h2><p>Server enforced</p></section>';
const html='<!doctype html><html lang="en"><head><title>Visual QA</title><link rel="stylesheet" href="design.css"></head><body><header><strong>Visual QA</strong><nav><a href="other.html">Other</a></nav></header><main><h1>Home</h1><section id="one"><h2>First section</h2><p>Original message</p></section>\n<section><h2>Second section</h2><div class="items"><article><h3>Card A</h3></article><article><h3>Card B</h3></article></div></section>\n<section><h2>Third section</h2><p>Third content</p></section>\n'+table+collection+'<section><h2>After protected</h2><p>Keep this</p></section></main><footer><p>Visual QA</p></footer></body></html>';
const files={'index.html':html,'other.html':html.replace('href="other.html"','href="index.html#one"').replace('<h1>Home</h1>','<h1>Other</h1>'),'design.css':':root{--accent:#176c9a;--fg:#102330;--bg:#edf3f7;--surface:#fff}*{box-sizing:border-box}body{margin:0;color:var(--fg);background:var(--bg);font:16px/1.3 system-ui}header,footer{padding:10px}main{padding:8px}main>section{min-height:96px;padding:8px;border:1px solid #6e8a9b;margin:8px 0;background:white}h2,h3,p{margin:4px 0}.items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.items article{min-height:70px;padding:5px;border:1px solid #6e8a9b}'};
const shell='<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/assets/js/xsus-web/workspace/unified-view.css"></head><body style="margin:0;background:#111827;color:white;font:16px system-ui"><div id="host"></div><script type="module">import {mountVisualEditor} from "/assets/js/xsus-web/workspace/visual-editor-view.mjs";import {createWorkspaceController} from "/assets/js/xsus-web/workspace/workspace-controller.mjs";let stored='+JSON.stringify(files).replace(/</g,'\\u003c')+',rev=1;const adapter={list:async()=>({revision:rev,versions:[]}),get:async()=>({files:structuredClone(stored)}),save:async(id,next,expected)=>{if(expected!==rev)throw Error("conflict");stored=structuredClone(next);return {revision:++rev}}};const host=document.getElementById("host");let ws=createWorkspaceController({versions:adapter,propose:async()=>({})});await ws.open("qa");const v=mountVisualEditor({document,container:host,workspace:ws,onDraftChange:active=>document.body.dataset.draft=String(active)});host.querySelector("details").open=true;host.querySelector("details").dispatchEvent(new Event("toggle"));window.qa={data:()=>({files:structuredClone(stored),rev}),reopen:async()=>{await ws.open("qa");v.render()}};</script></body></html>';
const server=createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('content-type','text/html');res.end(shell);return}const url=new URL(req.url,'http://127.0.0.1');if(!url.pathname.startsWith('/assets/js/xsus-web/workspace/'))throw Error('not found');const path=join(root,url.pathname);if(!path.startsWith(root+'/assets/js/xsus-web/workspace/'))throw Error('bad path');res.setHeader('content-type',path.endsWith('.css')?'text/css':'text/javascript');res.end(await readFile(path))}catch{res.statusCode=404;res.end('not found')}});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),reports=[];
await mkdir(artifact,{recursive:true});
try{
 for(const touch of [false,true]){
  const context=await browser.newContext({viewport:{width:touch?430:1440,height:1000},isMobile:touch,hasTouch:touch}),page=await context.newPage();
  const origin='http://127.0.0.1:'+server.address().port;
  const frame=page.frameLocator('iframe[title="Visual editor"]'),order=()=>frame.locator('main>section>h2').allTextContents();
  async function waitOrder(want){for(let i=0;i<70;i++){try{const a=await order();if(JSON.stringify(a)===JSON.stringify(want))return}catch{}await page.waitForTimeout(50)}throw Error('Wrong order '+JSON.stringify(await order()))}
  const defaultOrder=['First section','Second section','Third section','Prices','Requests','After protected'],moved=['Third section','First section','Second section','Prices','Requests','After protected'];
  async function drag(from,to,position='before',kind='section'){
   const selector=kind==='card'?'.items article':'main>section';
   const src=frame.locator(selector).filter({has:frame.getByRole('heading',{name:from,exact:true})}),target=frame.locator(selector).filter({has:frame.getByRole('heading',{name:to,exact:true})});
   const id=await src.getAttribute('data-xs-visual-index'),handle=frame.locator('[data-xs-visual-handle="'+id+'"]');
   await page.locator('iframe').scrollIntoViewIfNeeded();await handle.waitFor({state:'visible'});const a=await handle.boundingBox(),b=await target.boundingBox();assert(a&&b);
   const p={x:a.x+a.width/2,y:a.y+a.height/2},q={x:b.x+b.width*(kind==='card'?(position==='before'?.25:.75):.5),y:b.y+b.height*(kind==='card'?.5:position==='before'?.25:.75)};
   if(!touch){await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(q.x,q.y,{steps:10});await page.mouse.up()}
   else{const cdp=await context.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x+(q.x-p.x)*i/12,y:p.y+(q.y-p.y)*i/12}]});await page.waitForTimeout(12)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach()}
  }
  try{
   await page.goto(origin);await frame.getByRole('heading',{name:'First section',exact:true}).waitFor();await waitOrder(defaultOrder);
   // Wrong-group drag cannot move any business section or the protected barrier.
   await drag('First section','Prices','after');await page.waitForTimeout(150);await waitOrder(defaultOrder);
   // Drag over two siblings (not merely swapping a button's adjacent section).
   await drag('Third section','First section','before');await waitOrder(moved);
   assert.equal((await page.evaluate(()=>window.qa.data())).rev,1);
   await page.getByRole('button',{name:'Undo visual change'}).click();await waitOrder(defaultOrder);
   await page.getByRole('button',{name:'Redo visual change'}).click();await waitOrder(moved);
   // Keyboard movement using a real handle, followed by undo.
   const first=frame.locator('main>section').filter({has:frame.getByRole('heading',{name:'Third section',exact:true})});const firstId=await first.getAttribute('data-xs-visual-index');await frame.locator('[data-xs-visual-handle="'+firstId+'"]').press('ArrowDown');await waitOrder(['First section','Third section','Second section','Prices','Requests','After protected']);await page.getByRole('button',{name:'Undo visual change'}).click();await waitOrder(moved);
   const text=frame.getByText('Original message',{exact:true});
   if(touch){await text.tap();await page.getByRole('button',{name:'Edit directly',exact:true}).click()}else await text.dblclick();
   await frame.locator('[data-xs-visual-editing="true"]').waitFor();await page.getByText('Editing text in preview. Press Enter to apply or Escape to cancel.',{exact:true}).waitFor();
   assert(await page.getByRole('button',{name:'Save visual changes'}).isDisabled());
   await frame.locator('[data-xs-visual-editing="true"]').fill('Fresh <seasonal> & safe');await frame.locator('[data-xs-visual-editing="true"]').press('Enter');
   await frame.getByText('Fresh <seasonal> & safe',{exact:true}).waitFor();
   assert.equal((await page.evaluate(()=>window.qa.data())).files['index.html'],html);
   // Real horizontal card drag within the grid, no cross-parent movement.
   await drag('Card B','Card A','before','card');
   for(let i=0;i<30;i++){const a=await frame.locator('.items article h3').allTextContents();if(a[0]==='Card B')break;await page.waitForTimeout(50)}
   assert.deepEqual(await frame.locator('.items article h3').allTextContents(),['Card B','Card A']);
   // Escape cancels a real inline editing session.
   const updated=frame.getByText('Fresh <seasonal> & safe',{exact:true});await updated.dblclick();await frame.locator('[data-xs-visual-editing="true"]').waitFor();await frame.locator('[data-xs-visual-editing="true"]').fill('Cancelled');await frame.locator('[data-xs-visual-editing="true"]').press('Escape');await frame.getByText('Fresh <seasonal> & safe',{exact:true}).waitFor();
   assert.equal(await frame.locator('[data-xs-visual-editing="true"]').count(),0);
   // Functional blocks cannot open inline text editing. Other-page anchor stays valid.
   await frame.getByRole('heading',{name:'Prices',exact:true}).dblclick();assert.equal(await frame.locator('[data-xs-visual-editing="true"]').count(),0);
   await page.getByRole('button',{name:'Save visual changes'}).click();await page.getByText('Visual version saved.',{exact:true}).waitFor();
   const saved=await page.evaluate(()=>window.qa.data());assert.equal(saved.rev,2);assert(saved.files['index.html'].includes('Fresh &lt;seasonal&gt; &amp; safe'));assert(saved.files['index.html'].includes(table+collection));assert(saved.files['index.html'].indexOf('>Card B<')<saved.files['index.html'].indexOf('>Card A<'));assert.equal(saved.files['other.html'],files['other.html']);assert.equal(saved.files['design.css'],files['design.css']);assert(!saved.files['index.html'].includes('data-xs-visual-'));assert(!saved.files['index.html'].includes('Cancelled'));
   await page.evaluate(()=>window.qa.reopen());await waitOrder(moved);await frame.getByText('Fresh <seasonal> & safe',{exact:true}).waitFor();
   await page.screenshot({path:join(artifact,touch?'mobile.png':'desktop.png'),fullPage:true});
   reports.push({touch,revision:saved.rev,sections:await order(),savedEscaped:true,otherPagePreserved:true,protectedBlocksPreserved:true,horizontalCardDrop:true});
  }finally{await context.close()}
 }
 console.log(JSON.stringify({reports,verified:true}));
}finally{await browser.close();await new Promise(ok=>server.close(ok));await writeFile(join(artifact,'report.json'),JSON.stringify(reports,null,2))}
