import {exampleImages} from './catalog-example-images.mjs?v=191';
import {parseInertSource} from './preview-isolation.mjs?v=184';
// Educational model cards only. No inventory quantity, ID, or order action.
// All prices are fictional suggestions, never fetched or asserted as market prices.
const rows={
 home:[
  [2490,['Ceramic vase','Vazo qeramike','Vase en céramique'],['Ribbed beige decorative vase','Vazo dekorative bezhë me reliev','Vase décoratif beige à relief'],['Decor','Dekorime','Décoration']],
  [3490,['Cotton throw','Batanije dekorative','Plaid en coton'],['Folded sage-green throw','Batanije e palosur jeshile','Plaid vert sauge plié'],['Textiles','Tekstile','Textiles']],
  [1290,['Decorative candle','Qiri dekorativ','Bougie décorative'],['Candle in a neutral glass jar','Qiri në gotë qelqi neutrale','Bougie dans un pot en verre neutre'],['Decor','Dekorime','Décoration']],
  [2990,['Woven basket','Shportë e endur','Panier tressé'],['Natural woven storage basket','Shportë për organizim me thurje natyrale','Panier de rangement tressé'],['Storage','Organizim','Rangement']],
  [5990,['Table lamp','Llambë tavoline','Lampe de table'],['Ceramic-style lamp with shade','Llambë me bazë në stil qeramike dhe abazhur','Lampe à base style céramique et abat-jour'],['Lighting','Ndriçim','Éclairage']],
  [1890,['Decorative cushion','Jastëk dekorativ','Coussin décoratif'],['Beige textured cushion','Jastëk bezhë me teksturë','Coussin beige texturé'],['Textiles','Tekstile','Textiles']]
 ],
 bike:[
  [35000,['City bicycle','Biçikletë urbane','Vélo urbain'],['Step-through city bicycle model','Model biçiklete urbane me kornizë të ulët','Modèle de vélo de ville à cadre ouvert'],['Bicycles','Biçikleta','Vélos']],
  [59000,['Mountain bicycle','Biçikletë malore','Vélo tout-terrain'],['Mountain bicycle model','Model biçiklete malore','Modèle de vélo tout-terrain'],['Bicycles','Biçikleta','Vélos']],
  [4500,['Urban helmet','Helmetë urbane','Casque urbain'],['Illustrative cycling helmet model','Model ilustrues helmete çiklizmi','Modèle illustratif de casque de vélo'],['Accessories','Aksesorë','Accessoires']],
  [3500,['U-lock','Dry biçiklete','Antivol en U'],['Illustrative bicycle U-lock model','Model ilustrues dryni biçiklete','Modèle illustratif d’antivol en U'],['Accessories','Aksesorë','Accessoires']],
  [2500,['Front light','Dritë e përparme','Éclairage avant'],['Illustrative bicycle light model','Model ilustrues drite biçiklete','Modèle illustratif d’éclairage vélo'],['Accessories','Aksesorë','Accessoires']],
  [1200,['Water bottle','Shishe uji','Bidon'],['Reusable bottle model','Model shisheje të ripërdorshme','Modèle de bidon réutilisable'],['Accessories','Aksesorë','Accessoires']]
 ],
 fashion:[
  [2490,['Cotton T-shirt','Bluzë pambuku','T-shirt en coton']], [3990,['Classic trousers','Pantallona klasike','Pantalon classique']], [5990,['Light jacket','Xhaketë e lehtë','Veste légère']], [2990,['Everyday shirt','Këmishë e përditshme','Chemise quotidienne']], [1990,['Fabric bag','Çantë tekstili','Sac en tissu']], [1590,['Scarf','Shall','Écharpe']]
 ],
 tech:[
  [2490,['Charging cable','Kabllo karikimi','Câble de charge']], [4990,['Wireless headphones','Kufje pa kabllo','Casque sans fil']], [2990,['Wireless mouse','Maus pa kabllo','Souris sans fil']], [3990,['Keyboard','Tastierë','Clavier']], [1990,['Phone stand','Mbajtëse telefoni','Support de téléphone']], [3490,['Portable charger','Karikues portativ','Chargeur portable']]
 ],
 bakery:[
  [320,['Artisan loaf','Bukë artizanale','Pain artisanal']], [150,['Croissant','Kroasant','Croissant']], [250,['Chocolate pastry','Ëmbëlsirë me çokollatë','Pâtisserie au chocolat']], [190,['Bread roll','Simite','Petit pain']], [350,['Fruit tart','Tartë me fruta','Tarte aux fruits']], [290,['Cinnamon bun','Role me kanellë','Brioche à la cannelle']]
 ],
 food:[
  [1200,['Vegetable pizza','Picë me perime','Pizza aux légumes']], [1350,['Pasta dish','Pjatë makarona','Plat de pâtes']], [850,['Seasonal salad','Sallatë sezonale','Salade de saison']], [1100,['Grilled sandwich','Sanduiç i pjekur','Sandwich grillé']], [550,['Dessert','Ëmbëlsirë','Dessert']], [300,['Soft drink','Pije freskuese','Boisson sans alcool']]
 ]
};
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const patterns={
 bike:/\b(?:bicycle shop|bicycle|bike shop|biciklet\w*|magasin de velos|velo\w*)\b/,
 home:/\b(?:home decor|home accessories|home goods|ceramics|qeramik\w*|aksesore shtepie|dekorime shtepie|aksesore shtepise|ceramiques|accessoires de maison|decoration interieure)\b/,
 fashion:/\b(?:fashion boutique|clothing shop|veshje\w*|butik mode|boutique de mode|vetements)\b/,
 tech:/\b(?:electronics shop|electronic\w*|elektronik\w*|informatique|electronique)\b/,
 bakery:/\b(?:bakery|boulangerie\w*|furre\w* buke|buke dhe kroasan|pain et croissants)\b/,
 food:/\b(?:restaurant\w*|restorant\w*|pizzeri\w*|piceri\w*|pizza|pice)\b/
};
export const modelCopy={
 en:{heading:'Suggested product models',notice:'Private examples only. Illustrative images and provisional prices, not real products or stock. Never included in downloads or publication.',price:'Provisional price',image:'AI illustration',example:'Model',description:'Example description, to be replaced with actual details.',prepare:'Prepare models in AI',replace:'Replace the current AI draft with the product model commands?',generic:'Product model',category:'Example category'},
 sq:{heading:'Modele produktesh të sugjeruara',notice:'Vetëm modele private. Foto ilustruese dhe çmime provizore, jo produkte apo stok real. Nuk përfshihen në eksport ose publikim.',price:'Çmim provizor',image:'Ilustrim AI',example:'Model',description:'Përshkrim model, zëvendësoje me detajet reale.',prepare:'Përgatit modelet me AI',replace:'Ta zëvendësojmë tekstin e AI me komandat e modeleve?',generic:'Produkt model',category:'Kategori model'},
 fr:{heading:'Modèles de produits suggérés',notice:'Exemples privés uniquement. Images illustratives et prix provisoires, sans produit ni stock réel. Jamais inclus dans l’export ni la publication.',price:'Prix provisoire',image:'Illustration IA',example:'Modèle',description:'Description exemple, à remplacer par les détails réels.',prepare:'Préparer les modèles avec IA',replace:'Remplacer le brouillon IA par les commandes des modèles ?',generic:'Produit modèle',category:'Catégorie exemple'}
};
const languageOf=lang=>Object.hasOwn(modelCopy,lang)?lang:'en';
export function modelProfile(document,files,path){
 const home=files?.['index.html']??'',page=files?.[path]??'';
 if(!home||typeof home!=='string')return 'generic';
 const text=src=>{if(typeof src!=='string'||src.length>250000)return '';const f=parseInertSource(document,src);const m=f.querySelector('main')??f;return fold(m.textContent)+' '+[...m.querySelectorAll('img[alt]')].map(e=>fold(e.getAttribute('alt'))).join(' ')};
 const evidence=text(home)+' '+text(page);
 const matched=Object.entries(patterns).filter(([,re])=>re.test(evidence)).map(([k])=>k);
 // A museum's ticket page isn't a product shop. Use no assumptions when
 // several distinct industries or no reliable category signals are present.
 if(/(?:^|\/)(?:tickets?|biletat?|billets?)\.html$/i.test(path))return null;
 return matched.length===1?matched[0]:'generic';
}
export function catalogModels(document,files,path,language){
 const profile=modelProfile(document,files,path);if(profile===null)return [];
 const lang=languageOf(language),i={en:0,sq:1,fr:2}[lang],c=modelCopy[lang];
 if(profile==='generic')return Array.from({length:6},(_,n)=>({name:c.generic+' '+(n+1),description:c.description,category:c.category,priceMinor:[990,1490,1990,2490,2990,3990][n],currency:'EUR'}));
 return rows[profile].map(([price,names,details,categories],n)=>({name:names[i],description:details?.[i]??c.description,category:categories?.[i]??c.category,priceMinor:price,currency:'EUR',...(exampleImages[profile]?{photo:{data:exampleImages[profile][n],alt:c.image+' – '+names[i],width:320,height:320}}:{})}));
}
export function modelCommands(models,language){
 const lang=languageOf(language);
 return models.map(m=>{const price=(m.priceMinor/100).toFixed(2);
  return lang==='sq'?'Shto produktin "'+m.name+'", përshkrim "'+m.description+'", çmim '+price+' EUR, stok 0 copë, kategori "'+m.category+'".':lang==='fr'?'Ajoute le produit "'+m.name+'", description "'+m.description+'", prix '+price+' EUR, stock 0 unités, catégorie "'+m.category+'".':'Add product "'+m.name+'", description "'+m.description+'", price '+price+' EUR, stock 0 units, category "'+m.category+'".';
 }).join('\n');
}
