import {cases as old,data as input,transport} from './v15-backend-generation-fixtures.mjs';
export {transport};
const names={en:['Calculate Billable using the formula min(Quantity, 12).','Calculate Total using the formula round(max(1, abs(Billable * Rate - Fee)) * Factor + ceil(Fee / 3) - floor(Fee / 3)).','billable'],sq:['Llogarit Faturueshme me formulën min(Sasia, 12).','Llogarit Totali me formulën round(max(1, abs(Faturueshme * Tarifa - Transporti)) * Norma + ceil(Transporti / 3) - floor(Transporti / 3)).','faturueshme'],fr:['Calculez Facturable avec la formule min(Quantité, 12).','Calculez Total avec la formule round(max(1, abs(Facturable * Tarif - Frais)) * Coefficient + ceil(Frais / 3) - floor(Frais / 3)).','facturable']};
export const oracle=(q,r,f,factor)=>{const billable=Math.min(q,12);return [billable,Math.round(Math.max(1,Math.abs(billable*r-f))*factor+Math.ceil(f/3)-Math.floor(f/3))]};
export const cases=Object.fromEntries(Object.entries(old).map(([l,c])=>{
 const [first,second,derived]=names[l],clauses=[...c.clauses];clauses.splice(10,1,first,second);
 const rows=c.rows.map((row,i)=>{const values=[...row.input];if(i===0)values[2]=15;if(i===2){values[2]=1;values[3]=3;values[4]=10}const [billable,total]=oracle(...values.slice(2,5),c.factor);values[5]=total;return {input:values,billable,total}});
 return [l,{...c,clauses,rows,derived}]
}));
export const brief=l=>{const c=cases[l];return [c.base,'## '+c.pages+': 2','### '+c.home,'### '+c.page,'## '+c.logic,...c.clauses.map(x=>'- '+x)].join('\n')};
export const data=(c,i)=>input(c,i);
