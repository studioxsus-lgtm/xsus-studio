import {appendCatalogPreview,isBusinessPreviewPage,isCatalogPage} from './catalog-preview.mjs?v=194';
import {configuratorScript} from './configurator-preview-runtime.mjs?v=152';
import {previewTypedTransferScript} from './typed-transfer-runtime.mjs?v=124';
import {visualPreviewScript,visualPreviewCss} from './visual-preview-runtime.mjs?v=104';
import {previewTransferScript,previewTransferRoute,previewTypedTargets} from './program-transfer-preview.mjs?v=152';
import {programScript,programScriptV2,programScriptV3,hasNumericFunctions,hasTypedInputs,validProgramArtifact} from './program-preview-runtime.mjs?v=155';
import {wizardScript} from './wizard-preview-runtime.mjs?v=82';
import {tableSortScript} from './table-sort-preview-runtime.mjs?v=62';
import {filterScript,filterScriptV2,expectedFilterScript} from './filter-preview-runtime.mjs?v=158';
import {calculationScript,calculationRuleScript,calculationMultiRuleScript} from './calculation-preview-runtime.mjs?v=80';
import {isolatedPreviewDocument,previewPolicy} from './preview-isolation.mjs?v=184';
// No frame-supplied URL is ever followed. Only checked project-relative HTML
// links become opaque IDs. Real hrefs, targets and arbitrary scripts stay inert.
export function previewLinkTarget(href,current,pages){
 if(typeof href!=='string'||href.length>240)return null;
 const match=/^([a-zA-Z0-9_.\/-]*)(?:#([a-zA-Z0-9_-]{1,100}))?$/.exec(href);
 if(!match||match[0]!==href||(!match[1]&&!match[2])||match[1].startsWith('/'))return null;
 const parts=current.split('/');parts.pop();
 let path=current;
 if(match[1]){
  for(const part of match[1].split('/')){
   if(part==='.'||!part)continue;
   if(part==='..'){if(!parts.length)return null;parts.pop();continue}
   parts.push(part);
  }
  path=parts.join('/');
 }
 return pages.includes(path)?{path,fragment:match[2]??''}:null;
}
function navigationRuntime(channel,fragment){
 const activate=event=>{
  const link=event.target?.closest?.('a[data-xs-preview-nav]');
  if(!link||event.type==='keydown'&&event.key!=='Enter')return;
  event.preventDefault();
  const id=Number(link.getAttribute('data-xs-preview-nav'));
  if(Number.isSafeInteger(id)&&id>=0)parent.postMessage({type:'xsus-preview-navigate-v1',channel,id},'*');
 };
 document.addEventListener('click',activate);
 document.addEventListener('keydown',activate);
 if(fragment)requestAnimationFrame(()=>document.getElementById(fragment)?.scrollIntoView());
}
export function createBrowserPreview({document,container,files,onSelect,onNavigate,linkNavigation=false,canNavigate=()=>true,onVisualEdit,onVisualReorder,onVisualState,onVisualScroll,initialVisualScroll=0,visualLanguage='en',initialPage='index.html',initialDevice='desktop',catalogPreview=null,initialProduct=null,calculatorPreview=false,filterPreview=false,componentPreview=false}={}){
 if(!document||!container||!files||typeof files!=='object')throw TypeError('Invalid preview configuration');
 const pages=Object.keys(files).filter(p=>/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(p)).sort();
 if(!pages.includes('index.html')||pages.length>100)throw TypeError('Invalid preview pages');
 const widths={desktop:1280,tablet:768,mobile:390};
 const frame=document.createElement('iframe');
 frame.setAttribute('sandbox',typeof onSelect==='function'?'allow-scripts':'');frame.setAttribute('referrerpolicy','no-referrer');frame.setAttribute('allow',"camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'");frame.setAttribute('title','Website preview');
 frame.style.maxWidth='100%';frame.style.height='720px';frame.style.border='0';
 if(!pages.includes(initialPage)||!Object.hasOwn(widths,initialDevice))throw TypeError('Invalid initial preview');
 let page=initialPage,device=initialDevice,disposed=false,channel=null,transferHash='',trustedRoute=false,routes=[],anchor='',productIndex=Number.isSafeInteger(initialProduct)&&initialProduct>=0?initialProduct:null;
 const win=document.defaultView;
 const receive=event=>{
  if(disposed||event.source!==frame.contentWindow||event.origin!=='null'||event.data?.channel!==channel)return;
  if(typeof onSelect==='function'){
   const d=event.data,validId=n=>Number.isSafeInteger(n)&&n>=0&&n<4000;
   if(d.type==='xsus-visual-select'&&validId(d.id)){onSelect(d.id);return}
   if(d.type==='xsus-visual-edit'&&typeof onVisualEdit==='function'&&validId(d.id)&&typeof d.text==='string'&&d.text.trim()&&d.text.trim().length<=2000){onVisualEdit(d.id,d.text);return}
   if(d.type==='xsus-visual-reorder'&&typeof onVisualReorder==='function'&&validId(d.from)&&validId(d.to)&&d.from!==d.to&&['before','after'].includes(d.placement)){onVisualReorder(d.from,d.to,d.placement);return}
   if(d.type==='xsus-visual-state'&&typeof onVisualState==='function'&&typeof d.editing==='boolean'&&(!d.editing||validId(d.id))){onVisualState(d.editing,d.id);return}
   if(d.type==='xsus-visual-scroll'&&typeof onVisualScroll==='function'&&Number.isSafeInteger(d.top)&&d.top>=0&&d.top<=1000000){onVisualScroll(d.top);return}
  }
  if(event.data?.type==='xsus-preview-navigate-v1'){
   const id=event.data.id,target=Number.isSafeInteger(id)&&id>=0?routes[id]:null;
   if(!channel||!target||!linkNavigation||typeof onNavigate!=='function'||!canNavigate())return;
   page=target.path;anchor=target.fragment;productIndex=target.productIndex??null;transferHash='';render();onNavigate(page);return;
  }
  if(!trustedRoute||typeof onNavigate!=='function'||event.data?.type!=='xsus-program-transfer-v1')return;
  const target=previewTransferRoute(document,files,page,event.data.hash);
  if(!target||!pages.includes(target.path))return;
  page=target.path;anchor='';productIndex=null;transferHash=target.hash;render();onNavigate(page);
 };
 win.addEventListener('message',receive);
 function render(){
 if(disposed)throw Error('Preview disposed');
 const html=files[page];if(typeof html!=='string'||html.length>250000)throw TypeError('Invalid page source');
 routes=[];channel=null;
 const registerLink=linkNavigation&&typeof onNavigate==='function'&&typeof onSelect!=='function'?href=>{
  const target=previewLinkTarget(href,page,pages);
  if(!target||typeof files[target.path]!=='string'||files[target.path].length>250000||routes.length>=4000)return null;
  routes.push(target);return routes.length-1;
 }:undefined;
 const parsed=isolatedPreviewDocument(document,html,{registerLink});
 const registerProduct=registerLink&&isCatalogPage(page,html)&&catalogPreview?.status==='ready'&&catalogPreview.catalogEnabled!==false?index=>{
  if(index!==null&&(!Number.isSafeInteger(index)||index<0||index>=catalogPreview.items.length)||routes.length>=4000)return null;
  routes.push({path:page,fragment:'',productIndex:index});return routes.length-1;
 }:undefined;
 if(!registerProduct||productIndex!==null&&productIndex>=catalogPreview.items.length)productIndex=null;
 if(typeof onSelect!=='function')appendCatalogPreview(parsed,page,html,catalogPreview,files,{selectedProduct:productIndex,registerProduct});
 const trustedNavigation=routes.length>0||Boolean(anchor&&registerLink);
 const css=Object.entries(files).filter(([p,v])=>p.endsWith('.css')&&typeof v==='string').map(([,v])=>v).join('\n');
 if(css.length>1000000)throw TypeError('Preview CSS too large');
 const trustedCalculation=calculatorPreview===true&&typeof onSelect!=='function'&&[calculationScript,calculationRuleScript,calculationMultiRuleScript].includes(files['xs-calculation.js'])&&parsed.querySelector('[data-xs-calculator="1"]')!==null;
 const trustedFilter=filterPreview===true&&typeof onSelect!=='function'&&files['xs-filter.js']===expectedFilterScript(files)&&parsed.querySelector('[data-xs-filter="1"]')!==null;
 const trustedTable=componentPreview===true&&typeof onSelect!=='function'&&files['xs-table-sort.js']===tableSortScript&&parsed.querySelector('table[data-xs-sortable="1"]')!==null;
 const trustedProgram=typeof onSelect!=='function'&&parsed.querySelector('section[data-xs-program]')!==null&&validProgramArtifact(document,files);
 trustedRoute=trustedProgram&&typeof onNavigate==='function'&&parsed.querySelector('.xs-program-transfer')!==null;
 const trustedConfigurator=typeof onSelect!=='function'&&files['xs-configurator.js']===configuratorScript&&parsed.querySelector('[data-xs-component="configurator"]')!==null;
 const trustedWizard=typeof onSelect!=='function'&&files['xs-wizard.js']===wizardScript&&parsed.querySelector('[data-xs-component="wizard"]')!==null;
 frame.setAttribute('sandbox',typeof onSelect==='function'||trustedCalculation||trustedFilter||trustedTable||trustedWizard||trustedConfigurator||trustedProgram||trustedNavigation?'allow-scripts':'');
 const policy=parsed.createElement('meta');policy.httpEquiv='Content-Security-Policy';policy.content=previewPolicy;
 if(typeof onSelect==='function'||trustedCalculation||trustedFilter||trustedTable||trustedWizard||trustedConfigurator||trustedProgram||trustedNavigation){channel=Array.from(win.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');policy.content=previewPolicy.replace("script-src 'none'","script-src 'nonce-"+channel+"'");}
 parsed.head.prepend(policy);
 const style=parsed.createElement('style');style.textContent=css.replace(/</g,'\\3c ');parsed.head.append(style);
 if(typeof onSelect==='function'){
  const selectionStyle=parsed.createElement('style');selectionStyle.textContent=visualPreviewCss;parsed.head.append(selectionStyle);
  const script=parsed.createElement('script');script.setAttribute('nonce',channel);script.textContent=visualPreviewScript(channel,visualLanguage,initialVisualScroll);parsed.body.append(script);
 }
 if(trustedNavigation){
  const script=parsed.createElement('script');script.setAttribute('nonce',channel);script.textContent='('+navigationRuntime.toString()+')('+JSON.stringify(channel)+','+JSON.stringify(anchor)+');';parsed.body.append(script);
  const css=parsed.createElement('style');css.textContent='a[data-xs-preview-nav]{cursor:pointer}a[data-xs-preview-nav]:focus-visible{outline:2px solid currentColor;outline-offset:3px}';parsed.head.append(css);
 }
 if(trustedCalculation){const script=parsed.createElement('script');script.setAttribute('nonce',channel);script.textContent=files['xs-calculation.js'];parsed.body.append(script)}
 if(trustedFilter){const script=parsed.createElement('script');script.setAttribute('nonce',channel);script.textContent=html.includes('data-xs-filter-page-size=')?filterScriptV2:filterScript;parsed.body.append(script)}
 if(trustedProgram){const script=parsed.createElement('script');script.setAttribute('nonce',channel);const graphs=[...parsed.querySelectorAll('section[data-xs-program]')].map(b=>JSON.parse(b.getAttribute('data-xs-program')));script.textContent=graphs.some(hasNumericFunctions)?programScriptV3:graphs.some(hasTypedInputs)?programScriptV2:programScript;parsed.body.append(script);if(trustedRoute){const transfer=parsed.createElement('script');transfer.setAttribute('nonce',channel);const targets=previewTypedTargets(document,files,page),localTyped=[...parsed.querySelectorAll('section[data-xs-program]')].some(b=>{const g=JSON.parse(b.getAttribute('data-xs-program'));return g.link&&hasTypedInputs(g)});transfer.textContent=localTyped||Object.keys(targets).length?previewTypedTransferScript(channel,transferHash,targets):previewTransferScript(channel,transferHash);parsed.body.append(transfer)}}
 if(trustedConfigurator){const script=parsed.createElement('script');script.setAttribute('nonce',channel);script.textContent=configuratorScript;parsed.body.append(script)}
 if(trustedWizard){const script=parsed.createElement('script');script.setAttribute('nonce',channel);script.textContent=wizardScript;parsed.body.append(script)}
 if(trustedTable){const script=parsed.createElement('script');script.setAttribute('nonce',channel);script.textContent=tableSortScript;parsed.body.append(script)}
 frame.style.width=widths[device]+'px';frame.srcdoc='<!doctype html>'+parsed.documentElement.outerHTML;
 return {page,device,width:widths[device],pages:[...pages],interactive:trustedCalculation||trustedFilter||trustedTable||trustedWizard||trustedConfigurator||trustedProgram};
 }
 const initial=render();container.append(frame);
 const visualMessage=(type,id)=>{if(disposed||typeof onSelect!=='function'||!Number.isSafeInteger(id)||id<0||id>=4000)return false;frame.contentWindow?.postMessage({type,channel,id},'*');return true};
 return Object.freeze({initial,currentProductIndex(){return productIndex},setCatalogPreview(value){catalogPreview=value;productIndex=null;if(isBusinessPreviewPage(document,files,page))return render()},highlightVisual(id){return visualMessage('xsus-visual-highlight',id)},beginVisualEdit(id){return visualMessage('xsus-visual-begin-edit',id)},select(path){if(!pages.includes(path))throw TypeError('Unknown page');page=path;anchor='';productIndex=null;transferHash='';return render()},resize(value){if(!Object.hasOwn(widths,value))throw TypeError('Unknown device');device=value;return render()},dispose(){disposed=true;win.removeEventListener('message',receive);frame.remove()}});
}
