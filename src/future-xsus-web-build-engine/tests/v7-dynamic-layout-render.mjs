import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.argv[2];if(!root)throw TypeError('Provide the isolated pilot directory');
const {chromium:pw}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const chromiumModule=process.env.CHROMIUM_MODULE?(await import(process.env.CHROMIUM_MODULE)).default:null;
const executablePath=process.env.CHROMIUM_EXECUTABLE||(chromiumModule?await chromiumModule.executablePath():undefined);
const browser=await pw.launch({...(executablePath?{executablePath}:{}),...(chromiumModule?{args:chromiumModule.args}:{}),headless:true});
const entries=JSON.parse(await fs.readFile(root+'/report.json','utf8')),results=[];
try{
 for(const mode of ['base','raw','preview']){
  for(const entry of entries){
   for(const width of mode==='base'?[1280]:[390,820,1280]){
    const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce'});await context.route(/^https?:\/\//,r=>r.abort());
    const page=await context.newPage();let errors=[];page.on('pageerror',err=>errors.push(String(err.message)));
    for(const path of entry.paths){
     errors=[];await page.goto(pathToFileURL(join(root,mode,entry.language,path)).href,{waitUntil:'load'});
     const state=await page.evaluate(()=>{
      const main=document.querySelector('main'),root=document.documentElement;
      const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
      const sections=[...main.querySelectorAll(':scope>section')].map(e=>({id:e.id||e.getAttribute('aria-labelledby'),className:e.className,text:e.querySelector('h2')?.textContent??'',rect:rect(e),gridColumn:getComputedStyle(e).gridColumn,feature:e.hasAttribute('data-xs-feature')||e.hasAttribute('data-xs-collection')||!!e.querySelector('form,input,button,table')}));
      return {viewport:root.clientWidth,scrollWidth:Math.max(root.scrollWidth,document.body.scrollWidth),main:rect(main),display:getComputedStyle(main).display,headings:document.querySelectorAll('main h1').length,sections,links:[...main.querySelectorAll('a[href]')].map(e=>e.getAttribute('href'))};
     });
     const key=mode+'/'+entry.language+'/'+path+'/'+width,groups=entry.groupMap[path];
     const row={key,mode,language:entry.language,path,width,groups,...state,errors:[...errors]};
     results.push(row);
     if(path==='index.html'){const folder=join(root,'screenshots',mode,entry.language);await fs.mkdir(folder,{recursive:true});await page.screenshot({path:join(folder,width+'.png'),fullPage:true,animations:'disabled'});}
    }
    await context.close();
   }
  }
 }
 const safe=await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'});await safe.route(/^https?:\/\//,r=>r.abort());const page=await safe.newPage();
 for(const kind of ['manual','orphan']){
  await page.goto(pathToFileURL(join(root,'raw','en','qa-'+kind+'.html')).href,{waitUntil:'load'});
  const info=await page.evaluate(()=>({display:getComputedStyle(document.querySelector('main')).display,rows:[...document.querySelectorAll('main>section')].map(e=>({className:e.className,y:e.getBoundingClientRect().y,h:e.getBoundingClientRect().height,grid:getComputedStyle(e).gridColumn}))}));
  if(kind==='manual')assert.equal(info.display,'block','manual override must turn off adaptive grouping');
  else {assert.equal(info.display,'grid');const trio=info.rows.filter(e=>/xs-flow-trio-/.test(e.className));assert.equal(trio.length,2);assert(trio.every(e=>e.grid==='1 / -1'),'orphan parts must stay full width');}
 }
 await safe.close();
}finally{await browser.close()}
// Save actual observations before asserting, so defects remain diagnosable.
await fs.writeFile(root+'/render-report.json',JSON.stringify(results,null,2));
let groupChecks=0,featureChecks=0;
for(const row of results){
 assert.equal(row.headings,1,row.key);assert(row.scrollWidth<=row.viewport+1,row.key+' overflow');assert.deepEqual(row.errors,[],row.key);
 for(const group of row.groups){
  const sections=group.sections.map(i=>row.sections[i]);assert(sections.every(Boolean),row.key);
  if(row.mode!=='base'&&row.width===1280){
   assert.equal(row.display,'grid',row.key);
   const y=sections[0].rect.y;assert(sections.every(s=>Math.abs(s.rect.y-y)<3),row.key+' row alignment '+group.kind);
   for(let i=1;i<sections.length;i++)assert(sections[i].rect.x>=sections[i-1].rect.x+sections[i-1].rect.w-2,row.key+' row overlap');
   for(let i=0;i<sections.length;i++){assert(sections[i].gridColumn.includes('span '+group.columns[i]),row.key+' computed span '+sections[i].className+' '+sections[i].gridColumn)}
   const available=sections.reduce((n,s)=>n+s.rect.w,0);
   for(let i=0;i<sections.length;i++)assert(Math.abs(sections[i].rect.w/available-group.columns[i]/12)<.075,row.key+' width ratio '+group.kind);
   for(const f of row.sections.filter(s=>s.feature)){assert(f.rect.w>=available*.85,row.key+' functional section width '+f.className);featureChecks++}
  }else{
   for(let i=1;i<sections.length;i++)assert(sections[i].rect.y>=sections[i-1].rect.y+sections[i-1].rect.h-2,row.key+' stacked layout');
  }
  groupChecks++;
 }
}
console.log(JSON.stringify({views:results.length,baseline:results.filter(x=>x.mode==='base').length,currentRaw:results.filter(x=>x.mode==='raw').length,currentPrivatePreview:results.filter(x=>x.mode==='preview').length,groupChecks,featureChecks,editFallbackChecks:2,errors:0},null,2));
