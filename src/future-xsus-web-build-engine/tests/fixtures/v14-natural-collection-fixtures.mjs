export {transport} from './v13-business-logic-fixtures.mjs';
export const cases={
 en:{
 base:'Create a website for a printing workshop. Two pages: Home, Requests. No online payments.',
 title:'Create a private data collection called Print requests.',
 fields:['Record Method as a required choice between "Pickup" and "Delivery".','Record Address as optional text.','Record Copies as a required whole number from one to one hundred.','Record Rate as a required decimal number from one to fifty.','Record Budget as a required decimal number from one to 5000.'],
 rules:['Limit the collection to thirty records.','Calculate Base by multiplying Copies by Rate.','If Copies is at least ten, set Discount to 10 percent of Base, otherwise set it to zero.','Calculate Total by subtracting Discount from Base.','Require Address is provided and Total is at most Budget when Method equals "Delivery".','Require Copies is at most twenty when Method equals "Pickup".'],
 page:'Manage the collection on the Requests page.',path:'requests.html',collection:'Print requests',
 keys:['method','address','copies','rate','budget'],outputs:['base','discount','total'],valid:[{values:['Delivery','QA street',10,12,108],computed:[120,12,108]},{values:['Pickup',null,10,12,1],computed:[120,12,108]},{values:['Delivery','QA street',9,12,108],computed:[108,0,108]}],
 invalid:[['Delivery',null,10,12,108],['Delivery','QA street',10,12,107],['Pickup',null,21,12,1]]
 },
 sq:{
 base:'Krijo website për një punishte mobiljesh. Dy faqe: Kreu, Kërkesat. Pa pagesa online.',
 title:'Krijo një koleksion privat me emrin Porosite e drurit.',
 fields:['Regjistro Menyra si zgjedhje të detyrueshme midis "Terheqje" dhe "Dergese".','Regjistro Adresa si tekst opsional.','Regjistro Sasia si numër i plotë të detyrueshëm nga një deri në njëqind.','Regjistro Tarifa si numër dhjetor të detyrueshëm nga një deri në pesëdhjetë.','Regjistro Buxheti si numër dhjetor të detyrueshëm nga një deri në 5000.'],
 rules:['Kufizo koleksionin në tridhjetë regjistra.','Llogarit Baza duke shumëzuar Sasia me Tarifa.','Nëse Sasia është të paktën dhjetë, vendos Zbritja në 20 për qind të Baza, përndryshe vendose në zero.','Llogarit Totali duke zbritur Zbritja nga Baza.','Kërko Adresa është plotësuar dhe Totali nuk kalon Buxheti kur Menyra është "Dergese".','Kërko Sasia më së shumti njëzet kur Menyra është "Terheqje".'],
 page:'Menaxho koleksionin në faqen Kërkesat.',path:'kerkesat.html',collection:'Porosite e drurit',
 keys:['menyra','adresa','sasia','tarifa','buxheti'],outputs:['baza','zbritja','totali'],valid:[{values:['Dergese','QA Rruga',10,12,96],computed:[120,24,96]},{values:['Terheqje',null,10,12,1],computed:[120,24,96]},{values:['Dergese','QA Rruga',9,12,108],computed:[108,0,108]}],
 invalid:[['Dergese',null,10,12,96],['Dergese','QA Rruga',10,12,95],['Terheqje',null,21,12,1]]
 },
 fr:{
 base:'Créez un site professionnel pour un atelier de couture. Deux pages: Accueil, Demandes. Sans paiements en ligne.',
 title:'Créez une collection de données privée nommée Demandes couture.',
 fields:['Enregistrez Mode comme choix obligatoire entre "Retrait" et "Livraison".','Enregistrez Adresse comme texte facultatif.','Enregistrez Quantité comme nombre entier obligatoire de un à trente.','Enregistrez Tarif comme nombre décimal obligatoire de deux à cinquante.','Enregistrez Budget comme nombre décimal obligatoire de un à 2000.'],
 rules:['Limitez la collection à trente dossiers.','Calculez Base en multipliant Quantité par Tarif.','Si Quantité est au moins cinq, fixez Supplément à Base plus dix, sinon fixez-le à Base.','Calculez Total en additionnant Supplément et deux.','Exigez Adresse est renseignée et Total ne dépasse pas Budget lorsque Mode est "Livraison".','Exigez Quantité est au plus huit lorsque Mode est "Retrait".'],
 page:'Gérez la collection sur la page Demandes.',path:'demandes.html',collection:'Demandes couture',
 keys:['mode','adresse','quantite','tarif','budget'],outputs:['base','supplement','total'],valid:[{values:['Livraison','QA rue',5,10,62],computed:[50,60,62]},{values:['Retrait',null,5,10,1],computed:[50,60,62]},{values:['Livraison','QA rue',4,10,42],computed:[40,40,42]}],
 invalid:[['Livraison',null,5,10,62],['Livraison','QA rue',5,10,61],['Retrait',null,9,10,1]]
 }
};
export const prompt=c=>[c.base,c.title,...c.fields,...c.rules,c.page].join('\n');
export const payload=(c,v)=>Object.fromEntries(c.keys.map((k,i)=>[k,v[i]]));
