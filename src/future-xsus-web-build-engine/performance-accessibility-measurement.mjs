// Fixed private-only probes. Report counts and bounded timings, never text,
// selectors, resource URLs, form values, screenshots, or network heuristics.
export function measureAccessibility(){
 const doc=document,win=doc.defaultView,limit=60,root=doc.documentElement;
 const style=e=>win.getComputedStyle(e),visible=e=>{const s=style(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility==='visible'&&r.width>0&&r.height>0&&(!e.checkVisibility||e.checkVisibility({checkVisibilityCSS:true}))};
 const name=e=>!!(e.getAttribute('aria-label')?.trim()||e.getAttribute('aria-labelledby')?.trim().split(/\s+/).every(id=>doc.getElementById(id)?.textContent.trim())||[...e.labels??[]].some(l=>l.textContent.trim())||e.matches('input[type=button],input[type=submit],input[type=reset]')&&e.value.trim()||e.textContent?.trim()||[...e.querySelectorAll('img[alt]')].some(i=>i.alt.trim()));
 const controls=[...doc.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary')].filter(e=>!e.matches(':disabled')&&visible(e));
 const disabledControls=[...doc.querySelectorAll('button:disabled,input:disabled,select:disabled,textarea:disabled')].filter(visible).length;
 const focusable=controls.filter(e=>e.tabIndex>=0),previous=doc.activeElement,focusAvailable=doc.hasFocus?.()===true;
 let focusChecked=0,focusFailures=0,indicatorChecked=0,indicatorMissing=0,indicatorUncertain=0;
 // Inactive opaque preview frames may be denied focus by the browser.
 // A lack of frame activation is unavailable evidence, not a site defect.
 try{for(const e of (focusAvailable?focusable.slice(0,limit):[])){
  focusChecked++;try{e.focus({preventScroll:true});if(doc.activeElement!==e){focusFailures++;continue}const s=style(e);
   if(!e.matches(':focus-visible')){indicatorUncertain++;continue}indicatorChecked++;
   if((s.outlineStyle==='none'||parseFloat(s.outlineWidth)<1)&&s.boxShadow==='none')indicatorMissing++;
  }catch{focusFailures++}
 }}finally{try{if(!focusAvailable){}else if(previous&&previous!==doc.body&&previous!==root)previous.focus({preventScroll:true});else doc.activeElement?.blur()}catch{}}
 const idSet=new Set();let duplicates=0;for(const e of doc.querySelectorAll('[id]')){if(!e.id)continue;if(idSet.has(e.id))duplicates++;idSet.add(e.id)}
 const skip=doc.querySelector('body > a.xsus-skip-link[href]'),target=skip?.getAttribute('href')?.startsWith('#')?doc.getElementById(skip.getAttribute('href').slice(1)):null;
 // Heading levels: hidden via aria-hidden/hidden are excluded; intentionally
 // clipped screen-reader headings remain in the semantic sequence.
 let lastHeading=0,headingJumps=0;for(const e of doc.querySelectorAll('main h1,main h2,main h3,main h4,main h5,main h6')){if(e.closest('[hidden],[aria-hidden=true]')||style(e).display==='none'||style(e).visibility==='hidden')continue;const level=Number(e.tagName.slice(1));if(lastHeading&&level>lastHeading+1)headingJumps++;lastHeading=level}
 const reducedMotion=win.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 let activeMotion=null;try{if(reducedMotion&&typeof doc.getAnimations==='function')activeMotion=doc.getAnimations().filter(a=>a.playState==='running'&&Number(a.effect?.getComputedTiming()?.duration)>100).length}catch{}
 return {version:1,controls:controls.length,unnamedControls:controls.filter(e=>!name(e)).length,disabledControls,focusable:focusable.length,focusAvailable,focusChecked,focusFailures,indicatorChecked,indicatorMissing,indicatorUncertain,focusLimited:focusable.length>limit,skipLink:!!skip,skipTarget:!!target&&target.tagName==='MAIN'&&target.tabIndex===-1,duplicateIds:duplicates,headingJumps,imagesWithoutAlt:doc.querySelectorAll('img:not([alt])').length,reducedMotion,activeMotion};
}
export function measurePreviewPerformance(fontReadyAt){
 const p=performance,nav=p.getEntriesByType?.('navigation')?.[0],paints=p.getEntriesByType?.('paint')??[];
 // Navigation/paint entries are browser dependent inside an opaque srcdoc.
 // Null is unavailable, not zero network time or a passing Web Vital.
 const time=x=>typeof x==='number'&&Number.isFinite(x)&&x>0&&x<=120000?Math.round(x):null;
 const imgs=[...document.querySelectorAll('img')];let pixels=0;for(const i of imgs){if(i.complete&&i.naturalWidth&&i.naturalHeight)pixels=Math.min(1000000000,pixels+i.naturalWidth*i.naturalHeight)}
 return {version:1,mode:'private-srcdoc',domReadyMs:time(nav?.domContentLoadedEventEnd),loadMs:time(nav?.loadEventEnd),fontReadyMs:time(fontReadyAt),firstContentfulPaintMs:time(paints.find(x=>x.name==='first-contentful-paint')?.startTime),elements:document.getElementsByTagName('*').length,imagePixels:pixels,images:imgs.length};
}
