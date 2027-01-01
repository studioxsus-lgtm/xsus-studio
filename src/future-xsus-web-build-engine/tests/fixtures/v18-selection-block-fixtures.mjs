import {cases as previous,transport} from './v15-component-generation-fixtures.mjs';
export {transport};
const labels={
 en:{heads:['Option selector','Step-by-step selector','Package configurator'],fields:['Choice option','Wizard step','Base price','Choice limits','Priced option','Component page'],choice:'Compare services',wizard:'Plan your visit',choices:[['Basic','Only the core service.'],['Plus','Includes consultation.']],steps:[['Group','Family','School'],['Time','Morning','Afternoon']]},
 sq:{heads:['Zgjedhës paketash','Udhëzues me hapa','Konfigurues paketash'],fields:['Opsioni i zgjedhësit','Hapi i udhëzuesit','Çmimi bazë','Kufijtë e zgjedhjes','Opsioni me çmim','Faqja e komponentit'],choice:'Krahaso paketat',wizard:'Planifiko vizitën',choices:[['Bazë','Vetëm shërbimi kryesor.'],['Plus','Përfshin këshillimin.']],steps:[['Grupi','Familje','Shkollë'],['Koha','Mëngjes','Pasdite']]},
 fr:{heads:['Sélecteur de forfaits','Assistant par étapes','Configurateur de forfait'],fields:['Option du sélecteur','Étape de l’assistant','Prix de base','Limites de choix','Option chiffrée','Page du composant'],choice:'Comparer les forfaits',wizard:'Préparer la visite',choices:[['Base','Service principal uniquement.'],['Plus','Consultation incluse.']],steps:[['Groupe','Famille','École'],['Heure','Matin','Après-midi']]}
};
export const cases=Object.fromEntries(Object.entries(previous).map(([l,c])=>{
 const v=labels[l], [choiceHead,wizardHead,configHead]=v.heads,[choiceField,step,base,limits,price,pageField]=v.fields;
 const scope=pageField+': '+c.page;
 const choiceBlock=[choiceHead+': '+v.choice,...v.choices.map(r=>choiceField+': '+r.join(' | ')),scope].join('\n');
 const wizardBlock=[wizardHead+': '+v.wizard,...v.steps.map(r=>step+': '+r.join(' | ')),scope].join('\n');
 const configBlock=[configHead+': '+c.title,base+': '+(c.baseMinor/100).toFixed(2)+' '+c.currency,limits+': '+c.min+' | '+c.max,...c.options.map((x,i)=>price+': '+x+' | '+(c.prices[i]/100).toFixed(2).replace(l==='en'?/x/g:/\./g,',')),scope].join('\n');
 return [l,{...c,...v,scope,choiceBlock,wizardBlock,configBlock,choiceField,step,baseField:base,limits,price,pageField}];
}));
export const baseBrief=l=>{const c=cases[l];return [c.base,'## '+c.pages+': 2','### '+c.home,'### '+c.page].join('\n')};
export const brief=l=>{const c=cases[l];return [baseBrief(l),'## '+c.components,'- '+c.choiceBlock,'- '+c.wizardBlock,'- '+c.configBlock].join('\n')};
export const additions=l=>{const c=cases[l];return [c.choiceBlock,c.wizardBlock,c.configBlock].join('\n')};
