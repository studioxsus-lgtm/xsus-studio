// Isolated end-to-end generation, saved export, private publication preview,
// and browser-decode evidence. No customer data or public releases.
import assert from 'node:assert/strict';
import {mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
import {layoutCases,layoutTransport} from './fixtures/v7-dynamic-layout-fixtures.mjs';
const root=resolve(process.argv[2]||'/tmp/xsus-v76-pilot'),tmp=await mkdtemp(join(tmpdir(),'xs-v76-'));
const tails=visualCases[0].prompt.slice(visualCases[0].brief.length);
const extra=[{...layoutCases[0],positioning:'museum',transport:layoutTransport},...[
 ['Hotel QA','Build a website for a boutique hotel','hotel'],
 ['Bakery QA','Build a website for an artisan bakery','bakery'],
 ['Lifestyle Shop QA','Build a website for an online shop selling home decor','shop']
].map(([name,brief,positioning])=>({name,language:'en',prompt:brief+tails.replace('Home, Menu, Reservations','Home, About, Reservations'),positioning,transport:visualTransport}))];
const cases=[...visualCases.map(c=>({...c,transport:visualTransport})),...extra];
const rows=[];
async function save(p,data){await mkdir(dirname(p),{recursive:true});await writeFile(p,data)}
const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
try{
 for(let i=0;i<cases.length;i++){
  const c=cases[i],key=String(i+1).padStart(2,'0')+'-'+c.language;let intelligence;
  const runtime=await createPersistentRuntime({directory:join(tmp,key),verifyIdentity:async token=>({id:token}),generate:async input=>{const out=await generateFromPrompt(input,c.transport);intelligence=out.visualIntelligence;return out}});
  const created=await runtime.generate('owner',{name:c.name,prompt:c.prompt,language:c.language}),id=created.job.id;assert.equal(intelligence.imageIntelligence.id,c.positioning,c.name);assert(intelligence.imageIntelligence.applied,c.name);
  const files=importArchive((await runtime.download('owner',id)).archive).files,proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,c.name);assert.equal(proof.backendVerification.status,'passed',c.name);
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  for(const [path,data] of Object.entries(files))await save(join(root,'raw',key,path),data);
  for(const path of paths){const p=await runtime.previewPublication('owner',id,{...opts,path});assert.equal(p.publicAccess,false);assert.equal(p.submissionsEnabled,false);await save(join(root,'preview',key,path),p.html)}
  assert.equal((await runtime.getPublication('owner',id)).published,false);
  rows.push({key,name:c.name,paths,language:c.language,image:intelligence.imageIntelligence,backend:proof.backendVerification.counts});
 }
 await save(join(root,'report.json'),JSON.stringify(rows,null,2));
 console.log(JSON.stringify({projects:rows.length,assets:new Set(rows.map(r=>r.image.id)).size,pages:rows.reduce((n,r)=>n+r.paths.length,0),backend:rows.reduce((n,r)=>n+r.backend.passed,0),placements:rows.map(r=>r.image.placement)}));
}finally{await rm(tmp,{recursive:true,force:true})}
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const results=[];
try{
 for(const mode of ['raw','preview'])for(const row of rows)for(const width of [390,768,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  try{
   await page.goto(pathToFileURL(join(root,mode,row.key,'index.html')).href);
   const st=await page.evaluate(async()=>{await document.fonts.ready;const fig=document.querySelector('.xs-ai-stock'),im=fig?.querySelector('img'),caption=fig?.querySelector('figcaption');await im?.decode();const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};return {count:document.querySelectorAll('.xs-ai-stock').length,loaded:im?.complete&&im.naturalWidth===720&&im.naturalHeight===480,alt:im?.alt,caption:caption?.textContent,data:im?.getAttribute('src'),img:rect(im),label:rect(caption),captionColor:getComputedStyle(caption).color,captionBg:getComputedStyle(caption).backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth+2,scroll:document.documentElement.scrollWidth,innerWidth}});
   const {data,...record}=st,observed={...record,mode,key:row.key,width,placement:row.image.placement};results.push(observed);
   assert(st.loaded&&st.count===1,JSON.stringify(observed));assert(st.alt===row.image.alt&&st.caption===row.image.caption,JSON.stringify(observed));assert.equal(createHash('sha256').update(Buffer.from(data.slice(23),'base64')).digest('hex'),row.image.sha256);
   assert(st.img.w>70&&st.img.h>70&&st.label.w>70&&st.label.h>14&&!st.overflow,JSON.stringify(observed));assert.equal(st.captionColor,'rgb(255, 255, 255)');assert.equal(st.captionBg,'rgb(11, 11, 15)');
   if(mode==='preview'&&width===1280&&['01-en','04-en','13-en','14-en','15-en','16-en'].includes(row.key)){await page.screenshot({path:join(root,row.key+'.png'),fullPage:true})}
   for(const path of row.paths.filter(p=>p!=='index.html')){await page.goto(pathToFileURL(join(root,mode,row.key,path)).href);const other=await page.evaluate(()=>({image:document.querySelectorAll('.xs-ai-stock').length,overflow:document.documentElement.scrollWidth>innerWidth+2}));assert.equal(other.image,0);assert(!other.overflow,JSON.stringify({mode,row:row.key,path,width,other}));results.push({mode,key:row.key,path,width,other})}
  }finally{await context.close()}
 }
 console.log(JSON.stringify({browserViews:results.length,decodedHomeImages:results.filter(x=>x.loaded).length,verified:true}));
}finally{await save(join(root,'render-report.json'),JSON.stringify(results,null,2));await browser.close()}
