import {studioText,localizeStudio} from './studio-language.mjs?v=184';
import {mountFullPreview} from './full-preview-view.mjs?v=194';
import {isCatalogPage,isBusinessPreviewPage,isSectorModelPage,readCatalogPreview} from './catalog-preview.mjs?v=194';
import {catalogModels,modelCommands,modelCopy} from './catalog-models.mjs?v=192';
import {createBrowserPreview} from './browser-preview.mjs?v=194';
export function mountWorkspaceView({document,container,workspace,app=null,onDraftChange=()=>{},onPreviewPageChange=()=>{},onCatalogModels=null}={}){
 if(!document||!container||!workspace)throw TypeError('Invalid workspace view');
 const t=key=>studioText(document,key);
 const make=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e};
 const root=make('section');root.className='xsus-web-workspace';
 const toolbar=make('div'),files=make('select'),pageSelect=make('select'),devices=make('select'),source=make('textarea'),status=make('p'),preview=make('div'),save=make('button','Save'),refresh=make('button','Preview'),fullButton=make('button','Full screen preview');
 const codePanel=make('details'),codeSummary=make('summary','Source code'),codeToolbar=make('div');codePanel.className='studio-code-panel';codeSummary.dataset.copy='Source code';codeToolbar.className='studio-code-toolbar';preview.className='studio-preview-surface';toolbar.className='studio-preview-toolbar';pageSelect.dataset.labelKey='Preview page';
 files.dataset.labelKey='Source file';devices.dataset.labelKey='Preview device';source.dataset.labelKey='Source code';status.setAttribute('role','status');
 for(const d of ['desktop','tablet','mobile']){const o=make('option',d);o.dataset.copy=d;o.value=d;devices.append(o)}
 for(const b of [save,refresh,fullButton])b.type='button';
 save.dataset.copy='Save';refresh.dataset.copy='Preview';fullButton.dataset.copy='Full screen preview';fullButton.className='studio-full-preview-button';
 devices.value=document.defaultView.matchMedia?.('(max-width: 640px)').matches?'mobile':'desktop';
 const modelButton=make('button');modelButton.type='button';modelButton.className='studio-catalog-model-button';modelButton.hidden=true;toolbar.append(pageSelect,devices,refresh,fullButton,modelButton);codeToolbar.append(files,save);codePanel.append(codeSummary,codeToolbar,source);root.append(toolbar,codePanel,status,preview);container.append(root);
 let selected=null,previewPage=null,view=null,disposed=false,localDirty=false,lastId=null,lastPreviewKey=null,lastFocusKey=null;
 const win=document.defaultView;
 let timer=null,locked=false,saving=false,failure='',fullKey=null;
 let catalogKey=null,catalogState=null,catalogSequence=0;
 const eligible=s=>app?.operations&&s.id&&s.revision&&!s.dirty&&Object.keys(s.source?.files??{}).some(p=>isBusinessPreviewPage(document,s.source.files,p));
 const scope=s=>eligible(s)?JSON.stringify([s.id,s.revision,s.source?.revision]):null;
 function paintCatalog(value){catalogState=value;renderModelButton();if(view){try{view.setCatalogPreview(value)}catch{status.textContent=t('Preview unavailable')}}full.setCatalogPreview(value)}
 async function refreshCatalog(force=false){const s=workspace.snapshot(),key=scope(s);if(disposed||(!force&&key===catalogKey))return;catalogKey=key;const seq=++catalogSequence;if(!key){paintCatalog(null);return}catalogState={status:'loading'};renderModelButton();if(force)paintCatalog(catalogState);try{const allowSector=Object.keys(s.source?.files??{}).some(p=>isSectorModelPage(document,s.source.files,p));const result=await readCatalogPreview(app,s.id,s.revision,{allowSector});if(!disposed&&seq===catalogSequence&&scope(workspace.snapshot())===key)paintCatalog(result)}catch{if(!disposed&&seq===catalogSequence&&scope(workspace.snapshot())===key)paintCatalog({status:'error'})}}
 const full=mountFullPreview({document,onClose(){fullKey=null;if(fullButton.isConnected&&!fullButton.disabled)fullButton.focus()}});
 function modelContext(){const s=workspace.snapshot(),files=s.source?.files??{},path=previewPage;
  if(typeof onCatalogModels!=='function'||!s.id||!s.revision||s.dirty||s.busy||localDirty||saving||locked||s.proposal||catalogState?.status!=='ready'||catalogState.catalogEnabled===false||catalogState.items.length||!path||!isCatalogPage(path,files[path]))return null;
  const lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(files[path])?.[1]??'en';
  const models=catalogModels(document,files,path,lang);return models.length?{id:s.id,revision:s.revision,lang,models}:null;
 }
 function renderModelButton(){const c=modelContext();modelButton.hidden=!c;modelButton.disabled=!c;modelButton.textContent=modelCopy[document.documentElement.lang]?.prepare??modelCopy.en.prepare}
 modelButton.addEventListener('click',()=>{const c=modelContext();if(c)onCatalogModels({...c,prompt:modelCommands(c.models,c.lang)})});
 const fullSnapshotKey=s=>JSON.stringify([s.id,s.revision,s.source?.revision]);
 function cancelTimer(){clearTimeout(timer);timer=null}
 function schedule(){
   cancelTimer();
   if(!disposed&&!locked&&!saving&&!failure&&win.navigator.onLine)
     timer=setTimeout(persist,1500);
 }
 function guardUnload(event){
   if(localDirty||workspace.snapshot().dirty){event.preventDefault();event.returnValue=''}
 }
 function offline(){cancelTimer();render(workspace.snapshot())}
 function online(){render(workspace.snapshot());if(localDirty||workspace.snapshot().dirty)schedule()}
 win.addEventListener('beforeunload',guardUnload);
 win.addEventListener('online',online);
 win.addEventListener('offline',offline);
 function showPreview(s){if(!s.source||!selected)return;view?.dispose();view=createBrowserPreview({document,container:preview,files:s.source.files,catalogPreview:catalogState,initialPage:previewPage||'index.html',initialDevice:devices.value,linkNavigation:true,canNavigate:()=>!disposed&&!locked&&!localDirty&&!saving&&!workspace.snapshot().busy,onNavigate(path){previewPage=path;pageSelect.value=path;onPreviewPageChange(s.id,path);renderModelButton();lastPreviewKey=JSON.stringify([s.id,s.revision,s.source.revision,previewPage,devices.value])}});lastPreviewKey=JSON.stringify([s.id,s.revision,s.source.revision,previewPage,devices.value]);renderModelButton();}
 function render(s){if(disposed)return;void refreshCatalog();const paths=Object.keys(s.source?.files??{});if(s.id!==lastId){failure='';lastPreviewKey=null;localDirty=false;selected=null;previewPage=null;lastFocusKey=null;codePanel.open=false;lastId=s.id;view?.dispose();view=null}
 if(!paths.includes(selected))selected=paths.includes('index.html')?'index.html':paths[0]??null;
 const pages=paths.filter(path=>path.endsWith('.html'));const focusKey=s.focus&&pages.includes(s.focus.path)?JSON.stringify([s.id,s.revision,s.focus.path,s.focus.kind,s.focus.name]):null;if(focusKey&&focusKey!==lastFocusKey&&!localDirty){previewPage=s.focus.path;selected=s.focus.path}lastFocusKey=focusKey;if(!pages.includes(previewPage))previewPage=pages.includes('index.html')?'index.html':pages[0]??null;
 pageSelect.replaceChildren(...pages.map(p=>{const o=make('option',p);o.value=p;return o}));pageSelect.value=previewPage??'';
 files.replaceChildren(...paths.map(p=>{const o=make('option',p);o.value=p;return o}));files.value=selected??'';
 if(!localDirty)source.value=selected?s.source.files[selected]:'';
 const blocked=locked||s.busy||saving;
 source.disabled=files.disabled=!selected||blocked;pageSelect.disabled=!previewPage||blocked;
 save.disabled=blocked||(!localDirty&&!s.dirty)||!win.navigator.onLine;
 refresh.disabled=!selected||blocked||localDirty;
 fullButton.disabled=!previewPage||blocked||localDirty||s.dirty;fullButton.hidden=!previewPage;
 if(full.isOpen()&&(fullButton.disabled||fullSnapshotKey(s)!==fullKey))full.close();
 status.textContent=!win.navigator.onLine?t('Offline'):saving?t('Saving…'):failure||(
   s.busy?t('Working…'):localDirty||s.dirty?t('Unsaved changes'):s.revision?t('Saved · Version')+' '+s.revision:'');
 renderModelButton();
 if(selected&&!s.busy&&!localDirty&&JSON.stringify([s.id,s.revision,s.source.revision,previewPage,devices.value])!==lastPreviewKey){try{showPreview(s)}catch{status.textContent=t('Preview unavailable')}}
 }
 function action(fn){try{fn()}catch{status.textContent='Operation failed'}}
 source.addEventListener('input',()=>{localDirty=true;failure='';onDraftChange(true);render(workspace.snapshot());schedule()});
 files.addEventListener('change',()=>{if(localDirty){files.value=selected;status.textContent=t('Save changes before switching files');return}selected=files.value;const s=workspace.snapshot();if(selected.endsWith('.html')){previewPage=selected;onPreviewPageChange(s.id,previewPage)}render(s)});
 pageSelect.addEventListener('change',()=>{previewPage=pageSelect.value;const s=workspace.snapshot();action(()=>{showPreview(s);onPreviewPageChange(s.id,previewPage)})});
 async function persist(){
   cancelTimer();
   if(disposed||locked||saving||workspace.snapshot().busy||!win.navigator.onLine)return;
   saving=true;failure='';
   try{
     const current=workspace.snapshot();
     if(localDirty){
       workspace.edit('update',selected,source.value,current.source.revision);
       localDirty=false;onDraftChange(false);
     }
     if(workspace.snapshot().dirty)await workspace.save();
   }catch(error){
     failure=error?.status===409?t('Revision conflict · Your changes are still open'):
       t('Save failed')+' · '+t({401:'Sign in again',413:'Project too large',507:'Storage quota exceeded'}[error?.status]??'Check the connection and retry');
   }finally{saving=false;if(!disposed)render(workspace.snapshot())}
 }
 save.addEventListener('click',persist);
 refresh.addEventListener('click',()=>action(()=>{void refreshCatalog(true);showPreview(workspace.snapshot())}));
 fullButton.addEventListener('click',()=>{const s=workspace.snapshot();if(disposed||fullButton.disabled||!s.source)return;
  try{fullKey=fullSnapshotKey(s);full.open({files:s.source.files,catalogPreview:catalogState,initialPage:previewPage,initialProduct:view?.currentProductIndex(),initialDevice:devices.value})}
  catch{fullKey=null;status.textContent=t('Preview unavailable')}
 });
 devices.addEventListener('change',()=>action(()=>view?.resize(devices.value)));
 let previousDirty=false;
 const off=workspace.subscribe(s=>{
   const becameDirty=s.dirty&&!previousDirty;
   previousDirty=s.dirty;
   render(s);
   if(becameDirty&&!s.busy)schedule();
 });render(workspace.snapshot());
 return Object.freeze({refreshCatalog(){return refreshCatalog(true)},currentPreviewPath(){return previewPage},previewPath(path){const s=workspace.snapshot();if(disposed||locked||saving||s.busy||s.dirty||localDirty||!path?.endsWith('.html')||!Object.hasOwn(s.source?.files??{},path))return false;previewPage=path;pageSelect.value=path;action(()=>{showPreview(s);onPreviewPageChange(s.id,previewPage)});preview.scrollIntoView?.({block:'start'});return true},translate(){localizeStudio(document,root);full.translate();render(workspace.snapshot())},setLocked(value){locked=value;if(value)cancelTimer();else if(localDirty||workspace.snapshot().dirty)schedule();render(workspace.snapshot())},dispose(){disposed=true;catalogSequence++;catalogState=null;cancelTimer();win.removeEventListener('beforeunload',guardUnload);win.removeEventListener('online',online);win.removeEventListener('offline',offline);off();full.dispose();view?.dispose();root.remove()}});
}
