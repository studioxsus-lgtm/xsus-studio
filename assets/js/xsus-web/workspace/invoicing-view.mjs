import {paymentSummaryText} from './offline-payments-view.mjs?v=113';
// Private billing drafts and locked internal records; no fiscal or payment integration.
const labels={
 'Billing documents':['Dokumentet e faturimit','Documents de facturation'],
 'Internal billing document — not a fiscal invoice':['Dokument i brendshëm faturimi — jo faturë fiskale','Document interne de facturation — pas une facture fiscale'],
 'Create from an approved order or a catalogue item. Prices include the expressly selected tax rate. No stock or payment is changed.':['Krijo nga porosi e miratuar ose artikull i katalogut. Çmimet përfshijnë normën tatimore që vendos ti. Stoku dhe pagesat nuk ndryshojnë.','Créez à partir d’une commande approuvée ou d’un article. Les prix incluent le taux de taxe choisi explicitement. Aucun stock ni paiement n’est modifié.'],
 'Fiscal compliance, structured e-invoicing and delivery are not enabled. Use a compliant invoicing system where required.':['Pajtueshmëria fiskale, faturimi elektronik i strukturuar dhe dërgimi nuk janë aktivizuar. Përdor një sistem faturimi të pajtueshëm kur kërkohet.','La conformité fiscale, la facturation électronique structurée et l’envoi ne sont pas activés. Utilisez un système conforme lorsque nécessaire.'],
 'Source of document':['Burimi i dokumentit','Source du document'],'Manual catalogue draft':['Draft manual nga katalogu','Brouillon manuel du catalogue'],'Choose catalogue item':['Zgjidh artikullin','Choisir un article'],'Quantity':['Sasia','Quantité'],
 'Seller name':['Emri i shitësit','Nom du vendeur'],'Seller address':['Adresa e shitësit','Adresse du vendeur'],'Seller tax ID (optional)':['NIPT/TVSH e shitësit (opsionale)','Identifiant fiscal du vendeur (facultatif)'],
 'Billing name':['Emri i faturimit','Nom de facturation'],'Billing address':['Adresa e faturimit','Adresse de facturation'],'Customer tax ID (optional)':['NIPT/TVSH e klientit (opsionale)','Identifiant fiscal du client (facultatif)'],'Customer email (optional)':['Email-i i klientit (opsional)','Courriel du client (facultatif)'],
 'Included tax rate (%)':['Norma e tatimit të përfshirë (%)','Taux de taxe incluse (%)'],'Tax reason (required for 0%)':['Arsyeja tatimore (e detyrueshme për 0%)','Motif fiscal (obligatoire à 0 %)'],'Due date':['Afati i pagesës','Date d’échéance'],
 'Create billing draft':['Krijo draft faturimi','Créer un brouillon de facturation'],'Finalize internal record':['Finalizo dokumentin e brendshëm','Finaliser le document interne'],'Download printable HTML':['Shkarko dokumentin HTML për printim','Télécharger le document HTML imprimable'],
 'Void reason':['Arsyeja e anulimit','Motif de l’annulation'],'Void record':['Anulo dokumentin','Annuler le document'],'No billing documents yet.':['Ende nuk ka dokumente faturimi.','Aucun document de facturation.'],
 'Draft':['Draft','Brouillon'],'Finalized internal record':['Dokument i brendshëm i finalizuar','Document interne finalisé'],'Voided':['Anuluar','Annulé'],'Order cancelled':['Porosia u anulua','Commande annulée'],'Document date':['Data e dokumentit','Date du document'],'Order reference':['Referenca e porosisë','Référence de commande'],
 'Item':['Artikulli','Article'],'Unit gross price':['Çmimi bruto për njësi','Prix unitaire brut'],'Net':['Neto','Net'],'Tax':['Tatimi','Taxe'],'Total':['Totali','Total'],'Tax rate':['Norma e tatimit','Taux de taxe'],'Seller':['Shitësi','Vendeur'],'Customer':['Klienti','Client'],
 'Nothing was charged or sent.':['Nuk u krye asnjë pagesë ose dërgim.','Aucun paiement ni envoi effectué.'],'Manual document only. No order or stock is created.':['Vetëm dokument manual. Nuk krijohet porosi apo lëvizje stoku.','Document manuel uniquement. Aucune commande ni mouvement de stock créé.'],
 'Check the billing fields.':['Kontrollo fushat e faturimit.','Vérifiez les champs de facturation.'],'Choose an approved order or a product.':['Zgjidh porosinë e miratuar ose artikullin.','Choisissez une commande approuvée ou un article.']
};
const translate=(lang,key)=>lang==='sq'?labels[key]?.[0]??key:lang==='fr'?labels[key]?.[1]??key:key;
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const text=(v,max)=>typeof v==='string'&&v.length<=max,party=(p,customer)=>p&&text(p.name,120)&&p.name.trim()&&text(p.address,250)&&p.address.trim()&&text(p.taxId,80)&&(!customer||text(p.email,254));
const status=d=>d.status==='draft'?'Draft':d.status==='void'?'Voided':'Finalized internal record';
const dateOf=d=>(d.finalizedAt??d.createdAt).slice(0,10);
const money=(lang,currency,n)=>new Intl.NumberFormat(lang,{style:'currency',currency}).format(n/100);
export function validBillingData(d){
 const b=d?.billing;if(b===undefined)return true;
 if(b?.version!==1||!int(b.nextSequence,1,61)||!Array.isArray(b.documents)||b.documents.length>60||new Set(b.documents.map(x=>x?.id)).size!==b.documents.length)return false;
 const numbers=new Set(),active=new Set();
 for(const x of b.documents){
  if(!x||!uuid(x.id)||!(x.orderId===null||uuid(x.orderId))||!['draft','finalized','void'].includes(x.status)||!text(x.createdAt,30)||!Number.isFinite(Date.parse(x.createdAt))||!day(x.dueDate)||!party(x.seller,false)||!party(x.customer,true)||!['EUR','USD','GBP'].includes(x.currency)||!int(x.taxRateBps,0,10000)||!text(x.taxReason,200)||(!x.taxRateBps&&!x.taxReason.trim())||!Array.isArray(x.lines)||x.lines.length<1||x.lines.length>20)return false;
  const den=10000+x.taxRateBps;let gross=0,tax=0,count=0;
  for(const l of x.lines){if(!l||!uuid(l.id)||!text(l.name,120)||!int(l.quantity,1,100)||!int(l.unitGrossMinor,0,100000000)||l.grossMinor!==l.quantity*l.unitGrossMinor||l.taxMinor!==Math.floor((l.grossMinor*x.taxRateBps+Math.floor(den/2))/den)||l.netMinor!==l.grossMinor-l.taxMinor)return false;gross+=l.grossMinor;tax+=l.taxMinor;count+=l.quantity}
  if(count>100||gross!==x.grossMinor||tax!==x.taxMinor||gross-tax!==x.netMinor)return false;
  if(x.number!==null){if(!/^BILL-\d{6}$/.test(x.number)||numbers.has(x.number)||!int(Number(x.number.slice(5)),1,b.nextSequence-1)||x.status==='draft'||!Number.isFinite(Date.parse(x.finalizedAt)))return false;numbers.add(x.number)}else if(x.finalizedAt!==null||x.status==='finalized')return false;
  if(x.status==='void'){if(!text(x.voidReason,200)||!x.voidReason||!Number.isFinite(Date.parse(x.voidedAt)))return false}else if(x.voidReason!==null||x.voidedAt!==null)return false;
  if(x.orderId!==null&&x.status!=='void'){if(active.has(x.orderId)||!d.orders?.some(o=>o.id===x.orderId&&['confirmed','fulfilled'].includes(o.status)&&o.totalMinor===gross))return false;active.add(x.orderId)}
 }
 return numbers.size===b.nextSequence-1;
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function printableBillingDocument(d,lang='en'){
 if(!['en','sq','fr'].includes(lang))lang='en';const t=k=>esc(translate(lang,k)),m=n=>esc(money(lang,d.currency,n)),partyHtml=p=>'<strong>'+esc(p.name)+'</strong><p>'+esc(p.address)+'</p><p>'+esc(p.taxId)+'</p>'+(p.email?'<p>'+esc(p.email)+'</p>':'');
 const title=t('Internal billing document — not a fiscal invoice');
 return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>'+title+'</title><style>body{font:15px/1.5 system-ui,sans-serif;color:#142231;background:#fff;margin:2rem auto;max-width:54rem;padding:1rem}h1{font-size:1.55rem;color:#153e50}h2{font-size:1rem;text-transform:uppercase;letter-spacing:.06em}.parties{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}section{border-bottom:1px solid #ccd5dc;padding:1rem 0}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:.2rem 0}table{width:100%;border-collapse:collapse;font-size:.9rem}th,td{text-align:left;padding:.6rem;border-bottom:1px solid #ccd5dc;overflow-wrap:anywhere}th{background:#e8f0f3}aside{margin-top:1rem;text-align:right}small{display:block;color:#444;margin-top:1rem}@media(max-width:600px){body{margin:0;padding:.6rem}table{font-size:.75rem}td,th{padding:.3rem}.parties{grid-template-columns:1fr}}@media print{body{margin:0;padding:0}tr{break-inside:avoid}thead{display:table-header-group}}</style></head><body><h1>'+title+'</h1><p><strong>'+esc(d.number??translate(lang,'Draft'))+' · '+t(status(d))+'</strong></p><p>'+t('Document date')+': '+esc(dateOf(d))+' · '+t('Due date')+': '+esc(d.dueDate)+'</p>'+(d.orderId?'<p>'+t('Order reference')+': '+esc(d.orderId)+'</p>':'')+'<section class="parties"><div><h2>'+t('Seller')+'</h2>'+partyHtml(d.seller)+'</div><div><h2>'+t('Customer')+'</h2>'+partyHtml(d.customer)+'</div></section><section><p>'+t('Tax rate')+': '+esc(d.taxRateBps/100)+'% · '+esc(d.taxReason)+'</p><table><thead><tr>'+['Item','Quantity','Unit gross price','Net','Tax','Total'].map(k=>'<th scope="col">'+t(k)+'</th>').join('')+'</tr></thead><tbody>'+d.lines.map(l=>'<tr><td>'+esc(l.name)+'</td><td>'+l.quantity+'</td><td>'+m(l.unitGrossMinor)+'</td><td>'+m(l.netMinor)+'</td><td>'+m(l.taxMinor)+'</td><td>'+m(l.grossMinor)+'</td></tr>').join('')+'</tbody></table><aside><p>'+t('Net')+': '+m(d.netMinor)+'</p><p>'+t('Tax')+': '+m(d.taxMinor)+'</p><h2>'+t('Total')+': '+m(d.grossMinor)+'</h2></aside></section>'+(d.status==='void'?'<p>'+t('Voided')+': '+esc(d.voidReason==='order_cancelled'?translate(lang,'Order cancelled'):d.voidReason)+'</p>':'')+'<small>'+t('Fiscal compliance, structured e-invoicing and delivery are not enabled. Use a compliant invoicing system where required.')+' '+t('Nothing was charged or sent.')+'</small></body></html>';
}
export function mountInvoicingView({document,container,mutate,setError}){
 const lang=()=>['sq','fr'].includes(document.documentElement.lang)?document.documentElement.lang:'en',t=k=>translate(lang(),k);
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy){e.dataset.invoiceCopy=copy;e.textContent=t(copy)}return e};
 container.append(make('p','Create from an approved order or a catalogue item. Prices include the expressly selected tax rate. No stock or payment is changed.'),make('p','Fiscal compliance, structured e-invoicing and delivery are not enabled. Use a compliant invoicing system where required.'));
 const form=make('form');form.className='studio-ops-form';form.dataset.invoiceForm='create';container.append(form);
 function field(name,copy,type='text',opts={}){const label=make('label'),input=make(type==='select'?'select':type==='textarea'?'textarea':'input');input.name=name;if(!['select','textarea'].includes(type))input.type=type;Object.assign(input,opts);label.append(make('span',copy),input);form.append(label);return input}
 const source=field('source','Source of document','select',{required:true}),sku=field('sku','Choose catalogue item','select'),quantity=field('quantity','Quantity','number',{min:'1',max:'100',step:'1',value:'1'});
 const sellerName=field('sellerName','Seller name','text',{maxLength:120,required:true}),sellerAddress=field('sellerAddress','Seller address','textarea',{maxLength:250,required:true}),sellerTax=field('sellerTaxId','Seller tax ID (optional)','text',{maxLength:80}),customerName=field('customerName','Billing name','text',{maxLength:120,required:true}),customerAddress=field('customerAddress','Billing address','textarea',{maxLength:250,required:true}),customerTax=field('customerTaxId','Customer tax ID (optional)','text',{maxLength:80}),customerEmail=field('customerEmail','Customer email (optional)','email',{maxLength:254}),rate=field('taxRate','Included tax rate (%)','number',{min:'0',max:'100',step:'.01',required:true}),reason=field('taxReason','Tax reason (required for 0%)','text',{maxLength:200}),due=field('dueDate','Due date','date',{required:true});
 const create=make('button','Create billing draft');create.type='submit';form.append(create);
 const list=make('div');list.className='studio-ops-rows';container.append(list);
 let data=null,blocked=true,selected='',selectedSku='';
 function option(value,label){const o=make('option');o.value=value;o.textContent=label;return o}
 function selectSource(fill=false){const manual=source.value==='manual',o=data?.orders?.find(x=>x.id===source.value);sku.parentElement.hidden=quantity.parentElement.hidden=!manual;sku.disabled=quantity.disabled=!manual||blocked;sku.required=quantity.required=manual;
  if(fill&&o){customerName.value=o.name;customerEmail.value=o.email}
  if(fill&&manual){customerName.value='';customerEmail.value=''}
 }
 source.addEventListener('change',()=>{selected=source.value;selectSource(true)});sku.addEventListener('change',()=>{selectedSku=sku.value});
 function reset(){form.reset();selected=selectedSku='';data=null;list.replaceChildren()}
 function download(d){const blob=new document.defaultView.Blob([printableBillingDocument(d,lang())],{type:'text/html;charset=utf-8'}),url=document.defaultView.URL.createObjectURL(blob),a=make('a');a.href=url;a.download='xsus-'+(d.number??'draft-'+d.id)+'.html';document.body.append(a);a.click();a.remove();document.defaultView.setTimeout(()=>document.defaultView.URL.revokeObjectURL(url),2000)}
 function render(next,isBlocked){
  data=next;blocked=isBlocked;const b=data?.billing,docs=b?.documents??[],eligible=(data?.orders??[]).filter(o=>['confirmed','fulfilled'].includes(o.status)&&!docs.some(d=>d.orderId===o.id&&d.status!=='void'));
  source.replaceChildren(...(data?.features.catalog&&data.catalog.length?[option('manual',t('Manual catalogue draft'))]:[]),...eligible.map(o=>option(o.id,o.name+' · '+money(lang(),o.currency,o.totalMinor)+' · '+o.id.slice(0,8))));
  if([...source.options].some(o=>o.value===selected))source.value=selected;else{selected=source.value;selectSource(true)}
  sku.replaceChildren(...(data?.catalog??[]).map(c=>option(c.id,c.name+' · '+money(lang(),c.currency,c.priceMinor))));
  if([...sku.options].some(o=>o.value===selectedSku))sku.value=selectedSku;else selectedSku=sku.value;
  form.hidden=!b||!source.options.length;create.disabled=blocked||form.hidden;source.disabled=blocked;selectSource();list.replaceChildren();
  for(const d of [...docs].reverse()){
   const payment=data?.payments?.documents.find(s=>s.documentId===d.id);
   const card=make('article');card.className='studio-ops-record';const title=make('strong');title.textContent=(d.number??t('Draft'))+' · '+d.customer.name;card.append(title);
   for(const value of [t(status(d))+' · '+dateOf(d),...d.lines.map(l=>l.quantity+' × '+l.name+' · '+money(lang(),d.currency,l.grossMinor)),t('Net')+': '+money(lang(),d.currency,d.netMinor)+' · '+t('Tax')+': '+money(lang(),d.currency,d.taxMinor)+' · '+t('Total')+': '+money(lang(),d.currency,d.grossMinor),...(d.voidReason?[d.voidReason==='order_cancelled'?t('Order cancelled'):d.voidReason]:[])]){
    const p=make('p');p.textContent=value;card.append(p);
   }
   if(payment){const details=make('p');details.textContent=paymentSummaryText(payment,lang());card.append(details)}
   const exportButton=make('button','Download printable HTML');exportButton.type='button';exportButton.disabled=blocked;exportButton.addEventListener('click',()=>download(d));card.append(exportButton);
   if(d.status==='draft'){const lock=make('button','Finalize internal record');lock.type='button';lock.disabled=blocked;lock.addEventListener('click',()=>mutate('invoice.finalize',{id:d.id}));card.append(lock)}
   if(d.status!=='void'){const vf=make('form'),label=make('label'),vr=make('input'),vb=make('button','Void record');vf.className='studio-ops-form';vr.required=true;vr.maxLength=200;label.append(make('span','Void reason'),vr);vb.type='submit';vb.disabled=blocked;vf.append(label,vb);vf.addEventListener('submit',e=>{e.preventDefault();if(!blocked&&vf.checkValidity())void mutate('invoice.void',{id:d.id,reason:vr.value})});card.append(vf)}
   list.append(card);
  }
  if(!docs.length)list.append(make('p','No billing documents yet.'));
 }
 form.addEventListener('submit',e=>{e.preventDefault();if(blocked||!form.checkValidity()||!source.value)return;const manual=source.value==='manual',v=rate.value.trim();if(!/^\d{1,3}(?:\.\d{1,2})?$/.test(v)||Number(v)>100||(!Number(v)&&!reason.value.trim())){setError('Check the billing fields.');return}
  const payload={orderId:manual?null:source.value,items:manual?[{id:sku.value,quantity:Number(quantity.value)}]:[],seller:{name:sellerName.value,address:sellerAddress.value,taxId:sellerTax.value},customer:{name:customerName.value,address:customerAddress.value,taxId:customerTax.value,email:customerEmail.value},taxRateBps:Math.round(Number(v)*100),taxReason:reason.value,dueDate:due.value};
  void mutate('invoice.create',payload,()=>{customerName.value=customerAddress.value=customerTax.value=customerEmail.value=reason.value=rate.value=due.value='';selected='';});
 });
 return {render,reset,translate(){for(const e of container.querySelectorAll('[data-invoice-copy]'))e.textContent=t(e.dataset.invoiceCopy);render(data,blocked)}};
}
