import assert from 'node:assert/strict';
import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join,resolve,dirname} from 'node:path';import {pathToFileURL} from 'node:url';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {brandIdentityMarker} from '../brand-identity.mjs';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const root=resolve(process.argv[2]||'/tmp/xsus-v711-pilot'),temp=await mkdtemp(join(tmpdir(),'xs-v711-'));
const en=componentVisualCases[0],cases=[
 ...componentVisualCases.map((c,i)=>({...c,transport:componentTransport,style:['seal','geometric','organic'][i],prompt:c.base+'\n'+['Brand identity: seal','Identiteti i markës: gjeometrik','Identité de marque : organique'][i]+'\n'+c.styleLine+'\n'+c.data})),
 ...['editorial','ribbon','wordmark','none'].map(style=>({...en,name:'Museum '+style+' QA',style,transport:componentTransport,prompt:en.base+'\nBrand identity: '+style+'\n'+en.data})),
 ...visualCases.map(c=>({...c,transport:visualTransport,style:null}))
];
const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},rows=[];
async function save(p,data){await mkdir(dirname(p),{recursive:true});await writeFile(p,data)}
try{
 for(let i=0;i<cases.length;i++){
  const c=cases[i],key=String(i)+'-'+c.language;let meta;
  const runtime=await createPersistentRuntime({directory:join(temp,key),verifyIdentity:async token=>({id:token}),generate:async input=>{const out=await generateFromPrompt(input,c.transport);assert.equal(out.status,'draft',JSON.stringify(out.questions));meta=out.visualIntelligence.brandIdentity;return out}});
  const created=await runtime.generate('owner',{name:c.name,prompt:c.prompt,language:c.language}),id=created.job.id;
  if(c.style==='none')assert(!meta.applied);else {assert(meta.applied,c.name);if(c.style)assert.equal(meta.style,c.style)}
  const files=importArchive((await runtime.download('owner',id)).archive).files,proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,c.name);assert.equal(proof.backendVerification.status,'passed',c.name);
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  assert.equal(files['design.css'].includes(brandIdentityMarker),meta.applied);
  for(const [path,data] of Object.entries(files))await save(join(root,'raw',key,path),data);
  for(const path of paths){const p=await runtime.previewPublication('owner',id,{...opts,path});assert.equal(p.publicAccess,false);assert.equal(p.submissionsEnabled,false);await save(join(root,'preview',key,path),p.html)}
  assert.equal((await runtime.getPublication('owner',id)).published,false);
  rows.push({key,name:c.name,paths,language:c.language,style:meta.applied?meta.style:'none',signature:meta.signature,backend:proof.backendVerification.counts.passed});
 }
 await save(join(root,'report.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify({projects:rows.length,pages:rows.reduce((n,r)=>n+r.paths.length,0),styles:[...new Set(rows.map(r=>r.style))],backend:rows.reduce((n,r)=>n+r.backend,0)}));
}finally{await rm(temp,{recursive:true,force:true})}
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),results=[],seen=new Map(),rest=[];
try {
 for(const mode of ['raw','preview'])for(const row of rows)for(const path of row.paths){
 const context=await browser.newContext({viewport:{width:320,height:800},reducedMotion:'reduce'}),page=await context.newPage();
 try{
  await page.goto(pathToFileURL(join(root,mode,row.key,path)).href,{waitUntil:'domcontentloaded'});await page.evaluate(()=>document.fonts.ready);
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});
   const data=await page.evaluate(()=>{
    const h=document.querySelector('header>strong'),f=document.querySelector('footer p:last-of-type'),r=document.documentElement;
    const mark=getComputedStyle(h,'::before'),footer=f?getComputedStyle(f,'::before'):null,style=getComputedStyle(h),rect=h.getBoundingClientRect();
    return {name:h.textContent,overflow:r.scrollWidth-r.clientWidth,headerWidth:rect.width,background:mark.backgroundImage,color:mark.backgroundColor,radius:mark.borderRadius,content:mark.content,width:mark.width,height:mark.height,footerBackground:footer?.backgroundImage,footerRadius:footer?.borderRadius,decoration:style.textDecorationLine,font:style.fontFamily,accent:getComputedStyle(document.body).getPropertyValue('--accent').trim(),fg:getComputedStyle(document.body).getPropertyValue('--fg').trim()}
   });
   assert.equal(data.name,row.name,JSON.stringify({row,path,data}));assert(data.overflow<=2,JSON.stringify({row,path,width,data}));assert(data.headerWidth>0);
   let logoChecks=0,interactions=0;
   if(row.style==='none'||row.style==='wordmark'){
    assert.equal(data.content,'none');if(row.style==='wordmark')assert(data.decoration.includes('underline'));
   }else{
    assert.equal(data.content,'""');assert.notEqual(data.background,'none');assert(parseFloat(data.width)>=20&&parseFloat(data.height)>=20);
    assert.equal(data.footerBackground,data.background);assert.equal(data.footerRadius,data.radius);
    const signature=[data.background,data.color,data.radius].join('|');if(seen.has(row.key))assert.equal(seen.get(row.key),signature,JSON.stringify({row,path,width,data}));else seen.set(row.key,signature);
    if(mode==='preview'&&path==='index.html'&&width===1280){
     await save(join(root,'brand-'+row.key+'.png'),await page.locator('header').screenshot({animations:'disabled'}));
     const active=await page.evaluate(()=>{const h=document.querySelector('header'),strong=h.querySelector('strong'),img=document.createElement('img');img.className='xs-site-logo';img.alt='Owner logo';h.insertBefore(img,strong);const after=getComputedStyle(strong,'::before').content;img.remove();return [after,getComputedStyle(strong,'::before').content]});
     assert.deepEqual(active,['none','""']);logoChecks++;
    }
   }
   if(path!=='index.html'){
    const faq=page.locator('section[data-xs-component="faq"] details').first();if(await faq.count()){
     await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),'');await faq.locator('summary').click();interactions+=2;
    }
    const choice=page.locator('section[data-xs-component="choice"]');if(await choice.count()){
     const op=choice.locator('.xs-choice-option').nth(1);await op.locator('input').check();assert(await op.locator('.xs-choice-detail').isVisible());interactions++;
    }
   }
   results.push({mode,key:row.key,path,width,...data,logoChecks,interactions});
  }
 }finally{await context.close()}
 }
 for(const row of rows.filter(r=>Number(r.key.split('-')[0])>=7))rest.push(seen.get(row.key));
 assert.equal(new Set(rest).size,rest.length);
 console.log(JSON.stringify({views:results.length,uniqueRestaurantMarks:new Set(rest).size,logoPriorityChecks:results.reduce((n,r)=>n+r.logoChecks,0),interactions:results.reduce((n,r)=>n+r.interactions,0),verified:true}));
}finally{await save(join(root,'render-report.json'),JSON.stringify(results,null,2));await browser.close()}
