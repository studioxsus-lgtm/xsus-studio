// V15.5 - bounded interactive package configurator. All prices and options
// are provided by the owner. Exact integer minor units; no purchase or network.
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=v=>v.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const label=(v,max)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max&&!/[<>\u0000-\u001f]/u.test(v);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
export const configuratorName=String.raw`(?:package configurator|estimate configurator|konfigurues paketash|konfigurues oferte|configurateur de forfait|configurateur de devis)`;
export const configuratorQuestion={
 en:'Specify a package configurator with a quoted title and page, explicit base price and currency (EUR/USD/GBP), minimum/maximum choices, and 2–8 quoted options with prices. Example: Add a package configurator "Print quote" on page "Prices" with base 20 EUR, select 1 to 2 options: "Print" = 5.50; "Lamination" = 4; "Delivery" = 10. Nothing is purchased.',
 sq:'Jep një konfigurues paketash me titull dhe faqe, çmimin bazë, monedhën, minimumin dhe maksimumin e zgjedhjeve dhe 2–8 opsione me çmime. P.sh. Shto një konfigurues paketash "Oferta" në faqen "Çmimet" me bazë 20 EUR, zgjidh 1 deri 2 opsione: "Material" = 5,50; "Transport" = 10; "Montim" = 4. Nuk kryhet blerje.',
 fr:'Précisez le titre, la page, le prix de base et la devise, le minimum/maximum de choix, et 2–8 options chiffrées. Ex. Ajoutez un configurateur de forfait "Devis" sur la page "Tarifs" avec une base de 20 EUR, choisissez 1 à 2 options : "Impression" = 5,50; "Finition" = 4; "Livraison" = 10. Aucun achat.'
};
const words={
 en:{note:'Local estimate only. No order, reservation or payment is submitted.',base:'Base price',choose:'Choose',to:'to',options:'options',selected:'Selected',total:'Estimated total',reset:'Reset selections',incomplete:'Choose more options'},
 sq:{note:'Vetëm përllogaritje lokale. Nuk dërgohet porosi, rezervim ose pagesë.',base:'Çmimi bazë',choose:'Zgjidh',to:'deri',options:'opsione',selected:'Të zgjedhura',total:'Totali i përllogaritur',reset:'Pastro zgjedhjet',incomplete:'Zgjidh më shumë opsione'},
 fr:{note:'Estimation locale uniquement. Aucune commande, réservation ou paiement ne sont envoyés.',base:'Prix de base',choose:'Choisissez',to:'à',options:'options',selected:'Sélectionnées',total:'Total estimé',reset:'Effacer les choix',incomplete:'Choisissez davantage d’options'}
};
export function validConfigurator(c){
 return exact(c,['currency','base','min','max','options'])&&['EUR','USD','GBP'].includes(c.currency)&&amount(c.base)&&Array.isArray(c.options)&&c.options.length>=2&&c.options.length<=8&&c.options.every(o=>exact(o,['label','price'])&&label(o.label,100)&&amount(o.price))&&new Set(c.options.map(o=>fold(o.label))).size===c.options.length&&Number.isSafeInteger(c.min)&&Number.isSafeInteger(c.max)&&c.min>=0&&c.min<=c.max&&c.max>=1&&c.max<=c.options.length;
}
const money=/^(?:0|[1-9]\d{0,6})(?:[.,]\d{1,2})?$/u;
export function parseMinor(raw){if(!money.test(raw))throw Error('Missing explicit price');const [whole,fraction='']=raw.replace(',','.').split('.'),n=Number(whole)*100+Number((fraction+'00').slice(0,2));if(!amount(n))throw Error('Price out of range');return n}
const quoted=/^(?:"([^"\n]+)"|“([^”\n]+)”|«([^»\n]+)»)/u;
export function parseConfigurator(currency,base,min,max,raw){
 try{
  const c={currency:currency.toUpperCase(),base:parseMinor(base),min:Number(min),max:Number(max),options:raw.split(';').map(s=>{const t=s.trim(),m=quoted.exec(t);if(!m)throw Error('Missing option');const x=/^\s*=\s*(\d+(?:[.,]\d{1,2})?)\s*$/u.exec(t.slice(m[0].length));if(!x)throw Error('Missing price');return {label:(m[1]??m[2]??m[3]).trim(),price:parseMinor(x[1])}})};
  return validConfigurator(c)?c:null;
 }catch{return null}
}
export const formatMinor=(n,currency)=>(n/100).toFixed(2)+' '+currency;
export function renderConfigurator(c,id,lang){
 if(!validConfigurator(c)||!words[lang]||!/^xs-component-[1-9][0-9]?$/.test(id))throw TypeError('Invalid configurator');
 const w=words[lang],total=c.min===0?formatMinor(c.base,c.currency):w.incomplete;
 return '<p>'+esc(w.note)+'</p><div class="xs-config-panel" data-xs-config-base="'+c.base+'" data-xs-config-currency="'+c.currency+'" data-xs-config-min="'+c.min+'" data-xs-config-max="'+c.max+'" data-xs-config-incomplete="'+esc(w.incomplete)+'"><p class="xs-config-base">'+esc(w.base)+': '+formatMinor(c.base,c.currency)+'</p><p>'+esc(w.choose)+' '+c.min+' '+esc(w.to)+' '+c.max+' '+esc(w.options)+'</p><div class="xs-config-options">'+c.options.map((o,i)=>'<label class="xs-config-option"><input type="checkbox" data-xs-config-option="'+i+'" value="'+o.price+'"><span class="xs-config-label">'+esc(o.label)+'</span><span class="xs-config-price">'+formatMinor(o.price,c.currency)+'</span></label>').join('')+'</div><p>'+esc(w.selected)+': <span data-xs-config-count="1">0</span> / '+c.max+'</p><p class="xs-config-result"><strong>'+esc(w.total)+'</strong><output aria-live="polite" data-xs-config-total="1">'+esc(total)+'</output></p><button type="button" data-xs-config-reset="1">'+esc(w.reset)+'</button></div>';
}
export function readConfigurator(html){
 const m=/<div class="xs-config-panel" data-xs-config-base="(\d+)" data-xs-config-currency="(EUR|USD|GBP)" data-xs-config-min="(\d+)" data-xs-config-max="(\d+)" data-xs-config-incomplete="[^"]+">/u.exec(html);
 if(!m)return null;
 const options=[...html.matchAll(/<label class="xs-config-option"><input type="checkbox" data-xs-config-option="\d+" value="(\d+)"><span class="xs-config-label">([^<>]+)<\/span><span class="xs-config-price">[^<>]+<\/span><\/label>/g)].map(o=>({label:decode(o[2]),price:Number(o[1])}));
 const c={currency:m[2],base:Number(m[1]),min:Number(m[3]),max:Number(m[4]),options};return validConfigurator(c)?c:null;
}
// Fixed CSP-pinned script; all data is local, with no arbitrary execution.
export const configuratorScript=String.raw`(()=>{for(const root of document.querySelectorAll('[data-xs-component="configurator"]')){
 const box=root.querySelector('.xs-config-panel'),fields=box?[...box.querySelectorAll('input[type="checkbox"][data-xs-config-option]')]:[],count=box?.querySelector('[data-xs-config-count]'),total=box?.querySelector('[data-xs-config-total]'),reset=box?.querySelector('[data-xs-config-reset]');
 if(!box||!count||!total||!reset||fields.length<2||fields.length>8)continue;
 const base=Number(box.getAttribute('data-xs-config-base')),min=Number(box.getAttribute('data-xs-config-min')),max=Number(box.getAttribute('data-xs-config-max')),currency=box.getAttribute('data-xs-config-currency'),incomplete=box.getAttribute('data-xs-config-incomplete'),prices=fields.map(f=>Number(f.value));
 const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
 if(!amount(base)||prices.some(n=>!amount(n))||!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<0||max<1||min>max||max>fields.length||!['EUR','USD','GBP'].includes(currency)||!incomplete)continue;
 function update(){
  const selected=fields.map((f,i)=>f.checked?i:-1).filter(i=>i>=0);
  if(selected.length>max){for(const i of selected.slice(max))fields[i].checked=false;selected.length=max}
  count.textContent=String(selected.length);fields.forEach(f=>f.disabled=!f.checked&&selected.length>=max);
  const sum=selected.reduce((a,i)=>a+prices[i],base);total.textContent=selected.length<min?incomplete:(sum/100).toFixed(2)+' '+currency;
 }
 fields.forEach(f=>f.addEventListener('change',update));reset.addEventListener('click',()=>{fields.forEach(f=>f.checked=false);update();fields[0].focus()});update();
}})();`;
export const configuratorCss=String.raw`
/* XSUS generated local configurator */
.xs-component-configurator{min-width:0;max-width:100%;overflow-wrap:anywhere}
.xs-config-panel{padding:1rem;border:1px solid var(--accent);border-radius:.7rem;background:var(--surface)}
.xs-config-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:.75rem}
.xs-config-option{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:.45rem;min-height:44px;padding:.8rem;border:1px solid var(--accent);border-radius:.5rem;color:var(--fg);cursor:pointer}
.xs-config-option input[type=checkbox]{appearance:auto;width:1.15rem;height:1.15rem;min-height:0;margin:0;accent-color:var(--accent)}
.xs-config-price{grid-column:2;font-weight:650;overflow-wrap:anywhere}
.xs-config-option:has(input:checked){outline:2px solid var(--accent);outline-offset:1px}
.xs-config-option:has(input:disabled){opacity:.6;cursor:not-allowed}
.xs-config-option:focus-within,.xs-config-panel button:focus-visible{outline:2px dashed var(--fg);outline-offset:3px}
.xs-config-result output{display:block;font-weight:700;font-size:clamp(1.2rem,3vw,2rem);overflow-wrap:anywhere}
.xs-config-panel button{min-height:44px;min-width:44px;max-width:100%;font:inherit;padding:.6rem 1rem;border:1px solid var(--accent);border-radius:.5rem;color:var(--fg);background:var(--bg);cursor:pointer}
`;
