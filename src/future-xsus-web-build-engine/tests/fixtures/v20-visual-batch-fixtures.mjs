import {illustrationCases} from './v19-illustration-edit-fixtures.mjs';
const commands={
 en:['Visual changes on multiple pages:','Image on page "Home": plated dish','Media layout on page "Home": framed','Motion on page "Home": none','Image on page "Menu": sandwich','Media layout on page "Menu": framed','Motion on page "Menu": cinematic'],
 sq:['Ndryshime vizuale në disa faqe:','Imazh në faqen "Kreu": pjatë me perime','Kompozimi i imazhit në faqen "Kreu": kornizë','Animacionet në faqen "Kreu": asnjë','Imazh në faqen "Menuja": sanduiç','Kompozimi i imazhit në faqen "Menuja": kornizë','Animacionet në faqen "Menuja": kinematografik'],
 fr:['Modifications visuelles sur plusieurs pages :','Image sur la page "Accueil": plat de légumes','Composition de l’image sur la page "Accueil": encadré','Animations sur la page "Accueil": aucune','Image sur la page "Menu": sandwich','Composition de l’image sur la page "Menu": encadré','Animations sur la page "Menu": cinématographique']
};
export const cases=illustrationCases.map(c=>({...c,name:'QA V20.3 Restaurant '+c.language,commands:commands[c.language],batch:commands[c.language].join('\n')}));
