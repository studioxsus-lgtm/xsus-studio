// V15.8: never parse untrusted project HTML with DOMParser, which can resolve
// subresources even before an iframe is built. Template contents stay inert.
import {validCoverImage} from './embedded-image.mjs?v=11';
const HTML='http://www.w3.org/1999/xhtml';
const tags=new Set('main header footer nav details summary strong section h1 h2 h3 h4 h5 h6 p div article figure figcaption ul ol li dl dt dd meter a label input select option output span em b i small hr br img table caption thead tbody tr th td button textarea'.split(' '));
const attrs=new Set('id class lang dir role title for tabindex name type value min max step maxlength minlength checked disabled required selected multiple open hidden placeholder alt width height loading decoding fetchpriority scope colspan rowspan pattern inputmode'.split(' '));
const rootAttrs=new Set(['class','id','lang','dir']);
const inputTypes=new Set(['text','number','search','radio','checkbox','email','datetime-local','date','time','range','tel','url','hidden']);
const dataAttr=k=>k!=='data-xs-preview-nav'&&(/^data-xs-[a-z0-9-]{1,60}$/.test(k)||k==='data-section-kind');
const ariaAttr=k=>/^aria-[a-z-]{1,40}$/.test(k);
export function parseInertSource(document,source){
 if(typeof source!=='string'||source.length>250000)throw TypeError('Invalid page source');
 const template=document.createElement('template');template.innerHTML=source;return template.content;
}
function safeAttrs(node,{root=false}={}){
 for(const a of [...node.attributes]){
  const key=a.name.toLowerCase();
  if(!a.namespaceURI&&(root?rootAttrs.has(key):attrs.has(key)||ariaAttr(key))||!a.namespaceURI&&dataAttr(key))continue;
  if(!root&&!a.namespaceURI&&key==='src'&&node.localName==='img'&&validCoverImage(a.value))continue;
  node.removeAttributeNode(a);
 }
 if(node.localName==='input'){
  if(!inputTypes.has((node.getAttribute('type')??'text').toLowerCase())){node.remove();return}
  node.setAttribute('autocomplete','off');
 }
 if(node.localName==='button')node.setAttribute('type','button');
}
function rootAttributes(document,source,tag,output){
 // Only class/language/dir/id and inert data markers survive. Reading opening
 // attributes with a template keeps entities and malformed input non-executable.
 const match=new RegExp('<'+tag+'\\b((?:"[^"]*"|\'[^\']*\'|[^"\'<>])*)>','i').exec(source);
 if(!match)return;
 const root=parseInertSource(document,'<div'+match[1]+'></div>').firstElementChild;
 if(!root)return;
 safeAttrs(root,{root:true});
 for(const a of [...root.attributes])output.setAttribute(a.name,a.value);
}
export function isolatedPreviewDocument(document,source,{registerLink}={}){
 const fragment=parseInertSource(document,source),output=document.implementation.createHTMLDocument('');
 const title=fragment.querySelector('title')?.textContent??'';
 output.title=title.slice(0,200);
 rootAttributes(document,source,'html',output.documentElement);
 rootAttributes(document,source,'body',output.body);
 // Remove whole unknown subtrees, including SVG/MathML, nested templates,
 // custom elements, styles, forms, frames, scripts, links and metadata.
 for(const node of [...fragment.querySelectorAll('*')]){
  if(node.namespaceURI!==HTML||!tags.has(node.localName)){node.remove();continue}
  const href=typeof registerLink==='function'&&node.localName==='a'&&!node.classList.contains('xs-program-transfer-go')?node.getAttribute('href'):null;
  safeAttrs(node);
  if(href!==null&&fragment.contains(node)){const id=registerLink(href);if(Number.isSafeInteger(id)&&id>=0){node.setAttribute('data-xs-preview-nav',String(id));node.setAttribute('role','link');node.setAttribute('tabindex','0')}}
 }
 const comments=document.createTreeWalker(fragment,128);const remove=[];while(comments.nextNode())remove.push(comments.currentNode);for(const n of remove)n.remove();
 output.body.append(fragment);
 return output;
}
export const previewPolicy="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; frame-src 'none'; child-src 'none'; object-src 'none'; worker-src 'none'; media-src 'none'; manifest-src 'none'; base-uri 'none'; form-action 'none'";
