import {checkedCollections,describeCondition,routeLabel} from './collections-view.mjs?v=162';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const cid=v=>typeof v==='string'&&/^[a-f0-9]{24}$/.test(v);
const rev=v=>Number.isSafeInteger(v)&&v>=0;
const copy={
 condition:['Route condition','Kushti i rrugëtimit','Condition du parcours'],
 conditional:['Generated after matching source approval','Gjeneruar pas miratimit që plotësoi kushtin','Généré après approbation satisfaisant la condition'],
 title:['Users and roles','Përdoruesit dhe rolet','Utilisateurs et rôles'],
 note:['Private data portal. Only verified XSUS accounts with an explicit project grant can enter.','Portal privat i të dhënave. Hyrja lejohet vetëm për llogaritë XSUS të autorizuara për projektin.','Portail privé. Seuls les comptes XSUS explicitement autorisés peuvent accéder au projet.'],
 account:['My account ID (share only with the project owner)','ID e llogarisë sime (ndaje vetëm me pronarin)','Mon identifiant (à partager uniquement avec le propriétaire)'],
 owner:['Manage access for open project','Menaxho aksesin e projektit të hapur','Gérer les accès du projet ouvert'],
 project:['Project ID','ID e projektit','Identifiant du projet'],
 portal:['Open authorized data portal','Hap portalin e autorizuar','Ouvrir le portail autorisé'],
 member:['Account ID to authorize','ID e llogarisë për autorizim','Identifiant à autoriser'],
 employee:['Employee','Punonjës','Employé'],client:['Client','Klient','Client'],administrator:['Administrator (owner)','Administrator (pronar)','Administrateur (propriétaire)'],
 grant:['Grant / update access','Jep / përditëso aksesin','Accorder / modifier l’accès'],
 revoke:['Revoke access','Hiq aksesin','Révoquer l’accès'],
 confirm:['I authorize this account to access the selected private tables.','Autorizoj këtë llogari të ketë akses te tabelat private të zgjedhura.','J’autorise ce compte à accéder aux tables privées sélectionnées.'],
 explain:['Employees can read, create, edit pending records and review the selected tables. Clients can submit and view only their own requests. Saving a new website version requires new authorization.','Punonjësit lexojnë, krijojnë, modifikojnë regjistrat në pritje dhe shqyrtojnë tabelat e zgjedhura. Klientët dërgojnë dhe shohin vetëm kërkesat e tyre. Versioni i ri kërkon autorizim të ri.','Les employés lisent, créent, modifient les demandes en attente et les examinent. Les clients soumettent et voient uniquement leurs propres demandes. Une nouvelle version exige une nouvelle autorisation.'],
 expired:['Expired (new source version)','Skaduar (version i ri)','Expiré (nouvelle version)'],
 none:['No authorizations yet','Nuk ka ende autorizime','Aucun accès accordé'],
 role:['Role','Roli','Rôle'],
 select:['Select the tables','Zgjidh tabelat','Sélectionner les tables'],
 deps:['Also select linked tables','Zgjidh edhe tabelat e lidhura','Sélectionnez aussi les tables liées'],
 saved:['Saved on server','U ruajt në server','Enregistré sur le serveur'],
 unavailable:['Access unavailable. Check authorization and refresh.','Aksesi nuk është i disponueshëm. Kontrollo autorizimin dhe rifresko.','Accès indisponible. Vérifiez l’autorisation et actualisez.'],
 invalid:['Invalid request. Check the account, role and tables.','Kërkesë e pavlefshme. Kontrollo llogarinë, rolin dhe tabelat.','Demande invalide. Vérifiez le compte, le rôle et les tables.'],
 selectProject:['Open and save a project first.','Hap dhe ruaj fillimisht një projekt.','Ouvrez et enregistrez d’abord un projet.'],
 conflict:['Data changed. Refresh and retry.','Të dhënat ndryshuan. Rifresko dhe provo përsëri.','Les données ont changé. Actualisez et réessayez.'],
 wait:['Working…','Duke punuar…','En cours…'],
 share:['Link for authorized users','Link për përdoruesit e autorizuar','Lien pour les utilisateurs autorisés'],
 workflow:['Generated after source approval','Gjeneruar pas miratimit të burimit','Généré après approbation de la source'],next:['Next stage','Faza tjetër','Étape suivante'],
 create:['Add record','Shto regjistër','Ajouter un enregistrement'],
 update:['Update record','Përditëso regjistrin','Modifier l’enregistrement'],
 edit:['Edit record','Modifiko regjistrin','Modifier'],
 cancel:['Cancel','Anulo','Annuler'],approve:['Approve','Mirato','Approuver'],reject:['Reject','Refuzo','Refuser'],
 cancelled:['Cancelled','Anuluar','Annulé'],available:['Available capacity','Kapaciteti i disponueshëm','Capacité disponible'],capacity:['Insufficient capacity; request remains pending.','Kapacitet i pamjaftueshëm; kërkesa mbetet në pritje.','Capacité insuffisante ; la demande reste en attente.'],
 pending:['Pending','Në pritje','En attente'],approved:['Approved','Miratuar','Approuvé'],rejected:['Rejected','Refuzuar','Refusé'],
 empty:['No records yet','Nuk ka ende të dhëna','Aucune donnée'],
 choose:['Choose','Zgjidh','Choisir'],refresh:['Refresh portal','Rifresko portalin','Actualiser le portail'],
 rule:['Business rule rejected the record.','Rregulli i biznesit refuzoi regjistrin.','La règle métier a refusé la donnée.']
};
export function checkedAccess(d){
 if(!d||d.version!==1||d.role!=='administrator'||!rev(d.revision)||!rev(d.sourceRevision)||!Array.isArray(d.members)||d.members.length>50||!Array.isArray(d.collections)||d.collections.length>20||new Set(d.members.map(m=>m.accountId)).size!==d.members.length||new Set(d.collections.map(c=>c.id)).size!==d.collections.length||d.members.some(m=>!uuid(m.accountId)||!['employee','client'].includes(m.role)||!rev(m.sourceRevision)||!Array.isArray(m.collectionIds)||!m.collectionIds.length||m.collectionIds.length>8||!m.collectionIds.every(cid))||d.collections.some(c=>!cid(c.id)||typeof c.title!=='string'||c.title.length>200||c.employee!==true||typeof c.client!=='boolean'||!Array.isArray(c.dependencies)||!c.dependencies.every(cid)))throw Error('Invalid access response');
 return d
}
export function checkedPortal(d){
 if(!d||d.version!==1||!['employee','client'].includes(d.role)||!rev(d.sourceRevision)||!rev(d.accessRevision)||!Array.isArray(d.collections)||d.collections.length>8||d.collections.some(c=>!c.active||c.schema?.access!=='private'||c.records?.some(r=>Object.hasOwn(r,'actor')||Object.hasOwn(r,'actorRole')||d.role==='client'&&r.origin!=='member')))throw Error('Invalid portal response');
 checkedCollections({...d,publicAccess:false},d.sourceRevision);return d
}
export function mountProjectAccess({document,container,app,accountId}){
 if(!app?.access||!uuid(accountId))return {dispose(){}};
 const w=document.defaultView,t=k=>copy[k]?.[document.documentElement.lang==='sq'?1:document.documentElement.lang==='fr'?2:0]??k;
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
 const root=make('details');root.className='studio-operations studio-project-access';root.id='xsus-project-access';root.style.margin='12px 0';
 const summary=make('summary',t('title')),header=make('div'),status=make('p'),body=make('div');
 status.setAttribute('role','status');root.append(summary,header,status,body);container.append(root);
 let disposed=false,busy=false,epoch=0,mode=null,id=null,data=null,editing=null,notice='',selectedRole='employee',draftAccount='',selectedIds=new Set(),confirmed=false;
 let requested='';try{const p=new URL(w.location.href).searchParams.get('accessProject');if(uuid(p))requested=p}catch{}
 const project=make('input');project.type='text';project.maxLength=36;project.value=requested;project.style.width='100%';
 const account=make('input');account.readOnly=true;account.value=accountId;account.style.width='100%';
 function label(text,input){const e=make('label'),span=make('span',text);e.style.display='grid';e.style.gap='4px';e.style.margin='6px 0';e.append(span,input);return e}
 function button(key,fn,disabled=false){const e=make('button',t(key));e.type='button';e.disabled=disabled||busy;e.addEventListener('click',fn);return e}
 function controls(){
  header.replaceChildren(make('p',t('note')),label(t('account'),account),button('owner',()=>void openOwner()),label(t('project'),project),button('portal',()=>void openPortal(project.value.trim().toLowerCase())));
  status.textContent=notice?t(notice):'';
 }
 function clear(){epoch++;mode=null;id=null;data=null;editing=null;busy=false;selectedIds=new Set();confirmed=false;draftAccount='';body.replaceChildren()}
 function setNotice(key){notice=key;status.textContent=t(key)}
 async function run(fn,success){if(busy||disposed)return;const turn=++epoch;busy=true;setNotice('wait');controls();for(const x of body.querySelectorAll('button,input,select'))x.disabled=true;
  try{const result=await fn();if(turn!==epoch||disposed)return;success(result);setNotice('saved')}
  catch(e){if(turn!==epoch||disposed)return;if(e?.code!=='Insufficient collection capacity'){data=null;editing=null}setNotice(e?.code==='Business rule rejected'?'rule':e?.code==='Insufficient collection capacity'?'capacity':e?.status===409?'conflict':e?.status===400?'invalid':'unavailable')}
  finally{if(turn===epoch&&!disposed){busy=false;render()}}
 }
 async function openOwner(){const s=app.workspace.snapshot();if(!s.id||s.revision<1||s.busy||s.dirty||s.proposal){setNotice('selectProject');return}clear();id=s.id;mode='owner';await run(()=>app.access.get(id),r=>{data=checkedAccess(r);if(data.sourceRevision!==s.revision)throw Error('Revision conflict');notice=''})}
 async function openPortal(value){if(!uuid(value)){setNotice('invalid');return}clear();id=value;mode='portal';await run(()=>app.access.portal(value),r=>{data=checkedPortal(r)})}
 function ownerMutation(input){const s=app.workspace.snapshot();if(mode!=='owner'||!data||s.id!==id||s.revision!==data.sourceRevision||s.dirty||s.busy||s.proposal){clear();setNotice('conflict');return}
  void run(()=>app.access.mutate(id,{...input,expectedRevision:data.revision,sourceRevision:data.sourceRevision,approved:true}),r=>{data=checkedAccess(r);draftAccount='';confirmed=false;selectedIds=new Set()})
 }
 function renderOwner(){
  body.append(make('h3',t('administrator')),make('p',t('explain')));
  const share=make('input');share.readOnly=true;share.style.width='100%';const url=new URL(w.location.href);url.search='';url.hash='xsus-project-access';url.searchParams.set('accessProject',id);share.value=url.href;
  body.append(label(t('share'),share),make('p',t('project')+': '+id));
  const user=make('input');user.maxLength=36;user.value=draftAccount;user.addEventListener('input',()=>{draftAccount=user.value});body.append(label(t('member'),user));
  const role=make('select');for(const r of ['employee','client']){const o=make('option',t(r));o.value=r;role.append(o)}role.value=selectedRole;role.addEventListener('change',()=>{selectedRole=role.value;selectedIds=new Set();confirmed=false;render()});body.append(label(t('role'),role),make('h4',t('select')));
  for(const c of data.collections){const check=make('input');check.type='checkbox';check.checked=selectedIds.has(c.id);check.disabled=selectedRole==='client'&&!c.client;check.addEventListener('change',()=>{check.checked?selectedIds.add(c.id):selectedIds.delete(c.id)});const row=label(c.title+(c.dependencies.length?' · '+t('deps'):''),check);body.append(row)}
  const consent=make('input');consent.type='checkbox';consent.checked=confirmed;consent.addEventListener('change',()=>{confirmed=consent.checked});body.append(label(t('confirm'),consent),button('grant',()=>{if(!confirmed||!uuid(draftAccount.trim().toLowerCase())||!selectedIds.size){setNotice('invalid');return}ownerMutation({action:'grant',accountId:draftAccount.trim().toLowerCase(),role:selectedRole,collectionIds:[...selectedIds]})},data.sourceRevision<1));
  if(!data.members.length)body.append(make('p',t('none')));
  for(const m of data.members){const row=make('article');row.className='studio-ops-record';row.append(make('strong',t(m.role)+' · '+m.accountId),make('p',m.collectionIds.map(id=>data.collections.find(c=>c.id===id)?.title??id).join(' · ')));if(m.sourceRevision!==data.sourceRevision)row.append(make('p',t('expired')));row.append(button('revoke',()=>{if(w.confirm(t('revoke')+'?'))ownerMutation({action:'revoke',accountId:m.accountId})}));body.append(row)}
 }
 function submit(collectionId,action,payload){if(mode!=='portal'||!data)return;const input={collectionId,action,payload,expectedRevision:data.revision,sourceRevision:data.sourceRevision,accessRevision:data.accessRevision,requestId:w.crypto.randomUUID()};void run(()=>app.access.submit(id,input),r=>{data=checkedPortal(r);if(data.revision!==input.expectedRevision+1)throw Error('Invalid response');editing=null})}
 function renderPortal(){
  body.append(make('h3',t(data.role)),button('refresh',()=>void openPortal(id)));
  const related=f=>data.collections.find(c=>c.id===f.target);
  for(const c of data.collections){
   const section=make('section');section.className='studio-ops-region';section.append(make('h3',c.schema.title));
   if(c.admissionRules?.length)section.append(make('p',({sq:'Rregullat për regjistrat e ardhshëm',fr:'Règles d’admission prospectives',en:'Prospective admission rules'}[document.documentElement.lang]??'Prospective admission rules')+': '+c.admissionRules.map(r=>c.schema.fields.find(f=>f.key===r.field).label+' '+r.min+'–'+r.max).join(' · ')));
   if(c.admissionConditions?.length){const labels={sq:{When:'Kur','required:':'kërkohet:',AND:'DHE',OR:'OSE','must be provided':'duhet plotësuar'},fr:{When:'Lorsque','required:':'obligatoire :',AND:'ET',OR:'OU','must be provided':'doit être renseigné'}}[document.documentElement.lang]??{};for(const condition of c.admissionConditions)section.append(make('p',describeCondition(c.schema,condition,k=>labels[k]??k)))}

   const via=c.schema.workflow?c.schema.fields.find(f=>f.key===c.schema.workflow.via):null;
   if(via){section.append(make('p',t(c.schema.workflow.condition?'conditional':'workflow')+' · '+(related(via)?.schema.title??'')+' · '+c.path));if(c.schema.workflow.condition)section.append(make('p',t('condition')+': '+routeLabel(c.schema.workflow.condition,related(via)?.schema,document.documentElement.lang)))}
   for(const next of data.collections.filter(x=>x.schema.workflow&&x.schema.fields.find(f=>f.key===x.schema.workflow.via)?.target===c.id))section.append(make('p',t('next')+': '+next.schema.title+' · '+next.path+(next.schema.workflow.condition?' · '+routeLabel(next.schema.workflow.condition,c.schema,document.documentElement.lang):'')));
   if(!c.schema.workflow){
   const target=editing?.collectionId===c.id?c.records.find(r=>r.id===editing.recordId&&r.status==='pending'):null;
   const form=make('form');form.className='studio-ops-form';const fields=[];let blocked=false;
   for(const f of c.schema.fields.filter(f=>!['computed','lookup'].includes(f.type))){
    const el=make(['choice','reference'].includes(f.type)?'select':'input');el.name=f.key;el.required=f.required;
    if(el.tagName==='SELECT'){const initial=make('option',t('choose'));initial.value='';el.append(initial);const opts=f.type==='choice'?f.options.map(x=>[x,x]):(related(f)?.records??[]).filter(r=>r.status==='approved').map(r=>[r.id,r.values[f.display]+(c.schema.allocations?.find(a=>a.via===f.key)&&r.availability?.[c.schema.allocations.find(a=>a.via===f.key).capacity]?' · '+t('available')+': '+r.availability[c.schema.allocations.find(a=>a.via===f.key).capacity].available:'')]);for(const [v,caption] of opts){const o=make('option',caption);o.value=v;el.append(o)}if(f.required&&!opts.length)blocked=true}
    else{el.type=['integer','decimal'].includes(f.type)?'number':f.type;if(el.type==='number'){el.min=f.min;el.max=f.max;el.step=f.type==='integer'?'1':'any'}else el.maxLength=200}
    el.value=target?.values[f.key]??'';fields.push([f.key,el]);form.append(label(f.label,el));
   }
   const save=make('button',t(target?'update':'create'));save.type='submit';save.disabled=busy||blocked;form.append(save);if(target)form.append(button('cancel',()=>{editing=null;render()}));
   form.addEventListener('submit',e=>{e.preventDefault();if(busy||blocked||!form.checkValidity())return;const values=Object.fromEntries(fields.map(([key,el])=>[key,el.value]));submit(c.id,target?'update':'create',target?{id:target.id,values}:{values})});section.append(form);
   }
   for(const r of c.records){const row=make('article');row.className='studio-ops-record';row.append(make('strong',t(r.status)+(r.origin==='workflow'?' · '+t('workflow'):'')));for(const f of c.schema.fields){const value=f.type==='reference'?related(f)?.records.find(x=>x.id===r.values[f.key])?.values[f.display]:r.values[f.key];row.append(make('p',f.label+': '+(value??'')))}
    for(const [k,v] of Object.entries(r.availability??{}))row.append(make('p',(c.schema.fields.find(f=>f.key===k)?.label??k)+' · '+t('available')+': '+v.available+' / '+v.total));
    if(data.role==='employee'&&r.status==='pending'){if(!c.schema.workflow)row.append(button('edit',()=>{editing={collectionId:c.id,recordId:r.id};render()}));row.append(button('approve',()=>submit(c.id,'review',{id:r.id,status:'approved'})),button('reject',()=>submit(c.id,'review',{id:r.id,status:'rejected'})))}
    section.append(row)
   }
   if(!c.records.length)section.append(make('p',t('empty')));body.append(section)
  }
 }
 function render(){if(disposed)return;summary.textContent=t('title');controls();body.replaceChildren();if(data)mode==='owner'?renderOwner():renderPortal()}
 const off=app.workspace.subscribe(()=>{const s=app.workspace.snapshot();if(mode==='owner'&&(s.id!==id||data&&s.revision!==data.sourceRevision||s.dirty||s.proposal)){clear();setNotice('conflict');render()}});
 const observer=typeof w.MutationObserver==='function'?new w.MutationObserver(render):null;observer?.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 if(requested){root.open=true;setTimeout(()=>{if(!disposed)root.scrollIntoView?.({block:'start'})},0)}render();
 return {dispose(){disposed=true;clear();off?.();observer?.disconnect();root.remove()}}
}
