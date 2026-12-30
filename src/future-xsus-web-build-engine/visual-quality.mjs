// Fixed private-browser diagnostics. Inspect actual rendered elements without
// uploading text, identifiers, screenshots, field values or visitor records.
// Contrast handles bounded sRGB and known solid alpha layers; images and gradients remain uncertain.
export function measureVisualQuality(){
 const doc=document,win=doc.defaultView,root=doc.documentElement;
 const visible=e=>{const s=win.getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility==='visible'&&r.width>0&&r.height>0&&(!e.checkVisibility||e.checkVisibility({checkVisibilityCSS:true}))};
 const rect=e=>e.getBoundingClientRect();
 const color=v=>{
  const rgb=/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?\s*\)$/.exec(v),srgb=/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)$/.exec(v);
  const m=rgb??srgb;if(!m)return null;const scale=rgb?1:255,c=[+m[1]*scale,+m[2]*scale,+m[3]*scale,m[4]===undefined?1:+m[4]];
  return c.every((x,i)=>Number.isFinite(x)&&x>=0&&x<=(i===3?1:255))?c:null
 };
 const blend=(front,back)=>{const a=front[3]+back[3]*(1-front[3]);return a?[...front.slice(0,3).map((v,i)=>(v*front[3]+back[i]*back[3]*(1-front[3]))/a),a]:[0,0,0,0]};
 const lum=a=>a.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
 function background(e){
  for(let n=e;n;n=n.parentElement){const s=win.getComputedStyle(n);if(Number(s.opacity)!==1||s.filter!=='none'||s.mixBlendMode!=='normal'||s.backdropFilter&&s.backdropFilter!=='none')return null}
  let front=[0,0,0,0];for(let n=e;n;n=n.parentElement){const s=win.getComputedStyle(n);if(s.backgroundImage!=='none')return null;const c=color(s.backgroundColor);if(!c)return null;front=blend(front,c);if(front[3]>=1-1e-10)return [front[0],front[1],front[2],1]}
  return null;
 }
 // The compiler's accessible, screen-reader-only heading is intentionally clipped.
 const screenReaderOnly=e=>{const s=win.getComputedStyle(e),r=rect(e);return ['absolute','fixed'].includes(s.position)&&r.width<=1&&r.height<=1&&s.overflowX==='hidden'&&s.overflowY==='hidden'&&s.clipPath==='inset(50%)'&&s.whiteSpace==='nowrap'};
 const list=[...doc.querySelectorAll('h1,h2,h3,h4,h5,h6,p,span,li,dt,dd,summary,button,a,label,small,strong,em,td,th,caption,output')].filter(e=>visible(e)&&!screenReaderOnly(e)&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
 let contrastChecked=0,contrastIssues=0,contrastUncertain=0,clippedText=0,disabledTextExcluded=0;
 const limit=2000;let truncatedRanges=false;
 for(const el of list.slice(0,limit)){
  const s=win.getComputedStyle(el),fg=color(s.color),bg=background(el);
  if(el.matches?.(':disabled')||el.closest?.('button:disabled,fieldset:disabled'))disabledTextExcluded++;
  else if(!fg||!bg||Number(s.opacity)!==1){contrastUncertain++}
  else {const x=lum(blend(fg,bg)),y=lum(bg),large=parseFloat(s.fontSize)>=24||parseFloat(s.fontSize)>=18.66&&parseInt(s.fontWeight)>=700;contrastChecked++;if((Math.max(x,y)+.05)/(Math.min(x,y)+.05)<(large?3:4.5)-.02)contrastIssues++}
  const ownClip=(['hidden','clip'].includes(s.overflowX)&&el.clientWidth>0&&el.scrollWidth>el.clientWidth+2)||(['hidden','clip'].includes(s.overflowY)&&el.clientHeight>0&&el.scrollHeight>el.clientHeight+2);
  // V13.8: a static adaptive card can hide a perfectly healthy paragraph.
  // Measure actual glyph-line rectangles against its clipping boundary, not
  // the paragraph's own scrollHeight. No text or DOM identity leaves the frame.
  let cardClip=false;
  const card=el.parentElement;
  if(!ownClip&&doc.createRange&&['H3','P'].includes(el.tagName)&&card?.matches?.('main>section.xs-v134-canvas:not([class*="xs-ve-"]):not([class*="xs-assistant-scoped"])>.xs-v134-grid:not([class*="xs-ve-"])>article.item:not([hidden]):not([class*="xs-ve-"]):not([class*="xs-assistant-scoped"])')&&card.children.length===2&&card.children[0].tagName==='H3'&&card.children[1].tagName==='P'&&!card.querySelector('h3 *,p *')&&!card.closest('[hidden],[aria-hidden=true]')){
   const cs=win.getComputedStyle(card),box=rect(card);
   // Deliberate transforms, scroll containers and decorative media are not
   // safe to infer. Only normal, measurable static text cards qualify.
   if(cs.transform==='none'&&['hidden','clip'].includes(cs.overflowY)&&card.clientHeight>0&&card.scrollHeight>card.clientHeight+2&&Number(cs.opacity)>.01){
    const range=doc.createRange();range.selectNodeContents(el);
    const top=box.top+card.clientTop,bottom=top+card.clientHeight;
    const lines=range.getClientRects();
    if(lines.length>200)truncatedRanges=true;
    cardClip=Array.from(lines).slice(0,200).some(r=>r.width>0&&r.height>0&&(r.top<top-2||r.bottom>bottom+2));
   }
  }
  if(ownClip||cardClip)clippedText++;
 }
 const controls=[...doc.querySelectorAll('button:not([disabled]),input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,header nav a[href],footer nav a[href],a.xs-hero-link,a.xs-brief-button')].filter(visible);
 function hit(e,min){
  if(e.matches('input[type=radio],input[type=checkbox]')&&[...e.labels??[]].some(l=>visible(l)&&rect(l).width>=min&&rect(l).height>=min))return true;
  const r=rect(e);return r.width>=min&&r.height>=min;
 }
 // Hit-test actual rendered controls without clicking, submitting or scrolling.
 // An inherited pointer-events:none is a definite failure even below the
 // fold. Occlusion is confirmed only when all sampled interior points in
 // the current viewport are occupied by another meaningful element.
 // Closed native disclosures can retain stale layout boxes in Chromium.
 // Count only the first summary (and its descendants), never hidden content.
 const insideClosedDisclosure=e=>{
  for(let n=e.parentElement;n;n=n.parentElement){
   if(n.tagName!=='DETAILS'||n.open)continue;
   const summary=n.querySelector?.(':scope > summary');
   if(!summary||!(summary===e||summary.contains(e)))return true;
  }
  return false
 };
 const candidates=[...doc.querySelectorAll('main a[href],header a[href],footer a[href],button,input:not([type=hidden]),select,textarea,summary')].filter(e=>visible(e)&&!e.matches(':disabled,[aria-disabled=true]')&&!e.closest?.('[inert],[aria-disabled=true]')&&!screenReaderOnly(e)&&!insideClosedDisclosure(e)&&Number(win.getComputedStyle(e).opacity)>.01);
 const hitLimit=400;
 let hitChecked=0,hitBlocked=0,hitUncertain=0,repairableHits=0;
 const knownViewer=e=>e.matches('button.xs-v12-view-image')&&!!e.closest?.('body.xs-v12-immersive figure.xs-ai-stock figcaption');
 for(const e of candidates.slice(0,hitLimit)){
  const s=win.getComputedStyle(e),labels=/^(?:INPUT|SELECT|TEXTAREA)$/.test(e.tagName)?[...e.labels??[]].filter(visible):[],regions=[e,...labels];
  if(s.pointerEvents==='none'&&!labels.some(l=>win.getComputedStyle(l).pointerEvents!=='none')){
   hitChecked++;hitBlocked++;if(knownViewer(e))repairableHits++;continue
  }
  let hit=false,blocked=false;
  // Only the engine's own image-view control gets an off-screen probe.
  // Temporary scroll is constrained to private preview and restored exactly.
  const oldX=win.scrollX,oldY=win.scrollY,r0=rect(e),canScroll=knownViewer(e)&&typeof doc.elementFromPoint==='function'&&(r0.top<0||r0.bottom>win.innerHeight);
  if(canScroll)try{win.scrollTo({left:oldX,top:oldY+r0.top-win.innerHeight/2+r0.height/2,behavior:'instant'})}catch{}
  try{for(const region of regions){
   if(win.getComputedStyle(region).pointerEvents==='none')continue;
   const r=rect(region),left=Math.max(0,r.left),right=Math.min(root.clientWidth,r.right),top=Math.max(0,r.top),bottom=Math.min(win.innerHeight,r.bottom),w=right-left,h=bottom-top;
   if(w<Math.min(16,r.width*.8)||h<Math.min(16,r.height*.8)||w*h<r.width*r.height*.6)continue;
   let misses=0,observed=0;
   for(const [x,y] of [[.5,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){
    const t=typeof doc.elementFromPoint==='function'?doc.elementFromPoint(left+w*x,top+h*y):null;if(!t||t===root||t===doc.body)continue;
    // An ancestor hit can reflect clipping, scroll geometry or a closed
    // native disclosure rather than a separate obstructing control.
    if(t!==region&&t.contains?.(region))continue;
    const sticky=t.closest('header');if(sticky&&!sticky.contains(e)&&['fixed','sticky'].includes(win.getComputedStyle(sticky).position))continue;
    observed++;if(regions.some(a=>a===t||a.contains(t))){hit=true;break}misses++;
   }
   if(hit)break;
   if(observed===5&&misses===5)blocked=true;
  }}finally{if(canScroll)try{win.scrollTo({left:oldX,top:oldY,behavior:'instant'})}catch{}}
  if(hit){hitChecked++;continue}
  // Offscreen scrolling can be clamped or affected by active layout and
  // scroll-linked effects. A positive hit proves reachability; a negative
  // probe after synthetic scrolling is not sufficient to block publication.
  if(blocked&&!canScroll){hitChecked++;hitBlocked++}else hitUncertain++;
 }
 const hitScanLimited=candidates.length>hitLimit;
 const threshold=root.clientWidth<=768?44:24;
 return {version:1,contrastChecked,contrastIssues,contrastUncertain,disabledTextExcluded,clippedText,targetsChecked:controls.length,smallTargets:controls.filter(e=>!hit(e,threshold)).length,smallControls:controls.filter(e=>!hit(e,24)).length,hitChecked,hitBlocked,hitUncertain,repairableHits,hitScanLimited,truncated:list.length>limit||truncatedRanges};
}
// Only native disclosures in the reviewed header are tested. Clicks never
// follow links. Restore the original open state after the real toggle test.
export function measureNavigation(){
 const doc=document;
 const visible=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility==='visible'&&r.width>0&&r.height>0&&(!e.checkVisibility||e.checkVisibility({checkVisibilityCSS:true}))};
 let navigationChecks=0,navigationFailures=0;
 const navigation=[...new Set([...(doc.documentElement.clientWidth<=640?doc.querySelectorAll('header details:has(nav)'):[]),...doc.querySelectorAll('main details.xs-v12-guided-contents')])];
 {
  for(const d of navigation){
   navigationChecks++;const s=d.querySelector(':scope > summary'),guided=d.classList?.contains('xs-v12-guided-contents')===true,nav=guided?d.querySelector('ul'):d.querySelector('nav'),initial=d.open;
   try{if(!s||!visible(s))throw Error();if(d.open)s.click();const closed=!d.open;s.click();const links=[...nav.querySelectorAll('a[href]')],opened=d.open&&links.some(visible)&&(!guided||links.length>=2&&links.every(a=>{const href=a.getAttribute('href');return href?.startsWith('#')&&!!doc.getElementById(href.slice(1))}));if(!closed||!opened)navigationFailures++}catch{navigationFailures++}finally{d.open=initial}
  }
 }
 return {navigationChecks,navigationFailures};
}
