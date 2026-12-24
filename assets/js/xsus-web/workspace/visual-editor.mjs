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
  if(Object.hasOwn(a,'data-xs-visual-index')||Object.hasOwn(a,'data-xs-visual-selected'))fail();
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
const siblings=n=>n.parent?.children.filter(x=>x.tag===n.tag&&siblingBlock(x))??[];
const leaf=(source,n)=>n.children.length===0&&!source.slice(n.openEnd,n.close).includes('<');
const descriptor=(source,n,id)=>{
 const brand=n.tag==='strong'&&n.parent?.tag==='header'||n.tag==='p'&&n.parent?.tag==='footer';
 const text=!brand&&leaf(source,n)&&textTags.has(n.tag)?decode(source.slice(n.openEnd,n.close)):null;
 const inner=source.slice(n.openEnd,n.close);
 const heading=inner.match(/<h[1-6]\b[^>]*>([^<>]+)<\/h[1-6]>/i)?.[1];
 const label=(text??(brand?decode(inner):n.tag==='img'?decode(n.attrs.alt?.value??''):decode(heading??''))).trim().replace(/\s+/g,' ').slice(0,70);
 const list=siblingBlock(n)?siblings(n):[];const j=list.indexOf(n);
 const isImage=n.tag==='img',canLayout=['section','article','div','main','nav','ul','ol','dl'].includes(n.tag),groups=Object.keys(styles).filter(g=>g.startsWith('image-')?isImage:g==='layout'?canLayout:isImage?['spacing','corners'].includes(g):true);
 return {id,tag:n.tag,label,text,alt:n.tag==='img'?decode(n.attrs.alt?.value??''):null,href:n.tag==='a'?n.attrs.href?.value??'':null,styles:classValues(n),canLayout,groups,canRemove:siblingBlock(n)&&list.length>1,canMoveUp:j>0,canMoveDown:j>=0&&j<list.length-1}
};
export function inspectVisualPage(files,path){if(!Object.hasOwn(files,path)||!path.endsWith('.html'))fail();const source=files[path];return selectedNodes(source).map((n,id)=>descriptor(source,n,id))}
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
 const src=files[path],n=nodeAt(src,id),d=descriptor(src,n,id);let next=src,appendStyle=false;
 if(operation.kind==='text'){
  if(d.text===null)throw TypeError('Element does not contain editable text');
  next=src.slice(0,n.openEnd)+escape(cleanText(operation.value))+src.slice(n.close)
 }else if(operation.kind==='alt'){
  if(n.tag!=='img')throw TypeError('Not an image');next=updateOpen(src,n,'alt',cleanText(operation.value,150))
 }else if(operation.kind==='link'){
  if(n.tag!=='a'||typeof operation.value!=='string'||!operation.value.endsWith('.html')||!Object.hasOwn(files,operation.value))throw TypeError('Invalid internal route');
  const relative='../'.repeat(path.split('/').length-1)+operation.value;next=updateOpen(src,n,'href',relative)
 }else if(operation.kind==='style'){
  const {group,value}=operation;if(!Object.hasOwn(styles,group)||!styles[group].includes(value)||!d.groups.includes(group))throw TypeError('Invalid visual style');
  const classes=classList(n).filter(c=>!styles[group].slice(1).some(v=>c===styleClass(group,v)));
  if(value!=='default')classes.push(styleClass(group,value));next=updateOpen(src,n,'class',classes.join(' ')||null);appendStyle=value!=='default'
 }else if(operation.kind==='remove'){
  if(!d.canRemove)throw TypeError('Protected element');next=src.slice(0,n.start)+src.slice(n.end)
 }else if(operation.kind==='move'){
  if(!['up','down'].includes(operation.direction)||operation.direction==='up'&&!d.canMoveUp||operation.direction==='down'&&!d.canMoveDown)throw TypeError('Invalid move');
  const list=siblings(n),other=list[list.indexOf(n)+(operation.direction==='up'?-1:1)];const [a,b]=[n,other].sort((x,y)=>x.start-y.start);
  next=src.slice(0,a.start)+src.slice(b.start,b.end)+src.slice(a.end,b.start)+src.slice(a.start,a.end)+src.slice(b.end)
 }else throw TypeError('Invalid visual operation');
 if(next.length>250000)throw TypeError('Page is too large');parse(next);
 const result={...files,[path]:next};
 if(appendStyle){if(typeof result['design.css']!=='string')throw TypeError('Unsupported stylesheet');if(!result['design.css'].includes('/* XSUS V3 visual editor v2 */'))result['design.css']+=css}
 return result
}
export function addVisualSection(files,path,title,body){
 const src=files[path],main=parse(src).find(n=>n.tag==='main');if(!main||main.children.length>=100)throw TypeError('Page section limit reached');
 const block='<section data-section-kind="features"><h2>'+escape(cleanText(title,150))+'</h2><p>'+escape(cleanText(body))+'</p></section>';
 const changed=src.slice(0,main.close)+block+src.slice(main.close);if(changed.length>250000)throw TypeError('Page is too large');parse(changed);return {...files,[path]:changed}
}
export function visualPreviewFiles(files,path,selected){
 const source=files[path],nodes=selectedNodes(source);let next=source;
 for(let i=nodes.length-1;i>=0;i--){const n=nodes[i],at=source[n.openEnd-2]==='/'?n.openEnd-2:n.openEnd-1;const marker=' data-xs-visual-index="'+i+'"'+(i===selected?' data-xs-visual-selected="true"':'');next=next.slice(0,at)+marker+next.slice(at)}
 // Preview only: no marker attributes ever enter a saved version.
 return {...files,[path]:next}
}
export function internalTarget(path,href,files){if(typeof href!=='string')return '';const local=/^((?:\.\.\/)*(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html)?(?:#([a-zA-Z0-9_-]+))?$/.exec(href);if(!local||!href)return '';const items=path.split('/').slice(0,-1);if(local[1]){for(const seg of local[1].split('/')){if(seg==='..'){if(!items.length)return '';items.pop()}else items.push(seg)}}const target=local[1]?items.join('/'):path;if(!Object.hasOwn(files,target)||local[2]&&!new RegExp('(?:^|\\s)id="'+local[2]+'"').test(files[target]))return '';return target+(local[2]?'#'+local[2]:'')}
