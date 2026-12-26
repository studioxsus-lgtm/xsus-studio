// Real private Chromium measurements, not static or screenshot-only predictions.
// Uses reviewed core fixtures, isolated runtime, and no public submission.
import assert from 'node:assert/strict';import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {privateLayoutScript} from '../publication-quality.mjs';import {scoreDesignView,summarizeDesignQuality} from '../design-quality-score.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';import {componentVisualCases,componentTransport} from './fixtures/v7-component-intelligence-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v715-')),root=resolve(process.argv[2]||'/tmp/xsus-v715-pilot');await mkdir(root,{recursive:true});
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const widths={mobile:390,tablet:768,desktop:1280},rows=[],projects=[],controls=[];
async function receipt(html,width,behavior){
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),page=await context.newPage();await context.route(/^https?:\/\//,r=>r.abort());
 try{
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px;transform:scale(.85);transform-origin:top left"></iframe>');
  const evidence=await page.evaluate(({html,need})=>new Promise((resolve,reject)=>{
   const f=document.querySelector('iframe');let layout=null,fn=null;const timer=setTimeout(()=>reject(Error('missing measurements: '+JSON.stringify({layout,fn}))),15000);
   const listener=e=>{if(e.source!==f.contentWindow||e.origin!=='null')return;const d=e.data;if(d?.type==='xsus-layout-v1'&&d.ready&&d.design)layout=d;if(/^xsus-behavior-v[123]$/.test(d?.type??'')&&d.ready)fn=d;if(layout&&(!need||fn)){window.removeEventListener('message',listener);clearTimeout(timer);resolve({layout,fn})}};
   window.addEventListener('message',listener);f.srcdoc=html;
  }),{html,need:(behavior?.caseCount??0)>0});
  assert(evidence.layout.width<=width&&evidence.layout.width>=width-40);if(behavior?.caseCount){assert(evidence.fn);assert.equal(evidence.fn.failed,0);assert.equal(evidence.fn.passed,behavior.caseCount)}
  const score=scoreDesignView(evidence.layout);assert(score,JSON.stringify(evidence.layout));return {evidence:evidence.layout,score,functions:evidence.fn?.passed??0}
 }finally{await context.close()}
}
const body='<header><nav><a href="#main">Home</a></nav></header><main id="main"><h1>Welcome to a cultural centre</h1><section><h2>Our work</h2><p>We preserve local history through carefully curated exhibitions and community workshops. Visitors can explore events and learn about our educational activities in the centre.</p><label for="contact">Name</label><input id="contact"><button type="button">Example control</button></section><section><h2>Visit us</h2><p>Our team welcomes visitors and helps them plan a comfortable visit.</p></section></main>';
const good='html,body{background:#fff;color:#17233c;font:16px/1.6 system-ui;margin:0}main{max-width:65rem;margin:auto;padding:20px;box-sizing:border-box}section{margin:18px 0;padding:16px;border:1px solid #d5dce5;box-sizing:border-box}h1{font-size:36px;line-height:1.2}h2{font-size:24px}p{max-width:65ch}button,input,nav a{font:inherit;line-height:1.5;min-width:44px;min-height:44px;box-sizing:border-box}nav a{display:inline-flex;align-items:center;color:#174276}button{background:#fff;color:#17233c}';
const weak=good+'main{width:150vw;max-width:none}body{color:#c4c4c4}main h1{font-size:13px}main p,main label{font-size:10px;line-height:10px}section+section{margin-top:-65px}button,input,nav a{min-width:10px;min-height:12px;width:20px;height:12px;font-size:9px}';
const controlHtml=css=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style></head><body>'+body+'<script>'+privateLayoutScript+'</script></body></html>';
try{
 for(const [device,width] of Object.entries(widths)){
  const a=await receipt(controlHtml(good),width),b=await receipt(controlHtml(weak),width);
  assert(a.score.targetMet&&a.score.score>=85,JSON.stringify(a.score));assert(b.score.score<=69&&!b.score.targetMet,JSON.stringify(b.score));assert(b.score.findings.some(f=>f.code==='overflow')&&b.score.findings.some(f=>f.code==='small_text')&&b.score.findings.some(f=>f.code==='contrast'));
  controls.push({device,strong:a.score,weak:b.score});
 }
 console.log('controls',JSON.stringify(controls.map(c=>({device:c.device,strong:c.strong.score,weak:c.weak.score}))));
 for(const [kind,cases,transport] of [['restaurant',visualCases.slice(0,3),visualTransport],['museum',componentVisualCases,componentTransport]]){
  const runtime=await createPersistentRuntime({directory:join(dir,kind),verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,transport)});
  for(const input of cases){
   const job=await runtime.generate('owner',input),files=importArchive((await runtime.download('owner',job.job.id)).archive).files;await runtime.saveVersion('owner',job.job.id,files,0);
   const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',job.job.id,opts);
   assert(proof.ready);assert.equal(proof.backendVerification.status,'passed');
   const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),key=kind+'-'+input.language,local=[];
   for(const path of paths){
    const preview=await runtime.previewPublication('owner',job.job.id,{...opts,paths:[path]});assert(!preview.publicAccess&&!preview.submissionsEnabled);
    const pg=preview.pages[0];for(const [device,width] of Object.entries(widths)){const result=await receipt(pg.html,width,pg.behavior);const row={project:key,path,device,width,...result};assert(row.evidence.scrollWidth<=row.evidence.width+1);local.push(row);rows.push(row)}
   }
   const summary=summarizeDesignQuality({rows:local,total:paths.length*3,status:'complete'});assert(summary?.completeRun);assert.equal((await runtime.getPublication('owner',job.job.id)).published,false);
   projects.push({key,paths,summary,backend:proof.backendVerification.counts.passed});console.log(key,JSON.stringify(summary))
  }
 }
 const result={projects:projects.length,pages:projects.reduce((n,p)=>n+p.paths.length,0),views:rows.length,controlViews:controls.length*2,functions:rows.reduce((n,r)=>n+r.functions,0),backend:projects.reduce((n,p)=>n+p.backend,0),siteTargets:projects.filter(p=>p.summary.targetMet).length,viewTargets:rows.filter(r=>r.score.targetMet).length,min:Math.min(...rows.map(r=>r.score.score)),max:Math.max(...rows.map(r=>r.score.score)),incompleteViews:rows.filter(r=>!r.score.complete).length};
 await writeFile(join(root,'report.json'),JSON.stringify({result,projects,rows,controls},null,2));console.log(JSON.stringify(result))
}finally{await browser.close();await rm(dir,{recursive:true,force:true})}
