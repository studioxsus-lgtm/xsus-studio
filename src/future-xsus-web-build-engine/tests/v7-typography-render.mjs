import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const root=resolve(process.argv[2]||'/tmp/xsus-v75-pilot');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const rows=JSON.parse(await readFile(resolve(root,'report.json'),'utf8')),results=[];
try{
 for(const mode of ['raw','preview'])for(const row of rows.filter(r=>mode==='raw'||r.preview)){
  for(const path of row.paths)for(const width of [390,1280]){
   const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
   try{
    await page.goto(pathToFileURL(resolve(root,mode,row.key,path)).href);
    const state=await page.evaluate(async()=>{await document.fonts.ready;const heading=document.querySelector('main h2')||document.querySelector('main h1');const copy=document.querySelector('main p')||document.querySelector('header a')||document.querySelector('nav a');return {heading:getComputedStyle(heading).fontFamily,body:getComputedStyle(copy).fontFamily,bodySize:parseFloat(getComputedStyle(document.body).fontSize),copySize:parseFloat(getComputedStyle(copy).fontSize),overflow:document.documentElement.scrollWidth>innerWidth+2,headingSelector:heading.tagName.toLowerCase(),copySelector:copy.tagName.toLowerCase(),fonts:[...document.fonts].map(f=>({family:f.family,status:f.status,weight:f.weight}))}});
    const cdp=await context.newCDPSession(page);await cdp.send('DOM.enable');await cdp.send('CSS.enable');const {root:doc}=await cdp.send('DOM.getDocument');
    const actual=async selector=>{const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:doc.nodeId,selector});return (await cdp.send('CSS.getPlatformFontsForNode',{nodeId})).fonts};
    const heading=await actual('main '+state.headingSelector),body=await actual(state.copySelector==='p'?'main p':'header a,nav a');
    const expectedH=row.type.heading.family.split(',')[0].replaceAll('"',''),expectedB=row.type.body.family.split(',')[0].replaceAll('"','');
    const record={mode,key:row.key,path,width,state,heading,body,expectedH,expectedB};results.push(record);
    assert(state.heading.includes(expectedH),JSON.stringify(record));assert(state.body.includes(expectedB),JSON.stringify(record));
    assert(heading.some(f=>f.isCustomFont&&f.familyName===expectedH&&f.glyphCount>0),JSON.stringify(record));
    assert(body.some(f=>f.isCustomFont&&f.familyName===expectedB&&f.glyphCount>0),JSON.stringify(record));
    assert(!state.overflow,JSON.stringify(record));assert(state.bodySize>=16,JSON.stringify(record));
   }finally{await context.close()}
  }
 }
 console.log(JSON.stringify({views:results.length,uniquePairs:new Set(results.map(r=>r.expectedH+' / '+r.expectedB)).size,allVerified:true}));
}finally{await writeFile(resolve(root,'render-report.json'),JSON.stringify(results,null,2));await browser.close()}
