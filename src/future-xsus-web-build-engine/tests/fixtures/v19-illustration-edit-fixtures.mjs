import {editCases} from './v19-scoped-visual-edit-fixtures.mjs';
export const illustrationCases=editCases.map(c=>({...c,name:'V198 Restaurant '+c.language,
 edit:{
 en:'Change image on page "Menu" to plated dish.',
 sq:'Ndrysho imazhin në faqen "Menuja" në pjatë me perime.',
 fr:'Changez l’image sur la page "Menu" en plat de légumes.'
 }[c.language],
 followup:{
 en:'Image on this page: sandwich\nMedia layout on this page: framed\nMotion on this page: none',
 sq:'Imazhi në këtë faqe: sanduiç\nKompozimi i imazhit në këtë faqe: kornizë\nAnimacionet në këtë faqe: asnjë',
 fr:'Image sur cette page: sandwich\nComposition de l’image sur cette page: encadré\nAnimations sur cette page: aucune'
 }[c.language]
}));
