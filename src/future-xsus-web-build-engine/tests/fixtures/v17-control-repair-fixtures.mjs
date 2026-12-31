import {cases,prompt,command,configProof,transport} from './v17-application-edit-fixtures.mjs';
export {cases,command,configProof,transport};
export const repairs={en:'Check and repair website errors',sq:'Kontrollo dhe riparo gabimet',fr:'Vérifiez et réparez les erreurs'};
const wizard={
 en:'Add a step-by-step selector "Visit planner" on page "Home": "Group" with options "Family", "School"; "Time" with options "Morning", "Afternoon".',
 sq:'Shto një udhëzues me hapa "Planifiko vizitën" në faqen "Kreu": "Grupi" me opsionet "Familje", "Shkollë"; "Koha" me opsionet "Mëngjes", "Pasdite".',
 fr:'Ajoutez un assistant par étapes "Votre visite" sur la page "Accueil": "Groupe" avec les options "Famille", "École"; "Heure" avec les options "Matin", "Après-midi".'
};
export const brief=l=>prompt(l)+'\n'+wizard[l];
export function damaged(files,l){
 const f={...files},path=cases[l].path;
 f[path]=f[path].replace('<input type="checkbox" data-xs-config-option="0"','<input type="text"').replace('data-xs-config-option="1"','data-xs-config-option="0"').replace('<span data-xs-config-count="1">0</span>','<span>0</span>').replace('<output aria-live="polite" data-xs-config-total="1">','<output aria-live="off">').replace('<button type="button" data-xs-config-reset="1">','<button type="submit">');
 f['index.html']=f['index.html'].replace(/<input type="radio" name="xs-wizard-[0-9]+-[0-9]+" value="1" aria-label="[^"]+">/,'<input type="checkbox" name="xs-wizard-99-9" value="9" aria-label="Wrong">').replace('<p class="xs-wizard-progress" aria-live="polite">','<p class="xs-wizard-progress">').replace('<button type="button" data-xs-wizard-nav="next" disabled>','<button type="submit" data-xs-wizard-nav="next">');
 return f;
}
