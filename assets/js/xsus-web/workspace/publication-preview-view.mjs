import {fullPreviewGeometry} from './full-preview-view.mjs?v=21';
const widths=['desktop','tablet','mobile'];
const labels={
 'Real publication preview':['Parapamje reale e publikimit','Aperçu réel de publication'],
 'Private preview. Use the page selector to navigate. Forms cannot send requests.':['Parapamje private. Zgjidh faqen nga lista. Formularët nuk dërgojnë kërkesa.','Aperçu privé. Choisissez la page dans la liste. Les formulaires ne transmettent aucune demande.'],
 'Page':['Faqja','Page'],'Device':['Pajisja','Appareil'],'desktop':['Kompjuter','Ordinateur'],'tablet':['Tablet','Tablette'],'mobile':['Telefon','Téléphone'],
 'Close preview':['Mbyll parapamjen','Fermer l’aperçu'],'Retry':['Riprovo','Réessayer'],
 'Loading the visitor view…':['Po ngarkohet pamja e vizitorit…','Chargement de la vue visiteur…'],
 'Preview unavailable. Close and refresh publication checks if data changed.':['Parapamja nuk është e disponueshme. Mbylle dhe rifresko kontrollin nëse të dhënat kanë ndryshuar.','Aperçu indisponible. Fermez et actualisez la vérification si les données ont changé.']
};
export function mountPublicationPreview({document,fetchPage,onClose=()=>{}}){
 const win=document.defaultView,t=k=>(labels[k]?.[document.documentElement.lang==='sq'?0:document.documentElement.lang==='fr'?1:-1]??k);
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy){e.dataset.previewCopy=copy;e.textContent=t(copy)}return e};
 const dialog=make('dialog');dialog.className='xsus-full-preview xsus-publication-preview';
 const header=make('header'),title=make('h2','Real publication preview'),tools=make('div'),page=make('select'),device=make('select'),closeButton=make('button','Close preview'),retry=make('button','Retry'),note=make('p','Private preview. Use the page selector to navigate. Forms cannot send requests.'),status=make('p'),surface=make('div'),stage=make('div'),size=make('output');
 header.className='xsus-full-preview-header';tools.className='xsus-full-preview-tools';note.className='xsus-full-preview-note';status.className='xsus-full-preview-status';status.setAttribute('role','status');surface.className='xsus-full-preview-surface';stage.className='xsus-full-preview-stage';size.className='xsus-full-preview-size';surface.append(stage);
 closeButton.type=retry.type='button';retry.hidden=true;
 function field(copy,input){const label=make('label');label.append(make('span',copy),input);return label}
 for(const d of widths){const o=make('option',d);o.value=d;device.append(o)}
 tools.append(field('Page',page),field('Device',device),size,retry,closeButton);header.append(title,tools);dialog.append(header,note,status,surface);document.body.append(dialog);
 let active=null,sequence=0,observer=null,disposed=false,statusKey='';
 function setStatus(k){statusKey=k;status.textContent=t(k)}
 function translate(){for(const e of dialog.querySelectorAll('[data-preview-copy]'))e.textContent=t(e.dataset.previewCopy);dialog.setAttribute('aria-label',t('Real publication preview'));const f=stage.querySelector('iframe');if(f)f.title=t('Real publication preview');setStatus(statusKey)}
 function fit(){if(!active||!dialog.open)return;const frame=stage.querySelector('iframe'),g=fullPreviewGeometry(device.value,surface.clientWidth,surface.clientHeight);if(!frame||!g)return;stage.style.width=g.displayWidth+'px';stage.style.height=g.displayHeight+'px';frame.style.width=g.width+'px';frame.style.height=g.height+'px';frame.style.transform='scale('+g.scale+')';size.textContent=g.width+' px'}
 function release(){if(!active)return;active=null;sequence++;observer?.disconnect();observer=null;stage.replaceChildren();page.replaceChildren();stage.style.width=stage.style.height='';setStatus('');retry.hidden=true;onClose()}
 function close(){if(dialog.open)dialog.close();release()}
 async function load(){
  const session=active;if(!session||!dialog.open)return;const seq=++sequence,path=page.value;stage.replaceChildren();setStatus('Loading the visitor view…');retry.hidden=true;
  try{
   const r=await fetchPage(session.id,{...session.input,path});
   if(disposed||active!==session||seq!==sequence||!dialog.open)return;
   const o=r?.options,i=session.input;
   if(r?.publicAccess!==false||r?.submissionsEnabled!==false||r.projectId!==session.id||r.path!==path||r.sourceRevision!==i.sourceRevision||r.operationsRevision!==i.operationsRevision||r.expectedRelease!==i.expectedRelease||!o||!['includeCatalog','includeOrders','indexable'].every(k=>o[k]===i[k])||typeof r.html!=='string'||r.html.length>2000000||!r.html.startsWith('<!doctype html>')||!r.html.includes('http-equiv="Content-Security-Policy"')||!r.html.includes("form-action 'none'"))throw Error('Invalid preview response');
   const frame=make('iframe');frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');frame.title=t('Real publication preview');frame.srcdoc=r.html;stage.append(frame);setStatus('');fit();win.requestAnimationFrame?.(fit)
  }catch{if(!disposed&&active===session&&seq===sequence){setStatus('Preview unavailable. Close and refresh publication checks if data changed.');retry.hidden=false}}
 }
 page.addEventListener('change',load);device.addEventListener('change',fit);retry.addEventListener('click',load);closeButton.addEventListener('click',close);dialog.addEventListener('cancel',e=>{e.preventDefault();close()});dialog.addEventListener('close',()=>{if(!dialog.open)release()});win.addEventListener('resize',fit);translate();
 return Object.freeze({open({id,input,pages}){
  if(disposed||active||!pages.includes('index.html')||typeof dialog.showModal!=='function')throw Error('Preview unavailable');
  active={id,input:{...input}};for(const path of pages){const o=make('option');o.value=path;o.textContent=path;page.append(o)}
  page.value='index.html';device.value='mobile';try{dialog.showModal();closeButton.focus();if(typeof win.ResizeObserver==='function'){observer=new win.ResizeObserver(fit);observer.observe(surface)}void load()}catch(e){release();throw e}
 },close,translate,dispose(){if(disposed)return;close();disposed=true;win.removeEventListener('resize',fit);dialog.remove()}});
}
