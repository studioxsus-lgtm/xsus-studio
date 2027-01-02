// Trusted catalog presentation. All customer-visible content is escaped and only
// owner-approved snapshot images can be rendered. Filters never alter the basket.
import {coverImageDimensions} from './embedded-image.mjs';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const strings={
 en:['Search products','Category','All categories','Uncategorized','No matching products.','Filtering keeps quantities already entered.','In stock','Out of stock'],
 sq:['Kërko produkte','Kategoria','Të gjitha kategoritë','Pa kategori','Nuk ka produkte që përputhen.','Filtrimi nuk heq sasitë e vendosura më parë.','Në stok','Pa stok'],
 fr:['Rechercher des produits','Catégorie','Toutes les catégories','Sans catégorie','Aucun produit correspondant.','Le filtrage conserve les quantités déjà saisies.','En stock','Rupture de stock']
};
const labels=lang=>strings[lang]??strings.en;
const cat=p=>typeof p.category==='string'?p.category:'';
export const catalogCss='.xsus-catalog .xsus-catalog-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:1rem;margin:1rem 0}.xsus-catalog-card{display:flex;flex-direction:column;gap:.45rem;min-width:0;padding:1rem;border:1px solid currentColor;border-radius:12px;overflow-wrap:anywhere}.xsus-catalog-card h3,.xsus-catalog-card p{margin:0}.xsus-catalog-card img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:contain;background:rgba(127,127,127,.08);border-radius:8px}.xsus-catalog-tools{display:flex;flex-wrap:wrap;gap:.8rem;margin:1rem 0}.xsus-catalog-tools label{flex:1 1 190px;display:grid;gap:.35rem;min-width:0}.xsus-catalog-tools input,.xsus-catalog-tools select{box-sizing:border-box;width:100%;min-width:0;padding:.6rem;font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px}.xsus-catalog-tools select option{color:#111;background:#fff}.xsus-catalog-badge{align-self:flex-start;border-radius:999px;border:1px solid currentColor;padding:.1rem .5rem;font-size:.8em}.xsus-catalog [hidden]{display:none!important}.xsus-catalog-card label input{max-width:100%;box-sizing:border-box}.xsus-product-detail-link{display:inline-flex;align-items:center;min-height:44px;align-self:start;font-weight:600;overflow-wrap:anywhere}';
export const catalogScript="document.querySelectorAll('[data-catalog-root]').forEach(r=>{const q=r.querySelector('[data-catalog-search]'),c=r.querySelector('[data-catalog-filter]'),empty=r.querySelector('[data-catalog-empty]');if(!q||!c||!empty)return;const cards=[...r.querySelectorAll('[data-catalog-card]')];const norm=v=>v.normalize('NFKC').toLocaleLowerCase().trim();const update=()=>{let n=0;for(const card of cards){const kind=card.dataset.catalogCategory;const match=(c.value==='*'||c.value===':'+kind)&&norm(card.textContent).includes(norm(q.value));card.hidden=!match;if(match)n++}empty.hidden=n!==0};q.addEventListener('input',update);c.addEventListener('change',update);update()});";
export function catalogControls(items,lang,{orders=false}={}){
 if(!items.length)return '';
 const w=labels(lang),categories=[...new Set(items.map(cat))].sort((a,b)=>a.localeCompare(b,lang));
 return '<div class="xsus-catalog-tools"><label>'+w[0]+'<input type="search" data-catalog-search maxlength="200"></label><label>'+w[1]+'<select data-catalog-filter><option value="*">'+w[2]+'</option>'+categories.map(c=>'<option value=":'+esc(c)+'">'+esc(c||w[3])+'</option>').join('')+'</select></label></div>'+(orders?'<p>'+w[5]+'</p>':'')+'<p data-catalog-empty hidden aria-live="polite">'+w[4]+'</p>';
}
const detailLabels={en:'View product',sq:'Shiko produktin',fr:'Voir le produit'};
export function catalogPhoto(item,{eager=false}={}){
 const photo=item.photo;if(!photo)return '';
 const dimensions=typeof photo.data==='string'&&photo.data.length<=65000?coverImageDimensions(photo.data):false;
 if(!dimensions||dimensions.width!==photo.width||dimensions.height!==photo.height||dimensions.width>1280||dimensions.height>1280||typeof photo.alt!=='string'||!photo.alt.trim()||photo.alt.length>150)throw Error('Invalid catalog image');
 return '<img src="'+esc(photo.data)+'" alt="'+esc(photo.alt)+'" width="'+photo.width+'" height="'+photo.height+'" loading="'+(eager?'eager':'lazy')+'" decoding="async">';
}
export function catalogCard(item,lang,extra='',detailHref=null){
 const category=cat(item),image=catalogPhoto(item);
 const details=detailHref?'<a class="xsus-product-detail-link" href="'+esc(detailHref)+'" aria-label="'+esc((detailLabels[lang]??detailLabels.en)+' · '+item.name)+'">'+(detailLabels[lang]??detailLabels.en)+'</a>':'';
 return '<article class="xsus-catalog-card" data-catalog-card data-catalog-category="'+esc(category)+'">'+image+(category?'<span class="xsus-catalog-badge">'+esc(category)+'</span>':'')+'<h3>'+esc(item.name)+'</h3><p>'+esc(item.description)+'</p><strong>'+esc(new Intl.NumberFormat(lang,{style:'currency',currency:item.currency}).format(item.priceMinor/100))+'</strong>'+details+extra+'</article>';
}
export function readOnlyCatalog(items,lang,title,stock,empty,{detailHref=()=>null}={}){
 return '<section class="xsus-catalog" data-catalog-root><h2>'+esc(title)+'</h2>'+catalogControls(items,lang)+(items.length?'<div class="xsus-catalog-grid">'+items.map((p,i)=>catalogCard(p,lang,'<p>'+esc(stock)+': '+p.stock+'</p>',detailHref(p,i))).join('')+'</div>':'<p>'+esc(empty)+'</p>')+'</section>';
}
