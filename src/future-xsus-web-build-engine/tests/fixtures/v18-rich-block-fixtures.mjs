import {cases as originals,transport} from './v18-rich-components-fixtures.mjs';
export {transport};
const labels={
 en:['Sortable comparison table','Accordion FAQ','Columns','Row','Question','Component page'],
 sq:['Tabelë krahasimi me renditje','FAQ me harmonikë','Kolonat','Rreshti','Pyetje','Faqja e komponentit'],
 fr:['Tableau comparatif triable','FAQ accordéon','Colonnes','Ligne','Question','Page du composant']
};
export const cases=Object.fromEntries(Object.entries(originals).map(([l,c])=>{
 const [tableHead,faqHead,col,row,question,page]=labels[l];
 const tableBlock=[tableHead+': '+c.table,col+': '+c.columns.join(' | '),...c.rows.map(r=>row+': '+r.join(' | ')),page+': '+c.page].join('\n');
 const faqBlock=[faqHead+': '+c.faq,...c.questions.map(q=>question+': '+q.join(' | ')),page+': '+c.page].join('\n');
 return [l,{...c,tableBlock,faqBlock,tableHead,faqHead,col,row,question,pageField:page}];
}));
export const brief=l=>{const c=cases[l];return [c.base,'## '+c.pages+': 2','### '+c.home,'### '+c.page,'## '+c.components,'- '+c.tableBlock,'- '+c.faqBlock,'- '+c.command].join('\n')};
