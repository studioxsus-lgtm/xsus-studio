import {cases,transport} from './v17-open-narrative-fixtures.mjs';
export {cases,transport};
export const words={
 en:{author:'I want visitors to ',second:'while the owner needs to ',negative:'I do not want customers to ',last:', and ',intro:'For the journey ',begin:', start on page ',then:', then ',either:'either ',or:' or ',end:'browse the products and prices',altIntro:'I want the visitor journey ',altBegin:' to start on page ',func:'use function ',goto:'visit page '},
 sq:{author:'Dua që vizitorët të ',second:'ndërsa pronari të ',negative:'Nuk dua që klientët të ',last:', dhe të ',intro:'Për rrugëtimin ',begin:', nis nga faqja ',then:', pastaj ',either:'ose ',or:' ose ',end:'të shohin produktet dhe çmimet',altIntro:'Dua që rrugëtimi i vizitorit ',altBegin:' të nisë nga faqja ',func:'përdor funksionin ',goto:'vizito faqen '},
 fr:{author:'Je souhaite que les visiteurs puissent ',second:'tandis que le propriétaire puisse ',negative:'Je ne veux pas que les clients puissent ',last:', et ',intro:'Pour le parcours ',begin:', commencez sur la page ',then:', puis ',either:'soit ',or:' soit ',end:'consulter les produits et les prix',altIntro:'Je souhaite que le parcours visiteur ',altBegin:' commence sur la page ',func:'utiliser la fonction ',goto:'visitez la page '}
};
export function narrative(l,variant=0){
 const c=cases[l],v=words[l],titles=variant?[c.pages[3],c.pages[1],c.pages[2]]:c.pages.slice(1),scope=(action,i)=>action+c.scope+'"'+titles[i]+'"';
 const author=v.author+scope(c.quote,0)+', '+scope(c.booking,1)+v.last+scope(c.catalog,2)+', '+v.second+[c.inbox,c.review,c.stock].join(c.join)+'.';
 const text=[c.base,author,v.negative+c.order+'.',c.payment].join(' ');
 return {text,routes:variant?[c.paths[2],c.paths[0],c.paths[1]]:c.paths};
}
export function naturalBrief(l,variant=0,branch=true){
 const c=cases[l],v=words[l],{text,routes}=narrative(l,variant),prefix=(variant?v.altIntro:v.intro)+'"QA route"'+(variant?v.altBegin:v.begin)+'"'+c.pages[0]+'"',
   journey=prefix+v.then+(branch?v.either+c.quote+v.or+c.booking:c.quote+v.then+c.booking)+v.then+v.end+'.';
 const chains=branch?[['index.html',routes[0],routes[2]],['index.html',routes[1],routes[2]]]:[['index.html',routes[0],routes[1],routes[2]]];
 return {text:text+(variant?' ':'\n')+journey,routes,chains,journey,prefix};
}
