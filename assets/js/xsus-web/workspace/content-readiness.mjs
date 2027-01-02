// Read-only content checks of the saved source. Unlike the browser publication
// audit this does not prove rendered usability, business facts or backend behavior.
const copy={
 en:{title:'Content review before delivery',review:'pages to review',checked:'pages checked',pending:'Save or resolve pending changes before reviewing.',limit:'Some pages could not be inspected.',note:'This checks saved content only. Confirm business details and run the real publication checks before going live.',open:'Open page',real:'Open real publication checks',ok:'No obvious content issues found',empty:'Page has no body content beyond headings or navigation.',section:'Section has a heading but no content.',name:'Default project name or heading.',placeholder:'Placeholder text remains.',alt:'Image is missing alternative text.',sample:'Example or provisional content: confirm with the owner.',main:'Main content is missing or duplicated.',unknown:'Content inspection unavailable.'},
 sq:{title:'Kontrolli i përmbajtjes para dorëzimit',review:'faqe për shqyrtim',checked:'faqe të kontrolluara',pending:'Ruaj ose zgjidh ndryshimet në pritje para kontrollit.',limit:'Disa faqe nuk u kontrolluan.',note:'Kontrollohet vetëm përmbajtja e ruajtur. Konfirmo të dhënat e biznesit dhe bëj kontrollin real të publikimit para se faqja të dalë LIVE.',open:'Hap faqen',real:'Hap kontrollin real të publikimit',ok:'Nuk u gjetën probleme të dukshme të përmbajtjes',empty:'Faqja nuk ka përmbajtje përtej titujve ose navigimit.',section:'Seksioni ka titull, por nuk ka përmbajtje.',name:'Emër ose titull standard i projektit.',placeholder:'Ka ende tekst provizor për t’u plotësuar.',alt:'Imazhit i mungon përshkrimi alternativ.',sample:'Përmbajtje shembull ose provizore: konfirmoje me pronarin.',main:'Përmbajtja kryesore mungon ose është e dyfishuar.',unknown:'Kontrolli i përmbajtjes nuk është i disponueshëm.'},
 fr:{title:'Vérification du contenu avant livraison',review:'pages à vérifier',checked:'pages vérifiées',pending:'Enregistrez ou résolvez les modifications en attente avant la vérification.',limit:'Certaines pages n’ont pas pu être inspectées.',note:'Seul le contenu enregistré est inspecté. Confirmez les informations commerciales et effectuez les contrôles réels de publication avant la mise en ligne.',open:'Ouvrir la page',real:'Ouvrir les contrôles réels de publication',ok:'Aucun problème manifeste de contenu détecté',empty:'La page ne contient que des titres ou la navigation.',section:'La section a un titre mais aucun contenu.',name:'Nom ou titre de projet par défaut.',placeholder:'Il reste du texte à compléter.',alt:'Une image n’a pas de texte alternatif.',sample:'Exemple ou contenu provisoire : à confirmer avec le propriétaire.',main:'Le contenu principal est absent ou dupliqué.',unknown:'Vérification du contenu indisponible.'}
};
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
const fold=s=>clean(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const defaults=new Set(['new website','website i ri','nouveau site','nouveau site web']);
const placeholders=/\b(?:lorem ipsum|your text here|insert text here|tekst ketu|shkruaj tekstin ketu|texte a inserer|votre texte ici|a completer|to be filled in)\b/i;
const sample=/\b(?:examples to discuss with the business|modele per t.u diskutuar me biznesin|exemples a discuter avec le professionnel|sample products|produktet shembull|produits exemples|provisional prices|cmime provizore|prix provisoires)\b/i;
const functional='form,table,details,figure img,img,video,audio,[data-xs-component],[data-xs-program],[data-xs-calculation],[data-xs-collection]';
function hasBody(el){
 const clone=el.cloneNode(true);
 for(const child of clone.querySelectorAll('h1,h2,h3,h4,h5,h6,nav,script,style,template,[hidden],[aria-hidden=true]'))child.remove();
 // Links alone can be useful on intentionally navigational pages; avoid a
 // false empty diagnosis if there is another real interactive/visual element.
 if(clone.querySelector(functional))return true;
 for(const link of clone.querySelectorAll('a,button'))link.remove();
 return /[\p{L}\p{N}]/u.test(clean(clone.textContent));
}
export function inspectSavedContent(document,files){
 const paths=Object.keys(files??{}).filter(p=>/^[\w-]+(?:\/[\w-]+)*\.html$/i.test(p)).sort((a,b)=>a==='index.html'?-1:b==='index.html'?1:a.localeCompare(b));
 const rows=[];
 for(const path of paths.slice(0,100)){
  const source=files[path]; if(typeof source!=='string'||source.length>2_000_000){rows.push({path,issues:[{code:'unknown',count:1}],inspected:false});continue}
  // Template content is inert; never attach site markup or execute scripts.
  const template=document.createElement('template');template.innerHTML=source;
  const mains=template.content.querySelectorAll('main'),main=mains[0],issues=[];
  const add=(code,count=1)=>{if(count>0)issues.push({code,count})};
  if(mains.length!==1)add('main');
  if(main){
   if(!hasBody(main))add('empty');
   const headings=Array.from(main.querySelectorAll('h1,h2,h3')).filter(e=>defaults.has(fold(e.textContent)));add('name',headings.length);
   add('section',Array.from(main.querySelectorAll('section')).filter(e=>!e.hidden&&e.querySelector('h2,h3,h4')&&!hasBody(e)).length);
   const content=main.cloneNode(true);for(const n of content.querySelectorAll('script,style,template,nav,[hidden]'))n.remove();
   const walker=document.createTreeWalker(content,4),parts=[];while(walker.nextNode())parts.push(walker.currentNode.nodeValue);
   const text=fold(parts.join(' '));
   if(placeholders.test(text))add('placeholder');
   if(sample.test(text))add('sample');
   add('alt',Array.from(main.querySelectorAll('img')).filter(i=>!i.hasAttribute('alt')&&!i.closest('[hidden],[aria-hidden=true]')).length);
  }
  rows.push({path,issues,inspected:true});
 }
 return {rows,checked:rows.filter(r=>r.inspected).length,review:rows.filter(r=>r.issues.length).length,limited:paths.length===0||paths.length!==rows.length||rows.some(r=>!r.inspected)};
}
export function mountContentReadiness({document,container,onOpen=()=>{},onRealCheck=null}){
 const root=document.createElement('details'),summary=document.createElement('summary'),status=document.createElement('p'),note=document.createElement('p'),list=document.createElement('ul'),real=document.createElement('button');
 root.className='studio-editor-options studio-content-readiness';root.hidden=true;status.setAttribute('role','status');root.append(summary,status,note,list);real.type='button';real.hidden=typeof onRealCheck!=='function';if(!real.hidden){root.append(real);real.addEventListener('click',()=>{if(!real.disabled)onRealCheck()})}container.append(root);
 let cachedKey=null,displayKey=null,report=null,lastState=null;
 function render(s,{locale='en',blocked=false}={}){
  lastState=s;const t=copy[locale]??copy.en;root.hidden=!s?.id||!s.source;
  if(root.hidden){root.open=false;cachedKey=null;displayKey=null;report=null;list.replaceChildren();return}
  note.textContent=t.note;summary.textContent=t.title;real.textContent=t.real;real.disabled=true;
  if(blocked||s.busy||s.dirty||s.proposal||!s.revision){displayKey=null;status.textContent=t.pending;list.replaceChildren();return}
  real.disabled=false;const key=s.id+':'+s.revision;
  if(key!==cachedKey){report=inspectSavedContent(document,s.source.files);cachedKey=key}
  summary.textContent=t.title+' · '+report.review+' '+t.review;
  status.textContent=report.checked+' '+t.checked+(report.limited?' · '+t.limit:report.review===0?' · '+t.ok:'');
  const mode=key+':'+locale;if(displayKey===mode)return;displayKey=mode;
  list.replaceChildren(...report.rows.map(r=>{
   const li=document.createElement('li'),button=document.createElement('button'),detail=document.createElement('p');
   button.type='button';button.textContent=t.open+' · '+r.path;button.addEventListener('click',()=>{if(lastState?.id===s.id&&lastState?.revision===s.revision&&!lastState.dirty&&!lastState.proposal&&!lastState.busy)onOpen(r.path)});
   detail.textContent=r.issues.length?r.issues.map(i=>t[i.code]+(i.count>1?' ('+i.count+')':'')).join(' · '):t.ok;
   li.append(button,detail);return li
  }));
 }
 return {root,render,dispose(){root.remove()}};
}
