import {cases as backend,transport} from './v17-dashboard-fixtures.mjs';
import {cases as apis} from './v17-generated-api-fixtures.mjs';
import {cases as calculator} from './v15-generative-code-fixtures.mjs';
import {cases as rich} from './v18-rich-block-fixtures.mjs';
export {transport};
const labels={en:'Private management',sq:'Menaxhimi privat',fr:'Gestion privée'};
function managementBlock(decl){
 const [head,body]=decl.split(/:\s+/u),api=/API\s+|API "/u.test(head)&&!/dashboard|panel|tableau de bord/iu.test(head);
 // Keep the existing declaration vocabulary and reorder the named API fields.
 const rows=body.split(' | ').map(x=>api?x.replace(/^(collection|fields|status|sort|limit|koleksioni|fushat|statusi|rendit|kufiri|champs|statut|tri|limite)\s+/u,'$1: '):x);
 return ['### '+head.replace(/\s+"/u,': "'),...(api?[rows[3],rows[1],rows[4],rows[0],rows[2]]:rows).map(x=>'- '+x)].join('\n');
}
export const cases=Object.keys(labels).map(language=>{
 const b=backend[language],c=calculator[language],r=rich[language],a=apis[language],management=['## '+labels[language],managementBlock(b.decl),managementBlock(a.decl),managementBlock(a.pendingDecl)].join('\n');
 const prompt=[b.base,'## '+b.pages+': 3','### '+b.home,'### '+b.page,'### '+c.price,'## '+b.logic,...b.clauses.map(x=>'- '+x),...c.clauses.map(x=>'- '+x),management,'## '+r.components,'- '+r.tableBlock.replace(new RegExp(r.page+'$','u'),b.home),'- '+r.faqBlock.replace(new RegExp(r.page+'$','u'),c.price),'## '+c.journeys,'### '+c.journey,'- '+[b.home,c.price,b.page].join(' → ')].join('\n');
 return {language,b,c,r,a,prompt,management,legacy:prompt.replace(management,[b.decl,a.decl,a.pendingDecl].join('\n')),pages:['index.html',c.path,b.path]};
});
