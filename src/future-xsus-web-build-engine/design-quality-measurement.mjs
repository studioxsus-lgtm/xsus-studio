// V7.15: deterministic, text-free measurements of the actual private rendered
// page. Deliberate hero layering, images, animations and full-bleed sections
// are not penalized merely for existing. Inspect content layout, not taste.
export function measureDesignQuality(){
 const doc=document,win=doc.defaultView,main=doc.querySelector('main'),limit=1000;
 const style=e=>win.getComputedStyle(e),rect=e=>e.getBoundingClientRect();
 function visible(e){
  const s=style(e),r=rect(e);
  return s.display!=='none'&&s.visibility==='visible'&&Number(s.opacity)>.01&&r.width>1&&r.height>1&&(!e.checkVisibility||e.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}));
 }
 const directText=e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
 const body=main?[...main.querySelectorAll('p,li,td,dd,label,summary,small,output')].filter(e=>visible(e)&&directText(e)):[];
 let readingChecked=0,smallText=0,lineHeightChecked=0,tightLineHeight=0,measureChecked=0,wideLines=0;
 const sizes=[];let truncated=body.length>limit;
 for(const el of body.slice(0,limit)){
  const s=style(el),size=parseFloat(s.fontSize),lh=parseFloat(s.lineHeight);
  if(!Number.isFinite(size)||size<=0)continue;
  readingChecked++;sizes.push(size);if(size<14)smallText++;
  // Only numeric line-height is measurable; browser "normal" is unmeasured.
  if(Number.isFinite(lh)){lineHeightChecked++;if(lh/size<1.25)tightLineHeight++}
  // Long prose: actual range rects grouped by line, not container guessed width.
  // Never transmit text, geometry or selectors.
  if(['P','LI','DD'].includes(el.tagName)&&el.textContent.trim().length>=80){
   const range=doc.createRange();range.selectNodeContents(el);const lines=new Map();
   const rects=range.getClientRects();if(rects.length>200)truncated=true;for(const r of Array.from(rects).slice(0,200)){if(r.width<=0||r.height<=0)continue;const key=Math.round(r.top/3);const old=lines.get(key);lines.set(key,old?[Math.min(old[0],r.left),Math.max(old[1],r.right)]:[r.left,r.right])}
   if(lines.size){measureChecked++;if(Math.max(...[...lines.values()].map(v=>v[1]-v[0]))/size>55)wideLines++}
  }
 }
 const head=main?[...main.querySelectorAll('h1,h2,h3')].find(e=>visible(e)&&e.textContent.trim()):null;
 const headingChecked=head?1:0;let weakHeading=0;
 if(head){sizes.sort((a,b)=>a-b);const median=sizes.length?sizes[Math.floor(sizes.length/2)]:16;const size=parseFloat(style(head).fontSize);weakHeading=Number(!Number.isFinite(size)||size<20||size<median*1.25)}
 // Compare sibling content panels, not nested decorative layers or overlays.
 // An intentional full-bleed seam (zero gap) is not a failure.
 const groups=main?[[...main.querySelectorAll(':scope > section')],...[...main.querySelectorAll('.items,.xs-flex-cards')].map(e=>[...e.children].filter(x=>x.matches('article')))]:[];
 let layoutPairs=0,overlapPairs=0;
 pairs:for(const group of groups){
  const boxes=group.filter(visible).map(rect);
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
   if(layoutPairs>=limit){truncated=true;break pairs}
   const a=boxes[i],b=boxes[j];layoutPairs++;
   const w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
   if(w>6&&h>6&&w*h>Math.min(a.width*a.height,b.width*b.height)*.1)overlapPairs++;
  }
  if(layoutPairs>=limit)break;
 }
 return {version:1,readingChecked,smallText,lineHeightChecked,tightLineHeight,measureChecked,wideLines,headingChecked,weakHeading,layoutPairs,overlapPairs,truncated};
}
