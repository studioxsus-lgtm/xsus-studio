import {paymentSummaryText} from './offline-payments-view.mjs?v=113';
// Private reviewed CRM. A matching email is a suggestion, not verified identity.
const labels={
 'Customers (CRM)':['Klientët (CRM)','Clients (CRM)'],
 'Private customer profiles. Match existing records by exact email; review each link yourself. No messages are sent.':['Profile private të klientëve. Përputh rekordet sipas email-it të saktë; kontrollo çdo lidhje vetë. Nuk dërgohen mesazhe.','Profils clients privés. Rapprochez les données par adresse e-mail exacte ; vérifiez chaque lien. Aucun message envoyé.'],
 'Customer name':['Emri i klientit','Nom du client'],'Customer email':['Email-i i klientit','Courriel du client'],'Customer stage':['Statusi i klientit','Étape client'],'Private note':['Shënim privat','Note privée'],'Follow-up date (optional)':['Data e ndjekjes (opsionale)','Date de suivi (facultative)'],
 'Create customer':['Krijo klient','Créer un client'],'Save customer changes':['Ruaj ndryshimet e klientit','Enregistrer les modifications'],'New customer':['Klient i ri','Nouveau client'],'Open customer':['Hap klientin','Ouvrir le client'],
 'Lead':['Klient potencial','Prospect'],'Active':['Aktiv','Actif'],'Inactive':['Joaktiv','Inactif'],'Filter by customer stage':['Filtro sipas statusit','Filtrer par étape'],'All stages':['Të gjitha statuset','Toutes les étapes'],
 'Search customers':['Kërko klientët','Rechercher des clients'],'Follow-up due':['Ndjekja që duhet bërë','Suivi à effectuer'],'No follow-up date':['Pa datë ndjekjeje','Aucune date de suivi'],
 'Suggested customers from existing records':['Klientë të sugjeruar nga rekordet','Clients suggérés à partir des données'],'Matching records':['Rekorde që përputhen','Données correspondantes'],'Use suggestion':['Përdor sugjerimin','Utiliser la suggestion'],'More suggestions not listed':['Sugjerime të tjera jashtë listës','Autres suggestions non affichées'],
 'No customer profiles yet.':['Ende nuk ka profile klientësh.','Aucun profil client pour le moment.'],'No suggestions yet.':['Ende nuk ka sugjerime.','Aucune suggestion pour le moment.'],'No matching customers.':['Asnjë klient që përputhet.','Aucun client correspondant.'],
 'Linked history':['Historiku i lidhur','Historique lié'],'Review matching records':['Kontrollo rekordet që përputhen','Vérifier les données correspondantes'],'No linked records yet.':['Ende nuk ka rekorde të lidhura.','Aucune donnée liée pour le moment.'],'No unlinked matches.':['Pa përputhje të palidhura.','Aucune correspondance non liée.'],
 'Link record':['Lidh rekordin','Lier la donnée'],'Unlink record':['Hiq lidhjen','Délier la donnée'],'Remove customer profile':['Hiq profilin e klientit','Supprimer le profil client'],'Remove this CRM profile? The original business records will remain.':['Ta heqim këtë profil CRM? Rekordet fillestare të biznesit mbeten.','Supprimer ce profil CRM ? Les données métier originales sont conservées.'],
 'Contact message':['Mesazh kontakti','Message de contact'],'Reservation':['Rezervim','Réservation'],'Order':['Porosi','Commande'],'Billing document':['Dokument faturimi','Document de facturation'],'Check the customer fields.':['Kontrollo fushat e klientit.','Vérifiez les champs du client.'],
 'Linked records':['Rekorde të lidhura','Données liées'],'Potential matches (not verified identity)':['Përputhje të mundshme (jo identitet i verifikuar)','Correspondances possibles (identité non vérifiée)'],
 unread:['Pa lexuar','Non lu'],read:['Lexuar','Lu'],pending:['Në pritje','En attente'],confirmed:['Konfirmuar','Confirmée'],declined:['Refuzuar','Refusée'],cancelled:['Anuluar','Annulée'],fulfilled:['Përfunduar','Exécutée'],draft:['Draft','Brouillon'],finalized:['Finalizuar','Finalisé'],void:['Anuluar','Annulé']
};
const stages={lead:'Lead',active:'Active',inactive:'Inactive'},kinds={contact:'Contact message',reservation:'Reservation',order:'Order',billing:'Billing document'},t=(lang,k)=>lang==='sq'?labels[k]?.[0]??k:lang==='fr'?labels[k]?.[1]??k:k;
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const email=v=>{if(typeof v!=='string'||v.length>254)return null;const m=/^([^\s@]+)@([^\s@]+\.[^\s@]+)$/.exec(v.trim());return m?m[1]+'@'+m[2].toLowerCase():null};
const key=(kind,id)=>kind+':'+id,validText=(v,n)=>typeof v==='string'&&v.length<=n,integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function validCrmData(data){
 const c=data?.crm;if(c===undefined)return true;
 if(c?.version!==1||!Array.isArray(c.profiles)||c.profiles.length>100||!Array.isArray(c.suggestions)||c.suggestions.length>150||!integer(c.suggestionsOmitted,0,360))return false;
 const rows=new Map(),paid=new Map((data.payments?.documents??[]).map(d=>[d.documentId,d]));
 for(const [kind,records] of [['contact',data.contacts],['reservation',data.reservations],['order',data.orders],['billing',data.billing?.documents]])for(const r of records??[]){const e=email(kind==='billing'?r.customer?.email:r.email);if(e)rows.set(key(kind,r.id),{r,email:e})}
 const ids=new Set(),emails=new Set(),linked=new Set(),matched=new Set();
 const validActivity=(a,p)=>{const entry=rows.get(key(a?.kind,a?.id));if(!entry||!uuid(a.id)||!Object.hasOwn(kinds,a.kind)||entry.email!==p.email)return false;const r=entry.r;
  if(a.name!==(a.kind==='billing'?r.customer.name:r.name)||a.status!==r.status||a.createdAt!==r.createdAt)return false;
  if(a.kind==='reservation'&&(a.slot!==r.slot||a.quantity!==r.quantity||a.timeZone!==(r.timeZone??'UTC')))return false;
  if(a.kind==='order'&&(a.currency!==r.currency||a.amountMinor!==r.totalMinor))return false;
  if(a.kind==='billing'){if(a.currency!==r.currency||a.amountMinor!==r.grossMinor||a.number!==r.number)return false;const pay=paid.get(r.id);if(pay&&(a.paymentStatus!==pay.status||a.netPaidMinor!==pay.netPaidMinor||a.balanceMinor!==pay.balanceMinor))return false}
  return true;
 };
 for(const p of c.profiles){if(!p||!uuid(p.id)||ids.has(p.id)||typeof p.email!=='string'||email(p.email)!==p.email||emails.has(p.email)||!validText(p.name,120)||!p.name.trim()||!validText(p.note,1000)||!Object.hasOwn(stages,p.stage)||!(p.followUpDate===null||day(p.followUpDate))||!Number.isFinite(Date.parse(p.createdAt))||!Number.isFinite(Date.parse(p.updatedAt))||!Array.isArray(p.links)||!Array.isArray(p.history)||!Array.isArray(p.candidates)||p.links.length!==p.history.length||p.links.length>360||p.candidates.length>360)return false;ids.add(p.id);emails.add(p.email);
  const local=new Set(p.links.map(l=>key(l?.kind,l?.id)));if(local.size!==p.links.length)return false;
  for(const a of p.history){const k=key(a?.kind,a?.id);if(!validActivity(a,p)||!local.has(k)||linked.has(k)||matched.has(k))return false;linked.add(k)}
  for(const a of p.candidates){const k=key(a?.kind,a?.id);if(!validActivity(a,p)||local.has(k)||linked.has(k)||matched.has(k))return false;matched.add(k)}
 }
 if(linked.size>360)return false;
 const suggestions=new Set();for(const a of c.suggestions){if(!a||typeof a.email!=='string'||email(a.email)!==a.email||emails.has(a.email)||suggestions.has(a.email)||!validText(a.name,120)||!Number.isFinite(Date.parse(a.latestAt))||a.count!==[...rows.values()].filter(r=>r.email===a.email).length||a.count<1)return false;suggestions.add(a.email)}
 return true;
}
export function mountCrmView({document,container,mutate,setError}){
 const lang=()=>['sq','fr'].includes(document.documentElement.lang)?document.documentElement.lang:'en',tr=k=>t(lang(),k);
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy){e.dataset.crmCopy=copy;e.textContent=tr(copy)}return e};
 container.append(make('p','Private customer profiles. Match existing records by exact email; review each link yourself. No messages are sent.'));
 const suggestionList=make('div');suggestionList.className='studio-ops-rows';container.append(make('h4','Suggested customers from existing records'),suggestionList);
 const form=make('form');form.className='studio-ops-form';form.dataset.crmForm='profile';container.append(form);
 function field(parent,name,copy,type='text',opts={}){const label=make('label'),e=make(type==='select'?'select':type==='textarea'?'textarea':'input');e.name=name;if(!['select','textarea'].includes(type))e.type=type;Object.assign(e,opts);label.append(make('span',copy),e);parent.append(label);return e}
 function option(value,label){const x=make('option');x.value=value;x.textContent=label;return x}
 const name=field(form,'name','Customer name','text',{required:true,maxLength:120}),address=field(form,'email','Customer email','email',{required:true,maxLength:254}),stage=field(form,'stage','Customer stage','select'),note=field(form,'note','Private note','textarea',{rows:3,maxLength:1000}),follow=field(form,'followUpDate','Follow-up date (optional)','date');
 const save=make('button','Create customer');save.type='submit';const clear=make('button','New customer');clear.type='button';form.append(save,clear);
 const search=field(container,'search','Search customers','search',{maxLength:200}),filter=field(container,'filter','Filter by customer stage','select'),list=make('div');list.className='studio-ops-rows';container.append(list);
 const detail=make('div');container.append(detail);
 let data=null,blocked=true,editing=null,chooseEmail=null;
 const money=(currency,n)=>new Intl.NumberFormat(lang(),{style:'currency',currency}).format(n/100);
 function choices(){const a=stage.value||'lead',b=filter.value;stage.replaceChildren(...Object.entries(stages).map(([v,k])=>option(v,tr(k))));stage.value=a;filter.replaceChildren(option('',tr('All stages')),...Object.entries(stages).map(([v,k])=>option(v,tr(k))));filter.value=b}
 choices();
 function clearForm(){editing=null;chooseEmail=null;form.reset();stage.value='lead';save.dataset.crmCopy='Create customer';save.textContent=tr('Create customer')}
 function open(p){editing=p.id;name.value=p.name;address.value=p.email;stage.value=p.stage;note.value=p.note;follow.value=p.followUpDate??'';save.dataset.crmCopy='Save customer changes';save.textContent=tr('Save customer changes');render(data,blocked)}
 clear.addEventListener('click',()=>{clearForm();render(data,blocked)});
 function reset(){clearForm();search.value='';filter.value='';data=null;list.replaceChildren();detail.replaceChildren();suggestionList.replaceChildren()}
 function row(parent,title,lines){const card=make('article');card.className='studio-ops-record';let h=make('strong');h.textContent=title;card.append(h);for(const v of lines){const p=make('p');p.textContent=v;card.append(p)}parent.append(card);return card}
 function action(parent,label,fn){const b=make('button',label);b.type='button';b.disabled=blocked;b.addEventListener('click',fn);parent.append(b);return b}
 function render(next,isBlocked){
  data=next;blocked=isBlocked;const crm=data?.crm,profiles=crm?.profiles??[];
  if(chooseEmail){const p=profiles.find(x=>x.email===chooseEmail);chooseEmail=null;if(p){editing=p.id;name.value=p.name;address.value=p.email;stage.value=p.stage;note.value=p.note;follow.value=p.followUpDate??''}}
  if(editing&&!profiles.some(p=>p.id===editing))clearForm();
  form.hidden=!crm;save.disabled=blocked||!crm;clear.disabled=blocked;save.dataset.crmCopy=editing?'Save customer changes':'Create customer';save.textContent=tr(save.dataset.crmCopy);
  suggestionList.replaceChildren();for(const s of crm?.suggestions??[]){
   const card=row(suggestionList,s.name,[s.email,tr('Matching records')+': '+s.count]);action(card,'Use suggestion',()=>{clearForm();name.value=s.name;address.value=s.email;render(data,blocked);name.focus()});
  }if(!suggestionList.children.length)suggestionList.append(make('p','No suggestions yet.'));
  if(crm?.suggestionsOmitted){const v=make('p');v.textContent=tr('More suggestions not listed')+': '+crm.suggestionsOmitted;suggestionList.append(v)}
  list.replaceChildren();const q=search.value.trim().toLocaleLowerCase(),today=new Date().toISOString().slice(0,10);
  for(const p of [...profiles].reverse().filter(p=>(!filter.value||p.stage===filter.value)&&(!q||(p.name+' '+p.email).toLocaleLowerCase().includes(q)))){
   const due=p.followUpDate?p.followUpDate+(p.stage!=='inactive'&&p.followUpDate<=today?' · '+tr('Follow-up due'):''):tr('No follow-up date');
   const c=row(list,p.name,[p.email,tr(stages[p.stage])+' · '+due,tr('Linked records')+': '+p.history.length+' · '+tr('Potential matches (not verified identity)')+': '+p.candidates.length]);action(c,'Open customer',()=>open(p));
  }if(!list.children.length)list.append(make('p',profiles.length?'No matching customers.':'No customer profiles yet.'));
  detail.replaceChildren();const p=profiles.find(r=>r.id===editing);if(!p)return;
  row(detail,p.name,[p.email,...(p.note?[tr('Private note')+': '+p.note]:[]),p.followUpDate?tr('Follow-up date (optional)')+': '+p.followUpDate:tr('No follow-up date')]);
  action(detail,'Remove customer profile',()=>{if(document.defaultView.confirm(tr('Remove this CRM profile? The original business records will remain.')))void mutate('crm.remove',{id:p.id},clearForm)});
  function showRecords(title,items,linked){
   const h=make('h4',title);detail.append(h);
   for(const a of items){
    const lines=[a.name+' · '+tr(a.status)+' · '+new Date(a.createdAt).toLocaleString(lang()),...(a.kind==='reservation'?[a.slot+' UTC · '+a.quantity]:[]),...(a.currency?[money(a.currency,a.amountMinor)]:[]),...(a.number?[a.number]:[]),...(a.paymentStatus?[paymentSummaryText({...a,status:a.paymentStatus},lang())]:[])];
    const c=row(detail,tr(kinds[a.kind]),lines);action(c,linked?'Unlink record':'Link record',()=>mutate(linked?'crm.unlink':'crm.link',{id:p.id,kind:a.kind,recordId:a.id}));
   }
   if(!items.length)detail.append(make('p',linked?'No linked records yet.':'No unlinked matches.'));
  }
  showRecords('Linked history',p.history,true);showRecords('Review matching records',p.candidates,false);
 }
 search.addEventListener('input',()=>render(data,blocked));filter.addEventListener('change',()=>render(data,blocked));
 form.addEventListener('submit',e=>{e.preventDefault();if(blocked||!form.checkValidity())return;const normalized=email(address.value);if(!normalized){setError('Check the customer fields.');return}
  const payload={...(editing?{id:editing}:{}),name:name.value,email:address.value,stage:stage.value,note:note.value,followUpDate:follow.value||null};
  void mutate(editing?'crm.update':'crm.create',payload,()=>{chooseEmail=normalized});
 });
 return {render,reset,translate(){for(const e of container.querySelectorAll('[data-crm-copy]'))e.textContent=tr(e.dataset.crmCopy);choices();render(data,blocked)}};
}
