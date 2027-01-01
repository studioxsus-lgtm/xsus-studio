import {encodeCover} from './visual-identity.mjs?v=102';
import {checkMediaResponse,MEDIA_MAX_DATA,MEDIA_MAX_ITEMS} from './media-source.mjs?v=102';
import {parsePhotoInstruction,buildPhotoPlacement} from './prompt-photo-command.mjs?v=186';
import {createBrowserPreview} from './browser-preview.mjs?v=184';
const copy={
 add:['Add photo','Shto foto','Ajouter une photo'],
 drop:['Or drop a photo onto the AI field (JPG, PNG, WebP).','Ose tërhiq foton mbi fushën e AI (JPG, PNG, WebP).','Ou déposez une photo dans le champ IA (JPG, PNG, WebP).'],
 alt:['Photo description (alt text)','Përshkrimi i fotos (tekst alternativ)','Description de la photo (texte alternatif)'],
 remove:['Remove attachment','Hiq foton','Retirer la photo'],
 attached:['Photo attached locally. Name the exact page and location in your instruction.','Fotoja është bashkëngjitur lokalisht. Shkruaj emrin e faqes dhe vendin e saktë.','Photo jointe localement. Indiquez la page et l’emplacement exacts.'],
 example:['Place this photo on page "About us", in section "Our story", below the heading.','Vendose këtë foto në faqen "Rreth nesh", në seksionin "Kush jemi", poshtë titullit.','Place cette photo sur la page "À propos", dans la section "Notre histoire", sous le titre.'],
 examples:['Example of a photo instruction','Shembull udhëzimi për foton','Exemple de commande photo'],
 positions:['You can also say: as cover photo, in the gallery, at the top or at the bottom.','Mund të kërkosh edhe: si foto kryesore, në galeri, në fillim ose në fund.','Vous pouvez aussi dire : comme photo de couverture, dans la galerie, en haut ou en bas.'],
 preparing:['Preparing photo…','Po përgatitet fotoja…','Préparation de la photo…'],
 invalid:['Choose one JPG, PNG or WebP under 15 MB.','Zgjidh vetëm një foto JPG, PNG ose WebP nën 15 MB.','Choisissez une photo JPG, PNG ou WebP de moins de 15 Mo.'],
 clarify:['Name one existing page, optionally one non-functional section, and the position as in the example. Quote the names. No change was saved.','Shkruaj një faqe ekzistuese, nëse duhet një seksion përmbajtjeje, dhe pozicionin si në shembull. Emrat në thonjëza. Asgjë nuk u ruajt.','Indiquez une page existante, éventuellement une section de contenu et la position comme dans l’exemple. Aucun changement enregistré.'],
 description:['Enter a short description of the photo.','Shkruaj një përshkrim të shkurtër të fotos.','Saisissez une courte description de la photo.'],
 'after-heading':['Below the heading','Poshtë titullit','Sous le titre'],top:['At the top','Në fillim','En haut'],bottom:['At the bottom','Në fund','En bas'],cover:['Cover photo','Foto kryesore','Photo de couverture'],gallery:['Gallery','Galeria','Galerie'],logo:['Logo on all pages','Logo në të gjitha faqet','Logo sur toutes les pages'],
 review:['Review photo placement','Kontrollo vendosjen e fotos','Vérifier l’emplacement de la photo'],
 private:['Nothing is uploaded or saved until you approve.','Asgjë nuk ngarkohet ose ruhet derisa ta miratosh.','Rien n’est envoyé ni enregistré avant votre accord.'],
 approve:['Approve photo and save','Mirato foton dhe ruaj','Approuver la photo et enregistrer'],
 reject:['Cancel photo proposal','Anulo propozimin e fotos','Annuler la proposition photo'],
 saved:['Photo saved privately in the project and placed in the new website version. Publish separately if desired.','Fotoja u ruajt privatisht në projekt dhe u vendos në versionin e ri. Publikimi bëhet më vete.','Photo enregistrée en privé et insérée dans la nouvelle version. Publication séparée.'],
 failed:['Photo operation could not be completed. If the private upload succeeded, the photo remains in the library. Review the current version before retrying.','Veprimi nuk u përfundua. Nëse ngarkimi privat u krye, fotoja mbetet në bibliotekë. Kontrollo versionin aktual para se të provosh përsëri.','L’opération a échoué. Si l’import privé a réussi, la photo reste dans la bibliothèque. Vérifiez la version actuelle avant de réessayer.'],
 stale:['The project or instruction changed. Request a new photo preview.','Projekti ose udhëzimi ndryshoi. Kërko parapamje të re për foton.','Le projet ou la commande a changé. Demandez un nouvel aperçu.'],
 quota:['Photo library or project storage limit reached. Use a smaller image, or review the image library.','U arrit kufiri i bibliotekës ose hapësirës së projektit. Përdor një foto më të vogël ose kontrollo bibliotekën.','Limite de la bibliothèque ou du projet atteinte. Utilisez une image plus petite ou vérifiez la bibliothèque.'],
 nochange:['This photo is already placed there.','Fotoja është vendosur tashmë aty.','Cette photo est déjà insérée à cet endroit.']
};
export function mountPromptPhoto({document,container,prompt,app,isBlocked=()=>false,onBusy=()=>{},onChanged=()=>{},onApplied=()=>{},encode=encodeCover}){
 const workspace=app?.workspace;
 if(!app?.media||typeof workspace?.replaceAndSave!=='function')return {hasAttachment:()=>false,render(){},translate(){},dispose(){}};
 const t=k=>copy[k]?.[document.documentElement.lang==='sq'?1:document.documentElement.lang==='fr'?2:0]??k;
 const make=(tag,key)=>{const e=document.createElement(tag);if(key){e.dataset.photoCopy=key;e.textContent=t(key)}return e};
 const button=k=>{const b=make('button',k);b.type='button';return b};
 const root=make('div');root.className='studio-prompt-photo';root.hidden=true;
 const bar=make('div'),choose=button('add'),hint=make('small','drop'),file=make('input'),status=make('p'),attachment=make('div'),img=make('img'),description=make('input'),name=make('span'),remove=button('remove'),help=make('details'),helpTitle=make('summary','examples'),example=make('p','example'),positions=make('small','positions');
 bar.className='studio-photo-bar';attachment.className='studio-photo-attachment';file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;description.type='text';description.maxLength=150;status.setAttribute('role','status');
 img.alt='';img.loading='lazy';const label=make('label');label.append(make('span','alt'),description);attachment.append(img,name,label,remove);bar.append(choose,hint,file);help.append(helpTitle,example,positions);
 const review=make('section'),title=make('h3','review'),target=make('p'),notice=make('small','private'),surface=make('div'),approve=button('approve'),reject=button('reject'),actions=make('div');
 review.className='studio-photo-review';surface.className='studio-photo-preview';actions.className='studio-photo-actions';actions.append(approve,reject);review.append(title,target,notice,surface,actions);
 root.append(bar,attachment,help,status,review);container.insertBefore(root,prompt.nextSibling);
 let attached=null,pending=null,preview=null,project=null,disposed=false,working=false,statusKey='';
 const say=k=>{statusKey=k;status.textContent=t(k);status.hidden=!k};
 function clearPending(){preview?.dispose();preview=null;pending=null;surface.replaceChildren();review.hidden=true}
 function clearAttachment(){clearPending();attached=null;description.value='';name.textContent='';img.removeAttribute('src');file.value='';attachment.hidden=true;help.hidden=true}
 const current=()=>workspace.snapshot();
 const matches=s=>pending&&s.id===pending.id&&s.revision===pending.revision&&s.source?.revision===pending.sourceRevision&&!s.dirty&&!s.proposal&&prompt.value===pending.request;
 function render(){
  if(disposed)return;const s=current();
  if(s.id!==project){project=s.id;clearAttachment();say('')}
  root.hidden=!s.id||!s.revision||!s.source;
  if(pending&&!matches(s)&&!working){clearPending();say('stale')}
  const locked=working||s.busy||s.dirty||!!s.proposal||isBlocked()||root.hidden;
  choose.disabled=file.disabled=description.disabled=remove.disabled=approve.disabled=reject.disabled=locked;
  attachment.hidden=!attached;help.hidden=!attached;review.hidden=!pending;
  if(attached){img.src=attached.data;name.textContent=attached.name}
  if(pending)target.textContent=(pending.plan.placement==='logo'?'':pending.plan.path+' · ')+(pending.plan.section?pending.plan.section+' · ':'')+t(pending.plan.position??pending.plan.placement);
 }
 async function select(files){
  files=Array.from(files??[]);const before=current();if(disposed||working||isBlocked()||!before.id||before.busy||before.dirty||before.proposal)return;
  if(files.length!==1||!['image/jpeg','image/png','image/webp'].includes(files[0].type)||files[0].size<1||files[0].size>15000000){say('invalid');return}
  clearAttachment();working=true;onBusy(true);say('preparing');render();
  try{
   const data=await encode(files[0],document,{maxData:MEDIA_MAX_DATA});
   if(disposed||current().id!==before.id)return;
   attached={data,name:String(files[0].name).slice(0,200)};
   description.value=String(files[0].name).replace(/\.[^.]*$/,'').replace(/[_-]+/g,' ').replace(/[\u0000-\u001f]/g,'').trim().slice(0,150);
   say('attached');
  }catch{if(!disposed&&current().id===before.id)say('invalid')}
  finally{working=false;if(!disposed){onBusy(false);render()}}
 }
 function propose(){
  const s=current();clearPending();if(disposed||working||!attached||!s.id||s.busy||s.dirty||s.proposal)return;
  const alt=description.value.trim();if(!alt||/[\u0000-\u001f]/.test(alt)){say('description');description.focus();return}
  try{
   const plan=parsePhotoInstruction(document,s.source.files,prompt.value);
   const item={id:document.defaultView.crypto.randomUUID(),data:attached.data,alt};
   const files=buildPhotoPlacement(s.source.files,plan,item);
   pending={id:s.id,revision:s.revision,sourceRevision:s.source.revision,request:prompt.value,plan,item,files};
   preview=createBrowserPreview({document,container:surface,files,initialPage:plan.path,initialDevice:document.defaultView.matchMedia?.('(max-width: 640px)').matches?'mobile':'desktop'});
   say('');render();review.scrollIntoView?.({block:'nearest'});
  }catch(e){clearPending();say(e?.message==='No changes'||e?.message==='Media image already placed'?'nochange':e?.message==='Media page size exceeded'||e?.message==='Page is too large'?'quota':'clarify')}
 }
 async function accept(){
  const s=current();if(disposed||working||isBlocked()||!matches(s)||s.busy)return;
  const p=pending;working=true;onBusy(true);say('preparing');render();
  let applied=false;
  try{
   let library=checkMediaResponse(await app.media.get(p.id),p.id);
   if(disposed||!matches(current()))throw Error('Revision conflict');
   let item=library.items.find(x=>x.data===p.item.data);
   if(!item){
    if(library.items.length>=MEDIA_MAX_ITEMS){say('quota');return}
    const next=checkMediaResponse(await app.media.mutate(p.id,{action:'upload',expectedRevision:library.revision,data:p.item.data,alt:p.item.alt}),p.id);
    item=next.items.find(x=>x.data===p.item.data&&x.alt===p.item.alt);
    if(next.revision!==library.revision+1||!item||next.items.length!==library.items.length+1||library.items.some(old=>!next.items.some(n=>n.id===old.id&&n.sha256===old.sha256)))throw Error('Invalid media response');
   }
   if(disposed||!matches(current()))throw Error('Revision conflict');
   const files=buildPhotoPlacement(s.source.files,p.plan,{...item,alt:p.item.alt});
   // The only possible difference from the reviewed content is the server-assigned
   // ID in a gallery figure. All actual photo pixels, text and placement match.
   if(Object.keys(files).length!==Object.keys(p.files).length||Object.keys(p.files).some(key=>files[key]!==p.files[key]&&(p.plan.placement!=='gallery'||key!==p.plan.path||files[key]!==p.files[key].replace('id="xs-media-'+p.item.id+'"','id="xs-media-'+item.id+'"'))))throw Error('Invalid photo placement');
   await workspace.replaceAndSave(files,p.sourceRevision,p.revision);
   if(disposed||current().id!==p.id)return;
   clearAttachment();say('saved');applied=true;
  }catch(e){if(!disposed&&current().id===p.id){clearPending();say(e?.message==='Media image already placed'||e?.message==='No changes'?'nochange':e?.status===413||e?.status===507||e?.code==='Quota exceeded'||e?.code==='Media library quota exceeded'||e?.message==='Media page size exceeded'?'quota':'failed')}}
  finally{working=false;if(!disposed){onBusy(false);render();if(applied)onApplied(p.plan.path,p.request,p.id)}}
 }
 function drag(e){if(!Array.from(e.dataTransfer?.types??[]).includes('Files'))return; e.preventDefault();if(!root.hidden&&!isBlocked()&&!working){e.dataTransfer.dropEffect='copy';prompt.classList.add('studio-photo-drop-active')}}
 function leave(){prompt.classList.remove('studio-photo-drop-active')}
 function drop(e){if(!Array.from(e.dataTransfer?.types??[]).includes('Files')&&!e.dataTransfer?.files?.length)return;e.preventDefault();leave();if(!root.hidden)void select(e.dataTransfer.files)}
 for(const area of [root,prompt]){area.addEventListener('dragover',drag);area.addEventListener('dragleave',leave);area.addEventListener('drop',drop)}
 choose.addEventListener('click',()=>file.click());file.addEventListener('change',()=>{if(file.files?.length)void select(file.files)});
 remove.addEventListener('click',()=>{clearAttachment();say('');render();onChanged()});
 for(const el of [description,prompt])el.addEventListener('input',()=>{if(pending){clearPending();say('stale');render()}});
 approve.addEventListener('click',()=>void accept());reject.addEventListener('click',()=>{clearPending();say('attached');render()});
 const off=workspace.subscribe(render);render();
 return {hasAttachment:()=>!!attached,propose,render,translate(){for(const el of root.querySelectorAll('[data-photo-copy]'))el.textContent=t(el.dataset.photoCopy);description.setAttribute('aria-label',t('alt'));say(statusKey);render()},dispose(){disposed=true;off();clearAttachment();for(const area of [root,prompt]){area.removeEventListener('dragover',drag);area.removeEventListener('dragleave',leave);area.removeEventListener('drop',drop)}root.remove()}};
}
