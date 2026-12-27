import {administrationDashboard} from './administration-dashboard.mjs?v=115';
// Do not invent missing server statistics, or trust totals inconsistent with source records.
export function validAdministrationData(data){
 if(data?.administration===undefined)return true; // compatible with older engine during rollout
 try{
  const a=data.administration;
  if(!a||new Date(a.asOf).toISOString()!==a.asOf)return false;
  const normal=v=>Array.isArray(v)?v.map(normal):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,normal(v[k])])):v;
  return JSON.stringify(normal(a))===JSON.stringify(normal(administrationDashboard(data,a.asOf)));
 }catch{return false}
}
const copy={
 'Action center':['Qendra e veprimeve','Centre d’actions'],
 'Current saved records · UTC':['Rekordet aktuale të ruajtura · UTC','Données enregistrées actuelles · UTC'],
 'No pending actions in these categories.':['Nuk ka veprime në pritje në këto kategori.','Aucune action en attente dans ces catégories.'],
 'Advanced overview unavailable. Refresh after the engine update.':['Pasqyra e avancuar nuk është e disponueshme. Rifresko pas përditësimit të motorit.','Vue avancée indisponible. Actualisez après la mise à jour du moteur.'],
 'Unread messages':['Mesazhe të palexuara','Messages non lus'],
 'Pending reservations':['Rezervime në pritje','Réservations en attente'],
 'Past pending reservations (included above)':['Rezervime të kaluara në pritje (përfshirë më sipër)','Réservations passées en attente (incluses ci-dessus)'],
 'Upcoming confirmed reservations':['Rezervime të ardhshme të konfirmuara','Réservations confirmées à venir'],
 'Pending orders':['Porosi në pritje','Commandes en attente'],
 'Confirmed orders to fulfill':['Porosi të konfirmuara për përmbushje','Commandes confirmées à exécuter'],
 'Fulfilled orders':['Porosi të përfunduara','Commandes exécutées'],
 'Out-of-stock products':['Artikuj pa stok','Articles en rupture'],
 'Low-stock products (may overlap)':['Artikuj me stok të ulët (mund të mbivendosen)','Articles en stock faible (peut se recouper)'],
 'Products with reserved stock':['Artikuj me stok të rezervuar','Articles avec stock réservé'],
 'Billing drafts':['Dokumente faturimi draft','Brouillons de facturation'],
 'Finalized billing documents':['Dokumente faturimi të finalizuara','Documents de facturation finalisés'],
 'Documents with balance due':['Dokumente me saldo të papaguar','Documents avec solde dû'],
 'Overdue balances (included above)':['Saldo me afat të kaluar (përfshirë më sipër)','Soldes en retard (inclus ci-dessus)'],
 'Voided documents requiring reconciliation':['Dokumente të anuluara që kërkojnë rakordim','Documents annulés à rapprocher'],
 'Customer follow-ups due (UTC)':['Ndjekje klientësh me afat (UTC)','Suivis clients à échéance (UTC)'],
 'Business activity':['Aktiviteti i biznesit','Activité de l’entreprise'],
 'Active customers':['Klientë aktivë','Clients actifs'],
 'Leads':['Klientë potencialë','Prospects'],
 'Inactive customers':['Klientë joaktivë','Clients inactifs'],
 'Potential customer suggestions':['Sugjerime për klientë potencialë','Suggestions de prospects'],
 'Internal billing & offline records':['Faturimi i brendshëm dhe regjistrimet offline','Facturation interne et écritures hors ligne'],
 'Finalized gross (not fiscal revenue)':['Bruto e finalizuar (jo të ardhura fiskale)','Brut finalisé (pas un revenu fiscal)'],
 'Recorded receipts':['Arkëtime të regjistruara','Encaissements enregistrés'],
 'Recorded refunds':['Kthime të regjistruara','Remboursements enregistrés'],
 'Receipt corrections (not transfers)':['Korrigjime arkëtimesh (jo transferta)','Corrections d’encaissement (pas des virements)'],
 'Net recorded offline':['Neto e regjistruar offline','Net enregistré hors ligne'],
 'Outstanding on finalized documents':['E papaguar në dokumentet e finalizuara','Restant dû sur documents finalisés'],
 'Overdue portion':['Pjesa me afat të kaluar','Part en retard'],
 'Unresolved amount on voided documents':['Shuma e parakorduar në dokumentet e anuluara','Montant non rapproché sur documents annulés'],
 'Amounts are owner-reported, not bank-verified; currencies are never combined. Online payments are off.':['Shumat raportohen nga pronari, nuk verifikohen nga banka; monedhat nuk kombinohen. Pagesat online janë joaktive.','Montants déclarés par le propriétaire, non vérifiés par la banque ; devises jamais additionnées. Paiements en ligne désactivés.'],
 'No finalized billing records yet.':['Ende nuk ka dokumente faturimi të finalizuara.','Aucun document de facturation finalisé.']
};
export function mountAdministrationView({document,container,navigate}){
 const t=k=>copy[k]?.[document.documentElement.lang==='sq'?0:document.documentElement.lang==='fr'?1:-1]??k;
 const el=(tag,text)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;return a};
 const root=el('section');root.className='studio-admin-overview';container.append(root);
 function render(data,verified,available){
  root.replaceChildren();
  if(!data)return;
  if(!data.administration){root.append(el('p',t('Advanced overview unavailable. Refresh after the engine update.')));return}
  if(!verified)return;
  const a=data.administration;
  root.append(el('p',t('Current saved records · UTC')+' · '+a.asOf.replace('T',' ').slice(0,19)));
  const section=(title)=>{const s=el('section');s.className='studio-admin-section';s.append(el('h4',t(title)));root.append(s);return s};
  const item=(parent,label,value,key,filter)=>{const row=el('div');row.className='studio-admin-row';row.append(el('span',t(label)),el('strong',String(value)));parent.append(row);
   if(key&&available[key]){const b=el('button',t(label)+' · '+value);b.type='button';b.dataset.adminTarget=key;b.addEventListener('click',()=>navigate(key,filter));row.replaceChildren(b)}
  };
  const priorities=section('Action center');
  const tasks=[
   ['Voided documents requiring reconciliation',a.billing.voidReview,'payments'],
   ['Overdue balances (included above)',a.billing.overdue,'billing'],
   ['Unread messages',a.messages.unread,'contact','unread'],
   ['Pending reservations',a.bookings.pending,'booking','pending'],
   ['Past pending reservations (included above)',a.bookings.pastPending,'booking','pending'],
   ['Pending orders',a.orders.pending,'orders','pending'],
   ['Confirmed orders to fulfill',a.orders.confirmed,'orders','confirmed'],
   ['Out-of-stock products',a.inventory.out,'inventory'],
   ['Low-stock products (may overlap)',a.inventory.low,'inventory'],
   ['Billing drafts',a.billing.drafts,'billing'],
   ['Documents with balance due',a.billing.outstanding,'payments'],
   ['Customer follow-ups due (UTC)',a.crm.followUpDue,'crm']
  ];
  for(const [label,value,key,filter] of tasks)if(value>0)item(priorities,label,value,key,filter);
  if(!tasks.some(([,n])=>n>0))priorities.append(el('p',t('No pending actions in these categories.')));
  const overview=section('Business activity');
  for(const [label,n,key] of [
   ['Active customers',a.crm.active,'crm'],['Leads',a.crm.lead,'crm'],['Inactive customers',a.crm.inactive,'crm'],['Potential customer suggestions',a.crm.suggestions,'crm'],
   ['Upcoming confirmed reservations',a.bookings.upcomingConfirmed,'booking'],['Fulfilled orders',a.orders.fulfilled,'orders'],['Products with reserved stock',a.inventory.reservedProducts,'inventory'],['Finalized billing documents',a.billing.finalized,'billing']
  ])item(overview,label,n,key);
  const money=section('Internal billing & offline records');money.append(el('p',t('Amounts are owner-reported, not bank-verified; currencies are never combined. Online payments are off.')));
  for(const f of a.finances){
   const card=el('article');card.className='studio-admin-currency';card.append(el('h5',f.currency));money.append(card);
   const fmt=n=>new Intl.NumberFormat(document.documentElement.lang||'en',{style:'currency',currency:f.currency}).format(n/100);
   for(const [label,k] of [['Finalized gross (not fiscal revenue)','finalizedGrossMinor'],['Recorded receipts','receivedMinor'],['Recorded refunds','refundedMinor'],['Receipt corrections (not transfers)','correctedMinor'],['Net recorded offline','netRecordedMinor'],['Outstanding on finalized documents','outstandingMinor'],['Overdue portion','overdueMinor'],['Unresolved amount on voided documents','voidReviewMinor']])item(card,label,fmt(f[k]));
  }
  if(!a.finances.length)money.append(el('p',t('No finalized billing records yet.')));
 }
 return {render};
}
