import {cases as originals,transport} from './v13-generative-code-fixtures.mjs';
export {transport};
export const cases={
 en:{...originals.en,command:'Please, in tool "Workshop estimate", change rate of tier 2 to four and change threshold of tier 1 to 12, without changing anything else.',follow:'Change rate of tier 3 to two',collection:'Data collection: Requests\nFields: Name = text; Email = email\nAccess: private\nRules: maximum 20',record:{name:'QA workshop',email:'qa@example.invalid'}},
 sq:{...originals.sq,command:'Të lutem, në mjetin "Oferta e punishtes", ndrysho tarifën e nivelit 2 në katër dhe ndrysho pragun e nivelit 1 në 12, pa prekur asgjë tjetër.',follow:'Ndrysho tarifën e nivelit 3 në dy',collection:'Koleksion të dhënash: Kërkesa\nFushat: Emri = tekst; Email = email\nAksesi: privat\nRregullat: maksimum 20',record:{emri:'QA punishte',email:'qa@example.invalid'}},
 fr:{...originals.fr,command:'S’il vous plaît, dans le programme "Estimation atelier", modifiez le tarif de la tranche 2 à quatre et modifiez le seuil de la tranche 1 à 12, sans modifier le reste.',follow:'Modifiez le tarif de la tranche 3 à deux',collection:'Collection de données: Demandes\nChamps: Nom = texte; Email = email\nAccès: privé\nRègles: maximum 20',record:{nom:'QA atelier',email:'qa@example.invalid'}}
};
export const sample=(mode,n,bands)=>mode==='flat'?n*bands.find(b=>b.threshold===null||n<=b.threshold).rate:bands.reduce((total,b,i)=>total+Math.max(0,Math.min(n,b.threshold??n)-(i?bands[i-1].threshold:0))*b.rate,0);
