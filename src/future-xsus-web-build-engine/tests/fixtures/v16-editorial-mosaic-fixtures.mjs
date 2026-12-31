import {cases as prior,transport} from './v13-creative-canvas-fixtures.mjs';
export {transport};
export const cases={
 en:{...prior.en,mode:'Editorial mosaic: adaptive',off:'Editorial mosaic: off',target:'Editorial mosaic on page',text:'Text',titles:['Origins and traditions','Conservation notes','Visitor information'],paras:[prior.en.long,'Materials are inspected and conserved carefully.','Read the visitor information before exploring.']},
 sq:{...prior.sq,mode:'Mozaiku editorial: adaptiv',off:'Mozaiku editorial: jo',target:'Mozaiku editorial në faqen',text:'Teksti',titles:['Origjina dhe traditat','Shënime konservimi','Informacion për vizitorët'],paras:[prior.sq.long,'Materialet kontrollohen dhe konservimi bëhet me kujdes.','Lexo informacionin për vizitorët përpara eksplorimit.']},
 fr:{...prior.fr,mode:'Mosaïque éditoriale : adaptative',off:'Mosaïque éditoriale : désactivée',target:'Mosaïque éditoriale sur la page',text:'Texte',titles:['Origines et traditions','Notes de conservation','Informations visiteurs'],paras:[prior.fr.long,'Les matériaux sont inspectés et conservés soigneusement.','Consultez les informations avant la visite.']}
};
export function prompt(l,{mode='named',shortLead=false,program=true,locked=false}={}){
 const c=cases[l],directive=mode==='named'?c.target+' "'+c.home+'": '+c.titles.map(t=>'"'+t+'"').join(' | '):mode==='auto'?c.mode:mode==='off'?c.off:'';
 const paras=shortLead?[c.paras[2],c.paras[0],c.paras[1]]:c.paras;
 return [c.base,directive,({en:'3D style: none',sq:'Stili 3D: asnjë',fr:'Style 3D : aucun'}[l]),c.pages,'1. '+c.home,'- '+c.headingLabel+': '+c.heading,...c.titles.flatMap((t,i)=>['- '+c.sectionLabel+': '+t,'- '+c.text+': '+paras[i],...(locked&&i===1?['- '+c.layout]:[])]),'2. '+c.contact,...(program?[c.program]:[])].filter(Boolean).join('\n')
}
