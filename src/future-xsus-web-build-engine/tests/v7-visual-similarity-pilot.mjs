import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,readdir,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join,resolve,dirname} from 'node:path';import {pathToFileURL} from 'node:url';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';
import {visualProfile,compareVisualProfiles} from '../similarity-metric.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v714-')),root=resolve(process.argv[2]||'/tmp/xsus-v714-pilot');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const config={directory:dir,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,visualTransport)};
let runtime=await createPersistentRuntime(config);const projects=[],receiptRows=[],views=[];
const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
async function save(p,data){await mkdir(dirname(p),{recursive:true});await writeFile(p,data)}
async function receiptCheck(html,width,behavior){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();
 try{
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px;transform:scale(.85);transform-origin:top left"></iframe>');
  const evidence=await page.evaluate(({html,need})=>new Promise((resolve,reject)=>{
   const f=document.querySelector('iframe');let layout=null,fn=null;const timer=setTimeout(()=>reject(Error('missing receipt')),15000);
   const listener=e=>{if(e.source!==f.contentWindow)return;const d=e.data;if(d?.type==='xsus-layout-v1'&&d.ready)layout=d;if(/^xsus-behavior-v[123]$/.test(d?.type??'')&&d.ready)fn=d;if(layout&&(!need||fn)){window.removeEventListener('message',listener);clearTimeout(timer);resolve({layout,fn})}};
   window.addEventListener('message',listener);f.srcdoc=html;
  }),{html,need:(behavior?.caseCount??0)>0});
  assert(evidence.layout.scrollWidth<=evidence.layout.width+1,JSON.stringify(evidence.layout));if(behavior.caseCount){assert(evidence.fn);assert.equal(evidence.fn.failed,0);assert.equal(evidence.fn.passed,behavior.caseCount)}
  return evidence.fn?.passed??0
 }finally{await context.close()}
}
async function render(project,file,width){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage();await context.route(/^https?:\/\//,r=>r.abort());
 try{
  const errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await page.goto(pathToFileURL(join(root,project,file)).href,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
  const a=await page.evaluate(()=>{
   const root=document.documentElement,body=document.body,hero=document.querySelector('main>section[data-section-kind="hero"],main>.xs-brief-hero'),heading=hero?.querySelector('h2'),art=hero?.querySelector('.xs-hero-art,.xs-brief-art'),cards=document.querySelector('main>section[data-section-kind=features] .items,main>section .xs-flex-cards'),header=document.querySelector('header');
   const st=x=>x?getComputedStyle(x):null;
   const box=x=>{if(!x)return null;const r=x.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v/8))};
   return {overflow:Math.max(root.scrollWidth,body.scrollWidth)-root.clientWidth,main:document.querySelectorAll('main').length,h1:document.querySelectorAll('main h1').length,geometry:{heroGrid:st(hero)?.gridTemplateColumns,heroAlign:st(hero)?.textAlign,heroBox:box(hero),textBox:box(heading),artBox:box(art),artDisplay:st(art)?.display,navDirection:st(header)?.flexDirection,cardsGrid:st(cards)?.gridTemplateColumns,cardsCount:cards?.querySelectorAll('article').length},palette:st(root)?.getPropertyValue('--bg').trim()};
  });assert(a.overflow<=1&&a.main===1&&a.h1===1&&!errors.length,JSON.stringify({project,file,width,a,errors}));return {project,file,width,...a}
 }finally{await context.close()}
}
try{
 for(let i=0;i<12;i++){
  const input=visualCases[i%3];if(i===6)runtime=await createPersistentRuntime(config);
  const added=await runtime.generate('owner',input),files=importArchive((await runtime.download('owner',added.job.id)).archive).files;const v=await runtime.saveVersion('owner',added.job.id,files,0);
  const profile=visualProfile(files),repor=v.memory.analysis.visualSimilarity;assert.equal(repor.compared,i);
  const expected=projects.map(p=>compareVisualProfiles(profile,p.profile));assert.equal(repor.nearest,expected.length?Math.max(...expected.map(p=>p.score)):null);
  const proof=await runtime.checkPublication('owner',added.job.id,opts);assert(proof.ready);assert.equal(proof.backendVerification.status,'passed');
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),key='p'+i;
  for(const [path,data] of Object.entries(files))await save(join(root,key,path),data);
  for(const path of paths){
   const preview=await runtime.previewPublication('owner',added.job.id,{...opts,paths:[path]});assert(!preview.publicAccess&&!preview.submissionsEnabled);
   const pg=preview.pages[0];for(const width of [390,768,1280]){receiptRows.push({project:key,path,width,passed:await receiptCheck(pg.html,width,pg.behavior)});views.push(await render(key,path,width))}
  }
  assert.equal((await runtime.getPublication('owner',added.job.id)).published,false);
  projects.push({key,profile,report:repor,backend:proof.backendVerification.counts.passed,paths});console.log('verified',key,input.language,'closest',repor.nearest);
 }
 // Recolor only, keeping the same saved HTML, JS and structural CSS.
 const base=projects[0],source=Object.fromEntries(await Promise.all((await readdir(join(root,base.key))).map(async p=>[p,await readFile(join(root,base.key,p),'utf8')])));
 const from=/:root\s*\{[^}]*--bg:(#[0-9a-f]{6})/i.exec(source['design.css'])?.[1];assert(from);
 const opposite=parseInt(from.slice(1,3),16)>127?{bg:'#171717',fg:'#FFFFFF',accent:'#E4DBFF',surface:'#272727'}:{bg:'#FFFFFF',fg:'#171717',accent:'#213D70',surface:'#F4F4F4'};
 let controlCss=source['design.css'];for(const [k,v] of Object.entries(opposite))controlCss=controlCss.replace(new RegExp('--'+k+':#[0-9a-f]{6}','i'),'--'+k+':'+v);
 const recolored={...source,'design.css':controlCss};
 for(const [p,data] of Object.entries(recolored))await save(join(root,'control',p),data);
 const control=compareVisualProfiles(base.profile,visualProfile(recolored));assert(control.score>=96&&control.similar&&control.structural===100);
 const originalView=views.find(v=>v.project===base.key&&v.file==='index.html'&&v.width===1280),recoloredView=await render('control','index.html',1280);
 assert.deepEqual(originalView.geometry,recoloredView.geometry);assert.notEqual(originalView.palette,recoloredView.palette);
 const signatures=projects.map(p=>JSON.stringify(views.filter(v=>v.project===p.key&&v.width===1280).map(v=>v.geometry)));
 const differences=new Set(signatures).size,pairs=projects.flatMap((p,i)=>projects.slice(0,i).map(q=>compareVisualProfiles(p.profile,q.profile)));
 assert(differences>1);assert(pairs.some(p=>!p.similar));
 const report={projects:projects.length,pages:projects.reduce((n,p)=>n+p.paths.length,0),renderViews:views.length+1,receiptViews:receiptRows.length,functions:receiptRows.reduce((n,p)=>n+p.passed,0),backend:projects.reduce((n,p)=>n+p.backend,0),distinctRenderedGeometry:differences,pairs:pairs.length,similarPairs:pairs.filter(p=>p.similar).length,control,lowest:Math.min(...pairs.map(p=>p.score))};
 await save(join(root,'report.json'),JSON.stringify({report,projects,views,receiptRows},null,2));console.log(JSON.stringify(report))
}finally{await browser.close();await rm(dir,{recursive:true,force:true})}
