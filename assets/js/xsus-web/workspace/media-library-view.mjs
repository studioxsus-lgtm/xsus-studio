import {MEDIA_MAX_DATA,MEDIA_MAX_ITEMS,checkMediaResponse,placeMedia,removeMediaPlacement,placedGalleryPhotos,hasLogo} from './media-source.mjs?v=102';
import {encodeCover,hasCover} from './visual-identity.mjs?v=102';
const words={
 'This photo is linked to a catalog item. Unlink it in the business dashboard first.':['Kjo foto është e lidhur me një artikull. Hiq lidhjen te Paneli i administrimit fillimisht.','Cette photo est associée à un article. Dissociez-la d’abord dans le tableau de bord.'],
 'Image library':['Biblioteka e imazheve','Bibliothèque d’images'],
 'Private project photos. Images may be placed on saved pages or linked to catalog items. Publication requires approval.':['Fotot private të projektit. Vendosi në faqet e ruajtura ose lidhi me artikujt e katalogut. Publikimi kërkon miratim.','Photos privées du projet. Insérez-les dans les pages enregistrées ou associez-les aux articles du catalogue. La publication nécessite une approbation.'],
 'Upload JPG, PNG or WebP':['Ngarko JPG, PNG ose WebP','Importer JPG, PNG ou WebP'],
 'Image description (alt text)':['Përshkrimi i imazhit','Description de l’image'],
 'Save to library':['Ruaj në bibliotekë','Enregistrer dans la bibliothèque'],
 'Refresh library':['Rifresko bibliotekën','Actualiser la bibliothèque'],
 'No images yet.':['Nuk ka ende imazhe.','Aucune image pour le moment.'],
 'Choose an image':['Zgjidh një imazh','Choisir une image'],
 'Images':['Imazhe','Images'],
 'Placement':['Vendosja','Emplacement'],
 'Cover on selected page':['Foto kryesore në faqen e zgjedhur','Photo de couverture de la page'],
 'Gallery on selected page':['Foto në galerinë e faqes','Photo dans la galerie de la page'],
 'Logo on all pages':['Logo në të gjitha faqet','Logo sur toutes les pages'],
 'Choose page':['Zgjidh faqen','Choisir la page'],
 'Gallery images already placed':['Fotot e vendosura në galeri','Photos déjà insérées dans la galerie'],
 'Place selected image and save':['Vendos imazhin dhe ruaj','Insérer l’image et enregistrer'],
 'Remove placed image':['Hiq imazhin e vendosur','Retirer l’image insérée'],
 'Delete from library':['Fshi nga biblioteka','Supprimer de la bibliothèque'],
 'Delete this image from the private library? Copies on saved or published pages remain until removed separately.':['Ta fshijmë këtë imazh nga biblioteka private? Kopjet në faqet e ruajtura ose të publikuara mbeten derisa t’i heqësh veçmas.','Supprimer cette image de la bibliothèque privée ? Les copies sur les pages enregistrées ou publiées restent jusqu’à leur retrait séparé.'],
 'Remove this image placement and save a new website version?':['Ta heqim këtë imazh nga faqja dhe të ruajmë një version të ri?','Retirer cette image de la page et enregistrer une nouvelle version ?'],
 'Working…':['Në përpunim…','En cours…'],
 'Image saved privately. Choose where to place it.':['Imazhi u ruajt privatisht. Zgjidh ku ta vendosësh.','Image enregistrée en privé. Choisissez son emplacement.'],
 'Image deleted from library; placed copies are unchanged.':['Imazhi u fshi nga biblioteka; kopjet e vendosura nuk ndryshuan.','Image supprimée de la bibliothèque ; les copies insérées sont inchangées.'],
 'Website version saved. Publish again to update the public site.':['Versioni i website-it u ruajt. Publiko përsëri për të përditësuar faqen publike.','Version du site enregistrée. Republiez pour mettre à jour le site public.'],
 'Image already in library. Select the existing image.':['Imazhi është tashmë në bibliotekë. Zgjidh imazhin ekzistues.','Image déjà dans la bibliothèque. Sélectionnez l’image existante.'],
 'Image already placed on this page.':['Imazhi është vendosur tashmë në këtë faqe.','Image déjà insérée sur cette page.'],
 'Image or project size limit reached. Remove an image or use a smaller one.':['U arrit kufiri i imazheve ose madhësisë. Hiq një imazh ose përdor një më të vogël.','Limite d’images ou de taille atteinte. Retirez une image ou utilisez une image plus petite.'],
 'Library changed elsewhere. Refresh it before trying again.':['Biblioteka ka ndryshuar diku tjetër. Rifreskoje para se të provosh përsëri.','La bibliothèque a changé ailleurs. Actualisez-la avant de réessayer.'],
 'Could not complete the image operation. Check the image or connection.':['Veprimi nuk u krye. Kontrollo imazhin ose lidhjen.','Impossible de terminer l’opération. Vérifiez l’image ou la connexion.'],
 'No change was needed.':['Imazhi ishte tashmë i vendosur.','L’image était déjà insérée.'],
 'Select an uploaded image first.':['Zgjidh fillimisht një imazh të ngarkuar.','Sélectionnez d’abord une image importée.']
};
export function mountMediaLibrary({document,container,app,isBlocked=()=>false,onBusy=()=>{},encode=encodeCover}={}){
 const workspace=app?.workspace;
 if(!app?.media||typeof workspace?.replaceAndSave!=='function')return {render(){},translate(){},dispose(){}};
 const t=k=>(document.documentElement.lang==='sq'?words[k]?.[0]:document.documentElement.lang==='fr'?words[k]?.[1]:k)??k;
 const make=(tag,label)=>{const el=document.createElement(tag);if(label){el.dataset.mediaCopy=label;el.textContent=t(label)}return el};
 const root=make('details');root.className='studio-media-library';root.hidden=true;
 const file=make('input'),alt=make('input'),grid=make('div'),count=make('p'),empty=make('p','No images yet.'),status=make('p'),placement=make('select'),page=make('select'),placed=make('select');
 file.type='file';file.accept='image/jpeg,image/png,image/webp';alt.maxLength=150;grid.className='studio-media-grid';status.setAttribute('role','status');
 const button=k=>{const b=make('button',k);b.type='button';return b};
 const upload=button('Save to library'),refresh=button('Refresh library'),insert=button('Place selected image and save'),remove=button('Remove placed image'),del=button('Delete from library');
 const field=(k,element)=>{const label=make('label');label.append(make('span',k),element);return label};
 for(const [v,k] of [['gallery','Gallery on selected page'],['cover','Cover on selected page'],['logo','Logo on all pages']]){const o=make('option',k);o.value=v;placement.append(o)}
 const toolbar=make('div'),actions=make('div'),uploads=make('div');
 for(const e of [toolbar,actions,uploads])e.className='studio-media-fields';
 uploads.append(field('Upload JPG, PNG or WebP',file),field('Image description (alt text)',alt),upload,refresh);
 const pageField=field('Choose page',page),placedField=field('Gallery images already placed',placed);
 toolbar.append(field('Placement',placement),pageField,placedField);
 actions.append(insert,remove,del);
 root.append(make('summary','Image library'),make('p','Private project photos. Images may be placed on saved pages or linked to catalog items. Publication requires approval.'),uploads,count,make('p','Choose an image'),grid,empty,toolbar,actions,status);
 container.insertBefore(root,container.querySelector('.xsus-web-workspace'));
 let disposed=false,busy=false,project=null,attempted=false,loaded=false,state=null,selected=null,lastSource=null,gridKey=null,statusKey='';
 const say=k=>{statusKey=k;status.textContent=t(k)};
 const selectedItem=()=>state?.items.find(i=>i.id===selected);
 function render(){
  if(disposed)return;const s=workspace.snapshot(),files=s.source?.files??{};
  root.hidden=!s.id;
  if(s.id!==project){
   project=s.id;attempted=false;loaded=false;state=null;selected=null;lastSource=null;gridKey=null;file.value='';alt.value='';say('');
   page.replaceChildren();placed.replaceChildren();delete placed.dataset.photoKey;grid.replaceChildren();
  }
  if(!s.id){root.open=false;return}
  const sourceKey=s.id+':'+s.revision+':'+(s.source?.revision??0);
  if(lastSource!==sourceKey){
   lastSource=sourceKey;const before=page.value;page.replaceChildren(...Object.keys(files).filter(p=>p.endsWith('.html')).map(p=>{const o=make('option',p);o.value=p;return o}));
   page.value=Object.hasOwn(files,before)?before:'index.html';
  }
  if(gridKey!==(state?.revision??null)+':'+project){
   gridKey=(state?.revision??null)+':'+project;grid.replaceChildren(...(state?.items??[]).map(item=>{
    const b=button(),img=make('img'),label=make('span');b.className='studio-media-thumb';b.dataset.mediaId=item.id;b.setAttribute('aria-label',item.alt);img.src=item.data;img.alt=item.alt;img.loading='lazy';label.textContent=item.alt;b.append(img,label);
    b.addEventListener('click',()=>{if(b.disabled)return;selected=item.id;render()});return b;
   }));
  }
  const was=placed.value,photos=placedGalleryPhotos(files,page.value);
  const photoKey=JSON.stringify(photos);if(placed.dataset.photoKey!==photoKey){placed.dataset.photoKey=photoKey;placed.replaceChildren(...photos.map(p=>{const o=make('option',p.alt);o.value=p.id;return o}));if(photos.some(p=>p.id===was))placed.value=was}
  count.textContent=t('Images')+': '+(state?.items.length??0)+' / '+MEDIA_MAX_ITEMS;
  empty.hidden=!loaded||!!state?.items.length;
  const locked=busy||s.busy||s.dirty||!!s.proposal||isBlocked();
  for(const b of grid.querySelectorAll('button')){b.disabled=locked||!loaded;b.setAttribute('aria-pressed',String(b.dataset.mediaId===selected))}
  file.disabled=alt.disabled=locked||!loaded;refresh.disabled=locked;placement.disabled=page.disabled=placed.disabled=locked||!loaded;
  upload.disabled=locked||!loaded||!file.files?.length||!alt.value.trim()||state.items.length>=MEDIA_MAX_ITEMS;
  insert.disabled=locked||!loaded||!selectedItem()||!page.value;del.disabled=locked||!loaded||!selectedItem();
  pageField.hidden=placement.value==='logo';placedField.hidden=placement.value!=='gallery'||!photos.length;
  remove.disabled=locked||!loaded||(placement.value==='gallery'?!placed.value:placement.value==='logo'?!hasLogo(files):!hasCover(files,page.value));
  if(root.open&&!attempted&&!locked){attempted=true;void run('refresh')}
 }
 const errorText=e=>{
  if(e?.code==='Catalog image in use')return 'This photo is linked to a catalog item. Unlink it in the business dashboard first.';
  if(e?.code==='Media image already exists')return 'Image already in library. Select the existing image.';
  if(e?.message==='No changes')return 'No change was needed.';
  if(e?.message==='Media image already placed')return 'Image already placed on this page.';
  if(e?.status===507||e?.status===413||e?.message==='Media page size exceeded'||e?.message==='Page is too large')return 'Image or project size limit reached. Remove an image or use a smaller one.';
  if(e?.status===409||e?.message==='Revision conflict')return 'Library changed elsewhere. Refresh it before trying again.';
  return 'Could not complete the image operation. Check the image or connection.';
 };
 async function run(kind){
  const s=workspace.snapshot(),id=s.id;if(disposed||busy||!id||s.busy||s.dirty||s.proposal||isBlocked())return;
  const image=selectedItem(),target=page.value,mode=placement.value,placedId=placed.value,chosen=file.files?.[0],description=alt.value;
  if(kind==='delete'&&(!image||!document.defaultView.confirm(t('Delete this image from the private library? Copies on saved or published pages remain until removed separately.'))))return;
  if(kind==='remove'&&!document.defaultView.confirm(t('Remove this image placement and save a new website version?')))return;
  const expected=state?.revision;busy=true;onBusy(true);say('Working…');render();
  try{
   if(kind==='refresh'){
    const result=checkMediaResponse(await app.media.get(id),id);if(disposed||workspace.snapshot().id!==id)return;state=result;loaded=true;if(!selectedItem())selected=state.items[0]?.id??null;say('');
   }else if(kind==='upload'||kind==='delete'){
    if(!loaded)throw Error('Invalid media response');
    const data=kind==='upload'?await encode(chosen,document,{maxData:MEDIA_MAX_DATA}):null;
    if(disposed||workspace.snapshot().id!==id)throw Error('Revision conflict');
    const input=kind==='upload'?{action:'upload',expectedRevision:expected,data,alt:description.trim()}:{action:'remove',expectedRevision:expected,id:image.id,approved:true};
    const next=checkMediaResponse(await app.media.mutate(id,input),id);
    if(next.revision!==expected+1||disposed||workspace.snapshot().id!==id)throw Error('Revision conflict');
    if(kind==='upload'){const added=next.items.find(x=>x.data===data&&x.alt===description.trim());if(!added||next.items.length!==state.items.length+1||state.items.some(old=>!next.items.some(n=>n.id===old.id&&n.sha256===old.sha256)))throw Error('Invalid media response');selected=added.id;file.value='';alt.value='';say('Image saved privately. Choose where to place it.')}
    else{if(next.items.some(x=>x.id===image.id)||next.items.length!==state.items.length-1||next.items.some(n=>!state.items.some(old=>old.id===n.id&&old.sha256===n.sha256)))throw Error('Invalid media response');selected=next.items[0]?.id??null;say('Image deleted from library; placed copies are unchanged.')}
    state=next;
   }else{
    const files=s.source.files;
    const next=kind==='insert'?placeMedia(files,{placement:mode,path:target,item:image}):removeMediaPlacement(files,{placement:mode,path:target,id:placedId});
    const now=workspace.snapshot();if(disposed||now.id!==id||now.revision!==s.revision||now.source.revision!==s.source.revision)throw Error('Revision conflict');
    await workspace.replaceAndSave(next,s.source.revision,s.revision);if(!disposed)say('Website version saved. Publish again to update the public site.');
   }
  }catch(e){if(!disposed&&workspace.snapshot().id===id)say(errorText(e))}
  finally{busy=false;onBusy(false);render()}
 }
 root.addEventListener('toggle',render);
 for(const e of [alt,file,placement,page,placed])e.addEventListener(e===alt?'input':'change',render);
 refresh.addEventListener('click',()=>{attempted=true;void run('refresh')});upload.addEventListener('click',()=>run('upload'));insert.addEventListener('click',()=>run('insert'));remove.addEventListener('click',()=>run('remove'));del.addEventListener('click',()=>run('delete'));
 const off=workspace.subscribe(render);render();
 return {render,invalidate(){attempted=false;loaded=false;state=null;gridKey=null;render()},translate(){for(const el of root.querySelectorAll('[data-media-copy]'))el.textContent=t(el.dataset.mediaCopy);say(statusKey);render()},dispose(){disposed=true;off();root.remove()}};
}
