// Source-bound visual editing for generated HTML. Edits splice only the selected
// element or sibling block; no whole-document DOM serialization or execution.
const voids=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const nonVisual=new Set(['form','script','style','iframe','object','embed','template','svg','math','noscript']);
const selectable=new Set('header nav main footer section article div h1 h2 h3 h4 h5 h6 p a strong summary details figure figcaption img label input button textarea output ul ol li dl dt dd meter span'.split(' '));
const textTags=new Set('h1 h2 h3 h4 h5 h6 p a strong summary figcaption li dt dd button span'.split(' '));
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const fail=()=>{throw TypeError('Unsupported visual source')};
function attrs(open){
 const start=/^<[a-z][a-z0-9-]*/i.exec(open);if(!start)fail();
 const result=Object.create(null);let cursor=start[0].length;
 while(cursor<open.length){const rest=open.slice(cursor);if(/^\s*\/?\s*>$/.test(rest))break;
  const m=/^\s+([a-z][a-z0-9:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+)))?/i.exec(rest);if(!m)fail();
  const key=m[1].toLowerCase();if(Object.hasOwn(result,key))fail();result[key]={value:m[2]??m[3]??m[4]??null,start:cursor,end:cursor+m[0].length};cursor+=m[0].length;
 }
 return result
}
function parse(source){
 if(typeof source!=='string'||source.length>250000)fail();
 const tokens=source.match(/<!--[\s\S]*?-->|<!doctype html>|<(?:[^<>"']|"[^"]*"|'[^']*')*>|[^<]+/gi);
 if(!tokens||tokens.join('')!==source||tokens.length>20000)fail();
 const stack=[],nodes=[];let offset=0;
 for(const token of tokens){const start=offset;offset+=token.length;
  if(!token.startsWith('<')||/^<!--|^<!doctype html>/i.test(token))continue;
  const tag=/^<(\/?)([a-z][a-z0-9-]*)(?:\s|\/?>)/i.exec(token);if(!tag)fail();
  const name=tag[2].toLowerCase();
  if(tag[1]){const n=stack.pop();if(!n||n.tag!==name||!new RegExp('^</'+name+'\\s*>$','i').test(token))fail();n.close=start;n.end=offset;continue}
  const a=attrs(token),parent=stack.at(-1)??null,n={tag:name,start,openEnd:offset,close:offset,end:offset,parent,children:[],attrs:a,inBody:name==='body'||parent?.inBody===true,hidden:nonVisual.has(name)||a['aria-hidden']?.value==='true'||parent?.hidden===true};
  if(Object.keys(a).some(k=>k.startsWith('data-xs-visual-')))fail();
  if(parent)parent.children.push(n);nodes.push(n);if(nodes.length>4000)fail();
  if(!voids.has(name))stack.push(n)
 }
 if(stack.length||!nodes.some(n=>n.tag==='main'))fail();
 return nodes;
}
function selectedNodes(source){
 const all=parse(source);
 return all.filter(n=>n.inBody&&selectable.has(n.tag)&&!n.hidden&&!(n.tag==='span'&&n.children.length===0&&!source.slice(n.openEnd,n.close).trim()));
}
const styles={
 align:['default','left','center','right'],
 size:['default','small','regular','large','xl'],
 weight:['default','regular','bold'],
 tone:['default','accent-text','surface','accent-block'],
 spacing:['default','compact','roomy'],
 corners:['default','square','rounded'],
 layout:['default','one','two','three'],
 'image-frame':['default','wide','square','portrait','contain'],
 'image-width':['default','half','three-quarters','full']
};
export const visualStyleOptions=Object.freeze(Object.fromEntries(Object.entries(styles).map(([k,v])=>[k,Object.freeze(v)])));
const classList=n=>(n.attrs.class?.value??'').split(/\s+/).filter(Boolean);
const prefix='xs-ve-';
const styleClass=(group,value)=>prefix+group+'-'+value;
const classValues=n=>Object.fromEntries(Object.entries(styles).map(([g,values])=>[g,values.find(v=>v!=='default'&&classList(n).includes(styleClass(g,v)))??'default']));
const siblingBlock=n=>n.tag==='section'&&n.parent?.tag==='main'||n.tag==='article'&&n.parent?.tag==='div';
// Canonical V6 business programs/components, form fields and fixed feature
// markup are not a free-form design surface. Do not edit or delete them
// through the visual editor. Their dedicated editor remains available.
const functionalKind=new Set(['contact','booking','reservations','catalog','orders','events','gallery','support','donations','workflow','calculator','search']);
const functionalAttrs=/^data-xs-(?:component|collection|program(?:-[a-z-]+)?|calculator|calculation|filter(?:-[a-z-]+)?|feature|workflow(?:-[a-z-]+)?|business-action|(?:sortable|sort-column)|wizard(?:-[a-z-]+)?|config(?:-[a-z-]+)?|search|pledge|support|amount|number|input|count)$/;
const functionalNode=n=>['form','input','button','select','textarea','output','script','iframe','object','embed'].includes(n.tag)||Object.keys(n.attrs).some(k=>functionalAttrs.test(k))||n.tag==='section'&&functionalKind.has(n.attrs['data-section-kind']?.value);
function isProtected(n){for(let p=n;p;p=p.parent)if(functionalNode(p)||classList(p).includes('xs-depth-scene')||p.tag==='figcaption'&&classList(p.parent??p).includes('xs-ai-stock'))return true;return false}
function containsProtected(n){return functionalNode(n)||n.children.some(containsProtected)}
const movable=n=>siblingBlock(n)&&!isProtected(n)&&!containsProtected(n);
function siblings(source,n){
 if(!movable(n))return [];
 const all=n.parent.children,i=all.indexOf(n);let first=i,last=i;
 // Only a contiguous run of same-kind, nonfunctional siblings. Never drag
 // cards across a nested parent or jump over protected business blocks.
 while(first>0&&all[first-1].tag===n.tag&&movable(all[first-1])&&!source.slice(all[first-1].end,all[first].start).trim())first--;
 while(last+1<all.length&&all[last+1].tag===n.tag&&movable(all[last+1])&&!source.slice(all[last].end,all[last+1].start).trim())last++;
 return all.slice(first,last+1);
}
function idsInside(n){return [...(n.attrs.id?.value?[n.attrs.id.value]:[]),...n.children.flatMap(idsInside)]}
function referencedOutside(files,path,source,n){
 const ids=new Set(idsInside(n));if(!ids.size)return false;
 const outside=source.slice(0,n.start)+source.slice(n.end);
 for(const [p,html] of Object.entries(files)){
  if(!p.endsWith('.html')||typeof html!=='string')continue;
  const scan=p===path?outside:html;
  for(const match of scan.matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)){
   const target=internalTarget(p,decode(match[1]??match[2]),files);
   if(target.startsWith(path+'#')&&ids.has(target.slice(path.length+1)))return true;
  }
  if(p===path)for(const match of scan.matchAll(/\b(?:aria-labelledby|aria-describedby|aria-controls|for)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi))if(decode(match[1]??match[2]).split(/\s+/).some(id=>ids.has(id)))return true;
 }
 return false;
}
const leaf=(source,n)=>n.children.length===0&&!source.slice(n.openEnd,n.close).includes('<');
const descriptor=(source,n,id,files={},path='index.html')=>{
 const brand=n.tag==='strong'&&n.parent?.tag==='header'||n.tag==='p'&&n.parent?.tag==='footer';
 const protectedNode=isProtected(n),protectedContents=containsProtected(n);
 const text=!brand&&!protectedNode&&leaf(source,n)&&textTags.has(n.tag)?decode(source.slice(n.openEnd,n.close)):null;
 const inner=source.slice(n.openEnd,n.close);
 const heading=inner.match(/<h[1-6]\b[^>]*>([^<>]+)<\/h[1-6]>/i)?.[1];
 const label=(text??(brand||leaf(source,n)&&textTags.has(n.tag)?decode(inner):n.tag==='img'?decode(n.attrs.alt?.value??''):decode(heading??''))).trim().replace(/\s+/g,' ').slice(0,70);
 const list=siblings(source,n);const j=list.indexOf(n);
 const isImage=n.tag==='img',canLayout=['section','article','div','main','nav','ul','ol','dl'].includes(n.tag),groups=Object.keys(styles).filter(g=>g.startsWith('image-')?isImage:g==='layout'?canLayout:isImage?['spacing','corners'].includes(g):true);
 return {id,tag:n.tag,label,text,alt:!protectedNode&&n.tag==='img'?decode(n.attrs.alt?.value??''):null,href:!protectedNode&&n.tag==='a'?n.attrs.href?.value??'':null,styles:classValues(n),canLayout:canLayout&&!protectedNode&&!protectedContents,groups:protectedNode||protectedContents?[]:groups,protected:protectedNode||protectedContents,canRemove:movable(n)&&list.length>1&&!referencedOutside(files,path,source,n),canMoveUp:j>0,canMoveDown:j>=0&&j<list.length-1,moveGroup:list.length>1?list[0].start:null}
};
export function inspectVisualPage(files,path){if(!Object.hasOwn(files,path)||!path.endsWith('.html'))fail();const source=files[path];return selectedNodes(source).map((n,id)=>descriptor(source,n,id,files,path))}
function nodeAt(source,id){const list=selectedNodes(source);if(!Number.isInteger(id)||!list[id])throw TypeError('Invalid visual element');return list[id]}
function setAttr(open,n,key,value){const a=n.attrs[key];const part=value===null?'':' '+key+'="'+escape(value)+'"';return a?open.slice(0,a.start)+part+open.slice(a.end):open.replace(/\s*\/?>$/,m=>part+m)}
function updateOpen(source,n,key,value){return source.slice(0,n.start)+setAttr(source.slice(n.start,n.openEnd),n,key,value)+source.slice(n.openEnd)}
const cleanText=(v,max=2000)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v))throw TypeError('Invalid visual text');return v.trim()};
const css=String.raw`
/* XSUS V3 visual editor v2 */
body .xs-ve-align-left{text-align:left!important}body .xs-ve-align-center{text-align:center!important}body .xs-ve-align-right{text-align:right!important}
body .xs-ve-size-small{font-size:.875rem!important}body .xs-ve-size-regular{font-size:1rem!important}body .xs-ve-size-large{font-size:clamp(1.25rem,3vw,2rem)!important}body .xs-ve-size-xl{font-size:clamp(2rem,5vw,3rem)!important}
body .xs-ve-weight-regular{font-weight:400!important}body .xs-ve-weight-bold{font-weight:750!important}
body .xs-ve-tone-accent-text{color:var(--accent)!important}
body .xs-ve-tone-surface{color:var(--fg)!important;background:var(--surface)!important}
body .xs-ve-tone-accent-block{color:var(--bg)!important;background:var(--accent)!important}
body .xs-ve-tone-accent-block :is(h1,h2,h3,h4,h5,h6,p,a,strong,span,summary,label){color:inherit!important}
body .xs-ve-tone-accent-block a{text-decoration:underline!important}
body .xs-ve-spacing-compact{padding:.5rem!important}body .xs-ve-spacing-roomy{padding:clamp(1rem,4vw,2.4rem)!important}
body .xs-ve-corners-square{border-radius:0!important}body .xs-ve-corners-rounded{border-radius:1rem!important}
body .xs-ve-layout-one{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:1rem!important}
body .xs-ve-layout-two{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:1rem!important}
body .xs-ve-layout-three{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:1rem!important}
body .xs-ve-image-frame-wide{aspect-ratio:16/9!important;height:auto!important;object-fit:cover!important;max-height:none!important}
body .xs-ve-image-frame-square{aspect-ratio:1/1!important;height:auto!important;object-fit:cover!important;max-height:none!important}
body .xs-ve-image-frame-portrait{aspect-ratio:3/4!important;height:auto!important;object-fit:cover!important;max-height:none!important}
body .xs-ve-image-frame-contain{object-fit:contain!important}
body .xs-hero-art:has(img.xs-ve-image-frame-wide){aspect-ratio:16/9!important}body .xs-hero-art:has(img.xs-ve-image-frame-square){aspect-ratio:1/1!important}body .xs-hero-art:has(img.xs-ve-image-frame-portrait){aspect-ratio:3/4!important;max-height:none!important}
body .xs-ve-image-width-half{width:50%!important;margin-inline:auto!important}body .xs-ve-image-width-three-quarters{width:75%!important;margin-inline:auto!important}body .xs-ve-image-width-full{width:100%!important}
@media(max-width:640px){body .xs-ve-layout-two,body .xs-ve-layout-three{grid-template-columns:minmax(0,1fr)!important}}
`;
export function editVisualElement(files,path,id,operation){
 const src=files[path],n=nodeAt(src,id),d=descriptor(src,n,id,files,path);let next=src,appendStyle=false;
 if(operation.kind==='text'){
  if(d.text===null)throw TypeError('Element does not contain editable text');
  next=src.slice(0,n.openEnd)+escape(cleanText(operation.value))+src.slice(n.close)
 }else if(operation.kind==='alt'){
  if(d.alt===null)throw TypeError('Not an editable image');next=updateOpen(src,n,'alt',cleanText(operation.value,150))
 }else if(operation.kind==='link'){
  if(d.href===null||typeof operation.value!=='string'||!operation.value.endsWith('.html')||!Object.hasOwn(files,operation.value))throw TypeError('Invalid internal route');
  const relative='../'.repeat(path.split('/').length-1)+operation.value;next=updateOpen(src,n,'href',relative)
 }else if(operation.kind==='style'){
  const {group,value}=operation;if(!Object.hasOwn(styles,group)||!styles[group].includes(value)||!d.groups.includes(group))throw TypeError('Invalid visual style');
  const classes=classList(n).filter(c=>!styles[group].slice(1).some(v=>c===styleClass(group,v)));
  if(value!=='default')classes.push(styleClass(group,value));next=updateOpen(src,n,'class',classes.join(' ')||null);appendStyle=value!=='default'
 }else if(operation.kind==='remove'){
  if(!d.canRemove)throw TypeError('Protected element');next=src.slice(0,n.start)+src.slice(n.end)
 }else if(operation.kind==='move'){
  if(!['up','down'].includes(operation.direction)||operation.direction==='up'&&!d.canMoveUp||operation.direction==='down'&&!d.canMoveDown)throw TypeError('Invalid move');
  const list=siblings(src,n),other=list[list.indexOf(n)+(operation.direction==='up'?-1:1)];const target=selectedNodes(src).findIndex(x=>x.start===other.start);
  return reorderVisualElement(files,path,id,target,operation.direction==='up'?'before':'after').files
 }else throw TypeError('Invalid visual operation');
 if(next.length>250000)throw TypeError('Page is too large');parse(next);
 const result={...files,[path]:next};
 if(appendStyle){if(typeof result['design.css']!=='string')throw TypeError('Unsupported stylesheet');if(!result['design.css'].includes('/* XSUS V3 visual editor v2 */'))result['design.css']+=css}
 return result
}
// Arbitrary before/after drop reorders exact source slices, keeping all
// separators, IDs, markup, scripts and unrelated files unchanged.
export function reorderVisualElement(files,path,from,to,placement){
 if(!['before','after'].includes(placement)||from===to)throw TypeError('Invalid visual drop');
 const src=files[path],nodes=selectedNodes(src),n=nodes[from],target=nodes[to];
 if(!Number.isInteger(from)||!Number.isInteger(to)||!n||!target)throw TypeError('Invalid visual drop');
 const run=siblings(src,n),dest=run.indexOf(target);
 if(run.length<2||dest<0)throw TypeError('Protected or unrelated visual block');
 const ordered=run.filter(x=>x!==n),i=ordered.indexOf(target)+(placement==='after'?1:0);ordered.splice(i,0,n);
 if(ordered.every((x,j)=>x===run[j]))return {files,selected:from};
 let block='',start=run[0].start,movedStart=-1;
 for(let j=0;j<ordered.length;j++){
  if(ordered[j]===n)movedStart=start+block.length;
  block+=src.slice(ordered[j].start,ordered[j].end);
  if(j<ordered.length-1)block+=src.slice(run[j].end,run[j+1].start);
 }
 const next=src.slice(0,start)+block+src.slice(run.at(-1).end),selected=selectedNodes(next).findIndex(x=>x.start===movedStart);
 if(selected<0||next.length!==src.length)throw TypeError('Invalid visual drop');
 return {files:{...files,[path]:next},selected};
}
export function addVisualSection(files,path,title,body){
 const src=files[path],main=parse(src).find(n=>n.tag==='main');if(!main||main.children.length>=100)throw TypeError('Page section limit reached');
 const block='<section data-section-kind="features"><h2>'+escape(cleanText(title,150))+'</h2><p>'+escape(cleanText(body))+'</p></section>';
 const changed=src.slice(0,main.close)+block+src.slice(main.close);if(changed.length>250000)throw TypeError('Page is too large');parse(changed);return {...files,[path]:changed}
}
export function visualPreviewFiles(files,path,selected){
 const source=files[path],nodes=selectedNodes(source);let next=source;
 for(let i=nodes.length-1;i>=0;i--){const n=nodes[i],at=source[n.openEnd-2]==='/'?n.openEnd-2:n.openEnd-1;const d=descriptor(source,n,i,files,path),marker=' data-xs-visual-index="'+i+'"'+(i===selected?' data-xs-visual-selected="true"':'')+(d.moveGroup!==null?' data-xs-visual-group="'+d.moveGroup+'"':'')+(d.text!==null?' data-xs-visual-editable="true"':'');next=next.slice(0,at)+marker+next.slice(at)}
 // Preview only: no marker attributes ever enter a saved version.
 return {...files,[path]:next}
}
export function internalTarget(path,href,files){if(typeof href!=='string')return '';const local=/^((?:\.\.\/)*(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html)?(?:#([a-zA-Z0-9_-]+))?$/.exec(href);if(!local||!href)return '';const items=path.split('/').slice(0,-1);if(local[1]){for(const seg of local[1].split('/')){if(seg==='..'){if(!items.length)return '';items.pop()}else items.push(seg)}}const target=local[1]?items.join('/'):path;if(!Object.hasOwn(files,target)||local[2]&&!new RegExp('(?:^|\\s)id="'+local[2]+'"').test(files[target]))return '';return target+(local[2]?'#'+local[2]:'')}

// Locate a uniquely named, nonfunctional content section without serializing
// the document. Photo placement uses the same source boundaries as visual edits.
export function photoInsertionPoint(source,section,position){
 const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
 const nodes=parse(source),mains=nodes.filter(n=>n.tag==='main'&&!n.hidden);
 if(mains.length!==1||!['top','bottom','after-heading'].includes(position))throw TypeError('Invalid photo target');
 const main=mains[0];
 let target=main,heading=null;
 if(section){
  const sections=nodes.filter(n=>n.tag==='section'&&!n.hidden&&n.parent===main);
  const candidates=sections.flatMap(n=>{
   const headings=nodes.filter(h=>h.tag==='h2'&&!h.hidden&&(()=>{for(let p=h.parent;p;p=p.parent)if(p.tag==='section')return p===n;return false})()&&fold(decode(source.slice(h.openEnd,h.close).replace(/<[^<>]*>/g,'')))===fold(section));
   return headings.length===1?[{n,heading:headings[0]}]:[];
  });
  if(candidates.length!==1||isProtected(candidates[0].n)||containsProtected(candidates[0].n))throw TypeError('Invalid photo target');
  target=candidates[0].n;heading=candidates[0].heading;
 }else{
  const heads=main.children.filter(n=>n.tag==='h1'&&!n.hidden);if(heads.length===1)heading=heads[0];
 }
 if(position==='after-heading'&&(!heading||isProtected(heading)))throw TypeError('Invalid photo target');
 return position==='top'?target.openEnd:position==='bottom'?target.close:heading.end;
}
