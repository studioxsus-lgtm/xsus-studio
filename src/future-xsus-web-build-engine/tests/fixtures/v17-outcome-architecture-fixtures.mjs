import {cases,prompt,transport} from './v17-open-narrative-fixtures.mjs';
export {cases,transport};
export const headers={en:'Outcome journey',sq:'Rrugëtim i rezultateve',fr:'Parcours de résultats'};
const business={en:'Create a professional website for an independent optical repair studio.',sq:'Krijo website profesional për një punishte restaurimi mobiljesh.',fr:'Créez un site professionnel pour un atelier de restauration de luminaires.'};
export const lead=(l,title='QA')=>headers[l]+' "'+title+'": ';
export function outcomeBrief(l,variant=0){
 const c=cases[l],{text,routes}=prompt(l,variant),base=text.replace(/^.*?\. /u,business[l]+' ');
 const route=variant?[routes[1],routes[0],routes[2]]:[routes[2],routes[0],routes[1]];
 const actions=variant?[c.booking,c.quote,c.catalog]:[c.catalog,c.quote,c.booking],start='"'+c.pages[0]+'"';
 const journey=lead(l,'QA path')+[start,...actions].join(' → ');
 return {text:base+'\n'+journey,routes,chain:['index.html',...route],journey};
}
