import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.argv[2];if(!root)throw TypeError('Provide the isolated pilot directory');
const {chromium:pw}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const chromiumModule=process.env.CHROMIUM_MODULE?(await import(process.env.CHROMIUM_MODULE)).default:null;
const report=JSON.parse(await fs.readFile(root+'/report.json','utf8')),results=[];
const executablePath=process.env.CHROMIUM_EXECUTABLE||(chromiumModule?await chromiumModule.executablePath():undefined);
const browser=await pw.launch({...(executablePath?{executablePath}:{}),...(chromiumModule?{args:chromiumModule.args}:{}),headless:true});
try{
 for(const version of report.distinctV6Axes===null?['v7']:['v6','v7']){
  for(const entry of report.projectsDetail){
   const files=(await fs.readdir(join(root,version,entry.output))).filter(x=>x.endsWith('.html')).sort();
   for(const width of [390,1280]){
    const context=await browser.newContext({viewport:{width,height:width===390?844:920},deviceScaleFactor:1,reducedMotion:'reduce'});
    await context.route(/^https?:\/\//,r=>r.abort());
    const page=await context.newPage();let errors=[];
    page.on('pageerror',err=>errors.push(String(err.message)));
    for(const file of version==='v7'?files:['index.html']){
     errors=[];
     await page.goto(pathToFileURL(join(root,version,entry.output,file)).href,{waitUntil:'load'});
     const state=await page.evaluate(()=>{
      const body=document.body,root=document.documentElement,hero=document.querySelector('main>section[data-section-kind="hero"],main>.xs-brief-hero'),heading=hero?.querySelector('h2'),art=hero?.querySelector('.xs-hero-art,.xs-brief-art'),nav=document.querySelector('header nav');
      const styles=e=>e?getComputedStyle(e):null,rect=e=>e?{x:Math.round(e.getBoundingClientRect().x),y:Math.round(e.getBoundingClientRect().y),width:Math.round(e.getBoundingClientRect().width),height:Math.round(e.getBoundingClientRect().height)}:null;
      const h=styles(heading),s=styles(hero),a=styles(art),n=styles(nav);
      const links=[...document.querySelectorAll('header nav a[href]')].map(e=>e.getAttribute('href'));
      return {viewport:root.clientWidth,scrollWidth:Math.max(root.scrollWidth,body.scrollWidth),main:document.querySelectorAll('main').length,h1:document.querySelectorAll('main h1').length,links,hero:hero?{grid:s.gridTemplateColumns,align:s.textAlign,headingFont:h?.fontFamily,weight:h?.fontWeight,heroRect:rect(hero),titleRect:rect(heading),artDisplay:a?.display,artRect:rect(art),navDirection:n?.flexDirection}:null};
     });
     results.push({version,project:entry.output,width,file,...state,errors:[...errors],pass:state.scrollWidth<=state.viewport+1&&state.main===1&&state.h1===1&&errors.length===0});
     if(file==='index.html'){const folder=join(root,'screenshots',version,entry.output);await fs.mkdir(folder,{recursive:true});await page.screenshot({path:join(folder,width+'.png'),fullPage:false,animations:'disabled'});}
    }
    await context.close();
   }
  }
 }
}finally{await browser.close()}
// CSS rules must really affect computed browser layout and type, not merely
// produce distinct class names. Locale variants share the intended treatment.
const desktop=results.filter(r=>r.version==='v7'&&r.file==='index.html'&&r.width===1280);
for(const row of desktop){
 const position=report.projectsDetail.find(x=>x.output===row.project).positioning,h=row.hero;
 assert(h,row.project);
 if(position==='family-dining'){assert.match(h.headingFont,/ui-rounded|system-ui/);assert.equal(h.weight,'700');assert(h.artRect.x>h.titleRect.x)}
 if(position==='fine-dining'){assert.match(h.headingFont,/Georgia/);assert.equal(h.align,'center')}
 if(position==='quick-service'){assert.match(h.headingFont,/system-ui/);assert.equal(h.weight,'800');assert.equal(h.align,'left')}
 if(position==='neighborhood-bistro'){assert.match(h.headingFont,/Georgia/);assert(h.artRect.x>h.titleRect.x)}
}
const v7=results.filter(r=>r.version==='v7'),v6=results.filter(r=>r.version==='v6');
await fs.writeFile(root+'/render-report.json',JSON.stringify({results,summary:{v7Passed:v7.filter(x=>x.pass).length,v7Total:v7.length,v6Passed:v6.filter(x=>x.pass).length,v6Total:v6.length}},null,2));
console.log(JSON.stringify({v7Passed:v7.filter(x=>x.pass).length,v7Total:v7.length,v6Passed:v6.filter(x=>x.pass).length,v6Total:v6.length,failures:results.filter(x=>!x.pass).map(({version,project,width,file,viewport,scrollWidth,errors})=>({version,project,width,file,viewport,scrollWidth,errors}))},null,2));

assert(v7.every(r=>r.pass),'One or more V7 rendered views did not pass');
