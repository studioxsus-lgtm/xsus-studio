import {compositionCases} from './v19-media-composition-fixtures.mjs';
import {fixtures} from './v19-scoped-media-fixtures.mjs';
const suffix={
 en:'Motion on page "Home": cinematic\nMotion on page "Menu": lively\nMotion on page "Reservations": auto',
 sq:'Animacionet në faqen "Kreu": kinematografik\nAnimacionet në faqen "Menuja": i lehtë\nAnimacionet në faqen "Rezervimet": asnjë',
 fr:'Animations sur la page "Accueil": cinématographique\nAnimations sur la page "Menu": minimal\nAnimations sur la page "Réservations": automatique'
};
export const motionCases=[
 ...compositionCases.map(c=>({...c,name:'V196 Restaurant '+c.language,prompt:c.prompt+'\n'+suffix[c.language],expectedMotion:{'index.html':'cinematic','menu.html':c.language==='en'?'lively':c.language==='sq'?'subtle':'minimal','reservations.html':'none'}})),
 {...fixtures[1],name:'V196 Culture en',prompt:fixtures[1].prompt+'\nMotion on page "Contact": none',expectedMotion:{'index.html':'cinematic','contact.html':'none'}}
];
