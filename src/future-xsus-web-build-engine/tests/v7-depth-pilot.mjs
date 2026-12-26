import assert from 'node:assert/strict';
import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const root=resolve(process.argv[2]||'/tmp/xsus-v79-pilot'),temp=await mkdtemp(join(tmpdir(),'xs-v79-'));
const en=componentVisualCases[0],cases=[
 ...componentVisualCases.map((c,i)=>({...c,transport:componentTransport,style:['sculpture','architecture','showcase'][i],prompt:c.base+'\n'+['3D style: sculpture','Stili i 3D: arkitekturë','Style 3D : vitrine'][i]+'\n'+c.styleLine+'\n'+c.data})),
 {...en,name:'3D layers QA',style:'layers',transport:componentTransport,prompt:en.base+'\n3D style: layers\nAnimation style: none\n'+en.data},
 {...en,name:'No 3D QA',style:'none',transport:componentTransport,prompt:en.base+'\n3D style: none\n'+en.data},
 ...visualCases.filter((_,i)=>i%4===0).slice(0,3).map(c=>({...c,transport:visualTransport,style:null}))
];
const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},rows=[];
async function save(p,data){await mkdir(dirname(p),{recursive:true});await writeFile(p,data)}
try{
 for(let i=0;i<cases.length;i++){
  const c=cases[i],key=String(i)+'-'+c.language;let meta;
  const runtime=await createPersistentRuntime({directory:join(temp,key),verifyIdentity:async token=>({id:token}),generate:async input=>{const out=await generateFromPrompt(input,c.transport);meta=out.visualIntelligence.depthIntelligence;return out}});
  const created=await runtime.generate('owner',{name:c.name,prompt:c.prompt,language:c.language}),id=created.job.id;
  if(c.style==='none')assert(!meta.applied);else if(c.style){assert(meta.applied,c.name);assert.equal(meta.style,c.style)}
  const files=importArchive((await runtime.download('owner',id)).archive).files,proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,c.name);assert.equal(proof.backendVerification.status,'passed',c.name);
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  for(const [path,data] of Object.entries(files))await save(join(root,'raw',key,path),data);
  // Check real rendering of the public-safe source without any public release.
  for(const path of paths){const p=await runtime.previewPublication('owner',id,{...opts,path});assert.equal(p.publicAccess,false);assert.equal(p.submissionsEnabled,false);await save(join(root,'preview',key,path),p.html)}
  assert.equal((await runtime.getPublication('owner',id)).published,false);
  rows.push({key,name:c.name,paths,language:c.language,style:meta.applied?meta.style:'none',camera:meta.camera,solids:meta.solids,backend:proof.backendVerification.counts.passed});
 }
 await save(join(root,'report.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify({projects:rows.length,pages:rows.reduce((n,r)=>n+r.paths.length,0),styles:[...new Set(rows.map(r=>r.style))],backend:rows.reduce((n,r)=>n+r.backend,0)}));
}finally{await rm(temp,{recursive:true,force:true})}
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),results=[];
const hash=x=>createHash('sha256').update(x).digest('hex');
try{
 for(const mode of ['raw','preview'])for(const row of rows)for(const path of row.paths)for(const width of [390,768,1280])for(const reduced of (path==='index.html'?[false,true]:[false])){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,reducedMotion:reduced?'reduce':'no-preference'}),page=await context.newPage();
  const out={mode,key:row.key,path,width,reduced,style:row.style,faces:0,angleChecks:0,renderedChange:0,interactions:0};results.push(out);
  try{
   await page.goto(pathToFileURL(join(root,mode,row.key,path)).href,{waitUntil:'domcontentloaded'});await page.evaluate(()=>document.fonts.ready);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),JSON.stringify(out));
   const control=page.locator('.xs-depth-angle>summary'),stage=page.locator('.xs-depth-stage'),world=page.locator('.xs-depth-world');
   if(path!=='index.html'||row.style==='none'){assert.equal(await control.count(),0);assert.equal(await stage.count(),0)}
   else{
    assert(await control.isVisible());assert(await stage.isVisible());
    const geometry=await world.evaluate(e=>{const c=getComputedStyle(e),stage=e.parentElement,rect=stage.getBoundingClientRect();return {style:c.transformStyle,matrix:c.transform,perspective:getComputedStyle(stage).perspective,duration:c.transitionDuration,hidden:stage.getAttribute('aria-hidden'),faces:[...e.querySelectorAll('.xs-depth-face')].map(f=>{const s=getComputedStyle(f),r=f.getBoundingClientRect();return {matrix:s.transform,backface:s.backfaceVisibility,w:r.width,h:r.height,within:r.left>=rect.left-2&&r.right<=rect.right+2&&r.top>=rect.top-2&&r.bottom<=rect.bottom+2}})}});
    assert.equal(geometry.style,'preserve-3d');assert.match(geometry.matrix,/matrix3d/);assert.notEqual(geometry.perspective,'none');assert.equal(geometry.hidden,'true');
    assert.equal(geometry.faces.length,row.solids*6);assert(geometry.faces.every(f=>f.matrix.startsWith('matrix3d')&&f.backface==='hidden'&&f.w>0&&f.h>0&&f.within),JSON.stringify({out,geometry}));out.faces=geometry.faces.length;
    if(reduced||row.style==='layers')assert.equal(geometry.duration,'0s',JSON.stringify({out,geometry}));
    await stage.scrollIntoViewIfNeeded();
    const before=await stage.screenshot({animations:'disabled'}),matrix=geometry.matrix;
    if(width===390)await control.tap();else {await control.focus();await page.keyboard.press('Enter')}
    assert.equal(await page.locator('.xs-depth-angle').getAttribute('open'),'');
    await page.waitForTimeout(330);const after=await stage.screenshot({animations:'disabled'}),other=await world.evaluate(e=>getComputedStyle(e).transform);
    assert.notEqual(matrix,other,JSON.stringify(out));assert.notEqual(hash(before),hash(after),JSON.stringify(out));assert(await stage.evaluate(e=>{const r=e.getBoundingClientRect();return [...e.querySelectorAll('.xs-depth-face')].every(f=>{const x=f.getBoundingClientRect();return x.left>=r.left-2&&x.right<=r.right+2&&x.top>=r.top-2&&x.bottom<=r.bottom+2})}),JSON.stringify(out));out.angleChecks++;out.renderedChange++;
    if(mode==='preview'&&width===1280&&!reduced&&Number(row.key.split('-')[0])<4){await save(join(root,'scene-'+row.style+'-first.png'),before);await save(join(root,'scene-'+row.style+'-alternate.png'),after)}
    if(width===390)await control.tap();else await page.keyboard.press('Space');assert.equal(await page.locator('.xs-depth-angle').getAttribute('open'),null);await page.waitForTimeout(330);assert.equal(await world.evaluate(e=>getComputedStyle(e).transform),matrix);out.angleChecks++;
   }
   const faq=page.locator('section[data-xs-component="faq"] details').first();if(await faq.count()){
    await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),'');await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),null);out.interactions+=2;
   }
   const choice=page.locator('section[data-xs-component="choice"]');if(await choice.count()){
    const op=choice.locator('.xs-choice-option').nth(1);await op.locator('input').check();assert(await op.locator('.xs-choice-detail').isVisible());out.interactions++;
   }
   const wizard=page.locator('section[data-xs-component="wizard"]');if(await wizard.count()){
    const next=wizard.locator('[data-xs-wizard-nav="next"]');assert(await next.isDisabled());
    await wizard.locator('[data-xs-wizard-step="1"] input').nth(1).check();await next.click();assert(await wizard.locator('[data-xs-wizard-step="2"]').isVisible());
    await wizard.locator('[data-xs-wizard-step="2"] input').first().check();await next.click();assert(await wizard.locator('[data-xs-wizard-summary]').isVisible());
    await wizard.locator('[data-xs-wizard-nav="reset"]').click();assert(await next.isDisabled());out.interactions+=4;
   }
   const contact=page.locator('section[data-xs-component="contact"] button[type=submit]');if(await contact.count()){assert(await contact.first().isDisabled());out.interactions++}
  }finally{await context.close()}
 }
 console.log(JSON.stringify({views:results.length,renderedFaces:results.reduce((n,r)=>n+r.faces,0),angleChecks:results.reduce((n,r)=>n+r.angleChecks,0),renderedChanges:results.reduce((n,r)=>n+r.renderedChange,0),functionalChecks:results.reduce((n,r)=>n+r.interactions,0),reducedViews:results.filter(r=>r.reduced).length,verified:true}));
}finally{await save(join(root,'render-report.json'),JSON.stringify(results,null,2));await browser.close()}
