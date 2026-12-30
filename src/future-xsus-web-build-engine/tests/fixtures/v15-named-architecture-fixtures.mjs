import {cases as baseCases,prompt as basePrompt,transport} from './v15-deep-prompt-fixtures.mjs';
export {transport};
const names={
 en:{header:'Visitor journeys',one:'Compare materials',two:'Arrange consultation',extra:'Materials',extraCopy:'Compare material options with the owner.'},
 sq:{header:'Rrugëtimet e vizitorëve',one:'Krahaso materialet',two:'Rezervo konsultim',extra:'Materialet',extraCopy:'Krahaso materialet me pronarin.'},
 fr:{header:'Parcours des visiteurs',one:'Comparer les matériaux',two:'Organiser une consultation',extra:'Matériaux',extraCopy:'Comparez les matériaux avec le propriétaire.'}
};
export const cases=Object.fromEntries(Object.entries(baseCases).map(([l,c])=>[l,{...c,...names[l]}]));
export const journeyBlock=(c,variant='branch')=>['## '+c.header,'### '+c.one,'- '+(variant==='branch'?[c.home,c.extra,c.price,c.contact]:[c.home,c.price,c.extra,c.contact]).join(' → '),...(variant==='branch'?['- '+[c.home,c.price,c.contact].join(' → ')]:[]),'### '+c.two,'- '+[c.home,c.extra,c.booking].join(' → ')].join('\n');
export const brief=(language,variant='branch')=>{
 const c=cases[language],b=basePrompt(baseCases[language],{variant:'mixed'}).replace('## '+c.pages+': 4','## '+c.pages+': 5').replace('### '+c.price,'### '+c.extra+'\n- Text: '+c.extraCopy+'\n### '+c.price);
 return b+'\n'+journeyBlock(c,variant)
};
import {cases as handoffs} from './v14-natural-handoff-fixtures.mjs';
export const transferBrief=language=>{
 const c=handoffs[language],v={en:{pages:'Pages',home:'Home',price:'Prices',contact:'Contact',journeys:'Visitor journeys',logic:'Functional logic',title:'Calculate and contact'},sq:{pages:'Faqet',home:'Kreu',price:'Çmimet',contact:'Kontakt',journeys:'Rrugëtimet e vizitorëve',logic:'Logjika funksionale',title:'Llogarit dhe kontakto'},fr:{pages:'Pages du site',home:'Accueil',price:'Tarifs',contact:'Contact',journeys:'Parcours des visiteurs',logic:'Logique fonctionnelle',title:'Calculer et contacter'}}[language],base=c.base.split(/(?:Two pages|Dy faqe|Deux pages)/u)[0].trim();
 return {c,v,text:[base,'## '+v.pages+': 3','### '+v.home,'### '+v.price,'### '+v.contact,'## '+v.logic,...[...c.first,...c.second,c.link].map(x=>'- '+x),'## '+v.journeys,'### '+v.title,'- '+[v.home,v.price,v.contact].join(' → ')].join('\n')};
};
