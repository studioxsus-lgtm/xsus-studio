// Trusted Studio UI. The service, never this UI, authorizes each operation.
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const rev=v=>Number.isSafeInteger(v)&&v>=0;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const txt=(v,n)=>typeof v==='string'&&v.length<=n;
const scopes=['messages','bookings','fulfillment','inventory'];
const scopeList=(v,empty=false)=>Array.isArray(v)&&(empty||v.length>0)&&v.length<=4&&new Set(v).size===v.length&&v.every(s=>scopes.includes(s));
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const rows=(v,check)=>Array.isArray(v)&&v.length<=100&&v.every(r=>uuid(r?.id)&&check(r))&&new Set(v.map(r=>r.id)).size===v.length;
const person=r=>txt(r.name,100)&&txt(r.email,254);
const member=m=>uuid(m.accountId)&&scopeList(m.scopes)&&rev(m.sourceRevision)&&m.sourceRevision>0&&day(m.expiresOn);
const actions=['contact.read','booking.status.confirmed','booking.status.declined','booking.status.cancelled','order.status.confirmed','order.status.fulfilled','inventory.receive'];
export function checkBusinessAccess(d,id){
 if(!exact(d,['version','projectId','role','publicAccess','sourceRevision','revision','today','eligible','members','audit','omitted','staffAudit'])||d.version!==1||d.projectId!==id||d.role!=='administrator'||d.publicAccess!==false||!rev(d.revision)||!rev(d.sourceRevision)||!day(d.today)||!scopeList(d.eligible,true)||!Array.isArray(d.members)||d.members.length>50||new Set(d.members.map(m=>m.accountId)).size!==d.members.length||d.members.some(m=>!member(m)||!exact(m,['accountId','scopes','sourceRevision','expiresOn','active'])||m.active!==(m.expiresOn>d.today&&m.sourceRevision===d.sourceRevision&&m.scopes.every(k=>d.eligible.includes(k))))||!Array.isArray(d.audit)||d.audit.length>100||!rev(d.omitted)||d.audit.length+d.omitted!==d.revision||d.audit.some(a=>!exact(a,['accountId','scopes','sourceRevision','expiresOn','action','at','revision'])||!member(a)||!['grant','revoke'].includes(a.action)||!stamp(a.at)||!rev(a.revision))||d.staffAudit?.version!==1||!Array.isArray(d.staffAudit.entries)||d.staffAudit.entries.length>100||!rev(d.staffAudit.omitted)||d.staffAudit.entries.some(e=>!exact(e,['accountId','scope','action','targetId','requestId','at','revision'])||!uuid(e.accountId)||!scopes.includes(e.scope)||!actions.includes(e.action)||!uuid(e.targetId)||!uuid(e.requestId)||!rev(e.revision)||!stamp(e.at)))throw Error('Invalid business access response');
 return d
}
export function checkBusinessPortal(d,id){
 if(!d||d.projectId!==id||d.version!==1||d.role!=='employee'||d.publicAccess!==false||!day(d.expiresOn)||!rev(d.sourceRevision)||d.sourceRevision<1||!rev(d.revision)||!rev(d.accessRevision)||!scopeList(d.scopes))throw Error('Invalid business portal response');
 const fields={messages:'messages',bookings:'bookings',fulfillment:'orders',inventory:'inventory'};
 if(!exact(d,['version','projectId','publicAccess','role','scopes','expiresOn','sourceRevision','accessRevision','revision',...d.scopes.map(s=>fields[s])]))throw Error('Unexpected business portal data');
 if(d.scopes.includes('messages')&&!rows(d.messages,r=>exact(r,['id','name','email','message','status'])&&person(r)&&txt(r.message,2000)&&['read','unread'].includes(r.status)))throw Error('Invalid message data');
 if(d.scopes.includes('bookings')&&!rows(d.bookings,r=>exact(r,['id','name','email','slot','quantity','status','timeZone'])&&person(r)&&typeof r.slot==='string'&&Number.isFinite(Date.parse(r.slot+'Z'))&&txt(r.timeZone,100)&&rev(r.quantity)&&r.quantity>=1&&r.quantity<=100&&['pending','confirmed','declined','cancelled'].includes(r.status)))throw Error('Invalid booking data');
 if(d.scopes.includes('fulfillment')&&!rows(d.orders,r=>exact(r,['id','name','email','items','status'])&&person(r)&&['pending','confirmed','fulfilled','cancelled'].includes(r.status)&&Array.isArray(r.items)&&r.items.length>=1&&r.items.length<=20&&r.items.every(i=>exact(i,['name','quantity'])&&txt(i.name,120)&&rev(i.quantity)&&i.quantity>=1&&i.quantity<=100)))throw Error('Invalid order data');
 if(d.scopes.includes('inventory')&&!rows(d.inventory,r=>exact(r,['id','name','available','reserved','onHand','low'])&&txt(r.name,120)&&[r.available,r.reserved,r.onHand].every(v=>rev(v)&&v<=1000000)&&r.onHand===r.available+r.reserved&&typeof r.low==='boolean'))throw Error('Invalid inventory data');
 return d
}
const c={
 title:['Business staff access','Aksesi i stafit të biznesit','Accès du personnel'],
 note:['Independent of private table roles. Staff cannot edit, publish, bill, receive payments, view CRM or authorize other accounts.','I pavarur nga rolet e tabelave private. Stafi nuk mund të modifikojë, publikojë, faturojë, regjistrojë pagesa, shohë CRM ose autorizojë llogari.','Indépendant des rôles des tables privées. Le personnel ne peut ni modifier, publier, facturer, encaisser, consulter le CRM ni autoriser des comptes.'],
 owner:['Manage staff for open project','Menaxho stafin e projektit të hapur','Gérer le personnel du projet ouvert'],
 portal:['Open staff portal','Hap portalin e stafit','Ouvrir le portail du personnel'],
 project:['Project ID','ID e projektit','Identifiant du projet'],
 account:['XSUS account ID to authorize','ID e llogarisë XSUS për autorizim','Identifiant XSUS à autoriser'],
 share:['Link for authorized staff','Link për stafin e autorizuar','Lien pour le personnel autorisé'],
 expire:['Expires on (00:00 UTC, max 90 days)','Skadon më (00:00 UTC, maksimumi 90 ditë)','Expire le (00:00 UTC, 90 jours max.)'],
 scope:['Select permitted duties','Zgjidh detyrat e lejuara','Sélectionner les tâches autorisées'],
 messages:['Messages – read and mark read','Mesazhet – lexo dhe shëno si të lexuara','Messages – lire et marquer comme lus'],
 bookings:['Reservations – confirm, decline or cancel','Rezervimet – konfirmo, refuzo ose anulo','Réservations – confirmer, refuser ou annuler'],
 fulfillment:['Orders – confirm and fulfill; no cancellation or money','Porositë – konfirmo dhe përmbush; pa anulim ose para','Commandes – confirmer et exécuter ; ni annulation ni argent'],
 inventory:['Inventory – view balances and receive stock','Inventari – shiko gjendjen dhe regjistro furnizimin','Inventaire – consulter les stocks et enregistrer les réceptions'],
 consent:['I authorize this account to access ONLY the selected duties and related customer records until the expiry date.','Autorizoj këtë llogari VETËM për detyrat dhe të dhënat përkatëse të klientëve deri në datën e skadimit.','J’autorise ce compte UNIQUEMENT pour les tâches et données clients associées jusqu’à l’expiration.'],
 grant:['Grant / replace staff access','Jep / zëvendëso aksesin e stafit','Accorder / remplacer l’accès'],
 revoke:['Revoke staff access','Hiq aksesin e stafit','Révoquer l’accès'],
 active:['Active','Aktiv','Actif'],inactive:['Expired or source changed','Skaduar ose burimi ka ndryshuar','Expiré ou source modifiée'],
 none:['No authorizations yet.','Nuk ka ende autorizime.','Aucun accès accordé.'],
 audit:['Access changes (last 100)','Ndryshimet e aksesit (100 të fundit)','Modifications des accès (100 dernières)'],
 staffAudit:['Staff actions (last 100)','Veprimet e stafit (100 të fundit)','Actions du personnel (100 dernières)'],
 older:['Older entries omitted','Rekorde të vjetra jashtë historikut','Entrées anciennes non affichées'],
 signed:['Authorization must be renewed after saving a new website version.','Autorizimi duhet rinovuar pas ruajtjes së një versioni të ri.','L’autorisation doit être renouvelée après une nouvelle version.'],
 refresh:['Refresh','Rifresko','Actualiser'],busy:['Working…','Duke punuar…','En cours…'],
 load:['Data loaded.','Të dhënat u ngarkuan.','Données chargées.'],
 saved:['Saved on server.','U ruajt në server.','Enregistré sur le serveur.'],
 unavailable:['Access unavailable. Check permission and refresh.','Aksesi nuk është i disponueshëm. Kontrollo autorizimin dhe rifresko.','Accès indisponible. Vérifiez l’autorisation et actualisez.'],
 invalid:['Check account, scope and expiration date.','Kontrollo llogarinë, detyrat dhe datën e skadimit.','Vérifiez le compte, les tâches et la date d’expiration.'],
 conflict:['Data changed. Refresh before retrying.','Të dhënat ndryshuan. Rifresko para provës tjetër.','Données modifiées. Actualisez avant de réessayer.'],
 saveProject:['Open and save a project first.','Hap dhe ruaj fillimisht një projekt.','Ouvrez et enregistrez d’abord un projet.'],
 empty:['No records yet.','Nuk ka ende rekorde.','Aucune donnée.'],
 unread:['Unread','Palexuar','Non lu'],read:['Read','Lexuar','Lu'],pending:['Pending','Në pritje','En attente'],confirmed:['Confirmed','Konfirmuar','Confirmée'],fulfilled:['Fulfilled','Përmbushur','Exécutée'],cancelled:['Cancelled','Anuluar','Annulée'],declined:['Declined','Refuzuar','Refusée'],
 mark:['Mark read','Shëno si të lexuar','Marquer comme lu'],confirm:['Confirm','Konfirmo','Confirmer'],decline:['Decline','Refuzo','Refuser'],cancel:['Cancel reservation','Anulo rezervimin','Annuler la réservation'],fulfill:['Fulfill','Përmbush','Exécuter'],
 available:['Available','Disponueshëm','Disponible'],reserved:['Reserved','Rezervuar','Réservé'],physical:['Physical (recorded)','Fizik (regjistruar)','Physique (enregistré)'],low:['Low stock','Stok i ulët','Stock faible'],
 receive:['Receive stock','Regjistro furnizimin','Réceptionner le stock'],quantity:['Quantity','Sasia','Quantité'],reference:['Reference or reason','Referenca ose arsyeja','Référence ou motif'],
 'contact.read':['Message marked read','Mesazhi u shënua i lexuar','Message marqué lu'],'booking.status.confirmed':['Booking confirmed','Rezervimi u konfirmua','Réservation confirmée'],'booking.status.declined':['Booking declined','Rezervimi u refuzua','Réservation refusée'],'booking.status.cancelled':['Booking cancelled','Rezervimi u anulua','Réservation annulée'],'order.status.confirmed':['Order confirmed','Porosia u konfirmua','Commande confirmée'],'order.status.fulfilled':['Order fulfilled','Porosia u përmbush','Commande exécutée'],'inventory.receive':['Stock received','Furnizim i regjistruar','Stock réceptionné']
};
export function mountBusinessAccess({document,container,app}){
 if(!app?.businessAccess)return {dispose(){}};
 const w=document.defaultView,t=k=>c[k]?.[document.documentElement.lang==='sq'?1:document.documentElement.lang==='fr'?2:0]??k;
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy!==undefined)e.textContent=copy;return e};
 const root=make('details');root.id='xsus-business-access';root.className='studio-operations studio-business-access';
 const summary=make('summary'),header=make('div'),status=make('p'),body=make('div');status.setAttribute('role','status');root.append(summary,header,status,body);container.append(root);
 let disposed=false,epoch=0,busy=false,id=null,mode=null,data=null,notice='',request=null;
 let requested='';try{const p=new URL(w.location.href).searchParams.get('businessProject');if(uuid(p))requested=p}catch{}
 const project=make('input');project.maxLength=36;project.value=requested;
 const button=(key,fn,disabled=false)=>{const b=make('button',t(key));b.type='button';b.disabled=busy||disabled;b.addEventListener('click',fn);return b};
 const label=(key,el)=>{const l=make('label');l.append(make('span',t(key)),el);return l};
 const set=k=>{notice=k;status.textContent=t(k)};
 const clear=()=>{epoch++;busy=false;mode=null;id=null;data=null;request=null;body.replaceChildren()};
 function controls(){summary.textContent=t('title');header.replaceChildren(make('p',t('note')),button('owner',()=>void openOwner()),label('project',project),button('portal',()=>void openPortal(project.value.trim().toLowerCase())));status.textContent=t(notice)}
 async function run(fn,success,key='load'){
  if(busy||disposed)return;const turn=++epoch;busy=true;set('busy');controls();for(const el of body.querySelectorAll('button,input,select'))el.disabled=true;
  try{const r=await fn();if(turn!==epoch||disposed)return;success(r);set(key)}
  catch(e){if(turn!==epoch||disposed)return;data=null;set(e?.status===409?'conflict':e?.status===400?'invalid':'unavailable')}
  finally{if(turn===epoch&&!disposed){busy=false;render()}}
 }
 async function openOwner(){const s=app.workspace.snapshot();if(!s.id||s.revision<1||s.busy||s.dirty||s.proposal){set('saveProject');return}clear();id=s.id;mode='owner';await run(()=>app.businessAccess.get(id),r=>{const d=checkBusinessAccess(r,id);if(d.sourceRevision!==s.revision)throw Error('Revision conflict');data=d})}
 async function openPortal(value){if(!uuid(value)){set('invalid');return}clear();id=value;mode='portal';await run(()=>app.businessAccess.portal(id),r=>{data=checkBusinessPortal(r,id)})}
 function ownerMutation(input){const s=app.workspace.snapshot();if(mode!=='owner'||!data||s.id!==id||s.revision!==data.sourceRevision||s.busy||s.dirty||s.proposal){clear();set('conflict');render();return}
  void run(()=>app.businessAccess.mutate(id,{...input,sourceRevision:data.sourceRevision,expectedRevision:data.revision,approved:true}),r=>{data=checkBusinessAccess(r,id)},'saved')
 }
 function renderOwner(){
  body.append(make('p',t('signed')),button('refresh',()=>void openOwner()));
  const link=make('input');link.readOnly=true;const u=new URL(w.location.href);u.search='';u.searchParams.set('businessProject',id);u.hash=root.id;link.value=u.href;body.append(label('share',link));
  const form=make('form');form.className='studio-ops-form';form.dataset.businessGrant='true';const account=make('input');account.required=true;account.maxLength=36;account.name='accountId';const expiry=make('input');expiry.name='expiresOn';expiry.type='date';expiry.required=true;const plus=n=>new Date(Date.parse(data.today+'T00:00Z')+n*86400000).toISOString().slice(0,10);expiry.min=plus(1);expiry.max=plus(89);expiry.value=plus(30);form.append(label('account',account),label('expire',expiry));
  const fieldset=make('fieldset');fieldset.append(make('legend',t('scope')));for(const k of data.eligible){const box=make('input');box.type='checkbox';box.name='scope';box.value=k;fieldset.append(label(k,box))}form.append(fieldset);
  const agree=make('input');agree.type='checkbox';agree.required=true;agree.name='approved';form.append(label('consent',agree));const grant=make('button',t('grant'));grant.type='submit';grant.disabled=busy||!data.eligible.length;form.append(grant);
  form.addEventListener('submit',e=>{e.preventDefault();const selected=[...form.querySelectorAll('input[name=scope]:checked')].map(x=>x.value),uid=account.value.trim().toLowerCase();if(!form.checkValidity()||!uuid(uid)||!scopeList(selected)||!agree.checked){set('invalid');return}ownerMutation({action:'grant',accountId:uid,scopes:selected,expiresOn:expiry.value})});body.append(form);
  if(!data.members.length)body.append(make('p',t('none')));
  for(const m of data.members){const row=make('article');row.className='studio-ops-record';row.append(make('strong',m.accountId),make('p',m.scopes.map(t).join(' · ')),make('p',t(m.active?'active':'inactive')+' · '+m.expiresOn+' UTC'),button('revoke',()=>{if(w.confirm(t('revoke')+'?'))ownerMutation({action:'revoke',accountId:m.accountId})}));body.append(row)}
  for(const [key,entries,omitted] of [['audit',data.audit,data.omitted],['staffAudit',data.staffAudit.entries,data.staffAudit.omitted]]){const box=make('details');box.append(make('summary',t(key)),make('p',t('older')+': '+omitted));for(const a of [...entries].reverse()){const row=make('article');row.className='studio-ops-record';row.append(make('strong',t(a.action)+' · '+a.at),make('p',a.accountId+' · '+(a.scopes?.map(t).join(' · ')??t(a.scope))));if(a.targetId)row.append(make('p',a.targetId));box.append(row)}body.append(box)}
 }
 function submit(action,payload){
  if(mode!=='portal'||!data)return;const signature=JSON.stringify([action,payload]);if(request?.signature!==signature)request={signature,id:w.crypto.randomUUID()};
  const input={action,payload,expectedRevision:data.revision,sourceRevision:data.sourceRevision,accessRevision:data.accessRevision,requestId:request.id};
  void run(()=>app.businessAccess.submit(id,input),r=>{data=checkBusinessPortal(r,id);request=null},'saved')
 }
 function renderPortal(){
  body.append(make('p',t('expire')+': '+data.expiresOn),button('refresh',()=>void openPortal(id)));
  const section=(k,rows,renderRow)=>{const s=make('section');s.className='studio-ops-region';s.append(make('h3',t(k)));if(!rows.length)s.append(make('p',t('empty')));for(const r of rows){const row=make('article');row.className='studio-ops-record';row.append(make('strong',r.name));renderRow(row,r);s.append(row)}body.append(s)};
  const text=(row,v)=>row.append(make('p',v));
  if(data.messages)section('messages',data.messages,(row,r)=>{text(row,r.email+' · '+t(r.status));text(row,r.message);if(r.status==='unread')row.append(button('mark',()=>submit('contact.read',{id:r.id})))});
  if(data.bookings)section('bookings',data.bookings,(row,r)=>{text(row,r.email+' · '+t(r.status));let local;try{local=new Intl.DateTimeFormat(document.documentElement.lang,{timeZone:r.timeZone,dateStyle:'medium',timeStyle:'short'}).format(new Date(r.slot+'Z'))}catch{local=r.slot+' UTC'}text(row,local+' · '+r.timeZone+' · '+r.quantity);
   if(r.status==='pending'){row.append(button('confirm',()=>submit('booking.status',{id:r.id,status:'confirmed'})),button('decline',()=>submit('booking.status',{id:r.id,status:'declined'})))}
   if(['pending','confirmed'].includes(r.status))row.append(button('cancel',()=>{if(w.confirm(t('cancel')+'?'))submit('booking.status',{id:r.id,status:'cancelled'})}))});
  if(data.orders)section('fulfillment',data.orders,(row,r)=>{text(row,r.email+' · '+t(r.status));for(const i of r.items)text(row,i.quantity+' × '+i.name);if(r.status==='pending')row.append(button('confirm',()=>submit('order.status',{id:r.id,status:'confirmed'})));if(r.status==='confirmed')row.append(button('fulfill',()=>submit('order.status',{id:r.id,status:'fulfilled'})))});
  if(data.inventory)section('inventory',data.inventory,(row,r)=>{text(row,t('available')+': '+r.available+' · '+t('reserved')+': '+r.reserved+' · '+t('physical')+': '+r.onHand+(r.low?' · '+t('low'):''));const form=make('form');form.className='studio-ops-form';const q=make('input');q.type='number';q.required=true;q.min=1;q.max=1000000;q.step=1;q.name='quantity';const ref=make('input');ref.required=true;ref.maxLength=120;ref.name='reference';const send=make('button',t('receive'));send.type='submit';send.disabled=busy;form.append(label('quantity',q),label('reference',ref),send);form.addEventListener('submit',e=>{e.preventDefault();if(form.checkValidity())submit('inventory.receive',{id:r.id,quantity:Number(q.value),reference:ref.value})});row.append(form)});
 }
 function render(){if(disposed)return;controls();body.replaceChildren();if(data)mode==='owner'?renderOwner():renderPortal()}
 const off=app.workspace.subscribe(()=>{const s=app.workspace.snapshot();if(mode==='owner'&&(s.id!==id||data&&s.revision!==data.sourceRevision||s.dirty||s.proposal)){clear();set('conflict');render()}});
 const observer=new w.MutationObserver(render);observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 if(requested){root.open=true;const parent=root.closest('.studio-project-access');if(parent)parent.open=true}
 render();return {dispose(){disposed=true;clear();off?.();observer.disconnect();root.remove()}}
}
