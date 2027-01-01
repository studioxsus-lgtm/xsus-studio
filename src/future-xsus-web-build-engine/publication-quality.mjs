import {measureVisualQuality,measureNavigation} from './visual-quality.mjs';
import {measureDeepReachability} from './deep-reachability.mjs';
import {measureDesignQuality} from './design-quality-measurement.mjs';
import {measureAccessibility,measurePreviewPerformance} from './performance-accessibility-measurement.mjs';
// Applied to the newly prepared public HTML and its private preview. Keep
// brand and existing layouts, improve only small-screen control hit areas.
export const publicationQualityCss=String.raw`
/* XSUS publication usability */
body>header nav a,body>footer nav a,.xs-flex-section-nav a{min-width:24px;min-height:24px;display:inline-flex;align-items:center;box-sizing:border-box}
@media(max-width:768px){
 body>header nav a,body>footer nav a,.xs-flex-section-nav a{min-width:44px!important;min-height:44px!important;display:inline-flex;align-items:center;max-width:100%;overflow-wrap:anywhere}
 body>header summary,main summary,main button,main input:not([type=hidden]),main select,main textarea{min-height:44px;box-sizing:border-box;max-width:100%}
 main :is(.xs-hero-link,.xs-brief-button,.xs-brief-image-button){min-height:44px;max-width:100%;overflow-wrap:anywhere}
}
`;
// Trusted private-only instrumentation. It never submits forms, follows
// links, executes user code or sends text, content, form values or identifiers.
function qualityProbe(visualMeasure,navMeasure,designMeasure,accessMeasure,performanceMeasure,reachabilityMeasure){
 let errors=0,last='',scheduled=false,nav=null,accessibility=null,performanceEvidence=null,fontReadyAt=null,reachability=null;
 const visible=element=>{const style=getComputedStyle(element),box=element.getBoundingClientRect();return style.display!=='none'&&style.visibility!=='hidden'&&box.width>0&&box.height>0};
 function report(){
  scheduled=false;if(!document.body)return;
  const root=document.documentElement,width=root.clientWidth,scrollWidth=Math.max(width,root.scrollWidth,document.body.scrollWidth);
  const images=[...document.querySelectorAll('img')].filter(visible);
  const fields=[...document.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(visible);
  const labels=field=>!!(field.labels&&[...field.labels].some(l=>l.textContent.trim())||field.getAttribute('aria-label')?.trim()||field.getAttribute('aria-labelledby')?.trim().split(/\s+/).every(id=>document.getElementById(id)?.textContent.trim()));
  const controls=[...document.querySelectorAll('button:not([disabled]),input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,header nav a[href],footer nav a[href],a.xs-hero-link,a.xs-brief-button')].filter(visible);
  const visual=visualMeasure();if(!nav&&document.readyState==='complete')nav=navMeasure();const small=visual.smallControls;delete visual.smallControls;
  let design; if(nav){try{design=designMeasure()}catch{}} // Optional design evidence never changes existing functional verification.
  const ready=document.readyState==='complete'&&document.fonts?.status!=='loading';
  // The script is injected early in head. Do not mark fonts ready before
  // the stylesheet has been parsed and the complete document has settled.
  if(ready&&document.fonts&&fontReadyAt===null)fontReadyAt=performance.now();
  if(ready&&(!performanceEvidence||performanceEvidence.loadMs===null||performanceEvidence.firstContentfulPaintMs===null||fontReadyAt!==null&&performanceEvidence.fontReadyMs!==Math.round(fontReadyAt))){try{performanceEvidence=performanceMeasure(fontReadyAt)}catch{}}
  if(ready&&!accessibility){try{accessibility=accessMeasure()}catch{}}
  if(ready&&!images.some(i=>!i.complete)&&!reachability){try{reachability=reachabilityMeasure()}catch{}}
  const data={type:'xsus-layout-v1',qualityVersion:1,ready,width,scrollWidth,errors,
   images:images.length,brokenImages:images.filter(i=>i.complete&&i.naturalWidth===0).length,pendingImages:images.filter(i=>!i.complete).length,
   fields:fields.length,unlabelledFields:fields.filter(e=>!labels(e)).length,controls:controls.length,smallControls:small,
   mainCount:document.querySelectorAll('main').length,headingCount:document.querySelectorAll('h1').length,...(nav?{visual:{...visual,...nav}}:{}),...(design?{design}:{}),...(accessibility?{accessibility}:{}),...(performanceEvidence?{performance:performanceEvidence}:{}),...(reachability?{reachability}:{})};
  const key=JSON.stringify(data);if(key!==last){last=key;parent.postMessage(data,'*')}
 }
 function queue(){if(!scheduled){scheduled=true;requestAnimationFrame(report)}}
 addEventListener('error',event=>{if(event instanceof ErrorEvent)errors=Math.min(1000,errors+1);queue()},true);
 addEventListener('unhandledrejection',()=>{errors=Math.min(1000,errors+1);queue()});
 addEventListener('load',()=>{queue();if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(queue);observer.observe(document.documentElement);observer.observe(document.body)}}, {once:true});
 addEventListener('resize',()=>{nav=null;reachability=null;queue()});addEventListener('animationend',()=>{reachability=null;queue()},true);
 if(document.fonts){document.fonts.addEventListener?.('loadingdone',()=>{if(document.readyState!=='loading')fontReadyAt=performance.now();queue()});document.fonts.addEventListener?.('loadingerror',()=>{errors=Math.min(1000,errors+1);queue()});Promise.resolve(document.fonts.ready).then(queue,queue)}
 if(document.readyState==='complete')queue();
}
export const privateLayoutScript='('+qualityProbe.toString()+')('+measureVisualQuality.toString()+','+measureNavigation.toString()+','+measureDesignQuality.toString()+','+measureAccessibility.toString()+','+measurePreviewPerformance.toString()+','+measureDeepReachability.toString()+');';
