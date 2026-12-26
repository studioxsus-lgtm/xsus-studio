import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {measureVisualQuality} from '../visual-quality.mjs';
import {contrastRatio} from '../brand.mjs';
const root=process.argv[2];if(!root)throw TypeError('Provide the isolated pilot directory');
const {chromium:pw}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const chromiumModule=process.env.CHROMIUM_MODULE?(await import(process.env.CHROMIUM_MODULE)).default:null;
const executablePath=process.env.CHROMIUM_EXECUTABLE||(chromiumModule?await chromiumModule.executablePath():undefined);
const browser=await pw.launch({...(executablePath?{executablePath}:{}),...(chromiumModule?{args:chromiumModule.args}:{}),headless:true});
const entries=JSON.parse(await fs.readFile(root+'/report.json','utf8')),results=[];
try{
 for(const mode of ['raw','preview'])for(const entry of entries.filter(e=>mode==='raw'||e.preview)){
  for(const width of [390,1280]){
   const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce'});await context.route(/^https?:\/\//,r=>r.abort());
   const page=await context.newPage();let errors=[];page.on('pageerror',err=>errors.push(String(err.message)));
   for(const path of entry.paths){
    errors=[];await page.goto(pathToFileURL(join(root,mode,entry.key,path)).href,{waitUntil:'load'});
    const state=await page.evaluate(()=>{
     const style=getComputedStyle(document.body),palette=Object.fromEntries(['bg','fg','accent','surface'].map(k=>[k,style.getPropertyValue('--'+k).trim().toUpperCase()]));
     return {palette,bodyBackground:style.backgroundColor,bodyText:style.color,viewport:document.documentElement.clientWidth,scrollWidth:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth),headings:document.querySelectorAll('main h1').length};
    });
    const quality=await page.evaluate(measureVisualQuality);
    const row={key:entry.key,mode,path,width,...state,quality,errors:[...errors]};
    results.push(row);
    if(path==='index.html'&&width===1280){const folder=join(root,'screenshots',mode);await fs.mkdir(folder,{recursive:true});await page.screenshot({path:join(folder,entry.key+'.png'),fullPage:false,animations:'disabled'});}
   }
   await context.close();
  }
 }
}finally{await browser.close()}
await fs.writeFile(root+'/render-report.json',JSON.stringify(results,null,2));
let checked=0,uncertain=0,issues=0;const failures=[];
for(const r of results){
 const expected=entries.find(x=>x.key===r.key).palette;
 try{assert.deepEqual(r.palette,expected);assert.equal(r.headings,1);assert(r.viewport+1>=r.scrollWidth);assert.deepEqual(r.errors,[]);for(const b of ['bg','surface'])for(const f of ['fg','accent'])assert(contrastRatio(r.palette[b],r.palette[f])>=4.5)}catch(e){failures.push({key:r.key,path:r.path,mode:r.mode,width:r.width,error:e.message})}
 checked+=r.quality.contrastChecked;uncertain+=r.quality.contrastUncertain;issues+=r.quality.contrastIssues;
 if(r.quality.contrastIssues)failures.push({key:r.key,path:r.path,mode:r.mode,width:r.width,issues:r.quality.contrastIssues});
}
console.log(JSON.stringify({views:results.length,raw:results.filter(x=>x.mode==='raw').length,preview:results.filter(x=>x.mode==='preview').length,contrastChecks:checked,contrastUncertain:uncertain,contrastIssues:issues,failures},null,2));
assert.equal(failures.length,0);
