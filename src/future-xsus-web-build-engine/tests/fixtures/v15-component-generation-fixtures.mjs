export {transport} from './v15-deep-prompt-fixtures.mjs';
export const cases={
 en:{base:'Create a professional website for a photo printing workshop.',pages:'Pages',home:'Home',page:'Prices',path:'prices.html',components:'Interactive components',journeys:'Visitor journeys',journey:'Estimate and return',title:'Print quote',min:0,max:3,baseMinor:1500,currency:'EUR',prices:[225,410,765],options:['Gloss paper','Binding','Delivery'],faq:'Details',
 command:'Add a package configurator "Print quote" on page "Prices" with base 15 EUR, select 0 to 3 options: "Gloss paper" = 2.25; "Binding" = 4.10; "Delivery" = 7.65.',
 second:'Add an FAQ "Details" on page "Home" with the question "Is this an estimate?" and the answer "Yes. No payment is submitted."'},
 sq:{base:'Krijo website profesional për servis biçikletash.',pages:'Faqet',home:'Kreu',page:'Çmimet',path:'cmimet.html',components:'Komponentët interaktivë',journeys:'Rrugëtimet e vizitorëve',journey:'Përllogarit ofertën',title:'Oferta e servisit',min:1,max:2,baseMinor:2500,currency:'EUR',prices:[1250,500,0],options:['Kontrolli','Pastrimi','Këshillimi'],faq:'Detaje',
 command:'Shto një konfigurues paketash "Oferta e servisit" në faqen "Çmimet" me bazë 25 EUR, zgjidh 1 deri 2 opsione: "Kontrolli" = 12,50; "Pastrimi" = 5; "Këshillimi" = 0.',
 second:'Shto një komponent FAQ "Detaje" në faqen "Kreu" me pyetjen "A është ofertë?" dhe përgjigjen "Është një përllogaritje pa pagesë."'},
 fr:{base:'Créez un site professionnel pour un atelier de couture.',pages:'Pages du site',home:'Accueil',page:'Tarifs',path:'tarifs.html',components:'Composants interactifs',journeys:'Parcours des visiteurs',journey:'Estimer le prix',title:'Devis sur mesure',min:2,max:2,baseMinor:3000,currency:'EUR',prices:[550,1225,800],options:['Finition','Broderie','Livraison'],faq:'Détails',
 command:'Ajoutez un configurateur de forfait "Devis sur mesure" sur la page "Tarifs" avec une base de 30 EUR, choisissez 2 à 2 options : "Finition" = 5,50; "Broderie" = 12,25; "Livraison" = 8.',
 second:'Ajoutez un composant FAQ "Détails" sur la page "Accueil" avec la question "Est-ce une estimation ?" et la réponse "Oui. Aucun paiement."'}
};
export const brief=l=>{const c=cases[l];return [c.base,'## '+c.pages+': 2','### '+c.home,'### '+c.page,'## '+c.components,'- '+c.command,'- '+c.second,'## '+c.journeys,'### '+c.journey,'- '+[c.home,c.page].join(' → ')].join('\n')};
