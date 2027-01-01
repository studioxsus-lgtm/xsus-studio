import {motionCases} from './v19-scoped-animation-fixtures.mjs';
export const editCases=motionCases.slice(0,3).map(c=>({...c,
 name:'V197 Restaurant '+c.language,
 edit:{
 en:'Change motion on page "Menu" to none.\nChange media layout on page "Menu" to framed.',
 sq:'Ndrysho animacionet në faqen "Menuja" në asnjë.\nNdrysho kompozimin e imazhit në faqen "Menuja" në kornizë.',
 fr:'Modifiez les animations sur la page "Menu" en aucune.\nComposition de l’image sur la page "Menu": encadré.'
 }[c.language],
 followup:{
 en:'Motion on this page: lively\nMedia layout on this page: editorial',
 sq:'Animacionet në këtë faqe: dinamik\nKompozimi i imazhit në këtë faqe: editorial',
 fr:'Animations sur cette page: dynamique\nComposition de l’image sur cette page: éditorial'
 }[c.language]
}));
