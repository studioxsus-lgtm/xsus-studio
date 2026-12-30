import {cases as prior,fixture} from './v13-creative-canvas-fixtures.mjs';
import {cases as interactive,brief} from './v15-component-generation-fixtures.mjs';
export {transport} from './v13-creative-canvas-fixtures.mjs';
export const cases={
 en:{...prior.en,rhythm:'Visual rhythm: adaptive',offRhythm:'Visual rhythm: off',focusPrefix:'Visual focus on page',interactive:interactive.en},
 sq:{...prior.sq,rhythm:'Ritmi vizual: adaptiv',offRhythm:'Ritmi vizual: jo',focusPrefix:'Fokusi vizual në faqen',interactive:interactive.sq},
 fr:{...prior.fr,rhythm:'Rythme visuel : adaptatif',offRhythm:'Rythme visuel : désactivé',focusPrefix:'Focus visuel sur la page',interactive:interactive.fr}
};
export function prompt(l,{focus='hero',lead=0,mode='adaptive'}={}){
 const c=cases[l];return [mode==='off'?c.offRhythm:c.rhythm,({en:'3D style: none',sq:'Stili 3D: asnjë',fr:'Style 3D : aucun'}[l]),mode==='off'||focus==='auto'?'':c.focusPrefix+' "'+c.home+'": "'+(focus==='hero'?c.heading:focus==='feature'?c.section:focus)+'"',fixture(l,{lead,mode:'off'})].filter(Boolean).join('\n')
}
export function interactivePrompt(l){const c=cases[l],i=c.interactive;return c.rhythm+'\n'+c.focusPrefix+' "'+i.home+'": "'+c.heading+'"\n'+brief(l).replace('### '+i.home,'### '+i.home+'\n- Heading: '+c.heading+'\n- Text: '+c.long)}
