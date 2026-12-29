// Disposable real Chromium proof of each premium editor direction plus
// revision-bound proposal verification. No external publication or customer data.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
import {premiumCases} from './fixtures/v12-premium-cases.mjs';
// Also exercise rich, simple hero copy (heading, paragraph, action group)
// which production often emits instead of the sparse fixture.
const rich=process.env.PE_FULL==='1',transport=rich?{...visualTransport,plan:async(...args)=>{const plan=await visualTransport.plan(...args);plan.specification.pages[0].sections[0].body='Explore our approach and discover what we can create together.';return plan}}:visualTransport;
const dir=await mkdtemp(join(tmpdir(),'xs-v126-'));
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision}),publicOrigin:'https://verified.example.test'});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy/i.test(m.text()))errors.push(m.text())});
const targets={en:'Redesign only page "Home" with ',sq:'Redizajno vetëm faqen "Kreu" me ',fr:'Redessinez uniquement la page "Accueil" avec '};
let views=0,modals=0,backend=0,privatePaths=0;const actual=new Set();
const opts=revision=>({sourceRevision:revision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
async function release(id,revision){const req={...opts(revision),expectedRelease:(await runtime.getPublication('owner',id)).release??null};const proof=await runtime.checkPublication('owner',id,req);assert(proof.ready&&proof.backendVerification.status==='passed',JSON.stringify(proof));backend+=proof.backendVerification.counts.passed;return await runtime.mutatePublication('owner',id,{...req,action:'publish',approved:true})}
async function remove(id,rel){await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:rel.release})}
function geometry(){const main=document.querySelector('main'),hero=main.querySelector('section[data-section-kind=hero]'),art=hero.querySelector('.xs-hero-art,.xs-brief-art'),heading=hero.querySelector('h2'),copy=hero.querySelector('.xs-hero-copy,.xs-flex-hero-copy');const rect=e=>{const r=e?.getBoundingClientRect();return r?[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]:null};return {overflow:document.documentElement.scrollWidth-innerWidth,hero:rect(hero),art:rect(art),heading:rect(heading),headingText:heading.innerText,display:getComputedStyle(hero).display,grid:getComputedStyle(hero).gridTemplateColumns,copy:copy&&getComputedStyle(copy).display,mode:getComputedStyle(document.body).getPropertyValue('--pe-cols'),broken:[...main.querySelectorAll('img')].filter(x=>!x.complete||!x.naturalWidth).length}}
try{
 for(let k=0;k<premiumCases.length;k++){
  const [i,style,hero]=premiumCases[k],c=visualCases[i],prompt=c.prompt.replace(/\n(?:Data collection|Koleksion të dhënash|Collection de données):/,'\nImages: pizza\nInteractive experience: immersive\nDESIGN STYLE: warm and editorial$&'),name='V12.6 QA '+k;
  const id=(await runtime.generate('owner',{name,language:c.language,prompt})).job.id;
  const files=importArchive((await runtime.download('owner',id)).archive).files,paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  await runtime.saveVersion('owner',id,files,0);
  const old=await release(id,1);await page.setViewportSize({width:1280,height:900});await page.goto(base+'/sites/'+id+'/index.html',{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);const before=await page.evaluate(geometry);await remove(id,old);
  const req={name,language:c.language,files,expectedRevision:1,prompt:targets[c.language]+style,executionAllowed:false};
  const proposed=await runtime.proposeVersion('owner',id,req);assert(proposed.qualityVerification.required&&proposed.qualityVerification.staticPassed,JSON.stringify(proposed.qualityVerification));assert.equal(proposed.functionalImpact.changedCount,0);
  await assert.rejects(runtime.saveVersion('owner',id,proposed.files,1,proposed.proposalId),/Proposal verification required/);
  const preview=await runtime.previewProposalQuality('owner',id,{proposalId:proposed.proposalId,sourceRevision:1,files:proposed.files,paths:proposed.qualityVerification.pages});assert(preview.qualityReceipt);
  await runtime.saveVersion('owner',id,proposed.files,1,proposed.proposalId,preview.qualityReceipt);
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);
  const pub=await release(id,2);
  try{
   for(const path of paths)for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+'/sites/'+id+'/'+path,{waitUntil:'load'}))?.status(),200);
    await page.evaluate(()=>document.fonts.ready);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),JSON.stringify({k,path,width}));
    if(path==='index.html'){
     const after=await page.evaluate(geometry);assert(after.broken===0&&after.headingText===before.headingText&&after.mode,JSON.stringify({k,width,after,before}));
     if(width===1280){if(rich)assert.equal(after.copy,'contents',JSON.stringify(after));assert.notDeepEqual([after.art,after.heading],[before.art,before.heading]);actual.add(JSON.stringify([after.art,after.heading,after.grid]));console.log('GEOMETRY',hero,JSON.stringify(after))}
     const trigger=page.locator('.xs-v12-view-image');assert.equal(await trigger.count(),1);await trigger.click({timeout:5000});let modal=page.locator('dialog[open]');assert.equal(await modal.count(),1);await modal.locator('button').first().click();await page.locator('dialog img').waitFor({state:'detached'});modals++;
    }
    views++;
   }
  }finally{await remove(id,pub);for(const path of paths){assert.equal((await fetch(base+'/sites/'+id+'/'+path)).status,404);privatePaths++}}
  assert.deepEqual((await runtime.getVersion('owner',id,2)).files,proposed.files);console.log('PASS',k,c.language,hero,views,modals,backend);
 }
 assert.equal(views,90);assert.equal(modals,30);assert.equal(privatePaths,30);assert.equal(actual.size,10);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,modals,distinctGeometries:actual.size,backend,privatePaths},null,2));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
