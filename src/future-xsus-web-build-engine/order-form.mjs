import {advancedBasketScript,basketReview,basketQuantityControls} from './advanced-basket.mjs';
import {randomUUID} from 'node:crypto';
import {matchesOffer} from './order-contract.mjs';
import {catalogControls,catalogCard} from './catalog-presentation.mjs';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const words={
 en:['Order basket','Quantity','Your name','Email','Total','Send order request','Orders reserve available stock until the owner fulfills or cancels. No online payment; agree payment and collection directly with the owner. One currency per order, up to 100 units and 20 items.','I agree to share my name, email and order with the website owner.','Currently unavailable','Order request saved','Order reference','Return to the website','No payment has been taken.'],
 sq:['Shporta e porosisë','Sasia','Emri yt','Email','Totali','Dërgo porosinë','Porositë rezervojnë stokun deri në përmbushje ose anulim nga pronari. Nuk ka pagesë online; pagesën dhe marrjen e produktit i dakordëson me pronarin. Një monedhë për porosi, deri në 100 njësi dhe 20 artikuj.','Pranoj që emri, emaili dhe porosia të ndahen me pronarin.','Aktualisht i padisponueshëm','Porosia u ruajt','Referenca e porosisë','Kthehu te website-i','Nuk është marrë asnjë pagesë.'],
 fr:['Panier de commande','Quantité','Votre nom','E-mail','Total','Envoyer la commande','La demande réserve le stock jusqu’à exécution ou annulation par le propriétaire. Aucun paiement en ligne ; convenez du paiement et du retrait avec le propriétaire. Une devise par commande, 100 unités et 20 articles maximum.','J’accepte de partager mon nom, mon courriel et ma commande avec le propriétaire.','Actuellement indisponible','Commande enregistrée','Référence de commande','Retour au site','Aucun paiement n’a été prélevé.']
};
const statusWords={en:{pending:'Pending',confirmed:'Confirmed',fulfilled:'Fulfilled',cancelled:'Cancelled'},sq:{pending:'Në pritje',confirmed:'Konfirmuar',fulfilled:'Përfunduar',cancelled:'Anuluar'},fr:{pending:'En attente',confirmed:'Confirmée',fulfilled:'Exécutée',cancelled:'Annulée'}};
const money=(lang,n,c)=>new Intl.NumberFormat(lang,{style:'currency',currency:c}).format(n/100);
export const orderScript=advancedBasketScript;
export function orderForm(release,lang,liveCatalog=[],{detailHref=()=>null,compact=false}={}){
 const w=words[lang];let purchasable=0;
 const cards=release.catalog.map((item,index)=>{
  const current=liveCatalog.find(c=>c.id===item.id),available=matchesOffer(current,item)?current.stock:0;
  if(available>0)purchasable++;
  const field='<label>'+w[1]+' · '+esc(item.name)+'<input type="number" inputmode="numeric" name="qty-'+item.id+'" min="0" max="'+Math.min(100,available)+'" step="1" value="0" required data-price="'+item.priceMinor+'" data-currency="'+item.currency+'"></label>';
  const controls=available>0?'<p>'+w[1]+' (max '+Math.min(100,available)+')</p>'+basketQuantityControls(lang,item,field):'<p>'+w[8]+'</p>';
  return compact?'<article class="xsus-catalog-card" data-catalog-card><h3>'+esc(item.name)+'</h3>'+controls+'</article>':catalogCard(item,lang,controls,detailHref(item,index))
 }).join('');
 const contact=purchasable?basketReview(lang)+'<label>'+w[2]+'<input name="name" required maxlength="100" autocomplete="name"></label><label>'+w[3]+'<input name="email" type="email" required maxlength="254" autocomplete="email"></label><p>'+w[4]+': <output aria-live="polite">0</output></p><label><input type="checkbox" name="consent" required> '+w[7]+'</label><button type="submit">'+w[5]+'</button>':'<p>'+w[8]+'</p>';
 return '<section class="xsus-public-form xsus-catalog" data-catalog-root><h2>'+w[0]+'</h2><p>'+w[6]+'</p><form data-order method="post" action="/sites/'+release.id+'/order"><input type="hidden" name="release" value="'+release.release+'"><input type="hidden" name="requestId" value="'+randomUUID()+'">'+(compact?'':catalogControls(release.catalog,lang,{orders:true}))+'<div class="xsus-catalog-grid">'+cards+'</div>'+contact+'</form></section>';
}
export function orderReceiptPage(release,order,path){
 const lang=release.pages[path].lang,w=words[lang];
 const title={en:'Requested products',sq:'Produktet e kërkuara',fr:'Produits demandés'}[lang];
 const items=Array.isArray(order.items)?'<h2>'+title+'</h2><ul>'+order.items.map(i=>'<li>'+esc(i.name)+' × '+i.quantity+' · '+esc(money(lang,i.priceMinor*i.quantity,order.currency))+'</li>').join('')+'</ul>':'';
 return '<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+w[9]+'</title><h1>'+w[9]+'</h1><p>'+w[10]+': '+esc(order.id)+'</p>'+items+'<p>'+w[4]+': '+esc(money(lang,order.totalMinor,order.currency))+'</p><p>'+statusWords[lang][order.status]+'</p><p>'+w[12]+'</p><a href="/sites/'+release.id+'/'+path+'">'+w[11]+'</a></html>';
}

export function orderErrorPage(release,path,reason){
 const lang=release.pages[path].lang,w=words[lang];
 const messages={en:['Order not accepted','Availability, price or publication may have changed. Return to the website and review the basket before trying again.','Check quantities and contact fields. Use one currency per order.'],sq:['Porosia nuk u pranua','Stoku, çmimi ose publikimi mund të kenë ndryshuar. Kthehu dhe kontrollo shportën para se të provosh përsëri.','Kontrollo sasitë dhe të dhënat e kontaktit. Përdor një monedhë për porosi.'],fr:['Commande non acceptée','Le stock, le prix ou la publication ont pu changer. Revenez au site et vérifiez le panier avant de réessayer.','Vérifiez les quantités et coordonnées. Utilisez une seule devise par commande.']};
 const m=messages[lang];return '<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+m[0]+'</title><h1>'+m[0]+'</h1><p>'+m[reason==='invalid'?2:1]+'</p><a href="/sites/'+release.id+'/'+path+'">'+w[11]+'</a></html>';
}
