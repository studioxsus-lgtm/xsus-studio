// V8 phase 2: one authoritative set of quantity fields, mirrored in a
// separate accessible basket. No payment, storage, requests or private data.
const labels={
 en:{review:'Review your basket',empty:'Your basket is empty.',remove:'Remove',clear:'Clear basket',plus:'Increase quantity',minus:'Decrease quantity',units:'units',lines:'products',invalid:'Check the quantities against available stock.',mixed:'Choose products in a single currency.',limit:'Maximum 100 units and 20 products per request.',ready:'Review your items and enter your contact details.',preview:'Private preview: no order can be sent.',estimate:'Product subtotal only. Payment and collection are agreed with the owner.'},
 sq:{review:'Kontrollo shportën',empty:'Shporta është bosh.',remove:'Hiq',clear:'Zbraz shportën',plus:'Rrit sasinë',minus:'Ul sasinë',units:'njësi',lines:'produkte',invalid:'Kontrollo sasitë sipas stokut të disponueshëm.',mixed:'Zgjidh produkte me një monedhë të vetme.',limit:'Maksimumi 100 njësi dhe 20 produkte për kërkesë.',ready:'Kontrollo artikujt dhe plotëso të dhënat e kontaktit.',preview:'Parapamje private: nuk dërgohet porosi.',estimate:'Vetëm nëntotali i produkteve. Pagesa dhe marrja dakordësohen me pronarin.'},
 fr:{review:'Vérifiez votre panier',empty:'Votre panier est vide.',remove:'Retirer',clear:'Vider le panier',plus:'Augmenter la quantité',minus:'Réduire la quantité',units:'unités',lines:'produits',invalid:'Vérifiez les quantités selon le stock disponible.',mixed:'Choisissez des produits dans une seule devise.',limit:'Maximum 100 unités et 20 produits par demande.',ready:'Vérifiez les articles et saisissez vos coordonnées.',preview:'Aperçu privé : aucune commande ne peut être envoyée.',estimate:'Sous-total des produits uniquement. Paiement et retrait convenus avec le propriétaire.'}
};
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function basketReview(lang){
 const w=labels[lang]??labels.en;
 return '<section class="xsus-basket-review" data-basket-review hidden><h3>'+w.review+'</h3><p data-basket-count aria-live="polite">'+w.empty+'</p><ul data-basket-lines></ul><button type="button" data-basket-clear hidden>'+w.clear+'</button><p data-basket-message role="status"></p><p>'+w.estimate+'</p></section>';
}
export function basketQuantityControls(lang,item,field){
 const w=labels[lang]??labels.en;
 const button=(change,label,symbol)=>'<button type="button" hidden data-basket-step="'+change+'" aria-label="'+esc(label+' · '+item.name)+'">'+symbol+'</button>';
 return '<div class="xsus-basket-quantity">'+button('-1',w.minus,'−')+field+button('1',w.plus,'+')+'</div>';
}
export const basketCss='.xsus-basket-quantity{display:flex;align-items:end;gap:.45rem;flex-wrap:wrap}.xsus-basket-quantity label{flex:1 1 7rem;min-width:0}.xsus-basket-quantity button,.xsus-basket-review button{min-width:44px;min-height:44px;font:inherit;white-space:normal;overflow-wrap:anywhere;max-width:100%}.xsus-basket-review{border:1px solid currentColor;border-radius:12px;padding:1rem;margin:1rem 0;overflow-wrap:anywhere}.xsus-basket-review ul{padding-inline-start:1.25rem}.xsus-basket-review li{margin:.5rem 0;display:flex;gap:.6rem;flex-wrap:wrap;align-items:center;justify-content:space-between}.xsus-basket-review li span{min-width:0;flex:1 1 10rem}.xsus-basket-review [hidden]{display:none!important}.xsus-basket-review [role=status]{min-height:1.5em}.xsus-basket-quantity input{width:100%;min-width:0}';
// Serialized with only a static locale table. All names are assigned using
// textContent; no HTML insertion from product/visitor data.
function mountBasket(words){
 const lang=document.documentElement.lang,w=words[lang]??words.en;
 for(const f of document.querySelectorAll('form[data-order]')){
  const out=f.querySelector('output'),review=f.querySelector('[data-basket-review]');if(!out||!review)continue;review.hidden=false;
  const fields=[...f.querySelectorAll('input[data-price]')],rows=review.querySelector('[data-basket-lines]'),count=review.querySelector('[data-basket-count]'),message=review.querySelector('[data-basket-message]'),clear=review.querySelector('[data-basket-clear]'),submit=f.querySelector('button[type="submit"]');
  const publicForm=!!f.elements.namedItem('release')&&!!f.elements.namedItem('requestId')&&f.getAttribute('action')!=='#';
  const display=(c,n)=>new Intl.NumberFormat(lang,{style:'currency',currency:c}).format(n/100);
  const number=field=>field.value.trim()===''?NaN:Number(field.value);
  const valid=(field,n)=>/^(?:0|[1-9][0-9]?|100)$/.test(field.value)&&Number.isInteger(n)&&n>=0&&n<=Number(field.max);
  const change=(field,n)=>{field.value=String(n);field.dispatchEvent(new Event('input',{bubbles:true}));};
  const items=fields.map(field=>{
   const card=field.closest('[data-catalog-card]'),name=card?.querySelector('h3')?.textContent??'',row=document.createElement('li'),detail=document.createElement('span'),remove=document.createElement('button');
   remove.type='button';remove.textContent=w.remove;remove.setAttribute('aria-label',w.remove+' · '+name);remove.addEventListener('click',()=>{change(field,0);if(!clear.hidden)clear.focus();else (field.closest('[data-catalog-card]')?.hidden?f.querySelector('[data-catalog-search]'):field)?.focus()});
   row.append(detail,remove);row.hidden=true;rows.append(row);
   const steps=[...card.querySelectorAll('[data-basket-step]')];
   for(const button of steps){button.hidden=false;button.addEventListener('click',()=>{const n=number(field),current=valid(field,n)?n:0;change(field,Math.min(Number(field.max),Math.max(0,current+Number(button.dataset.basketStep))))});}
   return {field,name,row,detail,steps};
  });
  const update=()=>{
   const sums=new Map();let total=0,lines=0,invalid=false;
   for(const {field,name,row,detail,steps} of items){
    const n=number(field),ok=valid(field,n);if(!ok)invalid=true;
    row.hidden=ok&&n===0;
    detail.textContent=ok?name+' × '+n+' · '+display(field.dataset.currency,n*Number(field.dataset.price)):name+' · '+w.invalid;
    for(const button of steps)button.disabled=ok&&(button.dataset.basketStep==='1'?n>=Number(field.max):n<=0);
    if(ok&&n>0){lines++;total+=n;const c=field.dataset.currency;sums.set(c,(sums.get(c)||0)+n*Number(field.dataset.price))}
   }
   const error=invalid?w.invalid:sums.size>1?w.mixed:total>100||lines>20?w.limit:'';
   out.textContent=[...sums].map(([c,n])=>display(c,n)).join(' + ')||'0';
   count.textContent=lines?lines+' '+w.lines+' · '+total+' '+w.units:w.empty;
   clear.hidden=!fields.some(field=>number(field)!==0);
   message.textContent=error||(!publicForm?w.preview:lines?w.ready:w.empty);
   if(submit)submit.disabled=!publicForm||!!error||lines===0;
   return publicForm&&!error&&lines>0;
  };
  clear.addEventListener('click',()=>{for(const field of fields)field.value='0';update();fields[0]?.focus()});
  f.addEventListener('input',update);f.addEventListener('change',update);
  f.addEventListener('submit',e=>{if(!update())e.preventDefault()});
  update();
 }
}
export const advancedBasketScript='('+mountBasket.toString()+')('+JSON.stringify(labels)+');';
