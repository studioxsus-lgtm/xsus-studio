import {studioText,localizeStudio} from './studio-language.mjs?v=184';
import {createBrowserPreview} from './browser-preview.mjs?v=194';

const widths=Object.freeze({desktop:1280,tablet:768,mobile:390});
// Preserve the simulated CSS viewport on narrow screens by scaling its outer frame, not its logical width.
export function fullPreviewGeometry(device,availableWidth,availableHeight){
 const width=Object.hasOwn(widths,device)?widths[device]:null;
 if(!width||!Number.isFinite(availableWidth)||!Number.isFinite(availableHeight)||availableWidth<=0||availableHeight<=0)return null;
 const scale=Math.min(1,availableWidth/width),height=Math.max(1,Math.floor(availableHeight/scale));
 return {width,height,scale,displayWidth:width*scale,displayHeight:height*scale};
}
export function mountFullPreview({document,onClose=()=>{}}){
 const win=document.defaultView,t=k=>studioText(document,k);
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy){e.dataset.copy=copy;e.textContent=t(copy)}return e};
 const dialog=make('dialog');dialog.className='xsus-full-preview';
 const header=make('header'),title=make('h2','Full screen preview'),tools=make('div'),page=make('select'),device=make('select'),closeButton=make('button','Close preview'),note=make('p','Preview only. Click the website menu or use the page selector.'),status=make('p'),surface=make('div'),stage=make('div');
 header.className='xsus-full-preview-header';tools.className='xsus-full-preview-tools';note.className='xsus-full-preview-note';status.className='xsus-full-preview-status';status.setAttribute('role','status');
 surface.className='xsus-full-preview-surface';stage.className='xsus-full-preview-stage';surface.append(stage);
 closeButton.type='button';closeButton.className='xsus-full-preview-close';page.dataset.labelKey='Preview page';device.dataset.labelKey='Preview device';
 function field(key,input){const label=make('label');label.append(make('span',key),input);return label}
 for(const d of Object.keys(widths)){const o=make('option',d);o.value=d;device.append(o)}
 const size=make('output');size.className='xsus-full-preview-size';
 tools.append(field('Preview page',page),field('Preview device',device),size,closeButton);header.append(title,tools);
 dialog.append(header,note,status,surface);document.body.append(dialog);
 let view=null,observer=null,disposed=false,active=false;
 function translate(){localizeStudio(document,dialog);dialog.setAttribute('aria-label',t('Full screen preview'));const frame=stage.querySelector('iframe');if(frame)frame.title=t('Full screen preview')}
 function fit(){
  if(!dialog.open||!view||disposed)return;
  const frame=stage.querySelector('iframe'),g=fullPreviewGeometry(device.value,surface.clientWidth,surface.clientHeight);
  if(!frame||!g)return;
  stage.style.width=g.displayWidth+'px';stage.style.height=g.displayHeight+'px';
  frame.style.maxWidth='none';frame.style.width=g.width+'px';frame.style.height=g.height+'px';frame.style.transform='scale('+g.scale+')';
  size.textContent=g.width+' px';frame.title=t('Full screen preview');
 }
 function release(){
  if(!active)return;active=false;observer?.disconnect();observer=null;view?.dispose();view=null;
  stage.replaceChildren();stage.style.width=stage.style.height='';page.replaceChildren();status.textContent='';onClose();
 }
 function close(){if(dialog.open)dialog.close();release()}
 function action(fn){try{fn();status.textContent='';fit()}catch{status.textContent=t('Preview unavailable')}}
 page.addEventListener('change',()=>action(()=>view?.select(page.value)));
 device.addEventListener('change',()=>action(()=>view?.resize(device.value)));
 closeButton.addEventListener('click',close);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 dialog.addEventListener('close',()=>{if(!dialog.open)release()});
 win.addEventListener('resize',fit);
 translate();
 return Object.freeze({
  open({files,initialPage='index.html',initialDevice='desktop',catalogPreview=null,initialProduct=null}){
   if(disposed||dialog.open||typeof dialog.showModal!=='function')throw Error('Full screen preview unavailable');
   try{
    const requestedPage=Object.hasOwn(files,initialPage)&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(initialPage)?initialPage:'index.html';
    const requestedDevice=Object.hasOwn(widths,initialDevice)?initialDevice:'desktop';
    // Build the selected page once, before appending the iframe. Rapid srcdoc
    // replacements on startup can race in Chromium and leave a stale frame.
    view=createBrowserPreview({document,container:stage,files,catalogPreview,initialProduct,initialPage:requestedPage,initialDevice:requestedDevice,linkNavigation:true,onNavigate(path){page.value=path;fit()}});active=true;
    for(const path of view.initial.pages){const option=make('option');option.value=path;option.textContent=path;page.append(option)}
    page.value=view.initial.page;device.value=view.initial.device;
    size.textContent=widths[device.value]+' px';translate();dialog.showModal();closeButton.focus();fit();
    if(typeof win.ResizeObserver==='function'){observer=new win.ResizeObserver(fit);observer.observe(surface)}
    win.requestAnimationFrame?.(fit);
   }catch(error){if(dialog.open)dialog.close();release();throw error}
  },
  setCatalogPreview(value){if(active&&view&&dialog.open)action(()=>view.setCatalogPreview(value))},
  isOpen:()=>dialog.open,
  close,translate,dispose(){if(disposed)return;close();disposed=true;win.removeEventListener('resize',fit);dialog.remove()}
 });
}
