import assert from 'node:assert/strict';
import {mkdir,mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join,resolve,dirname} from 'node:path';import {pathToFileURL} from 'node:url';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
const root=resolve(process.argv[2]||'/tmp/xsus-v713-pilot'),temp=await mkdtemp(join(tmpdir(),'xs-v713-'));
const actions=[
 ['Change the colors to blue','Add page "Exhibitions": "Later content."','Restore the colors from version 1','exhibitions.html','Later content.'],
 ['Ndrysho ngjyrat në blu','Shto faqen "Ekspozitat": "Përmbajtje e shtuar."','Rikthe ngjyrat nga versioni 1','ekspozitat.html','Përmbajtje e shtuar.'],
 ['Changez les couleurs en bleu','Ajoutez une page "Expositions": "Contenu ajouté."','Restaurez les couleurs de la version 1','expositions.html','Contenu ajouté.']
];
async function save(p,data){await mkdir(dirname(p),{recursive:true});await writeFile(p,data)}
const rows=[];
const opts={sourceRevision:4,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const receipts=[];
async function runReceipt(html,width,behavior){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();
 try{
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px;transform:scale(.85);transform-origin:top left"></iframe>');
  const evidence=await page.evaluate(({html,need})=>new Promise((resolve,reject)=>{
   const f=document.querySelector('iframe');let layout=null,fn=null;
   const timer=setTimeout(()=>reject(Error('missing receipt '+JSON.stringify({layout,fn}))),15000);
   const listener=e=>{if(e.source!==f.contentWindow)return;const d=e.data;if(d?.type==='xsus-layout-v1'&&d.ready)layout=d;if(/^xsus-behavior-v[123]$/.test(d?.type??'')&&d.ready)fn=d;if(layout&&(!need||fn)){window.removeEventListener('message',listener);clearTimeout(timer);resolve({layout,fn})}};
   window.addEventListener('message',listener);f.srcdoc=html;
  }),{html,need:(behavior?.caseCount??0)>0});
  assert(evidence.layout.scrollWidth<=evidence.layout.width+1,JSON.stringify(evidence.layout));if(behavior.caseCount){assert(evidence.fn);assert.equal(evidence.fn.failed,0);assert.equal(evidence.fn.passed,behavior.caseCount)}
  return {width,passed:evidence.fn?.passed??0};
 }finally{await context.close()}
}
try{
 for(let i=0;i<componentVisualCases.length;i++){
  const c=componentVisualCases[i],[color,add,recall,newPath,content]=actions[i],key=c.language;
  const config={directory:join(temp,key),verifyIdentity:async token=>({id:token==='second-session'?'owner':token}),generate:input=>generateFromPrompt(input,componentTransport),regenerate:input=>createCoreRegeneration({transport:componentTransport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})};
  const runtime=await createPersistentRuntime(config),g=await runtime.generate('owner',c),id=g.job.id,initial=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,initial,0);
  const v1=await runtime.getVersion('owner',id,1);const request=(files,revision,prompt)=>({name:c.name,language:c.language,files,expectedRevision:revision,prompt,executionAllowed:false});
  console.log("pilot",key,color);const p2=await runtime.proposeVersion('owner',id,request(initial,1,color));await runtime.saveVersion('owner',id,p2.files,1,p2.proposalId);
  console.log("pilot",key,add);const p3=await runtime.proposeVersion('owner',id,request(p2.files,2,add));await runtime.saveVersion('owner',id,p3.files,2,p3.proposalId);
  const v3=await runtime.getVersion('owner',id,3),p4=await runtime.proposeVersion('owner',id,request(v3.files,3,recall));assert(p4.qualityVerification.required);
  let receipt;for(const path of p4.qualityVerification.pages){
   const batch=await runtime.previewProposalQuality('owner',id,{proposalId:p4.proposalId,files:p4.files,sourceRevision:3,paths:[path]});if(batch.qualityReceipt)receipt=batch.qualityReceipt;
   const p=batch.pages[0];for(const width of [390,768,1280])receipts.push({key,path,...await runReceipt(p.html,width,p.behavior)});
  }
  assert(receipt);await runtime.saveVersion('owner',id,p4.files,3,p4.proposalId,receipt);
  const reopened=await createPersistentRuntime(config),v4=await reopened.getVersion('second-session',id,4),m=v4.memory.analysis.designMemory;
  assert.equal(v4.memory.lastChange.restoredFrom,1);assert.deepEqual(m.palette,v1.memory.analysis.designMemory.palette);assert.deepEqual(m.brand,v1.memory.analysis.designMemory.brand);assert(v4.files[newPath].includes(content));assert(v4.files[newPath].includes('href="xsus-typefaces.css"'));assert(m.complete);assert.equal(m.typography.linkedPages,3);
  const proof=await reopened.checkPublication('owner',id,opts);assert(proof.ready);assert.equal(proof.backendVerification.status,'passed');
  const paths=Object.keys(v4.files).filter(p=>p.endsWith('.html')).sort();
  for(const [path,data] of Object.entries(v4.files))await save(join(root,'raw',key,path),data);
  for(const path of paths){const p=await reopened.previewPublication('owner',id,{...opts,path});assert.equal(p.publicAccess,false);assert.equal(p.submissionsEnabled,false);await save(join(root,'preview',key,path),p.html)}
  assert.equal((await reopened.getPublication('owner',id)).published,false);
  rows.push({key,newPath,paths,m,backend:proof.backendVerification.counts.passed});
 }
 await save(join(root,'report.json'),JSON.stringify(rows,null,2));
 const results=[];
 const markFor=new Map();
 for(const mode of ['raw','preview'])for(const row of rows)for(const path of row.paths)for(const width of [390,768,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  try{
   await page.goto(pathToFileURL(join(root,mode,row.key,path)).href,{waitUntil:'domcontentloaded'});await page.evaluate(()=>document.fonts.ready);
   const data=await page.evaluate(()=>{const root=document.documentElement,h=document.querySelector('main h2')??document.querySelector('main h1'),p=document.querySelector('main p')??document.querySelector('footer p'),s=getComputedStyle(document.body),mark=getComputedStyle(document.querySelector('header>strong'),'::before');return {heading:getComputedStyle(h).fontFamily,body:getComputedStyle(p??document.querySelector('header nav a')).fontFamily,selector:document.querySelector('main p')?'main p':p?'footer p':'header nav a',headingSelector:'main '+h.tagName.toLowerCase(),mark:mark.backgroundImage,radius:mark.borderRadius,palette:['--bg','--fg','--accent','--surface'].map(k=>s.getPropertyValue(k).trim().toUpperCase()),overflow:root.scrollWidth-root.clientWidth}});
   assert.equal(data.overflow,0,JSON.stringify({row,path,width,data}));assert.deepEqual(data.palette,['bg','fg','accent','surface'].map(k=>row.m.palette[k]));
   assert(data.heading.includes(row.m.typography.heading));assert(data.body.includes(row.m.typography.body));
   const cdp=await context.newCDPSession(page);await cdp.send('DOM.enable');await cdp.send('CSS.enable');const {root:doc}=await cdp.send('DOM.getDocument');
   const actual=async selector=>{const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:doc.nodeId,selector});return (await cdp.send('CSS.getPlatformFontsForNode',{nodeId})).fonts};
   const h=await actual(data.headingSelector),p=await actual(data.selector);
   assert(h.some(f=>f.isCustomFont&&f.familyName===row.m.typography.heading&&f.glyphCount>0),JSON.stringify({row,path,width,h}));assert(p.some(f=>f.isCustomFont&&f.familyName===row.m.typography.body&&f.glyphCount>0),JSON.stringify({row,path,width,p}));
   const mark=data.mark+'|'+data.radius;if(markFor.has(row.key))assert.equal(mark,markFor.get(row.key));else markFor.set(row.key,mark);assert.notEqual(data.mark,'none');
   results.push({mode,key:row.key,path,width,fontsVerified:true,mark,palette:data.palette});
  }finally{await context.close()}
 }
 await save(join(root,'render-report.json'),JSON.stringify({receipts,results},null,2));
 console.log(JSON.stringify({projects:rows.length,pages:rows.reduce((n,r)=>n+r.paths.length,0),renderViews:results.length,receiptViews:receipts.length,receiptFunctions:receipts.reduce((n,r)=>n+r.passed,0),backend:rows.reduce((n,r)=>n+r.backend,0),verified:true}));
}finally{await browser.close();await rm(temp,{recursive:true,force:true})}
