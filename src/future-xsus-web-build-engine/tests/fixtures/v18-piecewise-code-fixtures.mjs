import {cases as old,transport} from './v163-numeric-fixtures.mjs';
export {transport};
export const cases={
 en:{...old.en,base:'Create a professional website for a materials workshop. With exactly 2 pages: Home, Prices.',start:'Add a multi-variable calculator called Material budget.',names:['Quantity','Capacity','Intermediate','Subtotal','Allocation','Final','Balance','Percent']},
 sq:{...old.sq,base:'Krijo website profesional për një punishte materialesh. Me saktësisht 2 faqe: Kreu, Çmimet.',start:'Shto një kalkulator me disa variabla me emrin Buxheti i materialit.',names:['Sasia','Kapaciteti','Intervali','Nentotali','Ndarja','Totali','Bilanci','Perqindja']},
 fr:{...old.fr,base:'Créez un site professionnel pour un atelier de matériaux. Avec exactement 2 pages : Accueil, Tarifs.',start:'Ajoutez un calculateur à plusieurs variables nommé Budget matière.',names:['Quantité','Capacité','Intervalle','Sous total','Allocation','Final','Solde','Pourcentage']}
};
export const vectors=[[1,2],[5,4],[9.5,12],[10,5],[10.5,9],[29.5,20],[30,12],[30.5,3],[100,20]];
export function prompt(l,variant=0){
 const c=cases[l],[a,b,x,y,z,d,f,m]=c.names,r=variant?4:3;
 const formulas=[`band(${a}, 10, 30)`,`progressive(${a}, 10, ${r}, 30, 2, 1)`,`rescale(${b}, 2, 20, 0, 100)`,`roundto(${y} + ${x} * 0.5, 2)`,`roundto(${d} - ${z}, 2)`,`roundto(rescale(${a}, 10, 30, 100, 0), 2)`];
 return [c.base,c.start,...c.inputs,...formulas.map((v,i)=>c.calc+c.names[i+2]+c.formula+v+'.'),c.end].join('\n');
}
export function expected(a,b,variant=0){
 const x=Math.min(Math.max(a-10,0),20), y=(a<=10?a*(variant?4:3):a<=30?10*(variant?4:3)+(a-10)*2:10*(variant?4:3)+40+a-30),z=(b-2)/18*100,d=Math.round((y+x*0.5)*100)/100;
 return [x,y,z,d,Math.round((d-z)*100)/100,Math.round(((a<=10?100:a>=30?0:(30-a)/20*100))*100)/100].map(n=>Number(n.toPrecision(12)));
}
