import assert from 'node:assert/strict';
import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const root=resolve(process.argv[2]||'/tmp/xsus-v78-pilot'),temp=await mkdtemp(join(tmpdir(),'xs-v78-'));
const en=componentVisualCases[0],cases=[
 ...componentVisualCases.map((c,i)=>({...c,transport:componentTransport,style:['cinematic','lively','subtle'][i],prompt:c.base+'\n'+['Animation style: cinematic','Stili i animacioneve: dinamik','Style des animations : doux'][i]+'\n'+c.styleLine+'\n'+c.data})),
 ...['minimal','none'].map(style=>({...en,name:'Motion '+style,style,transport:componentTransport,prompt:en.base+'\nAnimation style: '+style+'\n'+en.data})),
 ...visualCases.filter((_,i)=>i%4===0).slice(0,4).map(c=>({...c,transport:visualTransport,style:null}))
];
const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},rows=[];
async function save(p,data){await mkdir(dirname(p),{recursive:true});await writeFile(p,data)}
try{
 for(let i=0;i<cases.length;i++){
  const c=cases[i],key=String(i)+'-'+c.language;let meta;
  const runtime=await createPersistentRuntime({directory:join(temp,key),verifyIdentity:async token=>({id:token}),generate:async input=>{const out=await generateFromPrompt(input,c.transport);meta=out.visualIntelligence.animationIntelligence;return out}});
  const created=await runtime.generate('owner',{name:c.name,prompt:c.prompt,language:c.language}),id=created.job.id;assert(meta.applied,c.name);if(c.style)assert.equal(meta.style,c.style);
  const files=importArchive((await runtime.download('owner',id)).archive).files,proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,c.name);assert.equal(proof.backendVerification.status,'passed',c.name);
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  for(const [path,data] of Object.entries(files))await save(join(root,'raw',key,path),data);
  for(const path of paths){const p=await runtime.previewPublication('owner',id,{...opts,path});assert.equal(p.publicAccess,false);assert.equal(p.submissionsEnabled,false);await save(join(root,'preview',key,path),p.html)}
  assert.equal((await runtime.getPublication('owner',id)).published,false);
  rows.push({key,name:c.name,paths,language:c.language,style:meta.style,backend:proof.backendVerification.counts.passed});
 }
 await save(join(root,'report.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify({projects:rows.length,pages:rows.reduce((n,r)=>n+r.paths.length,0),styles:[...new Set(rows.map(r=>r.style))],backend:rows.reduce((n,r)=>n+r.backend,0)}));
}finally{await rm(temp,{recursive:true,force:true})}
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),results=[];
const duration={minimal:.16,subtle:.3,cinematic:.43,lively:.24};
const hero='main :is(section[data-section-kind=hero],.xs-brief-hero) :is(h1,h2)';
const card='main :is(.items>article,.xs-flex-cards>article,.xs-brief-cards>article,.xs-library-photo,.xsus-catalog-card):not(:has(input,select,textarea,button,form)),main :is(.xs-hero-link,.xs-brief-actions>a)';
try{
 for(const mode of ['raw','preview'])for(const row of rows)for(const path of row.paths)for(const width of [390,768,1280])for(const reduced of [false,true]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,reducedMotion:reduced?'reduce':'no-preference'}),page=await context.newPage();
  const out={mode,key:row.key,path,width,reduced,style:row.style,entrance:0,hover:0,interactions:0};results.push(out);
  try{
   await page.goto(pathToFileURL(join(root,mode,row.key,path)).href,{waitUntil:'domcontentloaded'});
   const motion=await page.evaluate(({hero})=>{
    const h=document.querySelector(hero),s=h&&getComputedStyle(h);
    const a=h?.getAnimations().find(x=>x.animationName==='xs-v7-enter');let sampled=null;
    if(a){a.pause();a.currentTime=0;const start=getComputedStyle(h).translate;a.currentTime=a.effect.getTiming().duration*.95;const end=getComputedStyle(h).translate;a.finish();sampled={start,end}}
    return {marker:document.body.className,heading:!!h,name:s?.animationName,duration:s?.animationDuration,sampled,active:document.getAnimations().length,scroll:getComputedStyle(document.documentElement).scrollBehavior,animatedControls:[...document.querySelectorAll('input,select,textarea,button')].filter(e=>getComputedStyle(e).animationName!=='none').length};
   },{hero});
   assert(motion.marker.includes('xs-motion-'+row.style),JSON.stringify({out,motion}));assert.equal(motion.animatedControls,0);
   if(reduced||row.style==='none'){assert.equal(motion.active,0,JSON.stringify({out,motion}));assert.equal(motion.scroll,'auto');if(motion.heading)assert.equal(motion.name,'none');}
   else if(motion.heading){assert.equal(motion.name,'xs-v7-enter',JSON.stringify({out,motion}));assert.equal(parseFloat(motion.duration),duration[row.style]);if(motion.sampled){assert.notEqual(motion.sampled.start,motion.sampled.end);out.entrance++}}
   await page.evaluate(()=>document.fonts.ready);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),JSON.stringify(out));
   const target=page.locator(card).first();
   if(width!==390&&!reduced&&row.style!=='none'&&await target.count()&&await target.isVisible()){
    const pre=await target.evaluate(e=>({shadow:getComputedStyle(e).boxShadow,translate:getComputedStyle(e).translate,transition:getComputedStyle(e).transitionProperty}));
    assert(pre.transition.includes('translate'),JSON.stringify({out,pre}));
    await target.hover();await page.waitForTimeout(460);const post=await target.evaluate(e=>({shadow:getComputedStyle(e).boxShadow,translate:getComputedStyle(e).translate}));
    assert(pre.translate!==post.translate||pre.shadow!==post.shadow,JSON.stringify({out,pre,post}));out.hover++;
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
 console.log(JSON.stringify({views:results.length,entranceSamples:results.reduce((n,r)=>n+r.entrance,0),hoverEffects:results.reduce((n,r)=>n+r.hover,0),functionalChecks:results.reduce((n,r)=>n+r.interactions,0),reducedViews:results.filter(r=>r.reduced).length,verified:true}));
}finally{await save(join(root,'render-report.json'),JSON.stringify(results,null,2));await browser.close()}
