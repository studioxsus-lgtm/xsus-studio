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
      const cards=document.querySelector('main>section[data-section-kind=features] .items,main>section .xs-flex-cards'),card=cards?.querySelector('article');
      const links=[...document.querySelectorAll('header nav a[href]')].map(e=>e.getAttribute('href'));
      return {viewport:root.clientWidth,scrollWidth:Math.max(root.scrollWidth,body.scrollWidth),main:document.querySelectorAll('main').length,h1:document.querySelectorAll('main h1').length,links,cards:cards?{grid:styles(cards).gridTemplateColumns,columns:styles(cards).gridTemplateColumns.split(' ').length,count:cards.querySelectorAll('article').length,firstLayout:styles(card)?.display,firstBorder:styles(card)?.borderBottomWidth}:null,hero:hero?{grid:s.gridTemplateColumns,align:s.textAlign,headingFont:h?.fontFamily,weight:h?.fontWeight,heroRect:rect(hero),titleRect:rect(heading),artDisplay:a?.display,artRect:rect(art),navDirection:styles(document.querySelector('header'))?.flexDirection,artPosition:a?.position,artBackground:a?.backgroundImage,artRadius:a?.borderRadius}:null};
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
 const axes=report.projectsDetail.find(x=>x.output===row.project).analysis.appliedAxes,h=row.hero;
 assert(h,row.project);
 const weights={round:'700',sans:'800',serif:'500',mono:'650'};
 const fonts={round:/ui-rounded|system-ui/,sans:/system-ui/,serif:/Georgia/,mono:/monospace/};
 assert.match(h.headingFont,fonts[axes.type],row.project);assert.equal(h.weight,weights[axes.type],row.project);
 assert.equal(h.navDirection,axes.nav==='compact'?'row':'column',row.project);
 if(['split-right','rail','gallery-wall'].includes(axes.hero))assert(h.artRect.x>h.titleRect.x,row.project);
 if(axes.hero==='split-left')assert(h.artRect.x<h.titleRect.x,row.project);
 if(axes.hero==='poster')assert.equal(h.align,'center',row.project);
 if(axes.hero==='feature-strip')assert.equal(h.align,'left',row.project);
 if(axes.hero==='panorama')assert(h.artRect.y>h.titleRect.y,row.project);
}
for(const row of results.filter(r=>r.version==='v7'&&r.width===1280&&r.file==='menu.html')){
 const axis=report.projectsDetail.find(x=>x.output===row.project).analysis.appliedAxes.cards;
 assert(row.cards&&row.cards.count>=2,row.project);
 if(axis==='tiles')assert(row.cards.columns>=2,row.project+' cards '+axis);else assert.equal(row.cards.columns,axis==='lines'?1:2,row.project+' cards '+axis);
 if(axis==='lines')assert.equal(row.cards.firstLayout,'grid',row.project);
}
const v7=results.filter(r=>r.version==='v7'),v6=results.filter(r=>r.version==='v6');
await fs.writeFile(root+'/render-report.json',JSON.stringify({results,summary:{v7Passed:v7.filter(x=>x.pass).length,v7Total:v7.length,v6Passed:v6.filter(x=>x.pass).length,v6Total:v6.length}},null,2));
console.log(JSON.stringify({v7Passed:v7.filter(x=>x.pass).length,v7Total:v7.length,v6Passed:v6.filter(x=>x.pass).length,v6Total:v6.length,failures:results.filter(x=>!x.pass).map(({version,project,width,file,viewport,scrollWidth,errors})=>({version,project,width,file,viewport,scrollWidth,errors}))},null,2));

assert(v7.every(r=>r.pass),'One or more V7 rendered views did not pass');
