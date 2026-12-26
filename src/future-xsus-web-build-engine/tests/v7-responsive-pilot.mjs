import assert from 'node:assert/strict';
import {mkdir,mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const root=resolve(process.argv[2]||'/tmp/xsus-v710-baseline'),temp=await mkdtemp(join(tmpdir(),'xs-v79-'));
const en=componentVisualCases[0],cases=[
 {...en,name:'Dense table QA',style:'none',transport:componentTransport,prompt:en.base+'\n3D style: none\nComparison table: Detailed ticket comparison\nColumns: Visitor category | Ticket price | Access requirements | Availability | Description\nRow: Family groups | 50 EUR | Contact owner | Morning | Long detailed description\nRow: Adult | 20 EUR | Contact owner | Afternoon | Guided visit\nComponent page: Visits'},
 ...componentVisualCases.map((c,i)=>({...c,transport:componentTransport,style:['sculpture','architecture','showcase'][i],prompt:c.base+'\n'+['3D style: sculpture','Stili i 3D: arkitekturë','Style 3D : vitrine'][i]+'\n'+c.styleLine+'\n'+c.data})),
 {...en,name:'3D layers QA',style:'layers',transport:componentTransport,prompt:en.base+'\n3D style: layers\nAnimation style: none\n'+en.data},
 {...en,name:'No 3D QA',style:'none',transport:componentTransport,prompt:en.base+'\n3D style: none\n'+en.data},
 ...visualCases.filter((_,i)=>i%3===0).slice(0,4).map(c=>({...c,transport:visualTransport,style:null}))
];
const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},rows=[];
async function save(p,data){await mkdir(dirname(p),{recursive:true});await writeFile(p,data)}
try{
 for(let i=0;i<cases.length;i++){
  const c=cases[i],key=String(i)+'-'+c.language;let meta;
  const runtime=await createPersistentRuntime({directory:join(temp,key),verifyIdentity:async token=>({id:token}),generate:async input=>{const out=await generateFromPrompt(input,c.transport);assert.equal(out.status,'draft',JSON.stringify(out.questions));assert(out.visualIntelligence.responsiveIntelligence.applied,c.name);meta=out.visualIntelligence.depthIntelligence;return out}});
  const created=await runtime.generate('owner',{name:c.name,prompt:c.prompt,language:c.language}),id=created.job.id;
  if(c.style==='none')assert(!meta.applied);else if(c.style){assert(meta.applied,c.name);assert.equal(meta.style,c.style)}
  const files=importArchive((await runtime.download('owner',id)).archive).files,proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,c.name);assert(['passed','not_applicable'].includes(proof.backendVerification.status),c.name);
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  for(const [path,data] of Object.entries(files))await save(join(root,'raw',key,path),data);
  // Check real rendering of the public-safe source without any public release.
  for(const path of paths){const p=await runtime.previewPublication('owner',id,{...opts,path});assert.equal(p.publicAccess,false);assert.equal(p.submissionsEnabled,false);await save(join(root,'preview',key,path),p.html)}
  if(i===0){const batch=await runtime.previewPublication('owner',id,{...opts,paths});for(const page of batch.pages)await save(join(root,'quality',key,page.path),page.html)}
  assert.equal((await runtime.getPublication('owner',id)).published,false);
  rows.push({key,name:c.name,paths,language:c.language,style:meta.applied?meta.style:'none',camera:meta.camera,solids:meta.solids,backend:proof.backendVerification.counts?.passed??0});
 }
 await save(join(root,'report.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify({projects:rows.length,pages:rows.reduce((n,r)=>n+r.paths.length,0),styles:[...new Set(rows.map(r=>r.style))],backend:rows.reduce((n,r)=>n+r.backend,0)}));
}finally{await rm(temp,{recursive:true,force:true})}
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),results=[];
const sizes=[[320,640],[360,800],[390,844],[540,720],[768,1024],[834,1194],[844,390],[1024,768],[1280,900],[1440,900]];
try {
 for(const mode of ['raw','preview'])for(const row of rows)for(const path of row.paths){
 const context=await browser.newContext({viewport:{width:320,height:640},reducedMotion:'reduce'}),page=await context.newPage();
 try {await page.goto(pathToFileURL(join(root,mode,row.key,path)).href,{waitUntil:'domcontentloaded'});await page.evaluate(()=>document.fonts.ready);
 for(const [width,height] of sizes){
 await page.setViewportSize({width,height});
 const observation=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+2&&getComputedStyle(e).position!=='absolute'&&!e.closest('.xs-depth-stage,.xs-brief-art,section[data-xs-component=table]')}).slice(0,6).map(e=>[e.tagName,e.className,Math.round(e.getBoundingClientRect().right)]),small:[...document.querySelectorAll('nav a,main button,main summary,main input:not([type=hidden],[type=radio],[type=checkbox]),main select')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<43.5}).map(e=>[e.tagName,e.className,Math.round(e.getBoundingClientRect().height)]).slice(0,8),narrowTables:[...document.querySelectorAll('table')].map(e=>({width:Math.round(e.getBoundingClientRect().width),cols:e.querySelectorAll('thead th').length,scroll:e.closest('section')?.scrollWidth-e.closest('section')?.clientWidth})),depthClips:[...document.querySelectorAll('.xs-depth-stage')].filter(e=>{const r=e.getBoundingClientRect();return [...e.querySelectorAll('.xs-depth-face')].some(f=>{const x=f.getBoundingClientRect();return x.left<r.left-2||x.right>r.right+2||x.top<r.top-2||x.bottom>r.bottom+2})}).length}));
 assert(observation.overflow<=2,JSON.stringify({row,path,width,observation}));assert.equal(observation.depthClips,0,JSON.stringify({row,path,width,observation}));
 if(width<=900)assert.equal(observation.small.length,0,JSON.stringify({row,path,width,observation}));
 let interactions=0;
 const nav=page.locator('header details>summary').first();
 if(await nav.isVisible()){const d=page.locator('header details').first(),initial=await d.getAttribute('open')!==null;if(initial)await nav.press('Enter');assert.equal(await d.getAttribute('open'),null);await nav.press('Enter');assert(await page.locator('header details[open] nav a').first().isVisible());if(!initial)await nav.press('Enter');interactions+=2}
 const dense=page.locator('section[data-xs-component="table"]:has(th:nth-child(4))');
 if(width<=540&&await dense.count()){
 const measure=await dense.evaluate(e=>{e.scrollLeft=e.scrollWidth;return {scroll:e.scrollLeft,width:e.scrollWidth,client:e.clientWidth,cells:e.querySelectorAll('tbody td').length}});
 assert(measure.scroll>0&&measure.width>measure.client&&measure.cells===10,JSON.stringify({row,path,width,measure}));await dense.evaluate(e=>e.scrollLeft=0);interactions++;
 }
 const choice=page.locator('section[data-xs-component="choice"]');if(await choice.count()){
 const op=choice.locator('.xs-choice-option').nth(1);await op.locator('input').check();assert(await op.locator('.xs-choice-detail').isVisible());interactions++;
 }
 const faq=page.locator('section[data-xs-component="faq"] details').first();if(await faq.count()){
 await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),'');await faq.locator('summary').click();interactions+=2;
 }
 const wizard=page.locator('section[data-xs-component="wizard"]');if(await wizard.count()){
 const next=wizard.locator('[data-xs-wizard-nav="next"]');await wizard.locator('[data-xs-wizard-step="1"] input').nth(1).check();await next.click();assert(await wizard.locator('[data-xs-wizard-step="2"]').isVisible());await wizard.locator('[data-xs-wizard-nav="reset"]').click();assert(await next.isDisabled());interactions+=2;
 }
 if(mode==='preview'&&row.key==='0-en'&&path==='visits.html'&&[320,844,1280].includes(width))await save(join(root,'dense-'+width+'.png'),await page.screenshot({fullPage:true,animations:'disabled'}));
 results.push({mode,key:row.key,path,width,height,...observation,interactions});
 }
 }finally{await context.close()}
 }
 // Independent touch-device contexts at the narrow phone and landscape sizes.
 for(const row of rows.slice(0,4))for(const [width,height] of [[320,640],[844,390]]){
 const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),page=await context.newPage();
 try{
 const path=row.paths.find(p=>p!=='index.html');await page.goto(pathToFileURL(join(root,'preview',row.key,path)).href,{waitUntil:'domcontentloaded'});await page.evaluate(()=>document.fonts.ready);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2&&matchMedia('(pointer:coarse)').matches));
 const nav=page.locator('header details>summary').first();let interactions=0;
 if(await nav.isVisible()){const d=page.locator('header details').first();if(await d.getAttribute('open')!==null)await nav.tap();await nav.tap();assert(await page.locator('header details[open] nav a').first().isVisible());interactions++}
 const choice=page.locator('section[data-xs-component="choice"]');if(await choice.count()){const op=choice.locator('.xs-choice-option').nth(1);await op.tap();assert(await op.locator('.xs-choice-detail').isVisible());interactions++}
 const dense=page.locator('section[data-xs-component="table"]:has(th:nth-child(4))');
 if(width===320&&await dense.count()){
 const hint=await dense.evaluate(e=>getComputedStyle(e,'::before').content);assert(hint.includes('Scroll sideways'));
 const r=await dense.boundingBox(),cdp=await context.newCDPSession(page);await dense.scrollIntoViewIfNeeded();const box=await dense.boundingBox();
 const x=Math.min(width-20,box.x+box.width-20),y=Math.max(30,Math.min(height-35,box.y+box.height-45));
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(let i=1;i<=5;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-i*35,y}]});await page.waitForTimeout(20)}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(250);assert(await dense.evaluate(e=>e.scrollLeft>0),'touch scroll failed');interactions++;
 }
 results.push({mode:'touch',key:row.key,path,width,height,overflow:0,small:[],depthClips:0,interactions});
 }finally{await context.close()}
 }
 // The exact private publication receipt must accept reachable local table
 // scrolling without accepting document overflow or clipped table cells.
 const receiptChecks=[];
 for(const width of [390,768,1280]){
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();
  try{
   await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px;transform:scale(.85);transform-origin:top left"></iframe>');
   const html=await readFile(join(root,'quality','0-en','visits.html'),'utf8');
   const receipt=await page.evaluate(html=>new Promise((resolve,reject)=>{const f=document.querySelector('iframe');const timer=setTimeout(()=>reject(Error('missing receipt')),15000);const listener=e=>{if(e.source!==f.contentWindow||e.data?.type!=='xsus-behavior-v3')return;window.removeEventListener('message',listener);clearTimeout(timer);resolve(e.data)};window.addEventListener('message',listener);f.srcdoc=html}),html);
   assert.equal(receipt.failed,0,JSON.stringify({width,receipt}));assert.equal(receipt.passed,receipt.caseCount);assert(receipt.caseCount>=4);receiptChecks.push({width,passed:receipt.passed});
  }finally{await context.close()}
 }
 console.log(JSON.stringify({receiptChecks,views:results.length,interactions:results.reduce((n,r)=>n+r.interactions,0),overflow:results.filter(x=>x.overflow>2).length,small:results.filter(x=>x.width<=900&&x.small.length).length,depthClips:results.filter(x=>x.depthClips).length,examples:results.filter(x=>x.overflow>2||x.depthClips).slice(0,12)}));
}finally{await save(join(root,'render-report.json'),JSON.stringify(results,null,2));await browser.close()}
