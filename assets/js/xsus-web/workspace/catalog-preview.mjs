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
export function appendCatalogPreview(parsed,path,source,state,files){
 if(!state)return false;
 const catalog=isCatalogPage(path,source)&&state.catalogEnabled!==false;
 const sector=state.status==='ready'&&state.items.length===0?sectorModelProfile(parsed,files??{},path):null;
 if(!catalog&&!sector)return false;
 const target=parsed.querySelector('section[data-xs-feature="catalog"]')??parsed.querySelector('main');
 if(!target)return false;
 const lang=Object.hasOwn(copy,parsed.documentElement.lang)?parsed.documentElement.lang:'en',w=copy[lang];
 const make=(tag,text,className)=>{const e=parsed.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e};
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
  for(const p of state.items){
   const card=make('article',undefined,'xsus-catalog-card');
   if(p.photo&&validCoverImage(p.photo.data)){const image=make('img');image.src=p.photo.data;image.alt=p.photo.alt;image.width=p.photo.width;image.height=p.photo.height;image.loading='lazy';card.append(image)}
   if(p.category)card.append(make('span',p.category,'xsus-catalog-badge'));
   card.append(make('h3',p.name),make('p',p.description),make('strong',new Intl.NumberFormat(lang,{style:'currency',currency:p.currency}).format(p.priceMinor/100)),make('p',w[1]+': '+p.stock));
   grid.append(card);
  }
  root.append(grid);
 }
 target.append(root);const style=make('style',css);parsed.head.append(style);return true;
}
