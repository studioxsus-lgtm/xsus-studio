import {cases,brief as componentBrief,transport} from './v15-component-generation-fixtures.mjs';
import {wizardCss} from '../../wizard-component.mjs';
import {configuratorCss} from '../../configurator-component.mjs';
export {cases,transport};
const wizard={
 en:'Add a step-by-step selector "Visit planner" on page "Home": "Group" with options "Family", "School"; "Time" with options "Morning", "Afternoon".',
 sq:'Shto një udhëzues me hapa "Planifiko vizitën" në faqen "Kreu": "Grupi" me opsionet "Familje", "Shkollë"; "Koha" me opsionet "Mëngjes", "Pasdite".',
 fr:'Ajoutez un assistant par étapes "Votre visite" sur la page "Accueil": "Groupe" avec les options "Famille", "École"; "Heure" avec les options "Matin", "Après-midi".'
};
export const commands={en:'Check and repair website errors',sq:'Kontrollo dhe riparo gabimet',fr:'Vérifiez et réparez les erreurs'};
export const brief=l=>componentBrief(l).replace('- '+cases[l].second,'- '+cases[l].second+'\n- '+wizard[l]);
export function damaged(files,l){
 const f={...files,'design.css':files['design.css'].replace(wizardCss,'').replace(configuratorCss,'')};
 delete f['xs-wizard.js'];delete f['xs-configurator.js'];
 f['index.html']=f['index.html'].replace('<script src="xs-wizard.js" defer></script>','');
 f[cases[l].path]=f[cases[l].path].replace('<script src="xs-configurator.js" defer></script>','');
 return f;
}
