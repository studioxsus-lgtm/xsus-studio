import {cases as prior,transport} from './v13-creative-canvas-fixtures.mjs';
export {transport};
export const cases={
 en:{...prior.en,mode:'Application design: adaptive',off:'Application design: off',fields:'Fields:',results:'Results:',tool:'Interactive tool:',toolPage:'Tool page:',name:'Workshop offer',second:'Material budget',third:'Hours',fourth:'Fee',int:'integer',dec:'decimal'},
 sq:{...prior.sq,mode:'Dizajni i aplikacionit: adaptiv',off:'Dizajni i aplikacionit: jo',fields:'Fushat:',results:'Rezultatet:',tool:'Mjet interaktiv:',toolPage:'Faqja e mjetit:',name:'Oferta e punishtes',second:'Buxheti materialeve',third:'Oret',fourth:'Tarifa',int:'numër i plotë',dec:'dhjetor'},
 fr:{...prior.fr,mode:'Design de l’application : adaptatif',off:'Design de l’application : désactivé',fields:'Champs:',results:'Résultats:',tool:'Outil interactif:',toolPage:'Page de l’outil:',name:'Devis atelier',second:'Budget matériaux',third:'Heures',fourth:'Frais',int:'entier',dec:'décimal'}
};
export function prompt(l,{mode='on',complex=true,withProgram=true}={}){
 const c=cases[l],lines=[c.base,mode==='on'?c.mode:mode==='off'?c.off:'',c.pages,'1. '+c.home,'- '+c.headingLabel+': '+c.heading,'2. '+c.contact];
 if(withProgram)lines.push(c.program,...(complex?[c.tool+' '+c.second,c.fields+' '+c.third+' ['+c.int+' 1..100]; '+c.fourth+' ['+c.dec+' 0..50]; Bonus ['+c.dec+' 0..50]',c.results+' Subtotal = '+c.third+' * '+c.fourth+'; Added = Bonus; Final = Subtotal + Added',c.toolPage+' '+c.contact]:[]));
 return lines.filter(Boolean).join('\n')
}
