import {cases as old,brief as oldBrief,data,expectedRow,transport} from './v17-dashboard-fixtures.mjs';
export {data,expectedRow,transport};
export const oracle=(quantity,rate,fee,factor)=>{
 const subtotal=quantity<=10?quantity*3:quantity<=30?30+(quantity-10)*2:70+(quantity-30);
 const interval=quantity<=10?0:quantity<=30?quantity-10:20;
 const mapped=rate-1;
 return [subtotal,Number((Math.round((subtotal*factor+fee+interval+mapped)*100)/100).toPrecision(12))];
};
const labels={
 en:{subtotal:'Subtotal',q:'Quantity',rate:'Rate',fee:'Fee',factor:'Factor',intro:'Calculate',formula:'using the formula',api:(name,collection,fields,status,sort,direction,limit)=>`Create a private API named "${name}" from collection "${collection}" returning fields ${fields} for ${status} records, sorted by "${sort}" ${direction}, with ${limit} ${limit===1?'record':'records'} per page.`,approved:'approved',pending:'pending',asc:'ascending',desc:'descending',and:'and',code:'Code',total:'Total'},
 sq:{subtotal:'Nëntotali',q:'Sasia',rate:'Tarifa',fee:'Transporti',factor:'Norma',intro:'Llogarit',formula:'me formulën',api:(name,collection,fields,status,sort,direction,limit)=>`Krijo një API private me emrin "${name}" nga koleksioni "${collection}" që kthen fushat ${fields} për regjistrat ${status}, renditur sipas "${sort}" ${direction}, me ${limit} ${limit===1?'regjistër':'regjistra'} për faqe.`,approved:'e miratuar',pending:'në pritje',asc:'rritës',desc:'zbritës',and:'dhe',code:'Kodi',total:'Totali'},
 fr:{subtotal:'Sous total',q:'Quantité',rate:'Tarif',fee:'Frais',factor:'Coefficient',intro:'Calculez',formula:'avec la formule',api:(name,collection,fields,status,sort,direction,limit)=>`Créez une API privée nommée "${name}" depuis la collection "${collection}" retournant les champs ${fields} pour les dossiers ${status}, triés par "${sort}" ${direction}, avec ${limit} ${limit===1?'dossier':'dossiers'} par page.`,approved:'approuvés',pending:'en attente',asc:'croissant',desc:'décroissant',and:'et',code:'Code',total:'Total'}
};
export const cases=Object.fromEntries(Object.entries(old).map(([l,c])=>{
 const w=labels[l],first=`${w.intro} ${w.subtotal} ${w.formula} progressive(${w.q}, 10, 3, 30, 2, 1).`,
 second=`${w.intro} ${w.total} ${w.formula} roundto(${w.subtotal} * ${w.factor} + ${w.fee} + band(${w.q}, 10, 30) + rescale(${w.rate}, 1, 50, 0, 49), 2).`;
 const api=w.api(c.api,c.title,`"${w.code}" ${w.and} "${w.total}"`,w.approved,w.total,w.desc,2),pending=w.api(c.pendingApi,c.title,`"${w.code}"`,w.pending,w.code,w.asc,1);
 const rows=c.rows.map((r,i)=>{const input=[...r.input];input.splice(2,3,...[[31,11,5],[10,4,2],[5,1,0]][i]);const [subtotal,total]=oracle(...input.slice(2,5),c.factor);input[5]=total;return {input,total,subtotal}});
 return [l,{...c,w,first,second,apiProse:api,pendingProse:pending,subtotalKey:w.subtotal.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/ /g,'_'),rows}];
}));
export const brief=l=>{const c=cases[l];return oldBrief(l).replace(c.clauses[10],c.first+'\n- '+c.second).replace(old[l].pendingDecl,c.pendingProse).replace(/^(?:Private API|API private|API privée) .+$/mu,c.apiProse)};
