// Private owner-reported offline payment journal. No payment processor or banking action.
const labels={
 'Offline payments':['Pagesat offline','Paiements hors ligne'],
 'Record only money actually received or returned outside XSUS Web. This panel never transfers money or processes cards.':['Regjistro vetëm paratë e marra ose të kthyera realisht jashtë XSUS Web. Ky panel nuk transferon para dhe nuk përpunon karta.','Enregistrez uniquement les fonds réellement reçus ou retournés hors de XSUS Web. Ce panneau ne transfère pas d’argent et ne traite pas de cartes.'],
 'Online payments are disabled. Amounts are owner-reported, not bank-verified.':['Pagesat online janë çaktivizuar. Shumat raportohen nga pronari, jo të verifikuara nga banka.','Les paiements en ligne sont désactivés. Les montants sont déclarés par le propriétaire, non vérifiés par la banque.'],
 'Billing document':['Dokumenti i faturimit','Document de facturation'],'Amount received':['Shuma e marrë','Montant reçu'],'Payment method':['Mënyra e pagesës','Mode de paiement'],'Cash':['Para në dorë','Espèces'],'Bank transfer':['Transfertë bankare','Virement bancaire'],'Other offline':['Tjetër offline','Autre hors ligne'],
 'Receipt date':['Data e marrjes','Date de réception'],'Reference (no banking or card details)':['Referenca (pa të dhëna bankare ose karte)','Référence (sans données bancaires ou de carte)'],'Record offline receipt':['Regjistro pagesën offline','Enregistrer la réception hors ligne'],
 'Received':['Marrë','Reçu'],'Refunded offline':['Kthyer offline','Remboursé hors ligne'],'Corrected entries':['Regjistrime të korrigjuara','Écritures corrigées'],'Net recorded payments':['Pagesat neto të regjistruara','Paiements nets enregistrés'],'Outstanding balance':['Shuma e mbetur','Solde restant'],
 'Unpaid':['Pa paguar','Impayé'],'Partially paid':['Paguar pjesërisht','Partiellement payé'],'Paid (recorded offline)':['Paguar (regjistruar offline)','Payé (déclaré hors ligne)'],'No amount due':['Pa shumë për t’u paguar','Aucun montant dû'],'Voided document — review received money':['Dokument i anuluar — kontrollo paratë e marra','Document annulé — vérifier les fonds reçus'],'Voided document — no net receipts':['Dokument i anuluar — pa arkëtime neto','Document annulé — aucune réception nette'],
 'No finalized billing documents yet.':['Ende nuk ka dokumente të finalizuara faturimi.','Aucun document de facturation finalisé.'],'Offline payment journal':['Historiku i pagesave offline','Journal des paiements hors ligne'],'No offline payments recorded yet.':['Ende nuk ka pagesa offline të regjistruara.','Aucun paiement hors ligne enregistré.'],
 'Receipt recorded':['Pagesë e regjistruar','Réception enregistrée'],'Refund recorded (money returned offline)':['Kthim i regjistruar (para të kthyera offline)','Remboursement enregistré (fonds retournés hors ligne)'],'Recording correction (no money moved)':['Korrigjim i regjistrimit (pa lëvizje parash)','Correction d’écriture (aucun transfert)'],
 'Remaining from receipt':['Shuma e mbetur nga pagesa','Montant restant de la réception'],'Refund amount already returned':['Shuma e kthyer tashmë','Montant déjà retourné'],'Refund date':['Data e kthimit','Date du remboursement'],'Record offline refund':['Regjistro kthimin offline','Enregistrer le remboursement hors ligne'],
 'Correction reason':['Arsyeja e korrigjimit','Motif de correction'],'Correct mistaken receipt only':['Korrigjo vetëm regjistrimin e gabuar','Corriger uniquement la réception erronée'],'Check the offline payment fields.':['Kontrollo fushat e pagesës offline.','Vérifiez les champs du paiement hors ligne.']
};
const t=(lang,k)=>lang==='sq'?labels[k]?.[0]??k:lang==='fr'?labels[k]?.[1]??k:k;
const statuses={unpaid:'Unpaid',partial:'Partially paid',paid:'Paid (recorded offline)',no_balance:'No amount due',void_review:'Voided document — review received money',void_clear:'Voided document — no net receipts'};
const kinds={receive:'Receipt recorded',refund:'Refund recorded (money returned offline)',correction:'Recording correction (no money moved)'},methods={cash:'Cash',bank_transfer:'Bank transfer',other_offline:'Other offline'};
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max,MAX=10000000000;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const money=(lang,c,n)=>new Intl.NumberFormat(lang,{style:'currency',currency:c}).format(n/100);
export function paymentSummaryText(d,lang='en'){
 if(!d)return '';
 return t(lang,statuses[d.status])+' · '+t(lang,'Net recorded payments')+': '+money(lang,d.currency,d.netPaidMinor)+(d.balanceMinor===null?'':' · '+t(lang,'Outstanding balance')+': '+money(lang,d.currency,d.balanceMinor));
}
export function validPaymentData(data){
 const p=data?.payments;if(p===undefined)return true;
 if(p?.version!==1||p.mode!=='owner-reported-offline'||p.onlineEnabled!==false||!Array.isArray(p.documents)||!Array.isArray(p.entries)||p.entries.length>150||!Array.isArray(data.billing?.documents))return false;
 const docs=data.billing.documents.filter(d=>d.number!==null),sum=new Map(docs.map(d=>[d.id,{receivedMinor:0,refundMinor:0,correctionMinor:0,netPaidMinor:0}])),ids=new Set(),receipts=new Map();
 if(p.documents.length!==docs.length||new Set(p.documents.map(d=>d?.documentId)).size!==docs.length)return false;
 for(const e of p.entries){
  const s=sum.get(e?.documentId);if(!s||!uuid(e.id)||ids.has(e.id)||!Object.hasOwn(kinds,e.kind)||!Object.hasOwn(methods,e.method)||!int(e.amountMinor,1,MAX)||typeof e.reference!=='string'||!e.reference.trim()||e.reference.length>120||!day(e.date)||!Number.isFinite(Date.parse(e.createdAt)))return false;ids.add(e.id);
  if(e.kind==='receive'){if(e.receiptId!==null||!int(e.remainingMinor,0,e.amountMinor)||typeof e.canCorrect!=='boolean')return false;s.receivedMinor+=e.amountMinor;s.netPaidMinor+=e.amountMinor;receipts.set(e.id,{gross:e.amountMinor,net:e.amountMinor,documentId:e.documentId,refund:0,corrected:false,entry:e})}
  else {const r=receipts.get(e.receiptId);if(!r||r.documentId!==e.documentId||r.corrected||r.net<e.amountMinor)return false;r.net-=e.amountMinor;s.netPaidMinor-=e.amountMinor;if(e.kind==='refund'){s.refundMinor+=e.amountMinor;r.refund+=e.amountMinor}else{if(r.refund||e.amountMinor!==r.gross)return false;s.correctionMinor+=e.amountMinor;r.corrected=true}}
 }
 for(const r of receipts.values())if(r.entry.remainingMinor!==r.net||r.entry.canCorrect!==(!r.corrected&&!r.refund&&r.net>0))return false;
 return p.documents.every(x=>{const d=docs.find(d=>d.id===x?.documentId),s=sum.get(x?.documentId);if(!d||!s||x.currency!==d.currency||x.grossMinor!==d.grossMinor||Object.keys(s).some(k=>x[k]!==s[k])||!int(s.netPaidMinor,0,d.grossMinor))return false;const balance=d.status==='void'?null:d.grossMinor-s.netPaidMinor,status=d.status==='void'?(s.netPaidMinor?'void_review':'void_clear'):d.grossMinor===0?'no_balance':s.netPaidMinor===0?'unpaid':balance===0?'paid':'partial';return x.balanceMinor===balance&&x.status===status});
}
const minor=v=>{const s=String(v).trim().replace(',','.');if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(s))throw Error('Invalid amount');const [w,f='']=s.split('.'),n=Number(w)*100+Number(f.padEnd(2,'0'));if(!int(n,1,MAX))throw Error('Invalid amount');return n};
export function mountOfflinePaymentsView({document,container,mutate,setError}){
 const lang=()=>['sq','fr'].includes(document.documentElement.lang)?document.documentElement.lang:'en',tr=k=>t(lang(),k);
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy){e.dataset.paymentCopy=copy;e.textContent=tr(copy)}return e};
 container.append(make('p','Record only money actually received or returned outside XSUS Web. This panel never transfers money or processes cards.'),make('p','Online payments are disabled. Amounts are owner-reported, not bank-verified.'));
 const cards=make('div');cards.className='studio-ops-rows';container.append(cards);
 function field(form,name,copy,type='text',opts={}){const label=make('label'),e=make(type==='select'?'select':'input');e.name=name;if(type!=='select')e.type=type;Object.assign(e,opts);label.append(make('span',copy),e);form.append(label);return e}
 function option(value,label){const x=make('option');x.value=value;x.textContent=label;return x}
 function methodOptions(select,selected='cash'){select.replaceChildren(...Object.entries(methods).map(([v,k])=>option(v,tr(k))));select.value=selected}
 const form=make('form');form.className='studio-ops-form';form.dataset.paymentForm='receive';container.append(form);
 const select=field(form,'documentId','Billing document','select',{required:true}),amount=field(form,'amount','Amount received','number',{required:true,min:'.01',step:'.01',max:'100000000'}),method=field(form,'method','Payment method','select',{required:true}),date=field(form,'date','Receipt date','date',{required:true}),reference=field(form,'reference','Reference (no banking or card details)','text',{required:true,maxLength:120});
 methodOptions(method);const submit=make('button','Record offline receipt');submit.type='submit';form.append(submit);
 container.append(make('h4','Offline payment journal'));const journal=make('div');journal.className='studio-ops-rows';container.append(journal);
 let data=null,blocked=true,selected='';
 select.addEventListener('change',()=>{selected=select.value;updateMax()});
 function updateMax(){const d=data?.payments?.documents.find(x=>x.documentId===selected);amount.max=d?.balanceMinor>0?String(d.balanceMinor/100):'0'}
 function reset(){form.reset();selected='';data=null;cards.replaceChildren();journal.replaceChildren()}
 function onSubmit(f,fn){f.addEventListener('submit',e=>{e.preventDefault();if(blocked||!f.checkValidity())return;try{fn()}catch{setError('Check the offline payment fields.')}})}
 onSubmit(form,()=>mutate('payment.record',{documentId:select.value,amountMinor:minor(amount.value),method:method.value,date:date.value,reference:reference.value},()=>{amount.value=reference.value=date.value=''}));
 function render(next,isBlocked){
  data=next;blocked=isBlocked;const pay=data?.payments,docs=data?.billing?.documents??[],eligible=(pay?.documents??[]).filter(s=>s.balanceMinor>0),selectedMethod=method.value;
  select.replaceChildren(...eligible.map(s=>{const d=docs.find(x=>x.id===s.documentId);return option(s.documentId,d.number+' · '+d.customer.name+' · '+money(lang(),s.currency,s.balanceMinor))}));
  if([...select.options].some(o=>o.value===selected))select.value=selected;else selected=select.value;
  updateMax();methodOptions(method,selectedMethod||'cash');form.hidden=!eligible.length;submit.disabled=blocked||form.hidden;select.disabled=blocked;date.max=new Date().toISOString().slice(0,10);
  cards.replaceChildren();journal.replaceChildren();
  for(const s of pay?.documents??[]){
   const d=docs.find(x=>x.id===s.documentId),card=make('article');card.className='studio-ops-record';const title=make('strong');title.textContent=d.number+' · '+d.customer.name;card.append(title);
   for(const line of [paymentSummaryText(s,lang()),tr('Received')+': '+money(lang(),s.currency,s.receivedMinor)+' · '+tr('Refunded offline')+': '+money(lang(),s.currency,s.refundMinor)+' · '+tr('Corrected entries')+': '+money(lang(),s.currency,s.correctionMinor)]){const p=make('p');p.textContent=line;card.append(p)}cards.append(card);
  }
  if(!cards.children.length)cards.append(make('p','No finalized billing documents yet.'));
  for(const e of [...(pay?.entries??[])].reverse()){
   const d=docs.find(x=>x.id===e.documentId),card=make('article');card.className='studio-ops-record';const title=make('strong');title.textContent=d.number+' · '+tr(kinds[e.kind]);card.append(title);
   for(const value of [money(lang(),d.currency,e.amountMinor)+' · '+tr(methods[e.method])+' · '+e.date,e.reference,...(e.kind==='receive'?[tr('Remaining from receipt')+': '+money(lang(),d.currency,e.remainingMinor)]:[])]){const p=make('p');p.textContent=value;card.append(p)}
   if(e.kind==='receive'&&e.remainingMinor>0){
    const rf=make('form');rf.dataset.paymentForm='refund';rf.className='studio-ops-form';const a=field(rf,'amount','Refund amount already returned','number',{min:'.01',max:String(e.remainingMinor/100),step:'.01',required:true}),m=field(rf,'method','Payment method','select',{required:true}),day=field(rf,'date','Refund date','date',{required:true,min:e.date,max:new Date().toISOString().slice(0,10)}),ref=field(rf,'reference','Reference (no banking or card details)','text',{required:true,maxLength:120});methodOptions(m,e.method);const b=make('button','Record offline refund');b.type='submit';b.disabled=blocked;rf.append(b);card.append(rf);onSubmit(rf,()=>mutate('payment.refund',{receiptId:e.id,amountMinor:minor(a.value),method:m.value,date:day.value,reference:ref.value}));
    if(e.canCorrect){const cf=make('form');cf.className='studio-ops-form';cf.dataset.paymentForm='correction';const reason=field(cf,'reason','Correction reason','text',{required:true,maxLength:120}),cb=make('button','Correct mistaken receipt only');cb.type='submit';cb.disabled=blocked;cf.append(cb);card.append(cf);onSubmit(cf,()=>mutate('payment.correct',{receiptId:e.id,reason:reason.value}))}
   }
   journal.append(card);
  }
  if(!journal.children.length)journal.append(make('p','No offline payments recorded yet.'));
 }
 return {render,reset,translate(){for(const e of container.querySelectorAll('[data-payment-copy]'))e.textContent=tr(e.dataset.paymentCopy);render(data,blocked)}};
}
