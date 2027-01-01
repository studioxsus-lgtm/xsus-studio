// Reproducible browser acceptance of the actual Studio frontend. The test
// serves repository HTML/CSS/modules and supplies an isolated local API-shaped
// fixture, never a production account or a public release.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,resolve,extname,sep} from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
const root=resolve(fileURLToPath(new URL('../..',import.meta.url))),output=process.argv[2]??'/tmp/xsus-v201-pilot';
await mkdir(output,{recursive:true});
const fixture=String.raw`
import {mountUnifiedView} from '/assets/js/xsus-web/workspace/unified-view.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',newId='33333333-3333-4333-8333-333333333333',host=document.getElementById('xsus-ai-workspace');
const files={'index.html':'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Home</title><link rel="stylesheet" href="design.css"></head><body><main><h1>Studio QA homepage</h1><a href="info.html">Information</a></main></body></html>','info.html':'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Info</title></head><body><main><h1>Information</h1><a href="index.html">Home</a></main></body></html>','design.css':'body{font:16px/1.5 system-ui;color:#17233c;background:white;margin:20px}'};
const records=[{id:a,name:'Muzeu i Tiranës',language:'sq',revision:2,status:'completed'},{id:b,name:'Café Bruxelles',language:'fr',revision:2,status:'completed'},...Array.from({length:300},(_,i)=>({id:'fake-'+i,name:'Test projekt '+i,language:'en',revision:1,status:'completed'})),{id:'trashed',name:'Archived museum',language:'en',revision:1,status:'trashed'}];
let s={id:null,source:null,revision:0,dirty:false,busy:false},listeners=new Set(),calls=[];
const trace=document.createElement('output');trace.id='qa-trace';trace.hidden=true;document.body.append(trace);
const log=(...args)=>{calls.push(args);trace.value=JSON.stringify(calls)};const change=patch=>{s={...s,...patch};listeners.forEach(f=>f(s))};
const source=()=>({files:{...files},revision:1});
const workspace={snapshot:()=>s,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},async prepare(prompt){log('prepare',prompt);change({proposal:{baseRevision:s.revision,files:{...files,'index.html':files['index.html'].replace('Studio QA homepage','Edited QA homepage')},operations:[],changes:[{path:'index.html',operation:'update'}]}})},reject(){log('reject');change({proposal:null})},async acceptAndSave(){log('accept');change({revision:s.revision+1,source:{files:s.proposal.files,revision:2},proposal:null});return s}};
const ops={revision:0,sourceRevision:1,features:{contact:false,booking:false,catalog:false},catalog:[],contacts:[],reservations:[],orders:[],capacity:null};
const notPublished={published:false,release:null,features:{},domain:{stage:'unbound',domain:null,activeUrl:null}};
const app={workspace,list:async()=>structuredClone(records),open:async id=>{log('open',id);change({id,source:source(),revision:1,dirty:false,proposal:null})},generate:async input=>{log('generate',input.name);if(input.prompt.includes('quota-qa'))throw Object.assign(Error('quota'),{code:'Quota exceeded',status:507});records.push({id:newId,name:input.name,language:input.language,revision:1,status:'completed'});change({id:newId,source:source(),revision:1,dirty:false,proposal:null});return {id:newId}},manageProject:async()=>{log('unexpected mutation');throw Error('not permitted')},operations:{get:async()=>({...ops,sourceRevision:s.revision})},publication:{get:async()=>notPublished,check:async(id,input)=>({projectId:id,sourceRevision:input.sourceRevision,operationsRevision:0,expectedRelease:null,ready:false,issues:['missing_home'],pages:[],domain:notPublished.domain}),mutate:async()=>{log('unexpected publish');throw Error('not permitted')},url:()=>''}};
const locale=new URL(location.href).searchParams.get('lang')||'en';document.documentElement.lang=locale;host.hidden=false;
const view=mountUnifiedView({document,container:host,app});await view.refresh();document.body.dataset.qaReady='true';
`;
const oldFiles=new Set(['web.html','assets/js/xsus-web/workspace/unified-view.mjs','assets/js/xsus-web/workspace/unified-view.css','assets/js/xsus-web/workspace/studio-language.mjs']);
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
async function server(baseline=false){
 const old=new Map();if(baseline)for(const p of oldFiles)old.set(p,execFileSync('git',['show','727d06f9cb5450c97ffb22fd561ce7c798502283:'+p],{cwd:root,maxBuffer:3000000}));
 const s=createServer(async(req,res)=>{try{
  const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).slice(1)||'web.html';
  if(path==='__fixture.mjs'){res.writeHead(200,{'Content-Type':types['.mjs']});return res.end(fixture)}
  const file=resolve(root,path);if(!file.startsWith(root+sep)){res.writeHead(404);return res.end()}
  let data=old.get(path)??await readFile(file);
  if(path==='web.html')data=data.toString().replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace('</body>','<script type="module" src="/__fixture.mjs"></script></body>');
  res.writeHead(200,{'Content-Type':types[extname(path)]??'application/octet-stream','Cache-Control':'no-store'});res.end(data);
 }catch{res.writeHead(404);res.end()}});
 await new Promise(r=>s.listen(0,'127.0.0.1',r));return s;
}
const current=await server(),baseline=await server(true);
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const counts={views:0,navigations:0,projectSearches:0,proposals:0,quotaCases:0,createCalls:0},rows=[];
function base(s){return 'http://127.0.0.1:'+s.address().port}
async function run(s,lang,width,isOld=false){
 const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base(s)+'/')?r.continue():r.abort());
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const button=key=>p.locator('button[data-copy="'+key+'"]:visible'),open=async selector=>{const el=p.locator(selector);if(!await el.evaluate(e=>e.parentElement.open))await el.click()};
 const trace=()=>p.locator('#qa-trace').evaluate(e=>JSON.parse(e.value||'[]'));
 const box=selector=>p.locator(selector).evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y+scrollY,width:r.width,height:r.height}});
 const viewport=()=>p.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}));
 const assertFit=async()=>{const v=await viewport();assert(v.scrollWidth<=v.width+1,JSON.stringify({lang,width,v}))};
 try{
  await p.goto(base(s)+'/web.html?lang='+lang);await p.locator('body[data-qa-ready=true]').waitFor();await assertFit();
  const prompt=p.locator('.studio-intelligence>textarea');
  if(!isOld){
   // A storage error is actionable at the entry point; no new project, no
   // automatic deletion and the original prompt survives.
   await prompt.fill('quota-qa, create a museum website');await button('Generate').click();await p.locator('.studio-action-status[data-tone=error]').waitFor();assert.equal(await prompt.inputValue(),'quota-qa, create a museum website');
   assert(await p.locator('.studio-quota-action').isVisible());await p.locator('.studio-quota-action').click();assert.equal(await p.locator('.studio-project-search').evaluate(e=>document.activeElement===e),true);counts.quotaCases++;
   const search=p.locator('.studio-project-search');await search.fill('archived museum');assert.equal(await p.locator('.studio-project-options>select option').count(),0);assert(await button('Open project').isDisabled());assert(await button('Move project to trash').isDisabled());
   await search.fill('cafe bruxelles');assert.equal(await p.locator('.studio-project-options>select option').count(),1);await button('Open project').click();await p.locator('.studio-journey-name').filter({hasText:'Café Bruxelles'}).waitFor();counts.projectSearches++;
   assert.equal((await trace()).at(-1)[1],'22222222-2222-4222-8222-222222222222');assert.equal(await prompt.inputValue(),'');assert((await p.locator('.studio-last-request').last().textContent()).includes('quota-qa'));await assertFit();
   await button('Edit with AI').click();assert.equal(await prompt.evaluate(e=>document.activeElement===e),true);await prompt.fill('Change heading');await button('Propose changes').click();
   await p.locator('.studio-journey-state[data-state="Proposal awaiting approval"]').waitFor();assert(await button('Generate new website').isDisabled());assert(await button('Open project').isDisabled());await button('Review AI proposal').click();assert.equal(await p.locator('.studio-proposal-review h3').evaluate(e=>document.activeElement===e),true);
   await button('Accept proposal').click();await p.locator('.studio-journey-state[data-state="Saved · Version"]').waitFor();const proof=await trace();assert.equal(proof.at(-1)[0],'accept');assert.equal(await prompt.inputValue(),'');counts.proposals++;
   await button('Go to preview').click();assert.equal(await p.locator('.studio-primary-preview').evaluate(e=>document.activeElement===e),true);await assertFit();counts.navigations++;
   const toolbar=p.locator('.studio-preview-toolbar select').first();await toolbar.selectOption('info.html');assert((await p.locator('.studio-preview-surface iframe').getAttribute('srcdoc')).includes('Information'));
   await button('Publication options').click();assert(await p.locator('.studio-publication').evaluate(e=>e.open));assert(!proof.some(x=>x[0]==='unexpected publish'));counts.navigations++;
   await button('Find my projects').click();assert.equal(await search.evaluate(e=>document.activeElement===e),true);counts.navigations++;
   await search.fill('');await open('.studio-project-options>summary'); // leaves it open
   await p.locator('.studio-project-options>summary').click();
   await button('Edit with AI').click();await prompt.fill('Create a new website for a museum');await button('Generate new website').click();
   await p.locator('.studio-journey-name').filter({hasText:/Muzeu|Museum|website|Musée/i}).waitFor();assert((await trace()).some(x=>x[0]==='generate'&&x[1]!==undefined));counts.createCalls++;assert.equal(await prompt.inputValue(),'');
   // The actual primary preview now precedes export/publication and the
   // current status is adjacent to the prompt, not under advanced tools.
   const order=await p.locator('.studio-editor').evaluate(e=>[...e.children].map(c=>c.className));assert(order.findIndex(x=>x.includes('studio-primary-preview'))<order.findIndex(x=>x.includes('studio-publication')));
   await assertFit();const controls=await p.locator('.studio-journey-actions button').evaluateAll(a=>a.map(x=>({w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height})));assert(controls.every(x=>x.h>=44&&x.w>=44));
   await p.screenshot({path:join(output,lang+'-'+width+'.png')});
  }else{
   await prompt.fill('Create a professional museum website');await button('Generate').click();await p.locator('.studio-has-source').waitFor();
  }
  const metrics={lang,width,baseline:isOld,previewY:(await box('.studio-preview-toolbar')).y,promptY:(await box('.studio-intelligence>textarea')).y,statusY:(await box('.xsus-web-unified > [role=status]')).y};
  if(!isOld){assert(metrics.statusY<=metrics.promptY);counts.views++}
  rows.push(metrics);assert.deepEqual(errors,[]);console.log('PASS',JSON.stringify(metrics));
 }finally{await ctx.close()}
}
try{
 await run(baseline,'en',390,true);
 for(const lang of ['en','sq','fr'])for(const width of [320,390,768,1280])await run(current,lang,width);
 const old=rows.find(x=>x.baseline),after=rows.find(x=>!x.baseline&&x.lang==='en'&&x.width===390);
 console.log('XSUS_V201_FINAL',JSON.stringify({counts,baseline:{previewY:old.previewY,statusY:old.statusY},after:{previewY:after.previewY,statusY:after.statusY},rows}));
}finally{await browser.close();for(const s of [current,baseline])await new Promise(r=>{s.close(r);s.closeAllConnections()})}
