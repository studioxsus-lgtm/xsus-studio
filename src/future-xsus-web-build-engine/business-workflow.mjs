// Reviewed, publication-only business connections. The visitor explicitly
// copies a draft or chooses a quantity; no new API, storage or auto-submission.
import {pageWebsiteFeature} from './website-operations.mjs';
import {disabledWebsiteFeature} from './requirement-policy.mjs';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const words={
 en:{heading:'Continue your visit',contact:'Contact the owner',booking:'View reservations',catalog:'View catalogue',copy:'Add selection to contact message',product:'Ask about this item',applyBooking:'Use selected guest count',applyOrder:'Add selected item to basket',draft:'Draft ready. Review and submit it yourself.',full:'The message is too long. Nothing was changed.',existing:'An existing quantity was kept. Review the form yourself.',invalid:'Selection is not available. Review the form or catalogue.',quantity:'Quantity updated. Review before submitting.',inquiry:'Product enquiry',guests:['guests','number of guests','number of people','party size'],item:['product','item'],count:['quantity','number of items']},
 sq:{heading:'Vazhdo vizitën',contact:'Kontakto pronarin',booking:'Shiko rezervimet',catalog:'Shiko katalogun',copy:'Shto zgjedhjet te mesazhi i kontaktit',product:'Pyet për këtë artikull',applyBooking:'Përdor numrin e zgjedhur të personave',applyOrder:'Shto artikullin e zgjedhur në shportë',draft:'Drafti është gati. Kontrolloje dhe dërgoje vetë.',full:'Mesazhi është shumë i gjatë. Asgjë nuk ndryshoi.',existing:'Sasia ekzistuese u ruajt. Kontrollo formularin vetë.',invalid:'Zgjedhja nuk është e disponueshme. Kontrollo formularin ose katalogun.',quantity:'Sasia u ndryshua. Kontrolloje para dërgimit.',inquiry:'Pyetje për artikullin',guests:['persona','numri i personave','numri i mysafirëve','mysafirë'],item:['produkti','artikulli'],count:['sasia','numri i artikujve']},
 fr:{heading:'Poursuivre votre visite',contact:'Contacter le propriétaire',booking:'Voir les réservations',catalog:'Voir le catalogue',copy:'Ajouter la sélection au message',product:'Demander des informations sur cet article',applyBooking:'Utiliser le nombre de personnes choisi',applyOrder:'Ajouter l’article choisi au panier',draft:'Brouillon prêt. Vérifiez-le et envoyez-le vous-même.',full:'Message trop long. Rien n’a été modifié.',existing:'La quantité existante a été conservée. Vérifiez le formulaire.',invalid:'Sélection indisponible. Vérifiez le formulaire ou le catalogue.',quantity:'Quantité modifiée. Vérifiez avant d’envoyer.',inquiry:'Demande concernant l’article',guests:['personnes','nombre de personnes','nombre de visiteurs','nombre de convives'],item:['produit','article'],count:['quantité','nombre d’articles']}
};
// Shared labels for publication and the editor's binding-preservation check.
export const wizardBusinessRoles=Object.freeze(Object.fromEntries(Object.entries(words).map(([lang,w])=>[lang,Object.freeze({guests:Object.freeze([...w.guests]),item:Object.freeze([...w.item]),count:Object.freeze([...w.count])})])));
// Cross-page navigation carries no values or personal information. Only
// enabled features with an actual, reviewed destination are offered.
export function workflowLinks(release,path,html,lang){
 if(!html.includes('data-xs-component="wizard"'))return '';
 const w=words[lang];if(!w)return '';
 const links=[];
 for(const kind of ['contact','booking','catalog']){
  if(!release.features[kind]||disabledWebsiteFeature(html,kind)||pageWebsiteFeature(path,html,kind))continue;
  const target=Object.keys(release.pages).sort().find(p=>p!==path&&pageWebsiteFeature(p,release.pages[p].html,kind));
  if(target)links.push('<a class="xs-business-link" href="/sites/'+esc(release.id)+'/'+esc(target)+'">'+esc(w[kind])+'</a>');
 }
 return links.length?'<section class="xs-business-workflow"><h2>'+esc(w.heading)+'</h2><div class="xs-business-actions">'+links.join('')+'</div></section>':'';
}
function connectBusinessWorkflow(copies){
 const w=copies[document.documentElement.lang];if(!w)return;
 const single=selector=>{const matches=document.querySelectorAll(selector);return matches.length===1?matches[0]:null};
 const contact=single('form[data-xs-workflow-form="contact"] textarea[name="message"]');
 const booking=single('form[data-xs-workflow-form="booking"] input[name="quantity"]');
 const order=single('form[data-order]');
 const cards=[...document.querySelectorAll('[data-catalog-root] [data-catalog-card]')];
 const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/\s+/gu,' ');
 const unique=(values,labels)=>{const a=values.filter(x=>labels.some(l=>fold(l)===fold(x.label)));return a.length===1?a[0].value:null};
 const number=value=>typeof value==='string'&&/^[1-9]\d{0,2}$/.test(value)&&Number(value)<=100?Number(value):null;
 const addDraft=(draft,status)=>{
  if(!contact||!draft)return;
  const prior=contact.value,exists=prior===draft||prior.split('\n\n').includes(draft);
  const next=exists?prior:prior+(prior?'\n\n':'')+draft;
  if(next.length>contact.maxLength){status.textContent=w.full;return}
  contact.value=next;contact.dispatchEvent(new Event('input',{bubbles:true}));status.textContent=w.draft;contact.focus();
 };
 const applyQuantity=(field,value,status,zeroIsEmpty=false)=>{
  if(!field||field.disabled||value===null||value<Number(field.min)||value>Number(field.max)){status.textContent=w.invalid;return}
  if(field.value!==''&&(!zeroIsEmpty||field.value!=='0')&&Number(field.value)!==value){status.textContent=w.existing;field.focus();return}
  field.value=String(value);field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));status.textContent=w.quantity;field.focus();
 };
 function addAction(parent,key,label,run){
  const button=document.createElement('button');button.type='button';button.className='xs-business-action';button.setAttribute('data-xs-business-action',key);button.textContent=label;
  const status=document.createElement('p');status.className='xs-business-status';status.setAttribute('role','status');
  button.addEventListener('click',()=>run(status));parent.append(button,status);
 }
 for(const root of document.querySelectorAll('[data-xs-component="wizard"]')){
  const summary=root.querySelector('[data-xs-wizard-summary]'),results=root.querySelector('[data-xs-wizard-results]'),title=root.querySelector('h2');
  if(!summary||!results||!title)continue;
  const steps=[...root.querySelectorAll('[data-xs-wizard-step]')];
  const values=()=>{if(summary.hidden)return [];return steps.map(step=>({label:step.querySelector('h3')?.textContent?.trim(),value:step.querySelector('input[type="radio"]:checked')?.closest('label')?.querySelector('.xs-wizard-option-label')?.textContent?.trim()})).filter(x=>x.label&&x.value)};
  const completed=()=>{const v=values();return v.length===steps.length&&v.length>=2?v:null};
  const box=document.createElement('div');box.className='xs-business-actions';
  if(contact)addAction(box,'contact-copy',w.copy,status=>{const v=completed();if(!v)return;addDraft(title.textContent.trim()+':\n'+v.map(x=>x.label+': '+x.value).join('\n'),status)});
  if(booking&&steps.some(s=>w.guests.some(l=>fold(l)===fold(s.querySelector('h3')?.textContent))))addAction(box,'booking-quantity',w.applyBooking,status=>{const v=completed();if(v)applyQuantity(booking,number(unique(v,w.guests)),status)});
  if(order&&steps.some(s=>w.item.some(l=>fold(l)===fold(s.querySelector('h3')?.textContent)))&&steps.some(s=>w.count.some(l=>fold(l)===fold(s.querySelector('h3')?.textContent))))addAction(box,'order-quantity',w.applyOrder,status=>{
   const v=completed();if(!v)return;const item=unique(v,w.item),qty=number(unique(v,w.count));
   const matches=item?cards.filter(c=>order.contains(c)&&fold(c.querySelector('h3')?.textContent)===fold(item)):[];
   const field=matches.length===1?matches[0].querySelector('input[data-price]'):null;
   applyQuantity(field,qty,status,true);
  });
  if(box.childElementCount)summary.append(box);
 }
 if(contact)for(const card of cards){const title=card.querySelector('h3');if(title)addAction(card,'catalog-inquiry',w.product,status=>addDraft(w.inquiry+': '+title.textContent.trim(),status))}
}
export const businessWorkflowScript='('+connectBusinessWorkflow.toString()+')('+JSON.stringify(words)+');';
export const businessWorkflowCss='.xs-business-actions{display:flex;flex-wrap:wrap;gap:.65rem;align-items:center;margin-top:1rem}.xs-business-action,.xs-business-link{display:inline-flex;align-items:center;min-height:44px;max-width:100%;padding:.55rem .85rem;box-sizing:border-box;font:inherit;white-space:normal;overflow-wrap:anywhere;border:1px solid currentColor;border-radius:.5rem;color:inherit;background:transparent;cursor:pointer}.xs-business-status{flex-basis:100%;margin:0;overflow-wrap:anywhere}.xs-business-status:empty{display:none}.xs-business-workflow{padding:1rem}.xs-business-action:focus-visible,.xs-business-link:focus-visible{outline:2px solid currentColor;outline-offset:3px}';
