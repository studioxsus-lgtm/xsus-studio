import {inspectVisualPage,editVisualElement,reorderVisualElement,addVisualSection,visualPreviewFiles,visualStyleOptions,internalTarget} from './visual-editor.mjs?v=104';
import {createBrowserPreview} from './browser-preview.mjs?v=104';
const L={
 'Visual editor':['Editori vizual','Éditeur visuel'],
 'Click an element in the preview or choose it below. Changes remain private until you save. Use Design and photos to rename the website or replace a photo.':['Shtyp një element në parapamje ose zgjidhe më poshtë. Ndryshimet mbeten private derisa t’i ruash. Për emrin e website-it ose zëvendësimin e fotos, përdor Dizajni dhe fotot.','Cliquez sur un élément de l’aperçu ou sélectionnez-le ci-dessous. Les modifications restent privées jusqu’à l’enregistrement. Pour renommer le site ou remplacer une photo, utilisez Design et photos.'],
 'Drag the handles to reorder sections or cards in the same group. Double-click editable text or choose Edit directly. Enter applies the draft; Escape cancels.':['Tërhiq dorezat për të renditur seksionet ose kartat brenda të njëjtit grup. Shtyp dy herë tekstin ose zgjidh Modifiko direkt. Enter zbaton draftin; Escape anulon.','Glissez les poignées pour réordonner les sections ou cartes du même groupe. Double-cliquez sur le texte ou choisissez Modifier directement. Entrée applique le brouillon ; Échap annule.'],
 'Edit directly':['Modifiko direkt','Modifier directement'],
 'Editing text in preview. Press Enter to apply or Escape to cancel.':['Po modifikon tekstin në parapamje. Shtyp Enter për ta zbatuar ose Escape për ta anuluar.','Modification du texte dans l’aperçu. Appuyez sur Entrée pour appliquer ou Échap pour annuler.'],
 'Protected generated element. Use the dedicated editor.':['Element i gjeneruar i mbrojtur. Përdor editorin përkatës.','Élément généré protégé. Utilisez son éditeur dédié.'],
 'Section or card moved.':['Seksioni ose karta u zhvendos.','Section ou carte déplacée.'],
 'Page to edit':['Faqja për modifikim','Page à modifier'],'Element':['Elementi','Élément'],'Preview size':['Madhësia e parapamjes','Taille de l’aperçu'],
 'Desktop':['Kompjuter','Ordinateur'],'Tablet':['Tabletë','Tablette'],'Mobile':['Telefon','Mobile'],
 'Content':['Përmbajtja','Contenu'],'Element text':['Teksti i elementit','Texte de l’élément'],'Photo description':['Përshkrimi i fotos','Description de la photo'],'Link destination':['Faqja e destinacionit','Page de destination'],'Apply content':['Zbato përmbajtjen','Appliquer le contenu'],
 'Appearance':['Pamja','Apparence'],'Alignment':['Rreshtimi','Alignement'],'Text size':['Madhësia e tekstit','Taille du texte'],'Text weight':['Trashësia e tekstit','Graisse du texte'],'Color treatment':['Ngjyrat','Couleurs'],'Spacing':['Hapësirat','Espacement'],'Corners':['Këndet','Coins'],'Layout':['Organizimi','Disposition'],'Photo frame':['Formati i fotos','Format de la photo'],'Photo width':['Gjerësia e fotos','Largeur de la photo'],
 'Default':['Origjinali','Original'],'Left':['Majtas','Gauche'],'Center':['Në qendër','Centré'],'Right':['Djathtas','Droite'],'Small':['I vogël','Petit'],'Regular':['Normal','Normal'],'Large':['I madh','Grand'],'Extra large':['Shumë i madh','Très grand'],'Bold':['I trashë','Gras'],'Accent text':['Tekst me ngjyrë theksuese','Texte accentué'],'Panel':['Panel','Panneau'],'Accent background':['Sfond me ngjyrë theksuese','Fond accentué'],'Compact':['Kompakt','Compact'],'Roomy':['I gjerë','Spacieux'],'Square':['Këndor','Carré'],'Rounded':['I rrumbullakosur','Arrondi'],'One column':['Një kolonë','Une colonne'],'Two columns':['Dy kolona','Deux colonnes'],'Three columns':['Tri kolona','Trois colonnes'],'Wide':['Horizontal','Horizontal'],'Square photo':['Katror','Carré'],'Portrait':['Vertikal','Vertical'],'Fit whole photo':['Shfaq gjithë foton','Afficher toute la photo'],'Half':['Gjysma','Moitié'],'Three quarters':['Tri të katërtat','Trois quarts'],'Full width':['E gjithë gjerësia','Pleine largeur'],
 'Structure':['Struktura','Structure'],'Move up':['Lëviz lart','Déplacer vers le haut'],'Move down':['Lëviz poshtë','Déplacer vers le bas'],'Remove section or card':['Hiq seksionin ose kartën','Retirer la section ou la carte'],'Add section':['Shto seksion','Ajouter une section'],'Section heading':['Titulli i seksionit','Titre de la section'],'Section text':['Teksti i seksionit','Texte de la section'],
 'Undo visual change':['Zhbëj ndryshimin','Annuler la modification'],'Redo visual change':['Ribëj ndryshimin','Rétablir la modification'],'Discard draft':['Anulo draftin','Abandonner le brouillon'],'Save visual changes':['Ruaj ndryshimet vizuale','Enregistrer les modifications visuelles'],
 'Unsaved visual changes':['Ndryshime vizuale të paruajtura','Modifications visuelles non enregistrées'],'Visual version saved.':['Versioni vizual u ruajt.','Version visuelle enregistrée.'],'No pending changes.':['Nuk ka ndryshime në pritje.','Aucune modification en attente.'],'Unable to edit this source. Use Source code for unsupported markup.':['Ky kod nuk modifikohet vizualisht. Përdor Kodin burimor për elementet e pambështetura.','Cette source ne peut pas être modifiée visuellement. Utilisez le code source pour le balisage non pris en charge.'],'Source changed. Refresh or reopen the project.':['Kodi ndryshoi. Rifresko ose rihap projektin.','La source a changé. Actualisez ou rouvrez le projet.'],'Unable to save. Draft retained.':['Nuk u ruajt. Drafti u mbajt.','Échec de l’enregistrement. Brouillon conservé.'],'Saving visual version…':['Po ruhet versioni vizual…','Enregistrement de la version visuelle…'],'Save or discard this visual draft before other source edits.':['Ruaj ose anulo këtë draft para ndryshimeve të tjera të kodit.','Enregistrez ou abandonnez ce brouillon avant les autres modifications du code.'],'Choose an internal page':['Zgjidh një faqe të website-it','Choisissez une page interne']
};
const styleLabels={align:['Alignment',{default:'Default',left:'Left',center:'Center',right:'Right'}],size:['Text size',{default:'Default',small:'Small',regular:'Regular',large:'Large',xl:'Extra large'}],weight:['Text weight',{default:'Default',regular:'Regular',bold:'Bold'}],tone:['Color treatment',{default:'Default','accent-text':'Accent text',surface:'Panel','accent-block':'Accent background'}],spacing:['Spacing',{default:'Default',compact:'Compact',roomy:'Roomy'}],corners:['Corners',{default:'Default',square:'Square',rounded:'Rounded'}],layout:['Layout',{default:'Default',one:'One column',two:'Two columns',three:'Three columns'}],'image-frame':['Photo frame',{default:'Default',wide:'Wide',square:'Square photo',portrait:'Portrait',contain:'Fit whole photo'}],'image-width':['Photo width',{default:'Default',half:'Half','three-quarters':'Three quarters',full:'Full width'}]};
const same=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);
export function mountVisualEditor({document,container,workspace,isBlocked=()=>false,onDraftChange=()=>{},onBusy=()=>{}}){
 if(typeof workspace?.replaceAndSave!=='function')return {render(){},translate(){},dispose(){}};
 const t=k=>(document.documentElement.lang==='sq'?L[k]?.[0]:document.documentElement.lang==='fr'?L[k]?.[1]:k)??k;
 const make=(tag,label)=>{const e=document.createElement(tag);if(label){e.dataset.veCopy=label;e.textContent=t(label)}return e};
 const field=(title,e)=>{const l=make('label');l.append(make('span',title),e);return l};
 const button=label=>{const b=make('button',label);b.type='button';return b};
 const opt=(value,copy,raw=false)=>{const o=make('option',raw?null:copy);o.value=String(value);if(raw)o.textContent=copy;return o};
 const pane=make('details');pane.className='studio-visual-editor';pane.hidden=true;
 const status=make('p');status.setAttribute('role','status');
 const help=make('p','Click an element in the preview or choose it below. Changes remain private until you save. Use Design and photos to rename the website or replace a photo.');
 const dragHelp=make('p','Drag the handles to reorder sections or cards in the same group. Double-click editable text or choose Edit directly. Enter applies the draft; Escape cancels.');dragHelp.className='studio-ve-drag-help';
 const page=make('select'),element=make('select'),device=make('select');for(const [v,k] of [['desktop','Desktop'],['tablet','Tablet'],['mobile','Mobile']])device.append(opt(v,k));device.value=document.defaultView.matchMedia?.('(max-width:640px)').matches?'mobile':'desktop';
 const selection=make('div');selection.className='studio-ve-toolbar';selection.append(field('Page to edit',page),field('Element',element),field('Preview size',device));
 const preview=make('div');preview.className='studio-ve-preview';
 const content=make('details'),appearance=make('details'),structure=make('details');content.open=true;appearance.open=true;
 content.append(make('summary','Content'));appearance.append(make('summary','Appearance'));structure.append(make('summary','Structure'));
 const text=make('textarea');text.maxLength=2000;text.rows=3;const textField=field('Element text',text);
 const alt=make('input');alt.maxLength=150;const altField=field('Photo description',alt);
 const link=make('select'),linkField=field('Link destination',link),apply=button('Apply content'),directEdit=button('Edit directly');
 const contentGrid=make('div');contentGrid.className='studio-ve-controls';contentGrid.append(textField,altField,linkField,apply,directEdit);content.append(contentGrid);
 const controls=make('div');controls.className='studio-ve-controls';appearance.append(controls);const styleSelects={};
 for(const [group,values] of Object.entries(visualStyleOptions)){const select=make('select'),[label,copy]=styleLabels[group];for(const v of values)select.append(opt(v,copy[v]));const wrap=field(label,select);controls.append(wrap);styleSelects[group]={select,wrap};select.addEventListener('change',()=>operation({kind:'style',group,value:select.value}))}
 const up=button('Move up'),down=button('Move down'),remove=button('Remove section or card'),add=button('Add section');
 const heading=make('input'),body=make('textarea');heading.maxLength=150;body.maxLength=2000;body.rows=3;
 const structGrid=make('div');structGrid.className='studio-ve-controls';structGrid.append(up,down,remove,field('Section heading',heading),field('Section text',body),add);structure.append(structGrid);
 const undo=button('Undo visual change'),redo=button('Redo visual change'),discard=button('Discard draft'),save=button('Save visual changes');save.className='studio-ve-save';
 const actions=make('div');actions.className='studio-ve-actions';actions.append(undo,redo,discard,save);
 pane.append(make('summary','Visual editor'),help,dragHelp,selection,preview,content,appearance,structure,actions,status);container.insertBefore(pane,container.querySelector('.xsus-web-workspace'));
 let disposed=false,busy=false,key=null,base=null,files=null,selected=0,list=[],history=[],future=[],view=null,lastPreview=null,dirty=false,inlineEditing=false,notifiedDraft=false,statusKey='',scrollPositions=new Map();
 const guardUnload=event=>{if(dirty||inlineEditing){event.preventDefault();event.returnValue=''}};document.defaultView.addEventListener('beforeunload',guardUnload);
 const say=k=>{statusKey=k;status.textContent=t(k)};
 function notifyDraft(){const active=dirty||inlineEditing;if(active!==notifiedDraft){notifiedDraft=active;onDraftChange(active)}}
 function setDirty(value){dirty=value;notifyDraft()}
 function setInline(value){inlineEditing=value;notifyDraft()}
 function clearPreview(){view?.dispose();view=null;lastPreview=null;preview.replaceChildren()}
 function initialize(s){const previous=page.value;const sameProject=base?.id===s.id;base={id:s.id,version:s.revision,revision:s.source?.revision,files:s.source?.files??{}};files={...base.files};history=[];future=[];selected=0;scrollPositions=new Map();setInline(false);setDirty(false);clearPreview();page.replaceChildren(...Object.keys(files).filter(p=>p.endsWith('.html')).map(p=>opt(p,p,true)));page.value=sameProject&&Object.hasOwn(files,previous)?previous:'index.html'}
 function refreshPreview(){
  if(!pane.open||!files||!list.length)return clearPreview();
  const next=JSON.stringify([page.value,device.value,document.documentElement.lang,files[page.value],files['design.css']]);if(next===lastPreview){view?.highlightVisual(selected);return}
  const currentPage=page.value;
  clearPreview();try{view=createBrowserPreview({document,container:preview,files:visualPreviewFiles(files,currentPage,selected),initialPage:currentPage,initialDevice:device.value,initialVisualScroll:scrollPositions.get(currentPage)??0,visualLanguage:document.documentElement.lang,
   onSelect:id=>{if(blocked()||inlineEditing||!list.some(e=>e.id===id))return;selected=id;render(true)},
   onVisualEdit:(id,value)=>{if(blocked()||!list.some(e=>e.id===id&&e.text!==null)){setInline(false);render(true);return}selected=id;setInline(false);say(dirty?'Unsaved visual changes':'No pending changes.');operation({kind:'text',value});render(true)},
   onVisualState:(active,id)=>{if(active&&(blocked()||!list.some(e=>e.id===id&&e.text!==null)))return;if(active)selected=id;setInline(active);say(active?'Editing text in preview. Press Enter to apply or Escape to cancel.':dirty?'Unsaved visual changes':'No pending changes.');render(true)},
   onVisualReorder:(from,to,placement)=>{if(blocked()||inlineEditing)return;try{const r=reorderVisualElement(files,currentPage,from,to,placement);if(r.files!==files)record(r.files,{id:r.selected})}catch{say('Unable to edit this source. Use Source code for unsupported markup.')}},
   onVisualScroll:top=>{scrollPositions.set(currentPage,top)}
  });preview.querySelector('iframe').title=t('Visual editor');lastPreview=next}catch{clearPreview();say('Unable to edit this source. Use Source code for unsupported markup.')}
 }
 function render(force=false){
  if(disposed)return;const s=workspace.snapshot(),next=s.id?s.id+':'+s.revision+':'+s.source?.revision:null;
  if(next!==key){const wasDirty=dirty;key=next;initialize(s);if(wasDirty&&!busy)say('Source changed. Refresh or reopen the project.');else if(!busy)say('')}
  pane.hidden=!s.id;if(!s.id||!pane.open)return;
  const previous=selected;
  try{list=inspectVisualPage(files,page.value)}catch{list=[];say('Unable to edit this source. Use Source code for unsupported markup.')}
  if(!list.some(e=>e.id===selected))selected=list[0]?.id??0;
  element.replaceChildren(...list.map(d=>opt(d.id,d.tag.toUpperCase()+(d.label?' · '+d.label:' #'+(d.id+1)),true)));element.value=String(selected);
  const d=list.find(e=>e.id===selected),locked=inlineEditing||busy||s.busy||s.dirty||!!s.proposal||isBlocked()||!d;
  page.disabled=inlineEditing||busy||s.busy||s.dirty||!!s.proposal||isBlocked();element.disabled=locked;device.disabled=busy||inlineEditing;
  textField.hidden=d?.text===null||!d;altField.hidden=d?.alt===null||!d;linkField.hidden=d?.href===null||!d;
  if(force||previous!==selected||!text.matches(':focus'))text.value=d?.text??'';
  if(force||previous!==selected||!alt.matches(':focus'))alt.value=d?.alt??'';
  link.replaceChildren(opt('','Choose an internal page'),...Object.keys(files).filter(p=>p.endsWith('.html')).map(p=>opt(p,p,true)));const currentLink=internalTarget(page.value,d?.href,files);if(currentLink.includes('#'))link.append(opt(currentLink,currentLink,true));link.value=currentLink;
  text.disabled=alt.disabled=link.disabled=locked;directEdit.disabled=locked||d?.text===null;directEdit.hidden=d?.text===null||!d;apply.disabled=locked||(!d||d.text===null&&d.alt===null&&d.href===null);
  for(const [g,{select,wrap}] of Object.entries(styleSelects)){select.disabled=locked;select.value=d?.styles[g]??'default';wrap.hidden=!d?.groups.includes(g)}
  if(d?.protected&&!dirty&&!busy)say('Protected generated element. Use the dedicated editor.');else if(statusKey==='Protected generated element. Use the dedicated editor.')say('');
  up.disabled=locked||!d?.canMoveUp;down.disabled=locked||!d?.canMoveDown;remove.disabled=locked||!d?.canRemove;heading.disabled=body.disabled=add.disabled=locked;
  undo.disabled=locked||!history.length;redo.disabled=locked||!future.length;discard.disabled=busy||inlineEditing||!dirty;save.disabled=locked||!dirty;
  refreshPreview();
 }
 function record(next,preference){
  if(same(files,next))return;
  history.push({files,selected,page:page.value});if(history.length>30)history.shift();future=[];files=next;
  if(Number.isInteger(preference?.id))selected=preference.id;else if(preference!==undefined){const items=inspectVisualPage(files,page.value);const found=items.find(d=>d.tag===preference.tag&&d.label===preference.label);if(found)selected=found.id}
  setDirty(!same(base.files,files));say(dirty?'Unsaved visual changes':'No pending changes.');render(true)
 }
 function blocked(){const s=workspace.snapshot();return disposed||busy||isBlocked()||s.busy||s.dirty||!!s.proposal}
 function operation(op){
  if(blocked()||inlineEditing)return;
  try{
   if(op.kind==='move'){
    const d=list.find(e=>e.id===selected),group=list.filter(e=>d?.moveGroup!==null&&e.moveGroup===d?.moveGroup),i=group.indexOf(d),target=group[i+(op.direction==='up'?-1:1)];if(!target)return;
    const r=reorderVisualElement(files,page.value,selected,target.id,op.direction==='up'?'before':'after');record(r.files,{id:r.selected})
   }else record(editVisualElement(files,page.value,selected,op))
  }catch{say('Unable to edit this source. Use Source code for unsupported markup.')}
 }
 directEdit.addEventListener('click',()=>{if(!blocked())view?.beginVisualEdit(selected)});
 apply.addEventListener('click',()=>{if(blocked())return;const d=list.find(o=>o.id===selected);if(!d)return;try{
  let next=files;
  if(d.text!==null&&text.value.trim()!==d.text)next=editVisualElement(next,page.value,selected,{kind:'text',value:text.value});
  if(d.alt!==null&&alt.value.trim()!==d.alt)next=editVisualElement(next,page.value,selected,{kind:'alt',value:alt.value});
  if(d.href!==null&&link.value&&link.value!==internalTarget(page.value,d.href,files))next=editVisualElement(next,page.value,selected,{kind:'link',value:link.value});record(next)
 }catch{say('Unable to edit this source. Use Source code for unsupported markup.')}});
 up.addEventListener('click',()=>operation({kind:'move',direction:'up'}));down.addEventListener('click',()=>operation({kind:'move',direction:'down'}));remove.addEventListener('click',()=>operation({kind:'remove'}));
 add.addEventListener('click',()=>{if(blocked())return;try{record(addVisualSection(files,page.value,heading.value,body.value),{tag:'section',label:heading.value.trim().replace(/\s+/g,' ').slice(0,70)});heading.value=body.value=''}catch{say('Unable to edit this source. Use Source code for unsupported markup.')}});
 function historyStep(from,to){if(blocked())return;const item=from.pop();if(!item)return;to.push({files,selected,page:page.value});files=item.files;selected=item.selected;if(Object.hasOwn(files,item.page))page.value=item.page;setDirty(!same(base.files,files));say(dirty?'Unsaved visual changes':'No pending changes.');render(true)}
 undo.addEventListener('click',()=>historyStep(history,future));redo.addEventListener('click',()=>historyStep(future,history));discard.addEventListener('click',()=>{initialize(workspace.snapshot());say('No pending changes.');render(true)});
 save.addEventListener('click',async()=>{if(!dirty||inlineEditing||busy||isBlocked())return;const s=workspace.snapshot();if(s.id!==base.id||s.revision!==base.version||s.source.revision!==base.revision){say('Source changed. Refresh or reopen the project.');return}
  busy=true;onBusy(true);say('Saving visual version…');render();
  try{await workspace.replaceAndSave(files,base.revision,base.version);if(!disposed){initialize(workspace.snapshot());say('Visual version saved.')}}
  catch{if(!disposed)say('Unable to save. Draft retained.')}
  finally{busy=false;onBusy(false);render(true)}
 });
 pane.addEventListener('toggle',()=>{if(!pane.open&&inlineEditing){pane.open=true;return}if(pane.open)render(true);else clearPreview()});page.addEventListener('change',()=>{selected=0;render(true)});element.addEventListener('change',()=>{selected=Number(element.value);render(true)});device.addEventListener('change',()=>render());
 const off=workspace.subscribe(()=>render());render();
 return {render,translate(){for(const e of pane.querySelectorAll('[data-ve-copy]'))e.textContent=t(e.dataset.veCopy);say(statusKey);render(true)},dispose(){disposed=true;off();document.defaultView.removeEventListener('beforeunload',guardUnload);clearPreview();pane.remove()}}
}
