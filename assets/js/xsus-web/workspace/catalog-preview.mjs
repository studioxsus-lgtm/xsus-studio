import {catalogModels,modelCopy,sectorModelProfile,sectorModelCopy} from './catalog-models.mjs?v=192';
import {checkMediaResponse} from './media-source.mjs?v=102';
import {validCoverImage} from './embedded-image.mjs?v=11';
// The private preview is a read-only projection of the current saved catalogue.
// Never carry customer records, IDs, internal inventory or owner APIs into it.
const aliases=new Set('tickets ticket bileta biletat billets billet menu menuja menus carte products product catalog catalogue katalog katalogu produkte produktet produits'.split(' '));
const normal=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const integer=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
export function isCatalogPage(path,source){
 if(typeof source!=='string'||!path.endsWith('.html')||/<body\b[^>]*\bdata-xs-disabled-features="([^"]*)"[^>]*>/i.exec(source)?.[1].split(/\s+/).includes('catalog'))return false;
 if(/<section\b[^>]*data-xs-feature="catalog"[^>]*>/.test(source))return true;
 return path!=='index.html'&&!/<body\b[^>]*\bdata-xs-flex(?:[\s>])/.test(source)&&aliases.has(normal(path.split('/').at(-1).replace(/\.html$/i,'')));
}
export function catalogProjection(data,revision){
 if(data?.publicAccess!==false||data.sourceRevision!==revision||!integer(data.revision,Number.MAX_SAFE_INTEGER)||data.features?.catalog!==true||!Array.isArray(data.catalog)||data.catalog.length>100)throw Error('Invalid catalogue response');
 return data.catalog.map(p=>{
  const str=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v);
  if(!p||!str(p.name,120)||!p.name.trim()||!str(p.description,1000)||!str(p.category??'',80)||!['EUR','USD','GBP'].includes(p.currency)||!integer(p.priceMinor,100000000)||!integer(p.stock,1000000)||p.photoId!=null&&!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(p.photoId))throw Error('Invalid catalogue item');
  return {name:p.name,description:p.description,category:p.category??'',currency:p.currency,priceMinor:p.priceMinor,stock:p.stock,photoId:p.photoId??null};
 });
}
export function isSectorModelPage(document,files,path){
 return Boolean(sectorModelProfile(document,files,path));
}
export function isBusinessPreviewPage(document,files,path){
 return isCatalogPage(path,files?.[path])||isSectorModelPage(document,files,path);
}
export async function readCatalogPreview(app,id,revision,{allowSector=false}={}){
 const data=await app.operations.get(id);
 if(allowSector&&data?.features?.catalog===false){
  if(data.publicAccess!==false||data.sourceRevision!==revision||!integer(data.revision,Number.MAX_SAFE_INTEGER)||!Array.isArray(data.catalog)||data.catalog.length!==0)throw Error('Invalid sector preview response');
  return {status:'ready',items:[],photoError:false,catalogEnabled:false};
 }
 const records=catalogProjection(data,revision);
 let photos=[],photoError=false;
 if(records.some(p=>p.photoId)){
  try{photos=checkMediaResponse(await app.media.get(id),id).items}catch{photoError=true}
 }
 const items=records.map(({photoId,...item})=>{const p=photos.find(x=>x.id===photoId);if(photoId&&!p)photoError=true;return {...item,photo:p?{data:p.data,alt:p.alt,width:p.width,height:p.height}:null}});
 return {status:'ready',items,photoError,catalogEnabled:true};
}
const copy={
 en:['Products','Available stock','No products saved yet.','Loading saved catalogue…','Catalogue unavailable. Refresh preview.','Some saved photos could not be loaded.','Private preview · saved data; no orders or payments'],
 sq:['Produktet','Stoku i disponueshëm','Nuk ka produkte të ruajtura ende.','Po ngarkohet katalogu i ruajtur…','Katalogu nuk është i disponueshëm. Rifresko parapamjen.','Disa foto të ruajtura nuk u ngarkuan.','Parapamje private · të dhëna të ruajtura; pa porosi ose pagesa'],
 fr:['Produits','Stock disponible','Aucun produit enregistré.','Chargement du catalogue enregistré…','Catalogue indisponible. Actualisez l’aperçu.','Certaines photos enregistrées sont indisponibles.','Aperçu privé · données enregistrées; sans commandes ni paiements']
};
const css='.xsus-catalog .xsus-catalog-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:1rem;margin:1rem 0}.xsus-catalog-card{display:flex;flex-direction:column;gap:.45rem;min-width:0;padding:1rem;border:1px solid currentColor;border-radius:12px;overflow-wrap:anywhere}.xsus-catalog-card h3,.xsus-catalog-card p{margin:0}.xsus-catalog-card img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:contain;background:rgba(127,127,127,.08);border-radius:8px}.xsus-catalog-badge{align-self:flex-start;border-radius:999px;border:1px solid currentColor;padding:.1rem .5rem;font-size:.8em}';
const productCopy={
 en:{view:'View product',back:'Back to catalogue',description:'Product description',category:'Category',noPhoto:'No product photo available',private:'Private preview. Order requests can only be sent on the published website if enabled by the owner.'},
 sq:{view:'Shiko produktin',back:'Kthehu te katalogu',description:'Përshkrimi i produktit',category:'Kategoria',noPhoto:'Nuk ka foto të produktit',private:'Parapamje private. Kërkesat për porosi mund të dërgohen vetëm në website-in e publikuar nëse pronari i aktivizon.'},
 fr:{view:'Voir le produit',back:'Retour au catalogue',description:'Description du produit',category:'Catégorie',noPhoto:'Aucune photo du produit',private:'Aperçu privé. Les demandes de commande peuvent être envoyées uniquement sur le site publié si le propriétaire les active.'}
};
const detailCss='.xsus-product-detail{max-width:1100px;margin:auto;padding:clamp(1rem,3vw,2.4rem);overflow-wrap:anywhere}.xsus-product-back,.xsus-product-detail-link{display:inline-flex;align-items:center;min-height:44px;font-weight:600;align-self:start;overflow-wrap:anywhere}.xsus-product-back{margin-bottom:1rem}.xsus-product-detail-grid{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);align-items:start;gap:clamp(1rem,4vw,3rem)}.xsus-product-detail-media{margin:0;min-width:0;background:rgba(127,127,127,.09);border-radius:16px;overflow:hidden}.xsus-product-detail-media img{width:100%;height:auto;max-height:560px;object-fit:contain;display:block}.xsus-product-detail-media p{padding:2rem;text-align:center}.xsus-product-detail-info h1{font-size:clamp(1.7rem,4vw,3.2rem);line-height:1.13;margin:.3rem 0 1rem;overflow-wrap:anywhere}.xsus-product-detail-price{font-size:clamp(1.4rem,3vw,2rem);font-weight:700}.xsus-product-detail-info p{margin:.65rem 0}.xsus-product-detail-grid>*{min-width:0}@media(max-width:700px){.xsus-product-detail-grid{grid-template-columns:minmax(0,1fr)}.xsus-product-detail-media img{max-height:420px}}';
export function appendCatalogPreview(parsed,path,source,state,files,{selectedProduct=null,registerProduct}={}){
 if(!state)return false;
 const catalog=isCatalogPage(path,source)&&state.catalogEnabled!==false;
 const sector=state.status==='ready'&&state.items.length===0?sectorModelProfile(parsed,files??{},path):null;
 if(!catalog&&!sector)return false;
 const target=parsed.querySelector('section[data-xs-feature="catalog"]')??parsed.querySelector('main');
 if(!target)return false;
 const lang=Object.hasOwn(copy,parsed.documentElement.lang)?parsed.documentElement.lang:'en',w=copy[lang];
 const make=(tag,text,className)=>{const e=parsed.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e};
 const productWords=productCopy[lang];
 const nav=(index,label,className,aria)=>{if(typeof registerProduct!=='function')return null;const id=registerProduct(index);if(!Number.isSafeInteger(id)||id<0)return null;const link=make('a',label,className);link.setAttribute('data-xs-preview-nav',String(id));link.setAttribute('role','link');link.tabIndex=0;if(aria)link.setAttribute('aria-label',aria);return link};
 const main=parsed.querySelector('main');
 if(catalog&&state.status==='ready'&&Number.isSafeInteger(selectedProduct)&&selectedProduct>=0&&selectedProduct<state.items.length&&main){
  const item=state.items[selectedProduct],detail=make('section',undefined,'xsus-product-detail'),grid=make('div',undefined,'xsus-product-detail-grid'),media=make('figure',undefined,'xsus-product-detail-media'),info=make('div',undefined,'xsus-product-detail-info');
  detail.setAttribute('data-xs-preview-product-detail','1');const back=nav(null,'← '+productWords.back,'xsus-product-back');if(back)detail.append(back);
  if(item.photo&&validCoverImage(item.photo.data)){const image=make('img');image.src=item.photo.data;image.alt=item.photo.alt;image.width=item.photo.width;image.height=item.photo.height;image.loading='eager';media.append(image)}else media.append(make('p',productWords.noPhoto));
  if(item.category)info.append(make('p',productWords.category+': '+item.category,'xsus-catalog-badge'));
  info.append(make('h1',item.name),make('strong',new Intl.NumberFormat(lang,{style:'currency',currency:item.currency}).format(item.priceMinor/100),'xsus-product-detail-price'),make('h2',productWords.description),make('p',item.description),make('p',w[1]+': '+item.stock),make('p',productWords.private));grid.append(media,info);detail.append(grid);main.replaceChildren(detail);const style=make('style',detailCss);parsed.head.append(style);return true;
 }
 const root=make('section',undefined,'xsus-catalog');root.setAttribute('data-xs-preview-catalog','1');
 if(catalog)root.append(make('h2',w[0]),make('small',w[6]));
 if(state.status!=='ready'){root.append(make('p',state.status==='loading'?w[3]:w[4]));target.append(root);return true}
 if(state.photoError)root.append(make('p',w[5]));
 if(!state.items.length){
  if(catalog)root.append(make('p',w[2]));
  const sectorOnly=Boolean(sector&&(!catalog||sector==='travel'||sector==='hotel'));
  const models=catalogModels(parsed,files??{},path,lang,{sectorOnly}),m=modelCopy[lang];if(models.length){
   const section=make('section',undefined,'xsus-catalog-models');section.setAttribute('data-xs-preview-models','1');section.append(make('h2',sectorOnly?sectorModelCopy[lang][sector]:m.heading),make('p',sectorOnly?sectorModelCopy[lang].notice:m.notice));
   const grid=make('div',undefined,'xsus-catalog-grid');
   for(const p of models){const card=make('article',undefined,'xsus-catalog-card');card.setAttribute('data-xs-preview-model','1');
    if(p.photo&&validCoverImage(p.photo.data)){const image=make('img');image.src=p.photo.data;image.alt=p.photo.alt;image.width=p.photo.width;image.height=p.photo.height;image.loading='lazy';card.append(image,make('small',m.image))}
    card.append(make('span',m.example,'xsus-catalog-badge'),make('h3',p.name),make('p',p.description),make('strong',m.price+': '+new Intl.NumberFormat(lang,{style:'currency',currency:p.currency}).format(p.priceMinor/100)+(p.unit?' / '+p.unit:'')));
    grid.append(card);
   }
   section.append(grid);root.append(section);
  }
 }
 else{
  const grid=make('div',undefined,'xsus-catalog-grid');
  for(const [index,p] of state.items.entries()){
   const card=make('article',undefined,'xsus-catalog-card');
   if(p.photo&&validCoverImage(p.photo.data)){const image=make('img');image.src=p.photo.data;image.alt=p.photo.alt;image.width=p.photo.width;image.height=p.photo.height;image.loading='lazy';card.append(image)}
   if(p.category)card.append(make('span',p.category,'xsus-catalog-badge'));
   card.append(make('h3',p.name),make('p',p.description),make('strong',new Intl.NumberFormat(lang,{style:'currency',currency:p.currency}).format(p.priceMinor/100)),make('p',w[1]+': '+p.stock));
   const details=nav(index,productWords.view,'xsus-product-detail-link',productWords.view+' · '+p.name);if(details)card.append(details);grid.append(card);
  }
  root.append(grid);
 }
 target.append(root);const style=make('style',css+detailCss);parsed.head.append(style);return true;
}
