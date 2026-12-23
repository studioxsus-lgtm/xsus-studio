import {savedLinked} from "./linked-schema.js";
import {withStructure} from "./business-structure.js";
import {createProjectPageDataSync} from './project-page-data-sync.js';
import {attachProjectPageRuntimeBridge} from './project-page-runtime-bridge.js';
import {createPreviewDataChannel} from './project-data-preview-session.js';
import { registerRefreshState, saveRefreshState, readWorkspacePart, currentWorkspaceOwner } from './refresh-state.js?v=20261122-unified2';
import { t } from './i18n/language-manager.js?v=20261119-r2';
import { renderVisualDesign, handleVisualDesignClick, handleVisualDesignInput } from './visual-editor.js';
import { $, $$, state, refreshIcons } from './state.js';
import {loadPreviewCloudData,queuePreviewCloudSave} from './preview-cloud-storage.js?v=20261123-cloud1';

// Independent, local-only design samples. Nothing is executed, compiled, or persisted.
const samples = {
  'App.jsx': `export default function App() {\n  return (\n    <main className="app">\n      <h1>Welcome to My App</h1>\n      <p>Build something great.</p>\n      <button>Explore</button>\n    </main>\n  );\n}`,
  'styles.css': `.app {\n  padding: 32px;\n  font-family: Inter, sans-serif;\n}\n.app h1 {\n  color: #17243a;\n}\nbutton {\n  background: #2563eb;\n  color: white;\n}`,
  'components/Header.jsx': `export function Header() {\n  return (\n    <header>\n      <strong>My App</strong>\n      <nav>Home · Explore</nav>\n    </header>\n  );\n}`,
  'package.json': `{\n  "name": "xsus-design-sample",\n  "private": true,\n  "version": "0.0.0-demo"\n}`
};
let generatedHtml = null;
let generatedFiles = null;
let activeDataBridge=null;
// Explicit opt-in; do not migrate existing preview records silently.
function runtimeContext(){
 if(!generatedFiles||!generatedFiles['main.js'].includes('xsus-page-data-v1'))return null;
 const builder=readWorkspacePart('builder');
 const session=builder?.sessions?.find(s=>s.id===builder.activeId);
 if(!currentWorkspaceOwner()||!session?.accountProject?.id||session.accountProject.runtimeDataEnabled!==true)return null;
 if(!['index.html','styles.css','main.js'].every(k=>session.generatedFiles?.[k]===generatedFiles[k]))return null;
 const doc=new DOMParser().parseFromString(generatedFiles['index.html'],'text/html');
 const pages=[...doc.querySelectorAll('section[data-section]')].map(s=>({id:s.dataset.section,fields:[...s.querySelectorAll('form input[name],form textarea[name]')].map(f=>({id:f.name,type:f.localName==='textarea'?'textarea':f.type,required:f.required}))}));
 return {projectId:session.accountProject.id,pages};
}

// Isolated preview data store. It never modifies generated source files or account projects.
function previewDataKey(){
 if(!generatedFiles)return null;
 const linked=savedLinked(generatedFiles);
 // Each V4 project has its own random namespace, preserved on page additions.
 const source=linked?linked.namespace:generatedFiles['index.html']+'\\0'+generatedFiles['main.js'];
 let h=2166136261;
 for(let i=0;i<source.length;i++)h=Math.imul(h^source.charCodeAt(i),16777619);
 return 'xsus-app:preview-records:v2:'+(h>>>0).toString(16);
}
const cloudChecked=new Set();
function restorePreviewFromCloud(key,files){
 if(!key||cloudChecked.has(key))return;
 cloudChecked.add(key);
 void loadPreviewCloudData(key).then(payload=>{
  if(!payload||previewDataKey()!==key||generatedFiles!==files)return;
  // Local browser data always wins; never overwrite an existing local snapshot.
  try{
   if(localStorage.getItem(key)!==null)return;
   localStorage.setItem(key,JSON.stringify(payload));
   generatedHtml=assembleGeneratedPreview();
   renderEditor();
  }catch{}
 }).catch(error=>console.warn('[xsus-preview-cloud-load]',error?.message||'unavailable'));
}
function injectPreviewDataStore(doc){
 const key=previewDataKey();
 if(!key)return;
 let saved={};
 try{const v=JSON.parse(localStorage.getItem(key)||'null');if(v&&typeof v==='object'&&!Array.isArray(v))saved=v;}catch{}
 const script=doc.createElement('script');
 script.textContent='('+function(initial,key){
  const state={items:initial.items&&typeof initial.items==='object'?initial.items:{},actions:Array.isArray(initial.actions)?initial.actions.slice(-100):[]};
  const publish=()=>parent.postMessage({type:'xsus-preview-data-v2',key,state},'*');
  const storage={
   getItem(k){k=String(k);return Object.prototype.hasOwnProperty.call(state.items,k)?state.items[k]:null;},
   setItem(k,v){state.items[String(k)]=String(v);publish();},
   removeItem(k){delete state.items[String(k)];publish();},
   clear(){state.items={};publish();},
   key(i){return Object.keys(state.items)[i]??null;},
   get length(){return Object.keys(state.items).length;}
  };
  try{Object.defineProperty(window,'localStorage',{configurable:true,get:()=>storage});}catch{}
  // Form-driven apps which only keep records in memory need a replay journal.
  const match=el=>/^(add record|add task|add|save record|create task|shto|shto detyrë)$/i.test((el.textContent||el.value||'').trim());
  let replay=false;
  document.addEventListener('click',event=>{
   if(replay)return;
   const button=event.target.closest('button,input[type=submit]');
   if(!button||!match(button))return;
   const inputs=[...document.querySelectorAll('input:not([type=hidden]),select,textarea')];
   const values=inputs.map((el,i)=>({i,value:el.value,checked:el.checked}));
   if(!values.some(x=>x.value))return;
   state.actions.push({values});
   if(state.actions.length>100)state.actions.shift();
   publish();
  },true);
  window.addEventListener('load',()=>{
   if(!state.actions.length||Object.keys(state.items).length)return;
   setTimeout(()=>{
    replay=true;
    try{
     for(const action of state.actions){
      const inputs=[...document.querySelectorAll('input:not([type=hidden]),select,textarea')];
      for(const field of action.values||[]){
       const el=inputs[field.i];if(!el)continue;
       el.value=field.value;
       if(el.type==='checkbox'||el.type==='radio')el.checked=!!field.checked;
       el.dispatchEvent(new Event('input',{bubbles:true}));
       el.dispatchEvent(new Event('change',{bubbles:true}));
      }
      const button=[...document.querySelectorAll('button,input[type=submit]')].find(match);
      button?.click();
     }
    }catch{}finally{replay=false;}
   },150);
  },{once:true});
 }.toString()+')('+JSON.stringify(saved)+','+JSON.stringify(key)+');';
 doc.head.append(script);
}
window.addEventListener('message',event=>{
 const frame=document.querySelector('[data-generated-preview]');
 if(!frame||event.source!==frame.contentWindow||event.origin!=='null')return;
 const payload=event.data;
 if(payload?.type!=='xsus-preview-data-v2'||payload.key!==previewDataKey())return;
 try{
  const value=JSON.stringify(payload.state);
  if(value.length<=100000){localStorage.setItem(payload.key,value);queuePreviewCloudSave(payload.key,payload.state);}
 }catch{}
});
const generatedCsp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
function assembleGeneratedPreview(){
 if(!generatedFiles)return generatedHtml;
 const doc=new DOMParser().parseFromString(generatedFiles['index.html'],'text/html');
 doc.querySelectorAll('script,link,iframe,object,embed,base,meta[http-equiv],meta[name="xsus-page-channel"]').forEach(node=>node.remove());
 doc.querySelectorAll('*').forEach(node=>{for(const attr of [...node.attributes])if(/^on/i.test(attr.name)||['src','srcset','srcdoc','formaction','target'].includes(attr.name.toLowerCase())||(node.localName==='a'&&attr.name.toLowerCase()==='href'))node.removeAttribute(attr.name);});
 const csp=doc.createElement('meta');csp.httpEquiv='Content-Security-Policy';csp.content=generatedCsp;doc.head.prepend(csp);
 const style=doc.createElement('style');style.textContent=generatedFiles['styles.css'];doc.head.append(style);
 injectPreviewDataStore(doc);
 const script=doc.createElement('script');script.textContent=generatedFiles["styles.css"].includes("--xs-view:")?withStructure(generatedFiles["main.js"]):generatedFiles["main.js"];doc.body.append(script);
 return '<!doctype html>'+doc.documentElement.outerHTML;
}
export function getGeneratedPreviewHtml(){return generatedHtml;}
export function showGeneratedFiles(files,openPreview=true){
 if(!files||!['index.html','styles.css','main.js'].every(p=>typeof files[p]==='string'&&files[p].length<=250000))throw new TypeError('Invalid build files');
 generatedFiles=Object.fromEntries(['index.html','styles.css','main.js'].map(p=>[p,files[p]]));
 generatedHtml=assembleGeneratedPreview();
 restorePreviewFromCloud(previewDataKey(),generatedFiles);
 currentFile='index.html';
 renderEditor();
 if(openPreview){updateMode('preview');$('[data-mobile="editor"]')?.click();}
}

const previewTasks = new Map();
window.addEventListener('message', event => {
  const frame = document.querySelector('[data-generated-preview]');
  if (!frame || event.source !== frame.contentWindow || event.origin !== 'null') return;
  const message = event.data;
  if (message?.type === 'xsus-board-state' && frame.dataset.board === message.board && Array.isArray(message.tasks)) {
    previewTasks.set(message.board, message.tasks);
    saveRefreshState('boards');
  }
});

export function showGeneratedHtml(html, openPreview = false) {
  if (html !== generatedHtml) {
    generatedFiles = null;
    generatedHtml = html;
    currentFile = html === null ? 'App.jsx' : 'index.html';
    renderEditor();
  }
  if (openPreview) {
    updateMode('preview');
    $('[data-mobile="editor"]')?.click();
    $('[data-mode="preview"]')?.focus();
  }
}

const fileContent = () => generatedFiles ? generatedFiles[currentFile] : (generatedHtml ?? samples[currentFile]);

let currentFile = 'App.jsx';
let explorerOpen = true;
let splitRatio = 50;
let previewScale = 100;
let showGrid = false;
let selectedElement = 'Hero Section';
const escapeHtml = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ui = value => escapeHtml(t(value));
const icon = name => `<i data-lucide="${name}"></i>`;
function fileTree() {
  return `<aside class="file-explorer ${explorerOpen ? '' : 'is-collapsed'}" aria-label="${ui(generatedHtml ? 'EXPLORER' : 'Demo file explorer')}"><div class="explorer-title">${icon('folder-tree')} <span>${ui('EXPLORER')}</span><button type="button" class="editor-mini" data-editor-action="toggle-explorer" aria-label="${ui('Toggle file explorer')}">${icon(explorerOpen?'panel-left-close':'panel-left-open')}</button></div>${explorerOpen ? `<div class="explorer-group">${icon('folder-open')} <span>${generatedHtml ? 'HTML' : ui('MY APP / DEMO')}</span></div>${(generatedFiles ? ['index.html','styles.css','main.js'] : generatedHtml ? ['index.html'] : Object.keys(samples)).map(name=>`<button type="button" class="explorer-file ${currentFile===name?'selected':''}" data-file="${escapeHtml(name)}">${icon(name.endsWith('.css')?'file-type':'file-code-2')}<span>${escapeHtml(name)}</span></button>`).join('')}<div class="explorer-foot">${generatedFiles ? 'Editable generated files' : ui(generatedHtml ? 'READ ONLY' : 'Local samples · Read only')}</div>` : ''}</aside>`;
}
function codePane() {
  const content = escapeHtml(fileContent());
  const numbered = content.split('\n').map((line,index)=>`<div class="code-line"><span class="line-number">${index+1}</span><span>${line || ' '}</span></div>`).join('');
  return `<section class="advanced-code-pane" aria-label="${generatedHtml ? 'index.html' : ui('Code editor sample')}">${fileTree()}<div class="code-main"><div class="file-tabs"><span class="file-tab active">${icon('file-code-2')} ${escapeHtml(currentFile)} <span class="file-readonly">${generatedFiles ? 'EDITABLE' : ui('READ ONLY')}</span></span><button type="button" class="editor-mini" data-editor-action="copy-code" title="${ui(generatedHtml ? 'Copy' : 'Copy demo code')}" aria-label="${ui(generatedHtml ? 'Copy' : 'Copy demo code')}">${icon('copy')}</button></div>${generatedFiles ? `<textarea data-generated-source aria-label="Edit ${escapeHtml(currentFile)}" spellcheck="false" style="display:block;width:100%;min-height:380px;flex:1;background:#0b1529;color:#e7f2ff;border:1px solid #354665;padding:16px;font:13px/1.55 monospace;resize:vertical">${content}</textarea><button type="button" data-editor-action="apply-generated" style="margin:8px;padding:9px 14px">Apply changes to Preview</button>` : `<div class="code-sample" role="region" tabindex="0" aria-label="${ui(generatedHtml ? 'READ ONLY' : 'Read-only sample code')}">${numbered}</div>`}<div class="code-footer">${icon('shield-check')} ${generatedHtml ? 'index.html' : ui('Design sample · No code execution')}</div></div></section>`;
}
function canvas() {
  if (generatedHtml) return `<iframe sandbox="" data-generated-preview title="${ui('Starter app preview')}" class="app-canvas ${state.device}" style="--preview-scale:${previewScale/100};height:100%;min-height:16rem;border:0"></iframe>`;
  return `<div class="app-canvas ${state.device === 'desktop' ? '' : state.device}" style="--preview-scale:${previewScale/100}"><div class="canvas-header">My App <span style="font-weight:400;font-size:10px">Home · Explore</span></div><div class="canvas-hero"><h3>Welcome to My App</h3><p>A beautiful starting point for your next application.</p><span>Explore Now</span></div><div class="canvas-cards"><div></div><div></div><div></div><div></div></div></div>`;
}
function previewPane() {
  return `<section class="advanced-preview-pane" aria-label="${ui('Static application preview')}"><div class="preview-toolbar"><span>${icon('eye')} ${ui('Preview')} · ${ui(state.device)}</span><div class="preview-controls"><button class="editor-mini" type="button" data-editor-action="zoom-out" aria-label="${ui('Zoom out')}">${icon('minus')}</button><span>${previewScale}%</span><button class="editor-mini" type="button" data-editor-action="zoom-in" aria-label="${ui('Zoom in')}">${icon('plus')}</button><button class="editor-mini ${showGrid?'active':''}" type="button" data-editor-action="grid" aria-label="${ui('Toggle preview grid')}" aria-pressed="${showGrid}">${icon('grid-2x2')}</button></div></div><div class="advanced-preview-surface ${showGrid?'with-grid':''}">${canvas()}</div><div class="preview-note">${ui(generatedHtml ? 'Starter app preview' : 'Static mockup · Device width simulation only')}</div></section>`;
}
function modeContent() {
  if(state.mode==='split') return `<div class="advanced-split" style="--split-ratio:${splitRatio}%"><div class="split-cell">${codePane()}</div><div class="split-divider" role="separator" tabindex="0" aria-label="${ui('Resize code and preview panels')}" aria-orientation="vertical" aria-valuenow="${splitRatio}" aria-valuemin="30" aria-valuemax="70" title="${ui('Drag to resize · Arrow keys to adjust')}"></div><div class="split-cell">${previewPane()}</div></div>`;
  if(state.mode==='code') return `<div class="advanced-single">${codePane()}</div>`;
  if(state.mode==='preview') return `<div class="advanced-single">${previewPane()}</div>`;
  return renderVisualDesign();
}
export function renderEditor() {
  const target = $('#editorBody');
  if(!target) return;
  activeDataBridge?.close();activeDataBridge=null;
  target.innerHTML = modeContent();
  // Bind to the newly rendered button itself; the editor subtree is replaced on each mode change.
  const applyButton=target.querySelector('[data-editor-action="apply-generated"]');
  if(applyButton){
    applyButton.disabled=false;
    applyButton.style.cssText='display:block;width:calc(100% - 16px);margin:8px;min-height:44px;padding:10px 14px;border:1px solid #47b6ee;border-radius:8px;background:#2563eb;color:#fff;cursor:pointer;pointer-events:auto;position:relative;z-index:2;opacity:1';
    applyButton.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();applyGeneratedChanges();});
  }
  const preview = target.querySelector('[data-generated-preview]');
  if (preview) {
    if(generatedFiles) generatedHtml=assembleGeneratedPreview();
    if (generatedHtml.includes('<meta http-equiv="Content-Security-Policy"')) {
      preview.setAttribute('sandbox', 'allow-scripts allow-forms allow-downloads');
    }
    const id = generatedHtml.match(/<html lang="en" data-board="([a-f0-9-]+)"/)?.[1];
    if (id) preview.dataset.board = id;
    const saved = previewTasks.get(id);
    const runtime=runtimeContext();
    if(runtime){
      const channel=createPreviewDataChannel();
      const doc=new DOMParser().parseFromString(generatedHtml,'text/html');
      const meta=doc.createElement('meta');meta.name='xsus-page-channel';meta.content=channel;doc.head.prepend(meta);
      const sync=createProjectPageDataSync(runtime);
      preview.addEventListener('load',()=>{
        if(!preview.isConnected){sync.close();return;}
        activeDataBridge=attachProjectPageRuntimeBridge({frame:preview,sync,channel});
      },{once:true});
      preview.srcdoc='<!doctype html>'+doc.documentElement.outerHTML;
    }else preview.srcdoc = saved ? generatedHtml.replace('<html lang="en"', () =>
      '<html lang="en" data-tasks="' + encodeURIComponent(JSON.stringify(saved)) + '"') : generatedHtml;
  }
  refreshIcons();
}
function updateMode(mode) {
  state.mode=mode;
  $$('[data-mode]').forEach(button=>{const selected=button.dataset.mode===mode;button.classList.toggle('active',selected);button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;});
  renderEditor();
}
function updateDevice(device) {
  state.device=device;
  $$('[data-device]').forEach(button=>{const selected=button.dataset.device===device;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected));});
  renderEditor();
}
function toast(message) { const node = $('#toast'); if(node) { node.textContent=message; node.classList.add('show'); setTimeout(()=>node.classList.remove('show'),2600); } }
function targetValueForGenerated(){return $('#editorBody')?.querySelector('[data-generated-source]')?.value ?? null;}
function persistGeneratedSource(checkpoint=false){
  if(!generatedFiles)return false;
  const source=targetValueForGenerated();
  if(source===null||source.length>250000)return false;
  generatedFiles[currentFile]=source;
  generatedHtml=assembleGeneratedPreview();
  document.dispatchEvent(new CustomEvent('xsus:generated-files-updated',{detail:{
    files:Object.fromEntries(Object.entries(generatedFiles)),
    html:generatedHtml,
    checkpoint
  }}));
  return true;
}
function applyGeneratedChanges(){
  if(!generatedFiles){toast('Generate an app before editing');return;}
  try{
    if(!persistGeneratedSource(true)){toast('Unable to save source changes');return;}
    updateMode('preview');
    toast('Changes applied to Preview');
  }catch(error){
    console.error('[xsus-editor-apply]',error);
    toast('Preview update failed');
  }
}
function onEditorClick(event) {
  if (event.target.closest('[data-visual-action], [data-visual-add], [data-visual-select]')) { handleVisualDesignClick(event); renderEditor(); return; }
  const file=event.target.closest('[data-file]');
  if(file){currentFile=file.dataset.file;renderEditor();return;}
  const action=event.target.closest('[data-editor-action]')?.dataset.editorAction;
  if(!action) return;
  if(action==='apply-generated'){applyGeneratedChanges();return;}
  if(action==='toggle-explorer') explorerOpen=!explorerOpen;
  if(action==='zoom-in') previewScale=Math.min(150,previewScale+10);
  if(action==='zoom-out') previewScale=Math.max(60,previewScale-10);
  if(action==='grid') showGrid=!showGrid;
  if(action==='copy-code') { if (!navigator.clipboard?.writeText) { toast(t('Copy unavailable in this browser')); return; } navigator.clipboard.writeText(fileContent()).then(()=>toast(t(generatedHtml ? 'Copied' : 'Demo code copied'))).catch(()=>toast(t('Copy unavailable in this browser')));return; }
  renderEditor();
}
export function initEditor() {
  registerRefreshState('boards', () => [...previewTasks], saved => {
    previewTasks.clear();
    for (const [id, tasks] of saved || []) previewTasks.set(id, tasks);
    renderEditor();
  });
  // Delegate toolbar actions so translated/re-rendered controls remain clickable.
  // Restrict handling to the editor toolbar, not controls inside generated apps.
  // Capture at document level: responsive/i18n rendering can replace the toolbar.
  // Handle each click once and keep generated iframe interactions isolated.
  document.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest('#editorPanel .editor-tools button[data-mode], #editorPanel .editor-tools button[data-device]') : null;
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    if (['split','code','design','preview'].includes(button.dataset.mode)) updateMode(button.dataset.mode);
    else if (['desktop','tablet','mobile'].includes(button.dataset.device)) updateDevice(button.dataset.device);
  }, true);
  const target=$('#editorBody');
  target?.addEventListener('click',event=>{
    const apply=event.target.closest('[data-editor-action="apply-generated"]');
    if(apply){event.preventDefault();applyGeneratedChanges();return;}
    onEditorClick(event);
  });
  target?.addEventListener('change',event=>{if(event.target.id==='demo-element')selectedElement=event.target.value; if(event.target.matches('[data-visual-input]')) {handleVisualDesignInput(event);renderEditor();}});
  target?.addEventListener('input',event=>{if(event.target.matches('[data-generated-source]')){try{persistGeneratedSource();}catch(error){console.error('[xsus-editor-autosave]',error);}return;}if(event.target.matches('[data-visual-range]')){handleVisualDesignInput(event);const node=target.querySelector('[data-visual-selected]');if(node)node.style.borderRadius=event.target.value+'px';}});
  target?.addEventListener('keydown',event=>{if(!event.target.matches('.split-divider'))return;if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();splitRatio=Math.max(30,Math.min(70,splitRatio+(event.key==='ArrowRight'?5:-5)));renderEditor();target.querySelector('.split-divider')?.focus();}});
  let dragging=false;
  target?.addEventListener('pointerdown',event=>{if(!event.target.matches('.split-divider'))return;dragging=true;event.target.setPointerCapture(event.pointerId);});
  target?.addEventListener('pointermove',event=>{if(!dragging)return;const split=target.querySelector('.advanced-split');if(!split)return;const rect=split.getBoundingClientRect();splitRatio=Math.max(30,Math.min(70,Math.round((event.clientX-rect.left)/rect.width*100)));split.style.setProperty('--split-ratio',`${splitRatio}%`);const divider=split.querySelector('.split-divider');divider?.setAttribute('aria-valuenow',String(splitRatio));});
  target?.addEventListener('pointerup',()=>{dragging=false;});
  target?.addEventListener('pointercancel',()=>{dragging=false;});
  renderEditor();
}

document.addEventListener('xsus:language-changed', () => renderEditor());
document.addEventListener('xsus:runtime-project-linked',()=>renderEditor());
document.addEventListener('xsus:workspace-owner',()=>{activeDataBridge?.close();activeDataBridge=null;});
