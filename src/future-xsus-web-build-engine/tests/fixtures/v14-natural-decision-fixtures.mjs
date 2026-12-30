export {transport} from './v14-natural-formula-fixtures.mjs';
export const cases={
 en:{
 base:'Create a website for a bicycle repair workshop. Two pages: Home, Prices. No online payments.',
 intro:'Add a multi-variable calculator called Repair estimate.',
 inputs:['Visitors enter Quantity as a whole number from one to one hundred.','Visitors enter Rate as a decimal number from one to fifty.','Visitors enter Fee as a decimal number from zero to fifty.','Visitors enter Days as a whole number from one to thirty.'],
 results:['Calculate Total by adding Discounted to Surcharge.','Calculate Base by multiplying Quantity by Rate.','If Quantity is at least ten and Base is at least one hundred, set Discount to 10 percent of Base, otherwise set it to zero.','If Days is more than seven or Base is less than twenty, set Surcharge to Fee, otherwise set it to zero.','Calculate Discounted by subtracting Discount from Base.'],
 page:'Show the calculator on the Prices page.',path:'prices.html',
 vectors:[[10,10,5,7],[9,10,5,8],[10,9,5,7],[2,5,5,7],[10,10,5,8],[20,5,5,7]],
 expected:[[90,100,10,0,90],[95,90,0,5,90],[90,90,0,0,90],[15,10,0,5,10],[95,100,10,5,90],[90,100,10,0,90]],invalid:['quantity','1.5']
 },
 sq:{
 base:'Krijo website për një punishte mobiljesh. Dy faqe: Kreu, Çmimet. Pa pagesa online.',
 intro:'Shto një kalkulator me disa variabla me emrin Oferta e mobiljeve.',
 inputs:['Klientët vendosin Sasia si numër i plotë nga një deri në njëqind.','Klientët vendosin Tarifa si numër dhjetor nga një deri në pesëdhjetë.','Klientët vendosin Transporti si numër dhjetor nga zero deri në pesëdhjetë.','Klientët vendosin Ditet si numër i plotë nga një deri në tridhjetë.'],
 results:['Llogarit Totali duke shtuar Neto me Shtesa.','Llogarit Baza duke shumëzuar Sasia me Tarifa.','Nëse Sasia është të paktën dhjetë ose Baza është të paktën njëqind, vendos Zbritja në 20 për qind të Baza, përndryshe vendose në zero.','Nëse Ditet është më shumë se pesë dhe Baza është më pak se pesëdhjetë, vendos Shtesa në Transporti, përndryshe vendose në zero.','Llogarit Neto duke zbritur Zbritja nga Baza.'],
 page:'Shfaqe në faqen Çmimet.',path:'cmimet.html',
 vectors:[[10,3,7,5],[5,20,7,6],[9,5,7,6],[9,5,7,5],[4,10,7,6],[4,12.5,7,6]],
 expected:[[24,30,6,0,24],[80,100,20,0,80],[52,45,0,7,45],[45,45,0,0,45],[47,40,0,7,40],[50,50,0,0,50]],invalid:['sasia','0']
 },
 fr:{
 base:'Créez un site professionnel pour un atelier de couture. Deux pages: Accueil, Tarifs. Sans paiements en ligne.',
 intro:'Ajoutez un calculateur à plusieurs variables nommé Devis couture.',
 inputs:['Les clients saisissent Tissu comme nombre décimal de un à trente.','Les clients saisissent Prix comme nombre décimal de deux à cinquante.','Les clients saisissent Heures comme nombre décimal de zéro à vingt.','Les clients saisissent Tarif comme nombre décimal de cinq à cent.'],
 results:['Calculez Total en additionnant Matériaux et Travail.','Calculez Matériaux en multipliant Tissu par Prix.','Calculez Base en multipliant Heures par Tarif.','Si Heures est plus de cinq et Matériaux est au moins vingt et un, fixez Travail à Base plus dix, sinon fixez-le à Base.'],
 page:'Affichez le calculateur sur la page Tarifs.',path:'tarifs.html',
 vectors:[[3,7,6,10],[3,7,5,10],[2,10,6,10],[3,7,0,10],[4,10,5.5,20],[30,50,20,100]],
 expected:[[91,21,60,70],[71,21,50,50],[80,20,60,60],[21,21,0,0],[160,40,110,120],[3510,1500,2000,2010]],invalid:['prix','1']
 }
};
export const prompt=c=>[c.base,c.intro,...c.inputs,...c.results,c.page].join('\n');
