import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const root=process.cwd();
const pages={'index.html':['Kreu','VELOCRAFT'],'rreth-nesh.html':['Rreth nesh','Kush jemi'],'sherbimet.html':['Shërbimet','Çfarë ofrojmë'],'katalogu.html':['Katalogu','Produktet tona'],'rezervime.html':['Rezervime','Kërkesë rezervimi'],'kontakt.html':['Kontakt','Na kontaktoni']};
const nav=Object.entries(pages).map(([url,[label]])=>'<a href="'+url+'">'+label+'</a>').join(' ');
const files=Object.fromEntries(Object.entries(pages).map(([url,[label,heading]])=>[url,'<!doctype html><html lang="sq"><body><nav>'+nav+'</nav><main><h1>'+heading+'</h1><a href="/trap">Outside</a><a href="missing.html">Missing</a><a href="https://example.invalid" data-xs-preview-nav="0">Forged</a><script>window.bad=true;fetch("/trap")</script><form action="/trap"><button>Submit</button></form></main><footer>'+nav+'</footer></body></html>']));
files['style.css']='body{font:18px Arial}nav,footer{display:flex;flex-wrap:wrap;gap:12px;padding:12px}main{padding:10px}';
let traps=0;
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/trap'){traps++;return res.end('unexpected')}
 if(url.pathname==='/fixture'){
  res.setHeader('content-type','text/html; charset=utf-8');
  return res.end('<!doctype html><html lang="sq"><body><main id="stage"></main><style>dialog{width:95vw;height:90vh}.xsus-full-preview-surface{width:90vw;height:70vh;overflow:hidden}.xsus-full-preview-stage{position:relative}iframe{transform-origin:top left}</style><script type="module">import {mountWorkspaceView} from "/assets/js/xsus-web/workspace/workspace-view.mjs?v=186";const files='+JSON.stringify(files).replaceAll('<','\\u003c')+';const state={id:"velocraft-test",revision:2,source:{revision:1,files},busy:false,dirty:false};window.changes=[];window.writes=0;mountWorkspaceView({document,container:document.querySelector("#stage"),workspace:{snapshot:()=>state,subscribe:()=>()=>{},edit(){writes++},save(){writes++}},onPreviewPageChange:(id,p)=>changes.push(p)});</script></body></html>');
 }
 if(!url.pathname.startsWith('/assets/')){res.statusCode=404;return res.end()}
 try{const file=path.resolve(root,'.'+url.pathname);if(!file.startsWith(root+'/assets/'))throw Error('path');res.setHeader('content-type','text/javascript');res.end(await fs.readFile(file))}catch{res.statusCode=404;res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await(await import('@sparticuz/chromium')).default.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage']};
const browser=await chromium.launch({...spec,headless:true});
let clicks=0,blocked=0,views=0;
try{
 for(const [device,width] of [['desktop',1366],['tablet',800],['mobile',390]]){
  const page=await browser.newPage({viewport:{width,height:900}});
  page.on('pageerror',e=>console.log('pageerror',e.message));page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
  await page.goto('http://127.0.0.1:'+server.address().port+'/fixture');
  const toolbar=page.locator('.studio-preview-toolbar'),panel=page.locator('.studio-preview-surface iframe'),selector=toolbar.locator('select').first();
  await toolbar.locator('select').nth(1).selectOption(device);
  for(const [file,[label,heading]] of Object.entries(pages).slice(1)){
   await panel.contentFrame().locator('nav').getByRole('link',{name:label,exact:true}).click();
   await panel.contentFrame().getByRole('heading',{name:heading,exact:true}).waitFor();assert.equal(await selector.inputValue(),file);clicks++;views++;
  }
  await panel.contentFrame().locator('footer').getByRole('link',{name:'Kreu',exact:true}).focus();
  await page.keyboard.press('Enter');await panel.contentFrame().getByRole('heading',{name:'VELOCRAFT',exact:true}).waitFor();assert.equal(await selector.inputValue(),'index.html');clicks++;views++;
  for(const txt of ['Outside','Missing','Forged']){
   const a=panel.contentFrame().locator('main a').filter({hasText:txt});assert.equal(await a.getAttribute('href'),null);assert.equal(await a.getAttribute('data-xs-preview-nav'),null);await a.click();blocked++;
  }
  assert.equal(await page.evaluate(()=>writes),0);assert.equal(await panel.getAttribute('sandbox'),'allow-scripts');
  await panel.contentFrame().locator('nav').getByRole('link',{name:'Rreth nesh',exact:true}).click();
  await panel.contentFrame().getByRole('heading',{name:'Kush jemi',exact:true}).waitFor();
  await toolbar.getByRole('button',{name:'Full screen preview'}).click();
  const dialog=page.locator('dialog'),frame=dialog.locator('iframe'),select=dialog.locator('select').first();
  await frame.contentFrame().getByRole('heading',{name:'Kush jemi',exact:true}).waitFor();assert.equal(await select.inputValue(),'rreth-nesh.html');
  await frame.contentFrame().locator('nav').getByRole('link',{name:'Kreu',exact:true}).click();
  await frame.contentFrame().getByRole('heading',{name:'VELOCRAFT',exact:true}).waitFor();assert.equal(await select.inputValue(),'index.html');
  for(const [file,[label,heading]] of Object.entries(pages).slice(1)){
   await frame.contentFrame().locator('nav').getByRole('link',{name:label,exact:true}).click();
   await frame.contentFrame().getByRole('heading',{name:heading,exact:true}).waitFor();assert.equal(await select.inputValue(),file);clicks++;views++;
  }
  await frame.contentFrame().locator('footer').getByRole('link',{name:'Kreu',exact:true}).click();await frame.contentFrame().getByRole('heading',{name:'VELOCRAFT',exact:true}).waitFor();assert.equal(await select.inputValue(),'index.html');clicks++;views++;
  assert.equal(await page.evaluate(()=>writes),0);await page.close();
 }
 assert.equal(traps,0);console.log(JSON.stringify({clicks,views,blocked,traps,writes:0}));
}finally{await browser.close();await new Promise(r=>server.close(r))}
