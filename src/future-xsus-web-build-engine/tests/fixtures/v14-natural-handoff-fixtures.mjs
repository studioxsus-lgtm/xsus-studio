export {transport} from './v14-natural-formula-fixtures.mjs';
export const cases={
 en:{
 base:'Create a website for a bicycle repair workshop. Two pages: Home, Prices. No online payments.',
 first:['Add a multi-variable calculator called Repair estimate.','Visitors enter Quantity as a whole number from one to one hundred.','Visitors enter Rate as a decimal number from one to fifty.','Visitors enter Fee as a decimal number from zero to fifty.','Calculate Base by multiplying Quantity by Rate.','If Quantity is at least ten and Base is at least one hundred, set Surcharge to Fee, otherwise set it to zero.','Calculate Total by adding Base to Surcharge.','Show the calculator on the Home page.'],
 second:['Add a multi-variable calculator called Final quote.','Visitors enter Amount as a decimal number from zero to 5050.','Visitors enter Units as a whole number from one to one hundred.','Visitors enter Extra as a decimal number from zero to one hundred.','Calculate Handling by multiplying Units by two.','Calculate Subtotal by adding Amount to Handling.','Calculate Final by adding Subtotal to Extra.','Show the calculator on the Prices page.'],
 link:'When visitors continue from Repair estimate to Final quote, carry Total into Amount and Quantity into Units.',
 path:'prices.html',sourceFields:['quantity','rate','fee'],destFields:['amount','units','extra'],map:[[0,2],[1,0]],
 vectors:[{source:[10,10,5],outputs:[100,5,105],copied:[105,10],manual:3,final:[20,125,128]},{source:[9,10,5],outputs:[90,0,90],copied:[90,9],manual:0,final:[18,108,108]},{source:[100,50,50],outputs:[5000,50,5050],copied:[5050,100],manual:100,final:[200,5250,5350]}],
 invalid:['quantity','1.5']
 },
 sq:{
 base:'Krijo website për një punishte mobiljesh. Dy faqe: Kreu, Çmimet. Pa pagesa online.',
 first:['Shto një kalkulator me disa variabla me emrin Oferta.','Klientët vendosin Sasia si numër i plotë nga një deri në njëqind.','Klientët vendosin Tarifa si numër dhjetor nga një deri në pesëdhjetë.','Klientët vendosin Transporti si numër dhjetor nga zero deri në pesëdhjetë.','Llogarit Baza duke shumëzuar Sasia me Tarifa.','Nëse Sasia është të paktën dhjetë ose Baza është të paktën njëqind, vendos Shtesa në Transporti, përndryshe vendose në zero.','Llogarit Totali duke shtuar Baza me Shtesa.','Shfaqe në faqen Kreu.'],
 second:['Shto një kalkulator me disa variabla me emrin Përmbledhja.','Klientët vendosin Vlera si numër dhjetor nga zero deri në 5050.','Klientët vendosin Njesite si numër i plotë nga një deri në njëqind.','Klientët vendosin Montimi si numër dhjetor nga zero deri në njëqind.','Llogarit Paketimi duke shumëzuar Njesite me tre.','Llogarit Neto duke shtuar Vlera me Paketimi.','Llogarit Perfundimi duke shtuar Neto me Montimi.','Shfaqe në faqen Çmimet.'],
 link:'Kur vizitorët vazhdojnë nga Oferta te Përmbledhja, kalo Totali në Vlera dhe Sasia në Njesite.',
 path:'cmimet.html',sourceFields:['sasia','tarifa','transporti'],destFields:['vlera','njesite','montimi'],
 vectors:[{source:[10,3,7],outputs:[30,7,37],copied:[37,10],manual:4,final:[30,67,71]},{source:[9,5,7],outputs:[45,0,45],copied:[45,9],manual:0,final:[27,72,72]},{source:[5,20,7],outputs:[100,7,107],copied:[107,5],manual:10,final:[15,122,132]}],
 invalid:['sasia','0']
 },
 fr:{
 base:'Créez un site professionnel pour un atelier de couture. Deux pages: Accueil, Tarifs. Sans paiements en ligne.',
 first:['Ajoutez un calculateur à plusieurs variables nommé Devis.','Les clients saisissent Tissu comme nombre entier de un à trente.','Les clients saisissent Prix comme nombre décimal de deux à cinquante.','Les clients saisissent Heures comme nombre entier de zéro à vingt.','Calculez Matériaux en multipliant Tissu par Prix.','Si Heures est plus de cinq, fixez Préparation à cinq, sinon fixez-la à deux.','Calculez Lots en additionnant Tissu et Préparation.','Affichez le calculateur sur la page Accueil.'],
 second:['Ajoutez un calculateur à plusieurs variables nommé Récapitulatif.','Les clients saisissent Montant comme nombre décimal de zéro à 1500.','Les clients saisissent Unités comme nombre entier de un à trente-cinq.','Les clients saisissent Tarif comme nombre décimal de zéro à cent.','Calculez Travail en multipliant Unités par Tarif.','Calculez Total en additionnant Montant et Travail.','Affichez le calculateur sur la page Tarifs.'],
 link:'Lorsque les visiteurs passent de Devis à Récapitulatif, transférez Matériaux vers Montant et Lots vers Unités.',
 path:'tarifs.html',sourceFields:['tissu','prix','heures'],destFields:['montant','unites','tarif'],
 vectors:[{source:[3,7,6],outputs:[21,5,8],copied:[21,8],manual:10,final:[80,101]},{source:[3,7,5],outputs:[21,2,5],copied:[21,5],manual:10,final:[50,71]},{source:[30,50,20],outputs:[1500,5,35],copied:[1500,35],manual:100,final:[3500,5000]}],
 invalid:['tissu','1.5']
 }
};
export const prompt=c=>[c.base,...c.first,...c.second,c.link].join('\n');
