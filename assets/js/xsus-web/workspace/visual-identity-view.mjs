import {publicBrand,renamePublicBrand,hasCover,coverSource,removeCover,encodeCover} from './visual-identity.mjs?v=102';
const words={
 'Design and photos':['Dizajni dhe fotot','Design et photos'],
 'Public website name':['Emri publik i website-it','Nom public du site'],
 'Save public name':['Ruaj emrin publik','Enregistrer le nom public'],
 'Choose page':['Zgjidh faqen','Choisir la page'],
 'Upload a photo (JPG, PNG or WebP)':['Ngarko një foto (JPG, PNG ose WebP)','Importer une photo (JPG, PNG ou WebP)'],
 'Photo description (alt text)':['Përshkrimi i fotos','Description de la photo'],
 'Save photo':['Ruaj foton','Enregistrer la photo'],
 'Remove photo':['Hiq foton','Supprimer la photo'],
 'Use only photos you have permission to publish. Images are resized and stored with the saved page. Publish again to update the public website.':['Përdor vetëm foto që ke të drejtë t’i publikosh. Fotot zvogëlohen dhe ruhen me faqen. Publiko përsëri për të përditësuar website-in publik.','Utilisez uniquement les photos que vous pouvez publier. Les images sont redimensionnées et enregistrées avec la page. Publiez de nouveau pour mettre le site public à jour.'],
 'Saved version updated.':['Versioni i ruajtur u përditësua.','Version enregistrée mise à jour.'],
 'Choose a photo and enter a description.':['Zgjidh një foto dhe shkruaj një përshkrim.','Choisissez une photo et saisissez une description.'],
 'Saving…':['Po ruhet…','Enregistrement…'],
 'Could not save. Check the image or name and try again.':['Nuk u ruajt. Kontrollo foton ose emrin dhe riprovo.','Échec de l’enregistrement. Vérifiez la photo ou le nom et réessayez.'],
 'Save source changes or reject the pending proposal first.':['Ruaj ndryshimet e kodit ose refuzo propozimin fillimisht.','Enregistrez le code ou refusez la proposition en attente.']
};
export function mountVisualIdentity({document,container,workspace,isBlocked=()=>false,onBusy=()=>{}}){
 if(typeof workspace?.replaceAndSave!=='function')return {translate(){},render(){},dispose(){}};
 const t=k=>(document.documentElement.lang==='sq'?words[k]?.[0]:document.documentElement.lang==='fr'?words[k]?.[1]:k)??k;
 const make=(tag,label)=>{const e=document.createElement(tag);if(label){e.dataset.visualCopy=label;e.textContent=t(label)}return e};
 const root=make('details');root.className='studio-visual-identity';root.hidden=true;
 const name=make('input'),page=make('select'),photo=make('input'),alt=make('input'),status=make('p');
 name.maxLength=80;photo.type='file';photo.accept='image/jpeg,image/png,image/webp';alt.maxLength=150;status.setAttribute('role','status');
 const field=(label,e)=>{const l=make('label');l.append(make('span',label),e);return l};
 const saveName=make('button','Save public name'),savePhoto=make('button','Save photo'),deletePhoto=make('button','Remove photo');for(const b of [saveName,savePhoto,deletePhoto])b.type='button';
 const nameArea=make('div'),photoArea=make('div');nameArea.className='studio-visual-fields';photoArea.className='studio-visual-fields';nameArea.append(field('Public website name',name),saveName);photoArea.append(field('Choose page',page),field('Upload a photo (JPG, PNG or WebP)',photo),field('Photo description (alt text)',alt),savePhoto,deletePhoto);
 root.append(make('summary','Design and photos'),make('p','Use only photos you have permission to publish. Images are resized and stored with the saved page. Publish again to update the public website.'),nameArea,photoArea,status);container.insertBefore(root,container.querySelector('.xsus-web-workspace'));
 let disposed=false,busy=false,key=null,lastId=null,statusKey='';
 function say(k){statusKey=k;status.textContent=t(k)}
 function render(){if(disposed)return;const s=workspace.snapshot(),files=s.source?.files??{},next=s.id+':'+s.revision;
  root.hidden=!s.id;if(next!==key){key=next;const selected=page.value;page.replaceChildren(...Object.keys(files).filter(p=>p.endsWith('.html')).map(p=>{const o=make('option');o.textContent=p;o.value=p;return o}));page.value=Object.hasOwn(files,selected)&&s.id===lastId?selected:'index.html';if(s.id!==lastId){photo.value='';alt.value='';say('');lastId=s.id}name.value=publicBrand(files)}
  const locked=busy||s.busy||s.dirty||!!s.proposal||isBlocked();name.disabled=locked;page.disabled=photo.disabled=alt.disabled=locked;
  saveName.disabled=locked||!name.value.trim()||name.value.trim()===publicBrand(files);savePhoto.disabled=locked||!photo.files?.length||!alt.value.trim();deletePhoto.disabled=locked||!hasCover(files,page.value);
 }
 async function run(kind){
  const s=workspace.snapshot();if(disposed||busy||s.busy||s.dirty||s.proposal||isBlocked()||!s.id)return;
  const path=page.value,file=photo.files?.[0],description=alt.value,chosenName=name.value;busy=true;onBusy(true);say('Saving…');render();
  try{const files=kind==='name'?renamePublicBrand(s.source.files,chosenName):kind==='remove'?removeCover(s.source.files,path):coverSource(s.source.files,path,await encodeCover(file,document),description);
   const now=workspace.snapshot();if(disposed||now.id!==s.id||now.revision!==s.revision||now.source.revision!==s.source.revision)throw Error('Revision conflict');
   await workspace.replaceAndSave(files,s.source.revision,s.revision);if(!disposed){photo.value='';alt.value='';say('Saved version updated.')}
  }catch{if(!disposed)say('Could not save. Check the image or name and try again.')}finally{busy=false;onBusy(false);render()}
 }
 for(const e of [name,alt])e.addEventListener('input',render);for(const e of [page,photo])e.addEventListener('change',render);
 saveName.addEventListener('click',()=>run('name'));savePhoto.addEventListener('click',()=>run('photo'));deletePhoto.addEventListener('click',()=>run('remove'));
 const off=workspace.subscribe(render);render();
 return {render,translate(){for(const e of root.querySelectorAll('[data-visual-copy]'))e.textContent=t(e.dataset.visualCopy);say(statusKey);render()},dispose(){disposed=true;off();root.remove()}};
}
