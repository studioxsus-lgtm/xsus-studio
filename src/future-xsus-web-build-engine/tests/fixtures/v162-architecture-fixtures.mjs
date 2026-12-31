import {story,transport} from './v16-story-fixtures.mjs';
export {transport};
export const cases={
 en:{base:'Create a professional website for a botanical conservation laboratory. With exactly 4 pages: Home, Estimates, Visits, Specimens.',pages:['Home','Estimates','Visits','Specimens'],scope:' on page ',scopeCases:['estimates.html','visits.html','specimens.html'],catalog:'As a visitor, I want to browse the products.',no:'No online payments.',unknown:'Unknown'},
 sq:{base:'Krijo website profesional për laborator konservimi botanik. Me saktësisht 4 faqe: Kreu, Vlerësimet, Vizitat, Mostrat.',pages:['Kreu','Vlerësimet','Vizitat','Mostrat'],scope:' në faqen ',scopeCases:['vleresimet.html','vizitat.html','mostrat.html'],catalog:'Si vizitor, dua të shoh produktet.',no:'Pa pagesa online.',unknown:'Mungon'},
 fr:{base:'Créez un site professionnel pour un laboratoire de conservation botanique. Avec exactement 4 pages : Accueil, Estimations, Visites, Spécimens.',pages:['Accueil','Estimations','Visites','Spécimens'],scope:' sur la page ',scopeCases:['estimations.html','visites.html','specimens.html'],catalog:'En tant que visiteur, je veux consulter les produits.',no:'Sans paiement en ligne.',unknown:'Inconnu'}
};
export function prompt(l,variant=0){const c=cases[l],s=story[l],titles=variant?[c.pages[3],c.pages[1],c.pages[2]]:c.pages.slice(1);
 const scoped=(line,title)=>line.slice(0,-1)+c.scope+'"'+title+'".';
 return {text:[c.base,scoped(s.quote,titles[0]),scoped(s.booking,titles[1]),scoped(c.catalog,titles[2]),s.inbox,s.review,s.deny,c.no].join('\n'),routes:variant?[c.scopeCases[2],c.scopeCases[0],c.scopeCases[1]]:c.scopeCases};
}
