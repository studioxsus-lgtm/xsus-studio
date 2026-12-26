// Real generated saved projects + Chromium, independent of production data.
import assert from 'node:assert/strict';
import {mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {prepareFunctionalComponentEdits} from '../functional-component-edits.mjs';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const root=resolve(process.argv[2]||'/tmp/xsus-v77-pilot'),temp=await mkdtemp(join(tmpdir(),'xs-v77-'));
const en=componentVisualCases[0];
const mixed={language:'en',name:'Functional tools QA',transport:componentTransport,prompt:`Create a museum website with two pages: Home, Visits. No online payments.
Component style: compact
Calculator: Estimate
Fields: hours=Hours; rate=Rate
Formula: hours * rate
Result: Total
Filter list: Exhibitions
Entry: Paintings | Art | Gallery collection
Entry: Coins | History | Historical collection
Filter list page: Visits
FAQ component: Visitor questions
Question: Where are tickets? | Ask on arrival.
Question: Are reservations required? | Contact us.
Component page: Visits
Data collection: Visit requests
Fields: Name = text; Quantity = integer 1-10; Email = email
Access: public requests
Rules: maximum 30
Business rules: Accept only if Quantity <= 5
Collection page: Visits`};
const cases=[...componentVisualCases.map(c=>({...c,transport:componentTransport})),...['editorial','compact','panel','soft'].map(style=>({...en,name:'Components '+style,prompt:en.base+'\nComponent style: '+style+'\n'+en.data,transport:componentTransport})),...['A family restaurant','A restaurant with a tasting menu for special occasions'].map((intro,i)=>({...en,name:'Automatic components '+i,prompt:intro+'. Create a website with two pages: Home, Visits. No online payments.\n'+en.data,transport:componentTransport})),...visualCases.filter((_,i)=>i%3===0).map(c=>({...c,transport:visualTransport})),mixed];
const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},rows=[];
async function save(p,data){await mkdir(dirname(p),{recursive:true});await writeFile(p,data)}
try{
 for(let i=0;i<cases.length;i++){
  const c=cases[i],key=String(i+1).padStart(2,'0')+'-'+c.language;let intelligence;
  const runtime=await createPersistentRuntime({directory:join(temp,key),verifyIdentity:async token=>({id:token}),generate:async input=>{const out=await generateFromPrompt(input,c.transport);intelligence=out.visualIntelligence;return out}});
  const created=await runtime.generate('owner',{name:c.name,prompt:c.prompt,language:c.language}),id=created.job.id;assert(intelligence.componentIntelligence.applied,c.name);
  const files=importArchive((await runtime.download('owner',id)).archive).files,proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,c.name);assert.equal(proof.backendVerification.status,'passed',c.name);
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  for(const [path,data] of Object.entries(files))await save(join(root,'raw',key,path),data);
  for(const path of paths){const p=await runtime.previewPublication('owner',id,{...opts,path});assert.equal(p.publicAccess,false);assert.equal(p.submissionsEnabled,false);await save(join(root,'preview',key,path),p.html)}
  assert.equal((await runtime.getPublication('owner',id)).published,false);
  const meta=intelligence.componentIntelligence;
  rows.push({key,name:c.name,paths,language:c.language,style:meta.style,components:meta.components,backend:proof.backendVerification.counts});
  if(i===0){const sorted=prepareFunctionalComponentEdits(files,'Enable sorting in table Tickets comparison','en').files;for(const [path,data] of Object.entries(sorted))await save(join(root,'sorted',path),data)}
 }
 await save(join(root,'report.json'),JSON.stringify(rows,null,2));
 console.log(JSON.stringify({projects:rows.length,pages:rows.reduce((n,r)=>n+r.paths.length,0),styles:[...new Set(rows.map(r=>r.style))],components:rows.reduce((n,r)=>n+r.components.length,0),backend:rows.reduce((n,r)=>n+r.backend.passed,0)}));
}finally{await rm(temp,{recursive:true,force:true})}
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),results=[];
try{
 for(const mode of ['raw','preview'])for(const row of rows)for(const path of row.paths)for(const width of [390,768,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  try{
   await page.goto(pathToFileURL(join(root,mode,row.key,path)).href);
   const geometry=await page.evaluate(async()=>{await document.fonts.ready;const components=[...document.querySelectorAll('section[data-xs-component]')].map(e=>{const kind=e.dataset.xsComponent,child=kind==='choice'?e.querySelector('.xs-choice-options'):kind==='wizard'?e.querySelector('.xs-wizard-options'):kind==='contact'?e.querySelector('form'):e,cs=getComputedStyle(child);return {id:e.getAttribute('aria-labelledby'),kind,grid:cs.display==='grid'?cs.gridTemplateColumns.split(' ').length:1,radius:getComputedStyle(e).borderRadius,width:e.getBoundingClientRect().width,hidden:e.hidden}});return {components,overflow:document.documentElement.scrollWidth>innerWidth+2,marker:document.body.classList.contains('xs-component-intelligent')}});
   const observed={mode,key:row.key,path,width,geometry,interactive:0};results.push(observed);
   assert(geometry.marker&&!geometry.overflow,JSON.stringify(observed));
   for(const comp of geometry.components){
    const plan=row.components.find(c=>c.id===comp.id&&c.path===path);assert(plan,JSON.stringify(observed));assert(comp.width>0&&!comp.hidden);
    if(['faq','choice','wizard','contact'].includes(comp.kind)){
     const threshold=comp.kind==='faq'?900:comp.kind==='contact'?850:768;
     assert.equal(comp.grid,width>=threshold?plan.columns:1,JSON.stringify({observed,plan,comp}));
    }
   }
   if(mode==='preview'&&width===1280&&row.key==='01-en'&&geometry.components.length)await page.screenshot({path:join(root,'styled-en.png'),fullPage:true});
   const faq=page.locator('section[data-xs-component="faq"]');if(await faq.count()){
    const details=faq.locator('details').first();await details.locator('summary').click();assert.equal(await details.getAttribute('open'),'');await details.locator('summary').click();assert.equal(await details.getAttribute('open'),null);observed.interactive+=2;
   }
   const choice=page.locator('section[data-xs-component="choice"]');if(await choice.count()){
    const option=choice.locator('.xs-choice-option').nth(1);await option.locator('input').check();assert(await option.locator('.xs-choice-detail').isVisible());assert(!(await choice.locator('.xs-choice-option').first().locator('.xs-choice-detail').isVisible()));observed.interactive+=2;
   }
   const wizard=page.locator('section[data-xs-component="wizard"]');if(await wizard.count()){
    const next=wizard.locator('[data-xs-wizard-nav="next"]');assert(await next.isDisabled());
    await wizard.locator('[data-xs-wizard-step="1"] input').nth(1).check();await next.click();assert(await wizard.locator('[data-xs-wizard-step="2"]').isVisible());
    await wizard.locator('[data-xs-wizard-step="2"] input').first().check();await next.click();assert(await wizard.locator('[data-xs-wizard-summary]').isVisible());assert.equal(await wizard.locator('[data-xs-wizard-results] li').count(),2);await wizard.locator('[data-xs-wizard-nav="reset"]').click();assert(await wizard.locator('[data-xs-wizard-step="1"]').isVisible());assert(await next.isDisabled());observed.interactive+=5;
   }
   const table=page.locator('section[data-xs-component="table"]');if(await table.count()){assert.equal(await table.locator('table tbody tr').count(),2);observed.interactive++}
   const calc=page.locator('[data-xs-calculator]');if(await calc.count()){
    await calc.locator('input[data-xs-number]').nth(0).fill('4');await calc.locator('input[data-xs-number]').nth(1).fill('12');assert.equal(await calc.locator('[data-xs-calculation]').innerText(),'48');observed.interactive++;
   }
   const filter=page.locator('section[data-xs-filter]');if(await filter.count()){
    const n=await filter.locator('.xs-filter-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length);assert.equal(n,1);
    await filter.locator('[data-xs-filter-query]').fill('Coins');assert.equal(await filter.locator('.xs-filter-card:visible').count(),1);await filter.locator('[data-xs-filter-query]').fill('');assert.equal(await filter.locator('.xs-filter-card:visible').count(),2);observed.interactive+=2;
   }
   const contacts=page.locator('section[data-xs-component="contact"] button[type="submit"]');if(await contacts.count()){assert(await contacts.first().isDisabled());observed.interactive++}
  }finally{await context.close()}
 }
 const page=await browser.newPage({viewport:{width:390,height:900}});await page.goto(pathToFileURL(join(root,'sorted','visits.html')).href);
 const sort=page.locator('section[data-xs-component="table"] button[data-xs-sort-column="1"]');await sort.click();assert.match(await page.locator('section[data-xs-component="table"] tbody tr').first().innerText(),/Child/);await sort.click();assert.match(await page.locator('section[data-xs-component="table"] tbody tr').first().innerText(),/Adult/);await page.close();
 console.log(JSON.stringify({views:results.length,renderedCanonicalComponents:results.reduce((n,r)=>n+r.geometry.components.length,0),interactiveChecks:results.reduce((n,r)=>n+r.interactive,0)+2,verified:true}));
}finally{await save(join(root,'render-report.json'),JSON.stringify(results,null,2));await browser.close()}
