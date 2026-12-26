// Owner-only generated data collections. No records are put in source, preview,
// public site markup or local storage.
const labels={
 'Data collections':['Koleksionet e të dhënave','Collections de données'],
 'Private records on the server. Public requests are accepted only after publication.':['Regjistra privatë në server. Kërkesat publike pranohen vetëm pas publikimit.','Dossiers privés sur le serveur. Les demandes publiques sont acceptées uniquement après publication.'],
 'Refresh records':['Rifresko regjistrat','Actualiser les dossiers'],
 'Saved on server':['U ruajt në server','Enregistré sur le serveur'],
 'Records unavailable. Refresh to retry.':['Regjistrat nuk janë të disponueshëm. Rifresko për të riprovuar.','Dossiers indisponibles. Actualisez pour réessayer.'],
 'Save failed. Refresh to check the latest data.':['Ruajtja dështoi. Rifresko për të kontrolluar të dhënat e fundit.','Échec de l’enregistrement. Actualisez pour vérifier.'],
 'Public request form':['Formular kërkesash publike','Formulaire de demandes publiques'],
 'Owner only':['Vetëm pronari','Propriétaire uniquement'],
 'Archived schema (existing records retained)':['Skemë e arkivuar (regjistrat ruhen)','Schéma archivé (dossiers conservés)'],
 'Maximum records':['Maksimumi i regjistrave','Maximum de dossiers'],
 'Unique fields':['Fushat unike','Champs uniques'],
 'No records yet':['Nuk ka ende regjistra','Aucun dossier'],
 'Add record':['Shto regjistër','Ajouter un dossier'],
 'Update record':['Përditëso regjistrin','Modifier le dossier'],
 'Edit record':['Modifiko regjistrin','Modifier le dossier'],
 'Cancel edit':['Anulo modifikimin','Annuler la modification'],
 'Approve request':['Mirato kërkesën','Approuver la demande'],
 'Reject request':['Refuzo kërkesën','Refuser la demande'],
 'Delete record':['Fshi regjistrin','Supprimer le dossier'],
 'Delete this record permanently?':['Ta fshijmë përgjithmonë këtë regjistër?','Supprimer définitivement ce dossier ?'],
 'Cancelled':['Anuluar','Annulé'],
 'Cancel allocation':['Anulo rezervimin e kapacitetit','Annuler la réservation de capacité'],
 'Cancel and release reserved capacity?':['Të anulohet dhe lirohet kapaciteti i rezervuar?','Annuler et libérer la capacité réservée ?'],
 'Reserved capacity':['Kapaciteti i rezervuar','Capacité réservée'],
 'Available capacity':['Kapaciteti i disponueshëm','Capacité disponible'],
 'Capacity rules':['Rregullat e kapacitetit','Règles de capacité'],
 'Insufficient collection capacity':['Kapacitet i pamjaftueshëm. Kërkesa mbetet në pritje.','Capacité insuffisante. La demande reste en attente.'],
 'Pending':['Në pritje','En attente'],'Approved':['Miratuar','Approuvé'],'Rejected':['Refuzuar','Refusé'],
 'Visitor':['Vizitor','Visiteur'],'Owner':['Pronar','Propriétaire'],
 'Choose':['Zgjidh','Choisir'],
 'Duplicate collection value':['Kjo vlerë unike ekziston tashmë.','Cette valeur unique existe déjà.'],
 'Collection quota exceeded':['Është arritur kufiri i regjistrave.','La limite des dossiers est atteinte.'],
 'Revision conflict':['Të dhënat kanë ndryshuar. Rifresko regjistrat.','Les données ont changé. Actualisez les dossiers.'],
 'Invalid collection transition':['Ky ndryshim nuk lejohet për gjendjen aktuale.','Cette modification est interdite dans l’état actuel.'],
 'Related record unavailable':['Regjistri i lidhur nuk është i disponueshëm ose i miratuar.','Le dossier lié est indisponible ou non approuvé.'],
 'Related record in use':['Regjistri është i lidhur me regjistra të tjerë.','Le dossier est lié à d’autres dossiers.'],
 'Approve a related record first':['Mirato fillimisht një regjistër për lidhjen.','Approuvez d’abord un dossier à lier.'],
 'Linked records':['Regjistra të lidhur','Dossiers liés'],
 'From linked record':['Marrë nga regjistri i lidhur','Issu du dossier lié'],
 'Unique combinations':['Kombinime unike','Combinaisons uniques'],
 'Calculated on server':['Llogaritet në server','Calculé sur le serveur'],
 'Business constraints':['Kushtet e biznesit','Conditions métier'],
 'Business rule rejected':['Rregulli i biznesit nuk u plotësua. Kontrollo kushtet dhe vlerat.','La règle métier n’est pas satisfaite. Vérifiez les conditions et les valeurs.'],
 'AND':['DHE','ET'],'OR':['OSE','OU'],
 'Loading records…':['Duke ngarkuar regjistrat…','Chargement des dossiers…']
};
const key=x=>typeof x==='string'&&/^[a-z][a-z0-9_]{0,23}$/.test(x);
const text=x=>typeof x==='string'&&x.length>0&&x.length<=200&&!/[\u0000-\u001f]/u.test(x);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
function validSchema(s){
 return [1,2,3,4,5].includes(s?.version)&&text(s.title)&&['private','requests'].includes(s.access)&&Number.isSafeInteger(s.limit)&&s.limit>=1&&s.limit<=250&&Array.isArray(s.unique)&&s.unique.length<=3&&Array.isArray(s.fields)&&s.fields.length>=1&&s.fields.length<=8&&new Set(s.fields.map(f=>f.key)).size===s.fields.length&&s.fields.every(f=>key(f.key)&&text(f.label)&&typeof f.required==='boolean'&&['text','email','date','integer','decimal','choice','reference','computed','lookup'].includes(f.type)&&(!['integer','decimal'].includes(f.type)||Number.isFinite(f.min)&&Number.isFinite(f.max)&&f.min<=f.max)&& (f.type!=='choice'||Array.isArray(f.options)&&f.options.length>=2&&f.options.length<=12&&f.options.every(text)))&&s.fields.every(f=>f.type!=='reference'||[2,3,4,5].includes(s.version)&&s.access==='private'&&/^[a-f0-9]{24}$/.test(f.target)&&key(f.display))&&([3,4,5].includes(s.version)?validBusinessSchema(s):(s.version===2)===s.fields.some(f=>f.type==='reference')&&!s.fields.some(f=>['computed','lookup'].includes(f.type)))&&s.fields.every(f=>f.type!=='lookup'||[4,5].includes(s.version)&&s.access==='private'&&f.required&&key(f.via)&&key(f.source)&&s.fields.some(r=>r.key===f.via&&r.type==='reference'&&r.required))&&s.unique.every(k=>s.fields.some(f=>f.key===k&&!['computed','lookup'].includes(f.type)))&&(![4,5].includes(s.version)||Array.isArray(s.uniqueGroups)&&s.uniqueGroups.length<=3&&(s.version===5||s.uniqueGroups.length||s.fields.some(f=>f.type==='lookup'))&&s.uniqueGroups.every(g=>Array.isArray(g)&&g.length>=2&&g.length<=4&&new Set(g).size===g.length&&g.every(k=>s.fields.some(f=>f.key===k&&f.required&&!['computed','lookup'].includes(f.type))))&&new Set(s.uniqueGroups.map(g=>JSON.stringify([...g].sort()))).size===s.uniqueGroups.length)&&(s.version!==5||validAllocations(s));
}
function validAllocations(s){return s.access==='private'&&Array.isArray(s.allocations)&&s.allocations.length>=1&&s.allocations.length<=2&&new Set(s.allocations.map(a=>a?.via+':'+a?.capacity)).size===s.allocations.length&&s.allocations.every(a=>a&&Object.keys(a).length===3&&key(a.capacity)&&s.fields.some(f=>f.key===a.via&&f.type==='reference'&&f.required)&&s.fields.some(f=>f.key===a.quantity&&f.type==='integer'&&f.required&&f.min>=1))}
function validAvailability(r,schema){if(r.availability===undefined)return true;const a=r.availability;return r.status==='approved'&&a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length>0&&Object.entries(a).every(([k,v])=>schema.fields.some(f=>f.key===k&&f.type==='integer'&&f.required&&f.min>=0)&&v&&Object.keys(v).length===3&&[v.total,v.used,v.available].every(n=>Number.isSafeInteger(n)&&n>=0)&&v.total===r.values[k]&&v.total===v.used+v.available)}
function validBusinessSchema(s){
 const numeric=k=>s.fields.some(f=>f.key===k&&f.required&&['integer','decimal','computed','lookup'].includes(f.type)),number=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e12;
 return Array.isArray(s.constraints)&&s.constraints.length<=4&&(s.constraints.length>0||s.fields.some(f=>f.type==='computed')||[4,5].includes(s.version))&&s.fields.filter(f=>f.type==='computed').length<=4&&s.fields.every(f=>f.type!=='computed'||f.required===true&&(Array.isArray(f.program)||f.program&&typeof f.program==='object'))&&s.constraints.every(c=>c&&['all','any'].includes(c.mode)&&Array.isArray(c.predicates)&&c.predicates.length>=1&&c.predicates.length<=2&&c.predicates.every(p=>p&&numeric(p.left)&&['>=','>','<=','<','==','!='].includes(p.compare)&&p.right&&(p.right.kind==='number'?number(p.right.value):p.right.kind==='field'&&numeric(p.right.value))))

}
export function checkedCollections(raw,revision){
 if(!raw||raw.version!==1||raw.publicAccess!==false||raw.sourceRevision!==revision||!Number.isSafeInteger(raw.revision)||raw.revision<0||!Array.isArray(raw.collections)||raw.collections.length>24||new Set(raw.collections.map(c=>c.id)).size!==raw.collections.length)throw Error('Invalid collection response');
 let count=0;for(const c of raw.collections){
  if(!c||! /^[a-f0-9]{24}$/.test(c.id)||typeof c.active!=='boolean'||c.active&&(typeof c.path!=='string'||! /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(c.path))||!c.active&&c.path!==null||!validSchema(c.schema)||!Array.isArray(c.records)||c.records.length>c.schema.limit||new Set(c.records.map(r=>r.id)).size!==c.records.length)throw Error('Invalid collection response');
  count+=c.records.length;
  for(const r of c.records){if(!r||!uuid(r.id)||!['pending','approved','rejected','cancelled'].includes(r.status)||r.status==='cancelled'&&c.schema.version!==5||!['visitor','owner','member'].includes(r.origin)||!r.values||Object.keys(r.values).length!==c.schema.fields.length||!c.schema.fields.every(f=>Object.hasOwn(r.values,f.key)&&(['computed','lookup'].includes(f.type)?typeof r.values[f.key]==='number'&&Number.isFinite(r.values[f.key])&&Math.abs(r.values[f.key])<=1e12:(r.values[f.key]===null&&!f.required||typeof r.values[f.key]==='string'&&r.values[f.key].length<=200||typeof r.values[f.key]==='number'&&Number.isFinite(r.values[f.key]))))||!Number.isFinite(Date.parse(r.createdAt))||!Number.isFinite(Date.parse(r.updatedAt))||!validAvailability(r,c.schema))throw Error('Invalid collection response')}
 }
 if(count>500)throw Error('Invalid collection response');
 for(const c of raw.collections)for(const f of c.schema.fields.filter(f=>f.type==='reference')){
  const target=raw.collections.find(x=>x.id===f.target),display=target?.schema.fields.find(x=>x.key===f.display);
  if(c.active&&(!target?.active||!display?.required||!['text','email'].includes(display.type)||!target.schema.unique.includes(f.display))||f.target===c.id)throw Error('Invalid collection response');
  for(const r of c.records){const v=r.values[f.key];if(v===null&&!f.required)continue;if(!uuid(v)||!display?.required||!['text','email'].includes(display.type)||!target.schema.unique.includes(f.display)||!target.records.some(x=>x.id===v&&x.status==='approved'))throw Error('Invalid collection response')}
 }
 for(const c of raw.collections)for(const f of c.schema.fields.filter(f=>f.type==='lookup')){
  const via=c.schema.fields.find(r=>r.key===f.via),target=raw.collections.find(x=>x.id===via?.target),value=target?.schema.fields.find(x=>x.key===f.source);
  if(c.active&&(!target?.active||!value?.required||!['integer','decimal','computed','lookup'].includes(value.type)))throw Error('Invalid collection response');
  for(const r of c.records){const related=target?.records.find(x=>x.id===r.values[f.via]&&x.status==='approved');if(!value?.required||!['integer','decimal','computed','lookup'].includes(value.type)||!related||related.values[f.source]!==r.values[f.key])throw Error('Invalid collection response')}
 }
 for(const c of raw.collections)for(const a of c.schema.allocations??[]){const via=c.schema.fields.find(f=>f.key===a.via),target=raw.collections.find(x=>x.id===via?.target);if(c.active&&(!target?.active||!target.schema.fields.some(f=>f.key===a.capacity&&f.type==='integer'&&f.required&&f.min>=0)))throw Error('Invalid collection response')}
 return raw;
}
export function mountCollections({document,container,app}){
 if(!app?.collections)return {dispose(){},translate(){}};
 const t=k=>(document.documentElement.lang==='sq'?labels[k]?.[0]:document.documentElement.lang==='fr'?labels[k]?.[1]:k)??k;
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy)e.textContent=t(copy);return e};
 const root=make('details');root.className='studio-operations studio-collections';root.hidden=true;
 const summary=make('summary','Data collections'),note=make('p','Private records on the server. Public requests are accepted only after publication.'),refresh=make('button','Refresh records'),status=make('p'),regions=make('div');
 refresh.type='button';status.setAttribute('role','status');regions.className='studio-ops-regions';root.append(summary,note,refresh,status,regions);container.insertBefore(root,container.querySelector('.xsus-web-workspace'));
 let data=null,workspaceKey=null,epoch=0,busy=false,disposed=false,editing=null,statusCopy='',knownMarker=false,knownRecords=false,lastLock=null,rejectedDraft=null;
 const snapshot=()=>app.workspace.snapshot();
 const locked=()=>{const s=snapshot();return busy||s.dirty||s.busy||!!s.proposal};
 function visibleMarker(s){return Object.values(s.source?.files??{}).some(v=>typeof v==='string'&&v.includes('data-xs-collection='))}
 function btn(copy,fn,disabled=false){const e=make('button',copy);e.type='button';e.disabled=disabled||locked();e.addEventListener('click',fn);return e}
 function related(f){return data?.collections.find(c=>c.id===f.target)}
 function labelFor(f,id){return related(f)?.records.find(r=>r.id===id)?.values[f.display]??''}
 function linkedCount(c,r){return (data?.collections??[]).reduce((n,x)=>n+x.records.filter(record=>x.schema.fields.some(f=>f.type==='reference'&&f.target===c.id&&record.values[f.key]===r.id)).length,0)}
 function render(){
  if(disposed)return;summary.textContent=t('Data collections');note.textContent=t('Private records on the server. Public requests are accepted only after publication.');refresh.textContent=t('Refresh records');refresh.disabled=locked();status.textContent=statusCopy?t(statusCopy):'';
  root.hidden=!(knownMarker||knownRecords||data?.collections.length);regions.replaceChildren();if(!data)return;
  for(const c of data.collections){
   const section=make('section');section.className='studio-ops-region';section.dataset.collectionId=c.id;
   const h=make('h3');h.textContent=c.schema.title;section.append(h,make('p',c.active?(c.schema.access==='requests'?'Public request form':'Owner only'):'Archived schema (existing records retained)'));
   const details=make('p');details.textContent=t('Maximum records')+': '+c.records.length+' / '+c.schema.limit+(c.schema.unique.length?' · '+t('Unique fields')+': '+c.schema.fields.filter(f=>c.schema.unique.includes(f.key)).map(f=>f.label).join(', '):'');section.append(details);
   if([3,4,5].includes(c.schema.version)){const label=k=>c.schema.fields.find(f=>f.key===k)?.label??k;
    const lookup=c.schema.fields.filter(f=>f.type==='lookup');if(lookup.length){const p=make('p');p.textContent=t('From linked record')+': '+lookup.map(f=>{const via=c.schema.fields.find(x=>x.key===f.via),target=related(via),source=target?.schema.fields.find(x=>x.key===f.source);return f.label+' ← '+label(f.via)+' / '+(source?.label??f.source)}).join(' · ');section.append(p)}
    if(c.schema.uniqueGroups?.length){const p=make('p');p.textContent=t('Unique combinations')+': '+c.schema.uniqueGroups.map(group=>group.map(label).join(' + ')).join(' · ');section.append(p)}
    if(c.schema.allocations?.length){const p=make('p');p.textContent=t('Capacity rules')+': '+c.schema.allocations.map(a=>label(a.quantity)+' → '+label(a.via)+' / '+(related(c.schema.fields.find(f=>f.key===a.via))?.schema.fields.find(f=>f.key===a.capacity)?.label??a.capacity)).join(' · ');section.append(p)}
    const calculated=c.schema.fields.filter(f=>f.type==='computed');if(calculated.length){const p=make('p');p.textContent=t('Calculated on server')+': '+calculated.map(f=>f.label).join(', ');section.append(p)}
    if(c.schema.constraints.length){const title=make('strong','Business constraints'),list=make('ul');for(const rule of c.schema.constraints){const row=make('li');row.textContent=rule.predicates.map(p=>label(p.left)+' '+p.compare+' '+(p.right.kind==='field'?label(p.right.value):p.right.value)).join(' '+t(rule.mode==='any'?'OR':'AND')+' ');list.append(row)}section.append(title,list)}
   }
   const target=editing?.collectionId===c.id?c.records.find(r=>r.id===editing.recordId):null;
   if(c.active){
    const form=make('form');form.className='studio-ops-form';const controls=new Map();let blockedReference=false;
    for(const f of c.schema.fields.filter(f=>!['computed','lookup'].includes(f.type))){const label=make('label'),caption=make('span');caption.textContent=f.label;const el=make(['choice','reference'].includes(f.type)?'select':'input');el.name=f.key;el.required=f.required;el.disabled=locked();
     if(f.type==='choice'){const blank=make('option','Choose');blank.value='';el.append(blank);for(const x of f.options){const o=make('option');o.textContent=x;o.value=x;el.append(o)}}
     else if(f.type==='reference'){
      const collection=related(f),approved=collection?.active?collection.records.filter(r=>r.status==='approved'):[];
      const blank=make('option','Choose');blank.value='';el.append(blank);
      for(const row of approved){const o=make('option');const a=c.schema.allocations?.find(a=>a.via===f.key),available=a?row.availability?.[a.capacity]?.available:undefined;o.textContent=row.values[f.display]+(available===undefined?'':' · '+t('Available capacity')+': '+available);o.value=row.id;el.append(o)}
      if(!approved.length){label.append(make('p','Approve a related record first'));if(f.required)blockedReference=true}
     }
     else{el.type=['integer','decimal'].includes(f.type)?'number':f.type;if(['integer','decimal'].includes(f.type)){el.min=String(f.min);el.max=String(f.max);el.step=f.type==='integer'?'1':'any'}else if(['text','email'].includes(f.type))el.maxLength=200}
     el.value=(rejectedDraft?.collectionId===c.id&&rejectedDraft.recordId===(target?.id??null)?rejectedDraft.values[f.key]:target?.values[f.key])??'';controls.set(f.key,el);label.append(caption,el);form.append(label)
    }
    const save=make('button',target?'Update record':'Add record');save.type='submit';save.disabled=locked()||blockedReference;form.append(save);if(target)form.append(btn('Cancel edit',()=>{editing=null;rejectedDraft=null;render()}));
    form.addEventListener('submit',e=>{e.preventDefault();if(locked()||blockedReference||!form.checkValidity())return;const values=Object.fromEntries([...controls].map(([k,el])=>[k,el.value]));void mutate(c.id,target?'update':'create',target?{id:target.id,values}:{values})});section.append(form);
   }
   const rows=make('div');rows.className='studio-ops-rows';
   for(const r of [...c.records].reverse()){
    const item=make('article');item.className='studio-ops-record';
    const title=make('strong');title.textContent=t(r.status[0].toUpperCase()+r.status.slice(1))+' · '+(r.origin==='member'?(document.documentElement.lang==='sq'?'Përdorues i autorizuar':document.documentElement.lang==='fr'?'Utilisateur autorisé':'Authorized user'):t(r.origin==='visitor'?'Visitor':'Owner'));item.append(title);
    for(const f of c.schema.fields){const p=make('p');p.textContent=f.label+': '+(f.type==='reference'?labelFor(f,r.values[f.key]):r.values[f.key]??'');item.append(p)}
    for(const [k,v] of Object.entries(r.availability??{})){const p=make('p');p.textContent=(c.schema.fields.find(f=>f.key===k)?.label??k)+' · '+t('Reserved capacity')+': '+v.used+' / '+v.total+' · '+t('Available capacity')+': '+v.available;item.append(p)}
    if(r.status==='pending'){if(c.active)item.append(btn('Edit record',()=>{editing={collectionId:c.id,recordId:r.id};rejectedDraft=null;render()}));item.append(btn('Approve request',()=>void mutate(c.id,'review',{id:r.id,status:'approved'})),btn('Reject request',()=>void mutate(c.id,'review',{id:r.id,status:'rejected'})))}
    const count=linkedCount(c,r);if(count){const p=make('p');p.textContent=t('Linked records')+': '+count;item.append(p)}
    if(c.schema.version===5&&r.status==='approved')item.append(btn('Cancel allocation',()=>{if(document.defaultView.confirm(t('Cancel and release reserved capacity?')))void mutate(c.id,'cancel',{id:r.id,approved:true})},count>0));
    const remove=btn('Delete record',()=>{if(document.defaultView.confirm(t('Delete this record permanently?')))void mutate(c.id,'delete',{id:r.id,approved:true})},count>0||c.schema.version===5&&['approved','cancelled'].includes(r.status));if(count)remove.title=t('Related record in use');item.append(remove);rows.append(item);
   }
   if(!c.records.length)rows.append(make('p','No records yet'));section.append(rows);regions.append(section);
  }
 }
 async function load(){
  const s=snapshot(),key=s.id&&s.revision>=0?s.id+':'+s.revision:null;if(!key||s.busy||s.dirty)return;const turn=++epoch;
  busy=true;statusCopy='Loading records…';render();
  try{const result=await app.collections.get(s.id);if(disposed||turn!==epoch||workspaceKey!==key)return;data=checkedCollections(result,s.revision);knownRecords=data.collections.length>0;statusCopy=''}
  catch{if(disposed||turn!==epoch||workspaceKey!==key)return;data=null;statusCopy='Records unavailable. Refresh to retry.'}
  finally{if(!disposed&&turn===epoch&&workspaceKey===key){busy=false;render()}}
 }
 async function mutate(collectionId,action,payload){
  const s=snapshot(),key=workspaceKey;if(locked()||!data||key!==s.id+':'+s.revision)return;const turn=++epoch;busy=true;statusCopy='';rejectedDraft=(action==='create'||action==='update')?{collectionId,recordId:payload.id??null,values:{...payload.values}}:null;render();
  try{const requestId=document.defaultView.crypto.randomUUID(),input={collectionId,action,payload,requestId,sourceRevision:s.revision,expectedRevision:data.revision};const result=await app.collections.mutate(s.id,input);if(disposed||turn!==epoch||workspaceKey!==key)return;const next=checkedCollections(result,s.revision);if(next.revision!==input.expectedRevision+1||next.replayed!==false)throw Error('Invalid collection response');data=next;knownRecords=data.collections.length>0;editing=null;rejectedDraft=null;statusCopy='Saved on server'}
  catch(error){if(disposed||turn!==epoch||workspaceKey!==key)return;if(['Business rule rejected','Duplicate collection value','Insufficient collection capacity'].includes(error?.code)){statusCopy=error.code;return}data=null;editing=null;rejectedDraft=null;statusCopy=['Duplicate collection value','Collection quota exceeded','Revision conflict','Invalid collection transition','Related record unavailable','Related record in use'].includes(error?.code)?error.code:'Save failed. Refresh to check the latest data.'}
  finally{if(!disposed&&turn===epoch&&workspaceKey===key){busy=false;render()}}
 }
 function changed(){const s=snapshot(),blocked=locked(),key=s.id&&s.revision>=0?s.id+':'+s.revision:null;if(key!==workspaceKey){workspaceKey=key;epoch++;data=null;editing=null;rejectedDraft=null;statusCopy='';busy=false;knownRecords=false;knownMarker=visibleMarker(s);render();if(key&&!s.busy&&!s.dirty)void load()}else{knownMarker=visibleMarker(s);if(key&&!s.busy&&!s.dirty&&!busy&&!data&&!statusCopy)void load();else if(lastLock!==blocked)render()}lastLock=blocked}
 refresh.addEventListener('click',()=>{if(!locked())void load()});const off=app.workspace.subscribe(changed);changed();
 return Object.freeze({translate:render,dispose(){disposed=true;epoch++;off?.();root.remove()}});
}
