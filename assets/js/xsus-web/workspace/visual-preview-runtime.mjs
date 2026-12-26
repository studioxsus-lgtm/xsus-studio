// Fixed, nonce-authorized visual preview interaction. This script never
// executes project scripts, saves source, or accepts an arbitrary HTML edit.
function visualRuntime(channel,labels,initialScroll){
 const send=(type,extra={})=>parent.postMessage({type,channel,...extra},'*');
 const id=n=>Number(n?.dataset.xsVisualIndex);
 const byId=value=>Array.from(document.querySelectorAll('[data-xs-visual-index]')).find(n=>id(n)===value);
 const blocks=[...document.querySelectorAll('[data-xs-visual-group]')],handles=new Map();
 let drag=null,editing=null,scheduled=0,scrollFrame=0;
 function select(value){for(const n of document.querySelectorAll('[data-xs-visual-selected]'))n.removeAttribute('data-xs-visual-selected');const n=byId(value);if(n)n.setAttribute('data-xs-visual-selected','true')}
 function place(){
  scheduled=0;
  for(const [n,b] of handles){
   if(drag?.b===b){b.hidden=false;b.style.left=Math.max(0,Math.min(innerWidth-44,drag.x-22))+'px';b.style.top=Math.max(0,Math.min(innerHeight-44,drag.y-22))+'px';continue}
   const r=n.getBoundingClientRect();const visible=r.width>=44&&r.height>=34&&r.top>=0&&r.top<innerHeight-30&&r.left<innerWidth-44;
   b.hidden=!visible;if(visible){b.style.left=Math.max(0,Math.min(innerWidth-44,r.right-48))+'px';b.style.top=Math.max(0,r.top+4)+'px'}
  }
 }
 function schedule(){if(!scheduled)scheduled=requestAnimationFrame(place)}
 function scrollChanged(){schedule();if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;send('xsus-visual-scroll',{top:Math.max(0,Math.min(1000000,Math.round(scrollY)))})})}
 function clearTarget(){if(drag?.target)drag.target.removeAttribute('data-xs-visual-drop');if(drag){drag.target=null;drag.placement=null}}
 function updateTarget(){
  if(!drag)return;
  const {x,y,n}=drag;clearTarget();if(x<0||x>=innerWidth||y<0||y>=innerHeight)return;
  let hit=document.elementFromPoint(x,y);
  if(hit?.dataset.xsVisualHandle!==undefined)hit=byId(Number(hit.dataset.xsVisualHandle));
  for(let p=hit;p;p=p.parentElement){
   if(p!==n&&p.dataset?.xsVisualGroup===n.dataset.xsVisualGroup){
    const r=p.getBoundingClientRect();
    const inline=blocks.some(peer=>{if(peer===p||peer.dataset.xsVisualGroup!==p.dataset.xsVisualGroup)return false;const b=peer.getBoundingClientRect();return Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>Math.min(b.height,r.height)/2&&Math.abs(b.left-r.left)>Math.min(b.width,r.width)/2});
    const before=inline?(getComputedStyle(p).direction==='rtl'?x>r.left+r.width/2:x<r.left+r.width/2):y<r.top+r.height/2;
    drag.target=p;drag.placement=before?'before':'after';p.setAttribute('data-xs-visual-drop',drag.placement+(inline?'-inline':''));break
   }
  }
 }
 function tick(){
  if(!drag)return;
  const v=drag.y<50?-Math.ceil((50-drag.y)/4):drag.y>innerHeight-50?Math.ceil((drag.y-innerHeight+50)/4):0;
  if(v){const before=scrollY;window.scrollBy({top:Math.max(-18,Math.min(18,v)),left:0,behavior:'instant'});if(scrollY!==before){place();updateTarget()}}
  drag.raf=requestAnimationFrame(tick);
 }
 function end(commit){
  if(!drag)return;const d=drag;clearTarget();drag=null;cancelAnimationFrame(d.raf);
  d.n.removeAttribute('data-xs-visual-dragging');d.b.removeAttribute('data-xs-visual-active');schedule();
  try{if(d.b.hasPointerCapture(d.pointer))d.b.releasePointerCapture(d.pointer)}catch{}
  if(commit&&d.destination&&d.destination!==d.n)send('xsus-visual-reorder',{from:id(d.n),to:id(d.destination),placement:d.dropPlacement});
 }
 for(const n of blocks){
  const b=document.createElement('button');b.type='button';b.className='xs-visual-drag-handle';b.dataset.xsVisualHandle=String(id(n));b.textContent='↕';b.title=labels.drag;b.setAttribute('aria-label',labels.drag);b.hidden=true;
  document.body.append(b);handles.set(n,b);
  b.addEventListener('pointerdown',e=>{if(drag||editing||e.button!==0)return;e.preventDefault();e.stopPropagation();b.setPointerCapture(e.pointerId);drag={n,b,pointer:e.pointerId,x:e.clientX,y:e.clientY,target:null,placement:null};n.setAttribute('data-xs-visual-dragging','true');b.setAttribute('data-xs-visual-active','true');place();drag.raf=requestAnimationFrame(tick)});
  b.addEventListener('pointermove',e=>{if(!drag||drag.pointer!==e.pointerId)return;e.preventDefault();drag.x=e.clientX;drag.y=e.clientY;place();updateTarget()});
  b.addEventListener('pointerup',e=>{if(!drag||drag.pointer!==e.pointerId)return;e.preventDefault();drag.x=e.clientX;drag.y=e.clientY;place();updateTarget();drag.destination=drag.target;drag.dropPlacement=drag.placement;end(true)});
  b.addEventListener('pointercancel',()=>end(false));b.addEventListener('lostpointercapture',()=>end(false));
  // Keyboard option remains available on the same accessible handle.
  b.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const siblings=blocks.filter(x=>x.dataset.xsVisualGroup===n.dataset.xsVisualGroup),at=siblings.indexOf(n),other=siblings[at+(e.key==='ArrowUp'?-1:1)];if(other)send('xsus-visual-reorder',{from:id(n),to:id(other),placement:e.key==='ArrowUp'?'before':'after'})});
 }
 function finish(commit){
  if(!editing)return;const {n,original}=editing;editing=null;
  const text=n.textContent;n.removeAttribute('contenteditable');n.removeAttribute('data-xs-visual-editing');n.textContent=original;
  if(commit&&text.trim()&&text.trim().length<=2000&&text!==original)send('xsus-visual-edit',{id:id(n),text});else send('xsus-visual-state',{editing:false});
  schedule()
 }
 function begin(n){
  if(!n||n.dataset.xsVisualEditable!=='true'||drag)return;
  if(editing?.n===n)return;if(editing)finish(true);
  select(id(n));editing={n,original:n.textContent};n.setAttribute('contenteditable','plaintext-only');n.setAttribute('data-xs-visual-editing','true');send('xsus-visual-state',{editing:true,id:id(n)});n.focus();
  const range=document.createRange();range.selectNodeContents(n);const selection=getSelection();selection.removeAllRanges();selection.addRange(range)
 }
 document.addEventListener('click',e=>{
  if(e.target.closest('.xs-visual-drag-handle'))return;
  const n=e.target.closest('[data-xs-visual-index]');if(!n||editing?.n===n)return;
  e.preventDefault();e.stopPropagation();select(id(n));send('xsus-visual-select',{id:id(n)})
 },true);
 document.addEventListener('dblclick',e=>{const n=e.target.closest('[data-xs-visual-editable="true"]');if(!n)return;e.preventDefault();e.stopPropagation();begin(n)},true);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&drag){e.preventDefault();end(false);return}
  if(!editing)return;if(e.key==='Escape'){e.preventDefault();finish(false)}else if(e.key==='Enter'){e.preventDefault();finish(true)}
 },true);
 document.addEventListener('focusout',e=>{if(editing?.n===e.target)finish(true)},true);
 document.addEventListener('paste',e=>{
  if(!editing||!editing.n.contains(e.target))return;e.preventDefault();
  const value=e.clipboardData?.getData('text/plain')??'';const selection=getSelection();if(!selection?.rangeCount||value.length>2000)return;
  const range=selection.getRangeAt(0);if(!editing.n.contains(range.commonAncestorContainer))return;
  range.deleteContents();const node=document.createTextNode(value);range.insertNode(node);range.setStartAfter(node);range.collapse(true);selection.removeAllRanges();selection.addRange(range);
 },true);
 window.addEventListener('message',e=>{
  if(e.source!==parent||e.data?.channel!==channel)return;
  if(e.data.type==='xsus-visual-highlight'&&Number.isSafeInteger(e.data.id))select(e.data.id);
  if(e.data.type==='xsus-visual-begin-edit'&&Number.isSafeInteger(e.data.id))begin(byId(e.data.id));
 });
 addEventListener('resize',schedule);addEventListener('scroll',scrollChanged,{passive:true});
 addEventListener('load',()=>{window.scrollTo(0,initialScroll);schedule()},{once:true});
 document.fonts?.ready.then(()=>{window.scrollTo(0,initialScroll);schedule()});
 schedule()
}
const words={en:{drag:'Drag section or card (arrow keys also work)'},sq:{drag:'Tërhiq seksionin ose kartën (punojnë edhe shigjetat)'},fr:{drag:'Glissez la section ou la carte (les flèches fonctionnent aussi)'}};
export function visualPreviewScript(channel,language,initialScroll=0){
 if(!/^[a-f0-9]{32}$/.test(channel))throw TypeError('Invalid visual channel');
 return '('+visualRuntime.toString()+')('+JSON.stringify(channel)+','+JSON.stringify(words[language]??words.en)+','+Math.max(0,Math.min(1000000,Math.round(initialScroll)||0))+');'
}
export const visualPreviewCss=String.raw`
[data-xs-visual-index]{cursor:pointer!important}
[data-xs-visual-index]:hover{outline:2px dashed #23b6e4!important;outline-offset:2px}
[data-xs-visual-selected="true"]{outline:3px solid #23b6e4!important;outline-offset:3px}
[data-xs-visual-editing="true"]{outline:3px solid #e8ad41!important;cursor:text!important;white-space:pre-wrap!important}
[data-xs-visual-dragging]{outline:3px dashed #e8ad41!important;outline-offset:2px}
[data-xs-visual-drop="before"]{box-shadow:inset 0 5px #23b6e4!important}
[data-xs-visual-drop="after"]{box-shadow:inset 0 -5px #23b6e4!important}
[data-xs-visual-drop="before-inline"]{box-shadow:inset 5px 0 #23b6e4!important}
[data-xs-visual-drop="after-inline"]{box-shadow:inset -5px 0 #23b6e4!important}
body .xs-visual-drag-handle{position:fixed!important;z-index:2147483640!important;box-sizing:border-box!important;min-width:44px!important;width:44px!important;min-height:44px!important;height:44px!important;padding:0!important;margin:0!important;border:1px solid #23b6e4!important;border-radius:8px!important;display:grid!important;place-items:center!important;touch-action:none!important;user-select:none!important;cursor:grab!important;font:700 22px/1 system-ui!important;color:#fff!important;background:#16445a!important;box-shadow:0 2px 6px #0005!important}
body .xs-visual-drag-handle[hidden]{display:none!important}
body .xs-visual-drag-handle[data-xs-visual-active]{pointer-events:none!important;cursor:grabbing!important;background:#975e13!important}
`;
