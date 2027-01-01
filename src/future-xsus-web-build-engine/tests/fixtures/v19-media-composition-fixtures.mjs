import {optimizedCases} from './v19-optimized-media-fixtures.mjs';
const directives={
 en:'Media layout on page "Home": cinematic\nMedia layout on page "Menu": editorial\nMedia layout on page "Reservations": framed',
 sq:'Kompozimi i imazhit në faqen "Kreu": kinematografik\nKompozimi i imazhit në faqen "Menuja": editorial\nKompozimi i imazhit në faqen "Rezervimet": kornizë',
 fr:'Composition de l’image sur la page "Accueil": cinématique\nComposition de l’image sur la page "Menu": éditorial\nComposition de l’image sur la page "Réservations": encadré'
};
export const compositionCases=optimizedCases.slice(0,3).map(c=>({...c,name:'V195 Restaurant '+c.language,prompt:c.prompt+'\n'+directives[c.language],compositions:{'index.html':'cinematic','menu.html':'editorial','reservations.html':'framed'}}));
