// Server-rendered, release-scoped product detail pages. Read-only catalogues
// never expose private record IDs. No separate storage, payments or source edits.
import {createHash} from 'node:crypto';
import {pageWebsiteFeature} from './website-operations.mjs';
import {catalogCss,catalogPhoto} from './catalog-presentation.mjs';
import {basketCss} from './advanced-basket.mjs';
import {orderForm,orderScript} from './order-form.mjs';
import {matchesOffer} from './order-contract.mjs';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const prefix='__xsus-product/';
const detailPath=/^__xsus-product\/[a-f0-9]{32}\.html$/;
const copy={
 en:{back:'Back to catalogue',description:'Product description',category:'Category',stock:'Available stock',price:'Price',noPhoto:'No product photo available',request:'Request an order',unavailable:'Currently unavailable for order',readonly:'Order requests are not enabled for this catalogue.',contact:'Contact the business'},
 sq:{back:'Kthehu te katalogu',description:'Përshkrimi i produktit',category:'Kategoria',stock:'Stoku i disponueshëm',price:'Çmimi',noPhoto:'Nuk ka foto të produktit',request:'Kërko porosi',unavailable:'Aktualisht nuk mund të porositet',readonly:'Kërkesat për porosi nuk janë aktive për këtë katalog.',contact:'Kontakto biznesin'},
 fr:{back:'Retour au catalogue',description:'Description du produit',category:'Catégorie',stock:'Stock disponible',price:'Prix',noPhoto:'Aucune photo du produit',request:'Demander une commande',unavailable:'Commande actuellement indisponible',readonly:'Les demandes de commande ne sont pas activées pour ce catalogue.',contact:'Contacter le commerce'}
};
export function productDetailEntries(release){
 if(!release.features?.catalog||!Array.isArray(release.catalog)||release.catalog.length>100)return new Map();
 const catalogPath=Object.keys(release.pages).sort().find(path=>pageWebsiteFeature(path,release.pages[path].html,'catalog'));
 if(!catalogPath)return new Map();
 const entries=new Map();
 release.catalog.forEach((item,index)=>{
  // Read-only historical releases intentionally have no item ID. Name+index
  // supplies a bounded public reference; changing it invalidates stale links.
  const key=createHash('sha256').update(JSON.stringify([release.id,item.id??null,item.id?null:item.name,item.id?null:index])).digest('hex').slice(0,32);
  const path=prefix+key+'.html';if(!Object.hasOwn(release.pages,path))entries.set(path,{item,index,catalogPath});
 });
 return entries;
}
export function productDetailEntry(release,path){
 if(!detailPath.test(path))return null;
 return productDetailEntries(release).get(path)??null;
}
export function productDetailLinks(release){
 const byIndex=new Map([...productDetailEntries(release)].map(([path,entry])=>[entry.index,'/sites/'+release.id+'/'+path]));
 return (_,index)=>byIndex.get(index)??null;
}
export const productDetailCss='.xsus-product-detail{max-width:1100px;margin:auto;padding:clamp(1rem,3vw,2.4rem);overflow-wrap:anywhere}.xsus-product-back{display:inline-flex;align-items:center;min-height:44px;margin-bottom:1rem}.xsus-product-detail-grid{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);align-items:start;gap:clamp(1rem,4vw,3rem)}.xsus-product-detail-media{margin:0;min-width:0;background:rgba(127,127,127,.09);border-radius:16px;overflow:hidden}.xsus-product-detail-media img{width:100%;height:auto;max-height:560px;object-fit:contain;display:block}.xsus-product-detail-media p{padding:2rem;text-align:center}.xsus-product-detail-info h1{font-size:clamp(1.7rem,4vw,3.2rem);line-height:1.13;margin:.3rem 0 1rem;overflow-wrap:anywhere}.xsus-product-detail-price{font-size:clamp(1.4rem,3vw,2rem);font-weight:700}.xsus-product-detail-info p{margin:.65rem 0}.xsus-product-detail-action{display:inline-flex;align-items:center;min-height:44px;padding:.65rem 1rem;border:1px solid currentColor;border-radius:8px;font-weight:700}.xsus-product-order{margin-top:2rem}.xsus-product-order .xsus-catalog-grid{grid-template-columns:minmax(0,1fr)}.xsus-product-detail-info,.xsus-product-order,.xsus-product-detail-grid>*{min-width:0}@media(max-width:700px){.xsus-product-detail-grid{grid-template-columns:minmax(0,1fr)}.xsus-product-detail-media img{max-height:420px}}';
const money=(lang,p)=>new Intl.NumberFormat(lang,{style:'currency',currency:p.currency}).format(p.priceMinor/100);
export function publicProductDetailPage(release,path,publicOrigin,{entry=productDetailEntry(release,path),liveCatalog=[],canonicalClean=false}={}){
 if(!entry)throw Error('Not found');
 const {item,catalogPath}=entry,page=release.pages[catalogPath],lang=page.lang,w=copy[lang]??copy.en;
 const back='/sites/'+release.id+'/'+catalogPath,current=liveCatalog.find(p=>p.id===item.id),orders=release.features.orders===true;
 const available=orders?(matchesOffer(current,item)?current.stock:0):item.stock,orderable=orders&&available>0;
 const photo=catalogPhoto(item,{eager:true});
 const contactPath=release.features.contact?Object.keys(release.pages).sort().find(p=>pageWebsiteFeature(p,release.pages[p].html,'contact')):null;
 const cta=orderable?'<a class="xsus-product-detail-action" href="#xsus-product-order">'+w.request+'</a>':'<p data-xs-product-unavailable>'+ (orders?w.unavailable:w.readonly)+'</p>'+(contactPath?'<a class="xsus-product-detail-action" href="/sites/'+release.id+'/'+contactPath+'">'+w.contact+'</a>':'');
 const detail='<section class="xsus-product-detail" data-xs-product-detail="1"><a class="xsus-product-back" href="'+back+'">← '+w.back+'</a><div class="xsus-product-detail-grid"><figure class="xsus-product-detail-media">'+(photo||'<p>'+w.noPhoto+'</p>')+'</figure><div class="xsus-product-detail-info">'+(item.category?'<p class="xsus-catalog-badge">'+esc(w.category)+': '+esc(item.category)+'</p>':'')+'<h1>'+esc(item.name)+'</h1><p class="xsus-product-detail-price">'+esc(money(lang,item))+'</p><h2>'+w.description+'</h2><p>'+esc(item.description)+'</p><p>'+w.stock+': '+available+'</p>'+cta+'</div></div>'+(orderable?'<div class="xsus-product-order" id="xsus-product-order">'+orderForm({...release,catalog:[item]},lang,liveCatalog,{compact:true})+'</div>':'')+'</section>';
 let html=page.html.replace(/(<main\b[^>]*>)[\s\S]*?(<\/main>)/i,(_,open,end)=>open+detail+end);
 // Reviewed shell links to catalog anchors still need real destinations.
 const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
 html=html.replace(/href="#([a-zA-Z0-9_-]+)"/g,(m,fragment)=>ids.has(fragment)?m:'href="'+back+'#'+fragment+'"');
 const title=String(item.name).slice(0,120),description=String(item.description).slice(0,250);
 const canonical=publicOrigin+(canonicalClean?'/'+path:'/sites/'+release.id+'/'+path);
 html=html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i,()=>'<title>'+esc(title)+'</title>').replace(/<meta\b[^>]*name="description"[^>]*>/i,()=>'<meta name="description" content="'+esc(description)+'">');
 html=html.replace('</head>',()=>'<link rel="canonical" href="'+esc(canonical)+'"><meta property="og:type" content="product"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+esc(canonical)+'">'+(typeof release.indexable==='boolean'?'<meta name="robots" content="'+(release.indexable?'index,follow':'noindex,follow')+'">':'')+'<style>'+catalogCss+productDetailCss+(orderable?basketCss:'')+'</style></head>');
 if(orderable)html=html.replace('</body>',()=>'<script>'+orderScript+'</script></body>');
 return html;
}
