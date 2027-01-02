import {exampleImages as originalImages} from './catalog-example-images.mjs?v=192';
import foodImages from './model-images-food.mjs?v=192';
import travelImages from './model-images-travel.mjs?v=192';
import hotelImages from './model-images-hotel.mjs?v=192';
import fashionImages from './model-images-fashion.mjs?v=192';
import techImages from './model-images-tech.mjs?v=192';
import bakeryImages from './model-images-bakery.mjs?v=192';
const exampleImages=Object.freeze({...originalImages,food:foodImages,travel:travelImages,hotel:hotelImages,fashion:fashionImages,tech:techImages,bakery:bakeryImages});
import {parseInertSource} from './preview-isolation.mjs?v=184';
// Educational model cards only. No inventory quantity, ID, or order action.
// All prices are fictional suggestions, never fetched or asserted as market prices.
const rows={
 travel:[
  [39000,['Coastal escape','Pushime në bregdet','Escapade en bord de mer'],['Illustrative 4-day seaside itinerary','Itinerar ilustrues 4-ditor pranë detit','Itinéraire illustratif de 4 jours en bord de mer']],
  [49000,['Alpine retreat','Pushime në Alpe','Séjour alpin'],['Illustrative 5-day mountain itinerary','Itinerar ilustrues 5-ditor në male','Itinéraire illustratif de 5 jours en montagne']],
  [29000,['City discovery','Zbulim qyteti','Découverte urbaine'],['Illustrative 3-day city break','Itinerar ilustrues 3-ditor në qytet','Circuit urbain illustratif de 3 jours']],
  [79000,['Tropical escape','Pushime tropikale','Escapade tropicale'],['Illustrative 7-day holiday','Pushime ilustruese 7-ditore','Vacances illustratives de 7 jours']],
  [26000,['Countryside weekend','Fundjavë në fshat','Week-end à la campagne'],['Illustrative 2-day countryside itinerary','Itinerar ilustrues 2-ditor në fshat','Itinéraire illustratif de 2 jours à la campagne']],
  [32000,['Nature adventure','Aventurë në natyrë','Aventure nature'],['Illustrative 3-day hiking itinerary','Itinerar ilustrues 3-ditor me ecje','Séjour de randonnée illustratif de 3 jours']]
 ],
 hotel:[
  [6900,['Single room','Dhomë teke','Chambre simple'],['Illustrative room for one guest','Model dhome për një person','Exemple de chambre pour une personne']],
  [9900,['Double room','Dhomë dyshe','Chambre double'],['Illustrative room with a double bed','Model dhome me krevat dopio','Exemple de chambre avec un lit double']],
  [10500,['Twin room','Dhomë me dy krevate','Chambre twin'],['Illustrative room with separate beds','Model dhome me krevate të ndarë','Exemple de chambre avec lits séparés']],
  [16900,['Suite','Suitë','Suite'],['Illustrative room with sitting area','Model dhome me zonë ndenjjeje','Exemple de chambre avec coin salon']],
  [13900,['Family room','Dhomë familjare','Chambre familiale'],['Illustrative family room','Model dhome familjare','Exemple de chambre familiale']],
  [18900,['Sea-view room','Dhomë me pamje nga deti','Chambre vue mer'],['Illustrative room with balcony','Model dhome me ballkon','Exemple de chambre avec balcon']]
 ],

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
  [2490,['Cotton T-shirt','Bluzë pambuku','T-shirt en coton'],["Light everyday cotton style", "Model i lehtë pambuku për përditshmëri", "Modèle léger en coton pour le quotidien"],["Clothing", "Veshje", "Vêtements"]], [3990,['Classic trousers','Pantallona klasike','Pantalon classique'],["Tailored straight-leg style", "Model pantallonash me prerje të drejtë", "Modèle de pantalon droit ajusté"],["Clothing", "Veshje", "Vêtements"]], [5990,['Light jacket','Xhaketë e lehtë','Veste légère'],["Casual lightweight jacket style", "Model xhakete të lehtë sportive", "Modèle de veste légère décontractée"],["Clothing", "Veshje", "Vêtements"]], [2990,['Everyday shirt','Këmishë e përditshme','Chemise quotidienne'],["Button-front shirt style", "Model këmishe me kopsa për përditshmëri", "Modèle de chemise boutonnée"],["Clothing", "Veshje", "Vêtements"]], [1990,['Fabric bag','Çantë tekstili','Sac en tissu'],["Reusable tote bag style", "Model çante tekstili të ripërdorshme", "Modèle de sac cabas réutilisable"],["Accessories", "Aksesorë", "Accessoires"]], [1590,['Scarf','Shall','Écharpe'],["Patterned scarf style", "Model shalli me motive", "Modèle d’écharpe à motifs"],["Accessories", "Aksesorë", "Accessoires"]]
 ],
 tech:[
  [2490,['Charging cable','Kabllo karikimi','Câble de charge'],["Illustrative charging accessory", "Aksesor ilustrues karikimi", "Accessoire de recharge illustratif"],["Accessories", "Aksesorë", "Accessoires"]], [4990,['Wireless headphones','Kufje pa kabllo','Casque sans fil'],["Illustrative over-ear headphones", "Model kufjesh mbi vesh", "Modèle illustratif de casque circum-aural"],["Audio", "Audio", "Audio"]], [2990,['Wireless mouse','Maus pa kabllo','Souris sans fil'],["Illustrative compact desktop mouse", "Model mausi kompakt", "Modèle illustratif de souris compacte"],["Computing", "Informatikë", "Informatique"]], [3990,['Keyboard','Tastierë','Clavier'],["Illustrative compact keyboard", "Model tastiere kompakte", "Modèle illustratif de clavier compact"],["Computing", "Informatikë", "Informatique"]], [1990,['Phone stand','Mbajtëse telefoni','Support de téléphone'],["Illustrative adjustable stand", "Model mbajtëseje telefoni", "Modèle illustratif de support de téléphone"],["Accessories", "Aksesorë", "Accessoires"]], [3490,['Portable charger','Karikues portativ','Chargeur portable'],["Illustrative portable battery", "Model baterie portative", "Modèle illustratif de batterie externe"],["Accessories", "Aksesorë", "Accessoires"]]
 ],
 bakery:[
  [320,['Artisan loaf','Bukë artizanale','Pain artisanal'],["Rustic crusty bread model", "Model buke me kore krokante", "Modèle de pain rustique croustillant"],["Bread", "Bukë", "Pain"]], [150,['Croissant','Kroasant','Croissant'],["Golden layered pastry model", "Model kroasanti me shtresa", "Modèle de viennoiserie feuilletée"],["Pastries", "Brumëra", "Viennoiseries"]], [250,['Chocolate pastry','Ëmbëlsirë me çokollatë','Pâtisserie au chocolat'],["Chocolate-filled pastry model", "Model brumi me çokollatë", "Modèle de viennoiserie au chocolat"],["Pastries", "Brumëra", "Viennoiseries"]], [190,['Bread roll','Simite','Petit pain'],["Small round bread model", "Model simiteje të rrumbullakët", "Modèle de petit pain rond"],["Bread", "Bukë", "Pain"]], [350,['Fruit tart','Tartë me fruta','Tarte aux fruits'],["Illustrative tart with seasonal fruit", "Model tarte me fruta sezonale", "Modèle de tarte aux fruits de saison"],["Desserts", "Ëmbëlsira", "Desserts"]], [290,['Cinnamon bun','Role me kanellë','Brioche à la cannelle'],["Illustrative cinnamon swirl", "Model roleje me kanellë", "Modèle de brioche à la cannelle"],["Pastries", "Brumëra", "Viennoiseries"]]
 ],
 food:[
  [1200,['Vegetable pizza','Picë me perime','Pizza aux légumes'],["Illustrative pizza with vegetables", "Model pice me perime", "Modèle de pizza aux légumes"],["Main dishes", "Pjata kryesore", "Plats principaux"]], [1350,['Pasta dish','Pjatë makarona','Plat de pâtes'],["Illustrative pasta with tomato", "Model makaronash me domate", "Modèle de pâtes à la tomate"],["Main dishes", "Pjata kryesore", "Plats principaux"]], [850,['Seasonal salad','Sallatë sezonale','Salade de saison'],["Illustrative colorful salad", "Model sallate me ngjyra", "Modèle de salade colorée"],["Starters", "Antipasta", "Entrées"]], [1100,['Grilled sandwich','Sanduiç i pjekur','Sandwich grillé'],["Illustrative toasted sandwich", "Model sanduiçi të thekur", "Modèle de sandwich grillé"],["Main dishes", "Pjata kryesore", "Plats principaux"]], [550,['Dessert','Ëmbëlsirë','Dessert'],["Illustrative plated chocolate dessert", "Model ëmbëlsire me çokollatë", "Modèle de dessert au chocolat"],["Desserts", "Ëmbëlsira", "Desserts"]], [300,['Soft drink','Pije freskuese','Boisson sans alcool'],["Illustrative lemonade", "Model limonate", "Modèle de limonade"],["Drinks", "Pije", "Boissons"]]
 ]
};
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const patterns={
 travel:/\b(?:travel agency|travel operator|travel packages|agjenci udhetimesh|agjencia e udhetimeve|agjencia.*udhetim|agence de voyages|forfaits touristiques|paketat turistike|udhetimi yt i radhes|your next journey starts here|votre prochain voyage commence ici|compare travel packages|krahaso paketat turistike|comparez les forfaits touristiques)\b/,
 hotel:/\b(?:hotel\w*|guesthouse|guest house|bujtine\w*|maison d hotes)\b/,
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
const hasPrice=main=>main.querySelector('table,[data-xs-price],[data-xs-no-models]')||/(?:[€$£]\s*\d|\d[\d.,]*\s*(?:€|\$|£|EUR\b|USD\b|GBP\b))/i.test(main.textContent);
const languageOf=lang=>Object.hasOwn(modelCopy,lang)?lang:'en';
export function modelProfile(document,files,path){
 const home=files?.['index.html']??'',page=files?.[path]??'';
 if(!home||typeof home!=='string')return 'generic';
 const text=src=>{if(typeof src!=='string'||src.length>250000)return '';const f=parseInertSource(document,src);const m=f.querySelector('main')??f;const walker=m.ownerDocument.createTreeWalker(m,4),tokens=[];while(walker.nextNode())tokens.push(walker.currentNode.nodeValue);return fold(tokens.join(' '))+' '+[...m.querySelectorAll('img[alt]')].map(e=>fold(e.getAttribute('alt'))).join(' ')};
 const homeEvidence=text(home), evidence=homeEvidence+' '+text(page);
 const matched=Object.entries(patterns).filter(([k,re])=>re.test(k==='hotel'?homeEvidence:evidence)).map(([k])=>k);
 // A museum's ticket page isn't a product shop. Use no assumptions when
 // several distinct industries or no reliable category signals are present.
 if(/(?:^|\/)(?:tickets?|biletat?|billets?)\.html$/i.test(path))return null;
 return matched.length===1?matched[0]:'generic';
}
export function sectorModelProfile(document,files,path){
 if(typeof path!=='string'||!path.endsWith('.html'))return null;
 const basename=fold(path.split('/').at(-1)?.replace(/\.html$/i,'')).replace(/[_-]/g,' ');
 const supported={travel:/^(?:destinations?|destinacionet?|offers?|ofertat?|packages?|paketat?|offres?|forfaits?)$/,hotel:/^(?:rooms?|dhomat?|chambres?|accommodation|akomodimi|hebergement|suites?)$/,food:/^(?:menu|menuja|menus|carte)$/};
 if(!Object.values(supported).some(re=>re.test(basename)))return null;
 const profile=modelProfile(document,files,path);if(!supported[profile]?.test(basename))return null;
 const src=files?.[path];if(typeof src!=='string'||src.length>250000)return null;
 if(profile==='food'&&/<body\b[^>]*\bdata-xs-disabled-features="([^"]*)"[^>]*>/i.exec(src)?.[1].split(/\s+/).includes('catalog'))return null;
 const f=parseInertSource(document,src),main=f.querySelector('main')??f;
 // No suggestions over an explicitly priced menu/package/room, a table,
 // or an owner's explicit instruction disabling example models.
 if(hasPrice(main))return null;
 return profile;
}
export function catalogModels(document,files,path,language,{sectorOnly=false}={}){
 const profile=sectorOnly?sectorModelProfile(document,files,path):modelProfile(document,files,path);if(profile===null)return [];
 if(!sectorOnly&&typeof files?.[path]==='string'&&files[path].length<=250000){const doc=parseInertSource(document,files[path]);if(hasPrice(doc.querySelector('main')??doc))return [];}
 const lang=languageOf(language),i={en:0,sq:1,fr:2}[lang],c=modelCopy[lang];
 if(!sectorOnly&&['travel','hotel'].includes(profile))return [];
 if(profile==='generic')return Array.from({length:6},(_,n)=>({name:c.generic+' '+(n+1),description:c.description,category:c.category,priceMinor:[990,1490,1990,2490,2990,3990][n],currency:'EUR'}));
 return rows[profile].map(([price,names,details,categories],n)=>({name:names[i],description:details?.[i]??c.description,category:categories?.[i]??c.category,priceMinor:price,currency:'EUR',...(profile==='travel'?{unit:['per person','për person','par personne'][i]}:profile==='hotel'?{unit:['per night','për natë','par nuit'][i]}:{}),...(exampleImages[profile]?{photo:{data:exampleImages[profile][n],alt:c.image+' – '+names[i],width:320,height:320}}:{})}));
}
export const sectorModelCopy={
 en:{travel:'Illustrative travel packages',hotel:'Illustrative room types',food:'Illustrative menu',notice:'Private examples only. Fictional prices and AI illustrations. No actual offer, room availability, or reservation. Not exported or published.'},
 sq:{travel:'Modele paketash turistike',hotel:'Modele dhomash',food:'Modele të menusë',notice:'Vetëm modele private. Çmime provizore dhe ilustrime AI. Jo oferta, dhoma të disponueshme apo rezervime reale. Nuk eksportohen apo publikohen.'},
 fr:{travel:'Exemples de forfaits touristiques',hotel:'Exemples de chambres',food:'Exemples de menus',notice:'Exemples privés uniquement. Tarifs fictifs et illustrations IA. Aucune offre, disponibilité ni réservation réelle. Non exportés ni publiés.'}
};
export function modelCommands(models,language){
 const lang=languageOf(language);
 return models.map(m=>{const price=(m.priceMinor/100).toFixed(2);
  return lang==='sq'?'Shto produktin "'+m.name+'", përshkrim "'+m.description+'", çmim '+price+' EUR, stok 0 copë, kategori "'+m.category+'".':lang==='fr'?'Ajoute le produit "'+m.name+'", description "'+m.description+'", prix '+price+' EUR, stock 0 unités, catégorie "'+m.category+'".':'Add product "'+m.name+'", description "'+m.description+'", price '+price+' EUR, stock 0 units, category "'+m.category+'".';
 }).join('\n');
}
