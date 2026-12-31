import {examples,brief,make,transport} from './v16-paginated-filter-fixtures.mjs';
export {examples,brief,make,transport};
export const commands={
 en:{enable:'Change page size in list "Museum directory" to 2',move:'Move entry "Coins" before entry "Painting" in this list',resize:'Show 3 items per page in this list',disable:'Disable pagination in this list',guard:'Do not change anything else.'},
 sq:{enable:'Ndrysho numrin e artikujve për faqe në listën "Drejtoria e muzeut" në 2',move:'Zhvendos artikullin "Monedha" para artikullit "Piktura" në këtë listë',resize:'Shfaq 3 artikuj për faqe në këtë listë',disable:'Çaktivizo ndarjen në faqe në këtë listë',guard:'Mos ndrysho asgjë tjetër.'},
 fr:{enable:'Modifiez le nombre d’entrées par page dans la liste « Répertoire du musée » à 2',move:'Déplacez entrée « Monnaies » avant entrée « Peinture » dans cette liste',resize:'Affichez 3 entrées par page dans cette liste',disable:'Désactivez la pagination dans cette liste',guard:'Ne modifiez rien d’autre.'}
};
export const compound=l=>commands[l].enable+'; '+commands[l].move+'. '+commands[l].guard;
