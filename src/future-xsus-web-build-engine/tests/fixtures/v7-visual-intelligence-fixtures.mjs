// Distinct restaurant briefs, not translated copies of one brand.
// The same generated public-request business rules are held fixed per locale.
const tails={
 en:'. Create a website with 3 pages: Home, Menu, Reservations. Reservation requests require owner confirmation. No online payments.\nData collection: Visit requests\nFields: Name = text; Quantity = integer 1-10\nAccess: public requests\nRules: maximum 30\nBusiness rules: Accept only if Quantity <= 5\nCollection page: Reservations',
 sq:'. Krijo website me 3 faqe: Kreu, Menuja, Rezervimet. Kërkesa për rezervime me konfirmim nga pronari. Pa pagesa online.\nKoleksion të dhënash: Kërkesa për vizita\nFushat: Emri = tekst; Sasia = numër i plotë 1-10\nAksesi: kërkesa publike\nRregullat: maksimum 30\nRregulla biznesi: Prano vetëm nëse Sasia <= 5\nFaqja e koleksionit: Rezervimet',
 fr:'. Créez un site professionnel avec 3 pages : Accueil, Menu, Réservations. Demandes de réservation avec confirmation du propriétaire. Sans paiement en ligne.\nCollection de données: Demandes de visite\nChamps: Nom = texte; Quantité = entier 1-10\nAccès: demandes publiques\nRègles: maximum 30\nRègles métier: Accepter seulement si Quantité <= 5\nPage de la collection: Réservations'
};
export const visualCases=[
 ['en','Maple Family','A restaurant catering to families with children','family-dining'],
 ['sq','Lisi i Vogël','Një restorant me vakte familjare për familje me fëmijë','family-dining'],
 ['fr','Les Petites Tables','Un restaurant destiné aux parents avec enfants','family-dining'],
 ['en','Ember Table','A restaurant with a tasting menu for special occasions','fine-dining'],
 ['sq','Arra e Artë','Një restorant me menu degustimi për raste të veçanta','fine-dining'],
 ['fr','Le Noyer','Un restaurant avec menu de dégustation pour les grandes occasions','fine-dining'],
 ['en','Lunch Dash','A restaurant with a quick lunch counter','quick-service'],
 ['sq','Dreka e Shpejtë','Një restorant me shërbim në banak për drekë','quick-service'],
 ['fr','Comptoir Midi','Un restaurant avec service au comptoir','quick-service'],
 ['en','Oak Corner','A neighborhood bistro for local regulars','neighborhood-bistro'],
 ['sq','Gurra','Një restorant i lagjes për banorët e lagjes','neighborhood-bistro'],
 ['fr','Chez Tilleul','Un bistrot de quartier pour les habitués du quartier','neighborhood-bistro']
].map(([language,name,brief,positioning])=>({language,name,brief,positioning,prompt:brief+tails[language]}));
export const visualTransport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome'}]},{path:'menu.html',title:'Menu',sections:[{kind:'hero',title:'Menu'},{kind:'features',title:'Menu items',items:[{title:'Pasta',body:'12 EUR'},{title:'Pizza',body:'10 EUR'}]}]},{path:'reservations.html',title:'Reservations',sections:[{kind:'hero',title:'Reservations'}]}]}})};
export const translatedBriefs=[
 'A restaurant catering to families with children',
 'Një restorant për familje me fëmijë',
 'Un restaurant destiné aux familles avec enfants'
];
