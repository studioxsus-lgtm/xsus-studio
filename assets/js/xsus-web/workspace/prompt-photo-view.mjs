import {encodeCover} from './visual-identity.mjs?v=195';
import {checkMediaResponse,MEDIA_MAX_DATA,MEDIA_MAX_ITEMS} from './media-source.mjs?v=195';
import {parsePhotoInstruction,buildPhotoPlacement} from './prompt-photo-command.mjs?v=197';
import {createBrowserPreview} from './browser-preview.mjs?v=184';
import {isProductEditCommand,parseProductEdit,productSnapshot,planProductEdit,sameProduct,productPayload,verifyProductResult} from './catalog-product-edit.mjs?v=193';
import {isCatalogPage} from './catalog-preview.mjs?v=192';
const copy={
 add:['Add photo','Shto foto','Ajouter une photo'],
 drop:['Or drop a photo onto the AI field (JPG, PNG, WebP).','Ose tërhiq foton mbi fushën e AI (JPG, PNG, WebP).','Ou déposez une photo dans le champ IA (JPG, PNG, WebP).'],
 alt:['Photo description (alt text)','Përshkrimi i fotos (tekst alternativ)','Description de la photo (texte alternatif)'],
 prepareLogo:['Prepare as logo on all pages','Përgatit si logo në të gjitha faqet','Préparer comme logo sur toutes les pages'],
 logoCommand:['Use this photo as the website logo.','Vendose këtë foto si logo në të gjitha faqet.','Utilisez cette photo comme logo du site.'],
 placementFailed:['The photo instruction is valid, but this project could not accept the requested placement. No change was saved.','Udhëzimi është i vlefshëm, por projekti nuk pranoi vendosjen e zgjedhur. Nuk u ruajt asnjë ndryshim.','La commande est valide, mais le projet ne peut pas accepter cet emplacement. Aucun changement enregistré.'],
 remove:['Remove attachment','Hiq foton','Retirer la photo'],
 attached:['Photo attached locally. Name the exact page or product in your instruction.','Fotoja është bashkëngjitur lokalisht. Shkruaj emrin e saktë të faqes ose produktit.','Photo jointe localement. Indiquez la page ou le produit exact.'],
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
 productExample:['Attach a photo: Place this photo on product "City bicycle".','Bashkëngjit një foto: Vendose këtë foto te produkti "Biçikletë urbane".','Joignez une photo : Place cette photo sur le produit "Vélo urbain".'],
 productEditExample:['Update product "City bicycle": description "City bike", price 320 EUR, stock 6 units.','Ndrysho produktin "Biçikletë urbane": përshkrim "Biçikletë qyteti", çmim 320 EUR, stok 6 copë.','Modifie le produit "Vélo urbain" : description "Vélo de ville", prix 320 EUR, stock 6 unités.'],
 productReview:['Review product changes','Kontrollo ndryshimet e produktit','Vérifier les modifications du produit'],
 productApprove:['Approve product and save','Mirato produktin dhe ruaj','Approuver le produit et enregistrer'],
 productSaved:['Product saved on the server. Source and other products are unchanged.','Produkti u ruajt në server. Kodi dhe produktet e tjera nuk ndryshuan.','Produit enregistré sur le serveur. Le code et les autres produits sont inchangés.'],
 productClarify:['Name one existing product in quotes, and specify the exact fields to change. Attach a photo only if you request a photo change.','Shkruaj emrin e një produkti ekzistues në thonjëza dhe fushat e sakta. Bashkëngjit foto vetëm nëse kërkon ndryshimin e fotos.','Indiquez un produit existant entre guillemets et les champs exacts. Joignez une photo uniquement pour modifier la photo.'],
 productMissing:['No unique saved product matches that name. Approve a model or create a real product first.','Nuk u gjet një produkt unik i ruajtur me atë emër. Mirato një model ose krijo një produkt real fillimisht.','Aucun produit enregistré unique ne correspond. Approuvez un modèle ou créez d’abord un produit réel.'],
 productAttach:['Attach the new product photo using Add photo, then propose again.','Bashkëngjit foton e re me Shto foto, pastaj propozo përsëri.','Joignez la nouvelle photo avec Ajouter une photo, puis proposez à nouveau.'],
 productDuplicatePhoto:['This image already exists with a different description. Use the existing library description or choose another photo.','Kjo foto ekziston me përshkrim tjetër. Përdor përshkrimin ekzistues në bibliotekë ose zgjidh foto tjetër.','Cette image existe avec une autre description. Utilisez la description existante ou choisissez une autre photo.'],
 productUnavailable:['Saved catalogue could not be verified. No changes were saved.','Katalogu i ruajtur nuk u verifikua. Nuk u ruajt asnjë ndryshim.','Le catalogue enregistré n’a pas pu être vérifié. Aucun changement enregistré.'],
 productUnconfirmed:['The product update could not be confirmed. Refresh the catalogue before retrying. Any uploaded photo remains in the private library.','Ndryshimi i produktit nuk u konfirmua. Rifresko katalogun para se të provosh përsëri. Fotoja e ngarkuar mbetet në bibliotekën private.','La modification n’a pas été confirmée. Actualisez le catalogue avant de réessayer. Toute photo importée reste dans la bibliothèque privée.'],
 productImpact:['Only this product changes. Existing orders keep their saved prices. A published catalogue may show updated saved data; read-only exports require republication. No automatic publishing or payments.','Ndryshon vetëm ky produkt. Porositë ekzistuese ruajnë çmimet e tyre. Katalogu i publikuar mund të shfaqë të dhënat e përditësuara; eksportet vetëm për lexim kërkojnë ripublikim. Pa publikim automatik ose pagesa.','Seul ce produit change. Les commandes existantes conservent leurs prix. Un catalogue publié peut afficher les données mises à jour ; les exports en lecture seule nécessitent une republication. Aucun paiement ni publication automatique.'],
 productDescription:['Description','Përshkrimi','Description'],productPrice:['Price','Çmimi','Prix'],productStock:['Available stock','Stoku i disponueshëm','Stock disponible'],productOld:['Current','Aktual','Actuel'],productNew:['Proposed','Propozuar','Proposé'],productPhoto:['Product photo','Foto e produktit','Photo du produit'],productNoPhoto:['No photo','Pa foto','Sans photo'],productUnchanged:['The requested product data is already saved. Nothing changed.','Të dhënat e kërkuara janë tashmë të ruajtura. Asgjë nuk ndryshoi.','Les données demandées sont déjà enregistrées. Aucun changement.'],
 nochange:['This photo is already placed there.','Fotoja është vendosur tashmë aty.','Cette photo est déjà insérée à cet endroit.']
};
export function mountPromptPhoto({document,container,prompt,app,isBlocked=()=>false,onBusy=()=>{},onChanged=()=>{},onApplied=()=>{},encode=encodeCover}){
 const workspace=app?.workspace;
 if(!app?.media||typeof workspace?.replaceAndSave!=='function')return {hasAttachment:()=>false,render(){},translate(){},dispose(){}};
 const t=k=>copy[k]?.[document.documentElement.lang==='sq'?1:document.documentElement.lang==='fr'?2:0]??k;
 const make=(tag,key)=>{const e=document.createElement(tag);if(key){e.dataset.photoCopy=key;e.textContent=t(key)}return e};
 const button=k=>{const b=make('button',k);b.type='button';return b};
 const root=make('div');root.className='studio-prompt-photo';root.hidden=true;
 const bar=make('div'),choose=button('add'),hint=make('small','drop'),file=make('input'),status=make('p'),attachment=make('div'),img=make('img'),description=make('input'),name=make('span'),remove=button('remove'),prepareLogo=button('prepareLogo'),help=make('details'),helpTitle=make('summary','examples'),example=make('p','example'),positions=make('small','positions');
 bar.className='studio-photo-bar';attachment.className='studio-photo-attachment';file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;description.type='text';description.maxLength=150;status.setAttribute('role','status');
 img.alt='';img.loading='lazy';const label=make('label');label.append(make('span','alt'),description);attachment.append(img,name,label,remove);bar.append(choose,hint,file);help.append(helpTitle,example,positions,make('p','productExample'),make('p','productEditExample'));
 const review=make('section'),title=make('h3','review'),target=make('p'),notice=make('small','private'),surface=make('div'),approve=button('approve'),reject=button('reject'),actions=make('div');
 review.className='studio-photo-review';surface.className='studio-photo-preview';actions.className='studio-photo-actions';actions.append(approve,reject);review.append(title,target,notice,surface,actions);
 root.append(bar,attachment,prepareLogo,help,status,review);container.insertBefore(root,prompt.nextSibling);
 let attached=null,pending=null,preview=null,project=null,disposed=false,working=false,statusKey='';
 const say=k=>{statusKey=k;status.textContent=t(k);status.hidden=!k};
 function clearPending(){preview?.dispose();preview=null;pending=null;surface.replaceChildren();review.hidden=true}
 function clearAttachment(){clearPending();attached=null;description.value='';name.textContent='';img.removeAttribute('src');file.value='';attachment.hidden=true;help.hidden=true}
 const current=()=>workspace.snapshot();
 const matches=s=>pending&&s.id===pending.id&&s.revision===pending.revision&&s.source?.revision===pending.sourceRevision&&!s.dirty&&!s.proposal&&prompt.value===pending.request&&(!pending.item||pending.kind!=='product'||(attached?.data===pending.item.data&&description.value.trim()===pending.item.alt));
 function render(){
  if(disposed)return;const s=current();
  if(s.id!==project){project=s.id;clearAttachment();say('')}
  root.hidden=!s.id||!s.revision||!s.source;
  if(pending&&!matches(s)&&!working){clearPending();say('stale')}
  const locked=working||s.busy||s.dirty||!!s.proposal||isBlocked()||root.hidden;
  choose.disabled=file.disabled=description.disabled=remove.disabled=prepareLogo.disabled=approve.disabled=reject.disabled=locked;
  attachment.hidden=!attached;prepareLogo.hidden=!attached;help.hidden=!attached;review.hidden=!pending;
  if(attached){img.src=attached.data;name.textContent=attached.name}
  if(pending?.kind==='product'){
    title.dataset.photoCopy='productReview';title.textContent=t('productReview');approve.dataset.photoCopy='productApprove';approve.textContent=t('productApprove');target.textContent=pending.product.before.name;
  }else{title.dataset.photoCopy='review';title.textContent=t('review');approve.dataset.photoCopy='approve';approve.textContent=t('approve');
   if(pending)target.textContent=(pending.plan.placement==='logo'?'':pending.plan.path+' · ')+(pending.plan.section?pending.plan.section+' · ':'')+t(pending.plan.position??pending.plan.placement);}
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
 function paintProduct(p){
  surface.replaceChildren();
  const rows=make('div');rows.className='studio-product-review-fields';
  for(const [keys,label] of [[['description'],'productDescription'],[['priceMinor','currency'],'productPrice'],[['stock'],'productStock']]){
   const [key]=keys,b=p.product.before,a=p.product.after;
   if(keys.every(k=>b[k]===a[k]))continue;
   const line=make('p'),fmt=r=>key==='priceMinor'?(r.priceMinor/100).toFixed(2)+' '+r.currency:String(r[key]);
   line.textContent=t(label)+': '+fmt(b)+' → '+fmt(a);rows.append(line)
  }
  if(p.product.photo){
   const imageRows=make('div');imageRows.className='studio-product-photo-compare';const photo=(label,item)=>{const box=make('div');box.append(make('strong',label));if(item){const im=make('img');im.src=item.data;im.alt=item.alt;box.append(im)}else box.append(make('p','productNoPhoto'));return box};
   imageRows.append(photo('productOld',p.oldPhoto),photo('productNew',{data:p.item.data,alt:p.item.alt}));rows.append(make('h4','productPhoto'),imageRows);
  }
  rows.append(make('p','productImpact'));surface.append(rows)
 }
 async function proposeProduct(){
  const s=current(),request=prompt.value;clearPending();if(disposed||working||!s.id||!s.revision||s.busy||s.dirty||s.proposal||!app.operations)return;
  working=true;onBusy(true);say('preparing');render();
  try{
   const command=parseProductEdit(request,!!attached);
   const item=command.photo?{data:attached.data,alt:description.value.trim()}:null;
   if(item&&(!item.alt||item.alt.length>150||/[\u0000-\u001f]/u.test(item.alt)))throw Error('description');
   const snapshot=productSnapshot(await app.operations.get(s.id),s.revision),product=planProductEdit(snapshot,command);
   let oldPhoto=null,existingPhoto=null;
   if(item){
    const library=checkMediaResponse(await app.media.get(s.id),s.id);
    oldPhoto=library.items.find(x=>x.id===product.before.photoId)??null;
    if(product.before.photoId&&!oldPhoto)throw Error('productUnavailable');
    existingPhoto=library.items.find(x=>x.data===item.data&&x.alt===item.alt)??null;
    if(!existingPhoto&&library.items.some(x=>x.data===item.data))throw Error('productDuplicatePhoto');
    if(!existingPhoto&&library.items.length>=MEDIA_MAX_ITEMS)throw Error('quota');
   }
   const now=current();if(disposed||now.id!==s.id||now.revision!==s.revision||now.source?.revision!==s.source?.revision||now.dirty||now.proposal||prompt.value!==request||item&&(attached?.data!==item.data||description.value.trim()!==item.alt))throw Error('stale');
   if(sameProduct(product.before,product.after)&&(!item||existingPhoto?.id===product.before.photoId)){say('productUnchanged');return}
   pending={kind:'product',id:s.id,revision:s.revision,sourceRevision:s.source.revision,request,product,snapshot,item,oldPhoto,existingPhoto};
   paintProduct(pending);say('');render();review.scrollIntoView?.({block:'nearest'});
  }catch(e){if(!disposed&&current().id===s.id){clearPending();say(['productClarify','productMissing','productAttach','productUnavailable','productDuplicatePhoto','description','quota','stale'].includes(e?.message)?e.message:'productUnavailable')}}
  finally{working=false;if(!disposed){onBusy(false);render()}}
 }
 function propose(){
  if(isProductEditCommand(prompt.value))return proposeProduct();
  const s=current();clearPending();if(disposed||working||!attached||!s.id||s.busy||s.dirty||s.proposal)return;
  const alt=description.value.trim();if(!alt||/[\u0000-\u001f]/.test(alt)){say('description');description.focus();return}
  try{
   let plan;try{plan=parsePhotoInstruction(document,s.source.files,prompt.value)}catch{say('clarify');return}
   const item={id:document.defaultView.crypto.randomUUID(),data:attached.data,alt};
   const files=buildPhotoPlacement(s.source.files,plan,item);
   pending={id:s.id,revision:s.revision,sourceRevision:s.source.revision,request:prompt.value,plan,item,files};
   preview=createBrowserPreview({document,container:surface,files,initialPage:plan.path,initialDevice:document.defaultView.matchMedia?.('(max-width: 640px)').matches?'mobile':'desktop'});
   say('');render();review.scrollIntoView?.({block:'nearest'});
  }catch(e){clearPending();say(e?.message==='No changes'||e?.message==='Media image already placed'?'nochange':e?.message==='Media page size exceeded'||e?.message==='Page is too large'?'quota':'placementFailed')}
 }
 async function acceptProduct(){
  const s=current(),p=pending;if(disposed||working||isBlocked()||!matches(s)||s.busy||p?.kind!=='product')return;
  working=true;onBusy(true);say('preparing');render();let applied=false;
  try{
   const fresh=productSnapshot(await app.operations.get(p.id),p.revision);
   if(!matches(current())||fresh.revision!==p.snapshot.revision||fresh.rows.length!==p.snapshot.rows.length||!fresh.rows.every(r=>sameProduct(r,p.snapshot.rows.find(x=>x.id===r.id))))throw Error('stale');
   let photoId=p.product.before.photoId;
   if(p.item){
    const library=checkMediaResponse(await app.media.get(p.id),p.id);
    if(!matches(current()))throw Error('stale');
    let item=library.items.find(x=>x.data===p.item.data&&x.alt===p.item.alt);
    if(!item){
     if(library.items.some(x=>x.data===p.item.data))throw Error('productDuplicatePhoto');
     if(library.items.length>=MEDIA_MAX_ITEMS)throw Error('quota');
     const next=checkMediaResponse(await app.media.mutate(p.id,{action:'upload',expectedRevision:library.revision,data:p.item.data,alt:p.item.alt}),p.id);
     item=next.items.find(x=>x.data===p.item.data&&x.alt===p.item.alt);
     if(next.revision!==library.revision+1||!item||next.items.length!==library.items.length+1||library.items.some(old=>!next.items.some(n=>n.id===old.id&&n.sha256===old.sha256)))throw Error('productUnconfirmed');
    }
    photoId=item.id;
   }
   if(!matches(current()))throw Error('stale');
   const payload=productPayload(p.product,photoId);
   if(sameProduct(p.product.before,{...payload,reserved:p.product.before.reserved})){clearAttachment();say('productUnchanged');return}
   const result=await app.operations.mutate(p.id,{action:'catalog.update',payload,sourceRevision:p.revision,expectedRevision:fresh.revision,requestId:document.defaultView.crypto.randomUUID()});
   verifyProductResult(fresh,productSnapshot(result,p.revision),payload);
   if(disposed||current().id!==p.id)return;
   clearAttachment();say('productSaved');applied=true;
  }catch(e){if(!disposed&&current().id===p.id){clearPending();say(e?.message==='productDuplicatePhoto'?'productDuplicatePhoto':e?.message==='stale'||e?.status===409?'stale':e?.message==='quota'||e?.status===413||e?.status===507||e?.code==='Quota exceeded'?'quota':'productUnconfirmed')}}
  finally{working=false;if(!disposed){onBusy(false);render();if(applied){const path=Object.keys(s.source.files).find(path=>isCatalogPage(path,s.source.files[path]))??'index.html';onApplied(path,p.request,p.id,'product')}}}
 }
 async function accept(){
  if(pending?.kind==='product')return acceptProduct();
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
 prepareLogo.addEventListener('click',()=>{if(prepareLogo.disabled||!attached)return;prompt.value=t('logoCommand');prompt.dispatchEvent(new document.defaultView.Event('input',{bubbles:true}));void propose()});
 function drag(e){if(!Array.from(e.dataTransfer?.types??[]).includes('Files'))return; e.preventDefault();if(!root.hidden&&!isBlocked()&&!working){e.dataTransfer.dropEffect='copy';prompt.classList.add('studio-photo-drop-active')}}
 function leave(){prompt.classList.remove('studio-photo-drop-active')}
 function drop(e){if(!Array.from(e.dataTransfer?.types??[]).includes('Files')&&!e.dataTransfer?.files?.length)return;e.preventDefault();leave();if(!root.hidden)void select(e.dataTransfer.files)}
 for(const area of [root,prompt]){area.addEventListener('dragover',drag);area.addEventListener('dragleave',leave);area.addEventListener('drop',drop)}
 choose.addEventListener('click',()=>file.click());file.addEventListener('change',()=>{if(file.files?.length)void select(file.files)});
 remove.addEventListener('click',()=>{clearAttachment();say('');render();onChanged()});
 for(const el of [description,prompt])el.addEventListener('input',()=>{if(pending){clearPending();say('stale');render()}});
 approve.addEventListener('click',()=>void accept());reject.addEventListener('click',()=>{clearPending();say('attached');render()});
 const off=workspace.subscribe(render);render();
 return {hasAttachment:()=>!!attached,propose,render,translate(){for(const el of root.querySelectorAll('[data-photo-copy]'))el.textContent=t(el.dataset.photoCopy);description.setAttribute('aria-label',t('alt'));if(pending?.kind==='product')paintProduct(pending);say(statusKey);render()},dispose(){disposed=true;off();clearAttachment();for(const area of [root,prompt]){area.removeEventListener('dragover',drag);area.removeEventListener('dragleave',leave);area.removeEventListener('drop',drop)}root.remove()}};
}
