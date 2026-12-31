import {cases as old,transport,vectors} from './v163-numeric-fixtures.mjs';
export {transport,vectors};
export const cases={
 en:{...old.en,base:'Create a professional website for a precision cutting workshop. With exactly 2 pages: Home, Prices.',start:'Add a multi-variable calculator called Cutting plan.',names:['Quantity','Capacity','Limited','Rounded','Packed','Whole','Remainder','Spread']},
 sq:{...old.sq,base:'Krijo website profesional për një punishte për prerjen e drurit. Me saktësisht 2 faqe: Kreu, Çmimet.',start:'Shto një kalkulator me disa variabla me emrin Plani i prerjes.',names:['Sasia','Kapaciteti','Kufiri','Rrumbullakimi','Paketat','Plotë','Mbetja','Diferenca']},
 fr:{...old.fr,base:'Créez un site professionnel pour un atelier de découpe textile. Avec exactement 2 pages : Accueil, Tarifs.',start:'Ajoutez un calculateur à plusieurs variables nommé Plan de découpe.',names:['Quantité','Capacité','Limite','Arrondi','Paquets','Entier','Reste','Étendue']}
};
export function prompt(l,variant=0){
 const c=cases[l],[a,b,x,y,z,d,f,m]=c.names,step=variant?4:2.5;
 const formulas=[`clamp(${a}, 2, 20)`,`roundto(${a} / ${b}, 2)`,`stepceil(${a}, ${step})`,`stepfloor(${a}, ${step})`,`remainder(${a}, 3)`,`spread(${a}, ${b}, ${x})`];
 return [c.base,c.start,...c.inputs,...formulas.map((v,i)=>c.calc+c.names[i+2]+c.formula+v+'.'),c.end].join('\n');
}
export function expected(a,b,variant=0){const step=variant?4:2.5,x=Math.min(Math.max(a,2),20);return [x,Math.round(a/b*100)/100,Math.ceil(a/step)*step,Math.floor(a/step)*step,a-Math.floor(a/3)*3,Math.max(a,b,x)-Math.min(a,b,x)]}
