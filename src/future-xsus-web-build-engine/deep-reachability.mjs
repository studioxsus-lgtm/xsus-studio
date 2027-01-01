// V20.5: actual private-browser reachability BELOW the initial viewport.
// Do not click, submit, follow links, change focus, or expose identifiers.
// Only ordinary document-flow controls qualify; nested scroll areas, animating
// layout, sticky overlays, deliberately hidden disclosures and unsupported
// geometry are not treated as defects.
export function measureDeepReachability(){
 const doc=document,win=doc.defaultView,root=doc.documentElement,limit=48;
 const style=e=>win.getComputedStyle(e),rect=e=>e.getBoundingClientRect();
 const visible=e=>{const s=style(e),r=rect(e);return s.display!=='none'&&s.visibility==='visible'&&Number(s.opacity)>.01&&r.width>1&&r.height>1&&(!e.checkVisibility||e.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}))};
 const ordinary=e=>{
  for(let n=e;n&&n!==root;n=n.parentElement){
   if(n!==e&&n.tagName==='DETAILS'&&!n.open&&!n.querySelector(':scope > summary')?.contains(e))return false;
   if(n.matches('[hidden],[inert],[aria-hidden=true],[aria-disabled=true]'))return false;
   const s=style(n);
   if(!['none','matrix(1, 0, 0, 1, 0, 0)'].includes(s.transform)||['fixed','sticky'].includes(s.position)||n.getAnimations?.().some(a=>a.playState==='running'))return false;
   if(n!==doc.body&&n!==e&&['auto','scroll','hidden','clip'].includes(s.overflowY)&&n.scrollHeight>n.clientHeight+2)return false;
  }
  return true
 };
 const candidates=doc.querySelectorAll('main a[href],main button,main input:not([type=hidden]),main select,main textarea,main summary,footer a[href],footer button');
 const scopeLimited=candidates.length>400;
 const controls=Array.from(candidates).slice(0,400).filter(e=>!e.matches(':disabled,[aria-disabled=true]')&&visible(e)&&style(e).pointerEvents!=='none'&&ordinary(e));
 const top=win.scrollY,x=win.scrollX;
 // A label can be the real click surface of a tiny radio/checkbox.
 const regions=e=>[e,...(e.matches('input[type=checkbox],input[type=radio]')?[...e.labels??[]].filter(l=>visible(l)&&ordinary(l)):[])];
 const offscreen=controls.filter(e=>regions(e).every(l=>{const r=rect(l);return r.top>=win.innerHeight||r.bottom<=0}));
 let checked=0,blocked=0,uncertain=0,scanned=0;
 function sample(e){
  const rs=regions(e);let obstruction=false,reachable=false;
  for(const rgn of rs){
   if(style(rgn).pointerEvents==='none')continue;
   const r=rect(rgn),l=Math.max(0,r.left),t=Math.max(0,r.top),w=Math.min(root.clientWidth,r.right)-l,h=Math.min(win.innerHeight,r.bottom)-t;
   // A negative observation is reliable only for a substantially visible target.
   if(w<Math.min(16,r.width*.8)||h<Math.min(16,r.height*.8)||w*h<r.width*r.height*.8)continue;
   let misses=0,common=null;
   for(const [a,b] of [[.5,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){
    const hit=doc.elementFromPoint(l+w*a,t+h*b);
    if(!hit||hit===root||hit===doc.body||hit.contains(rgn)&&hit!==rgn)continue;
    if(rs.some(q=>q===hit||q.contains(hit))){reachable=true;break}
    // Definite independent overlay only. Sticky/fixed chrome can move or
    // be bypassed by normal scrolling, so keep its negative result uncertain.
    let blocker=hit;
    while(blocker&&blocker!==doc.body&&style(blocker).position!=='absolute')blocker=blocker.parentElement;
    if(!blocker||blocker===doc.body||blocker.contains(rgn)||!ordinary(blocker))continue;
    if(common===null)common=blocker;
    if(common===blocker)misses++;
   }
   if(reachable)break;
   if(misses===5&&common)obstruction=true;
  }
  return reachable?'reachable':obstruction?'blocked':'uncertain'
 }
 try{
  for(const e of offscreen.slice(0,limit)){
   scanned++;
   try{
    const r=rect(e);
    win.scrollTo({left:x,top:win.scrollY+r.top-(win.innerHeight-r.height)/2,behavior:'instant'});
    const a=rect(e),one=sample(e),b=rect(e),two=sample(e);
    if(Math.abs(a.top-b.top)>1||Math.abs(a.left-b.left)>1||Math.abs(a.width-b.width)>1||Math.abs(a.height-b.height)>1||one!==two||one==='uncertain'){uncertain++;continue}
    checked++;if(one==='blocked')blocked++;
   }catch{uncertain++}
  }
 }finally{try{win.scrollTo({left:x,top,behavior:'instant'})}catch{}}
 return {version:1,eligible:Math.min(offscreen.length,400),scanned,checked,blocked,uncertain,scopeLimited,limited:scopeLimited||offscreen.length>limit};
}
