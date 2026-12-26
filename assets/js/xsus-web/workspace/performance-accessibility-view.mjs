import {summarizePerformanceAccessibility,checkedPerformance,checkedAccessibility} from './performance-accessibility-contract.mjs?v=109';
const copy={
 title:['Performance and accessibility','Performanca dhe aksesueshmëria','Performance et accessibilité'],
 waiting:['Run the 3-device check to measure real private previews.','Kryej kontrollin në 3 pajisje për të matur parapamjet private reale.','Lancez la vérification sur 3 appareils pour mesurer les aperçus privés réels.'],
 views:['Measured views','Pamje të matura','Vues mesurées'],load:['Preview load','Ngarkimi i parapamjes','Chargement aperçu'],median:['Median','Mediana','Médiane'],max:['Maximum','Maksimumi','Maximum'],
 dom:['DOM elements','Elemente DOM','Éléments DOM'],paint:['First content paint','Shfaqja e parë e përmbajtjes','Premier contenu affiché'],fonts:['Fonts ready','Fontet gati','Polices prêtes'],domReady:['DOM ready','DOM gati','DOM prêt'],
 timingNote:['Browser timing of the private srcdoc preview, not public network latency, field Web Vitals or a speed guarantee. Preview checks load images eagerly.','Koha e matur e parapamjes private në shfletues, jo vonesa e rrjetit publik, Web Vitals reale apo garanci shpejtësie. Kontrolli ngarkon imazhet menjëherë.','Temps de l’aperçu privé srcdoc, pas latence du réseau public, Web Vitals terrain ni garantie de vitesse. L’aperçu charge les images immédiatement.'],
 unavailable:['Unavailable','E pamatur','Indisponible'],
 focusUnavailable:['Focus unavailable in inactive preview frames','Fokusi nuk matet në parapamje joaktive','Focus indisponible dans les aperçus inactifs'],focus:['Focus checks','Kontrolle fokusi','Vérifications du focus'],missingFocus:['Focus failures','Dështime fokusi','Échecs du focus'],
 indicator:['Visible focus indicators','Tregues të dukshëm fokusi','Indicateurs de focus visibles'],uncertain:['Unmeasured indicators','Tregues të pamatur','Indicateurs non mesurés'],skip:['Skip links with valid target','Lidhje kalimi te përmbajtja','Liens d’évitement valides'],
 names:['Unnamed controls','Kontrolle pa emërtim','Contrôles sans nom'],ids:['Duplicate IDs','ID të përsëritura','ID en double'],headings:['Heading-level jumps','Kalime të niveleve të titujve','Sauts de niveaux de titre'],alt:['Images without alt','Imazhe pa alt','Images sans alt'],
 disabled:['Inactive controls','Kontrolle joaktive','Contrôles inactifs'],disabledContrast:['Inactive text excluded from contrast','Tekst joaktiv i përjashtuar nga kontrasti','Texte inactif exclu du contraste'],
 reduced:['Reduced-motion views','Pamje me lëvizje të reduktuar','Vues à mouvement réduit'],motion:['Long active animations','Animacione të gjata aktive','Animations longues actives'],
 partial:['Some checks are not fully measured.','Disa kontrolle nuk janë matur plotësisht.','Certaines vérifications ne sont pas pleinement mesurées.'],
 passed:['No issues found in the measured checks.','Nuk u gjetën probleme në kontrollet e matura.','Aucun problème détecté dans les vérifications mesurées.'],
 findings:['Review the accessibility findings below.','Rishiko gjetjet e aksesueshmërisë.','Examinez les constats d’accessibilité.'],
 accessNote:['Native programmatic focus, names, skip targets, structure and reduced-motion checks; not a full keyboard/screen-reader certification. Inactive controls are counted separately.','Kontrolle të fokusit programatik, emërtimeve, lidhjeve, strukturës dhe lëvizjeve; jo certifikim i plotë me tastierë ose lexues ekrani. Kontrollet joaktive numërohen veçmas.','Focus programmatique natif, noms, liens d’évitement, structure et mouvement réduit ; pas une certification complète clavier/lecteur d’écran. Les contrôles inactifs sont comptés séparément.']
};
const L=(d,k)=>copy[k]?.[d.documentElement.lang==='sq'?1:d.documentElement.lang==='fr'?2:0]??k;
const make=(d,tag,s)=>{const a=d.createElement(tag);a.textContent=s;return a};
const ms=(d,n)=>n===null?L(d,'unavailable'):n+' ms';
export function renderPerformanceAccessibility(document,root,result){
 root.replaceChildren(make(document,'h3',L(document,'title')));
 const q=summarizePerformanceAccessibility(result),t=k=>L(document,k);
 if(!q){root.append(make(document,'p',result?.status==='complete'?t('unavailable'):t('waiting')));return}
 const p=q.performance,a=q.accessibility;
 root.append(make(document,'p',t('views')+': '+p.views+'/'+q.total+' · '+t('load')+': '+t('median')+' '+ms(document,p.medianLoad)+', '+t('max')+' '+ms(document,p.maxLoad)+' ('+p.loadMeasured+'/'+q.total+')'));
 root.append(make(document,'p',t('paint')+': '+ms(document,p.maxPaint)+' ('+p.paintMeasured+'/'+q.total+') · '+t('dom')+' '+t('max')+': '+(p.maxElements??t('unavailable'))),make(document,'p',t('timingNote')));
 const problems=a.unnamed+a.focusFailures+a.indicatorMissing+a.duplicateIds+a.headingJumps+a.imagesWithoutAlt+a.activeMotion+(a.views-a.skipTargets);
 const state=make(document,'p',problems?t('findings'):a.complete?t('passed'):t('partial'));state.className=problems||!a.complete?'studio-pub-warning':'studio-pub-ready';
 root.append(state,make(document,'p',t('views')+': '+a.views+'/'+q.total+' · '+t('skip')+': '+a.skipTargets+'/'+a.views+' · '+t('focus')+': '+(a.focusChecked-a.focusFailures)+'/'+a.focusChecked+' · '+t('indicator')+': '+(a.indicatorChecked-a.indicatorMissing)+'/'+a.indicatorChecked+' · '+t('uncertain')+': '+a.indicatorUncertain));
 if(a.focusUnavailable)root.append(make(document,'p',t('focusUnavailable')+': '+a.focusUnavailable+'/'+a.views));
 root.append(make(document,'p',t('names')+': '+a.unnamed+' · '+t('missingFocus')+': '+a.focusFailures+' · '+t('ids')+': '+a.duplicateIds+' · '+t('headings')+': '+a.headingJumps+' · '+t('alt')+': '+a.imagesWithoutAlt+' · '+t('disabled')+': '+a.disabled),make(document,'p',t('accessNote')));
 if(a.reducedViews)root.append(make(document,'p',t('reduced')+': '+a.reducedViews+' · '+t('motion')+': '+a.activeMotion+(a.motionUnknown?' · '+t('unavailable')+': '+a.motionUnknown:'')));
}
export function performanceAccessibilityRow(document,evidence){
 const p=checkedPerformance(evidence?.performance),a=checkedAccessibility(evidence?.accessibility),t=k=>L(document,k);
 if(!p&&!a)return null;
 const lines=[];
 if(p)lines.push(t('load')+': '+ms(document,p.loadMs)+' · '+t('domReady')+': '+ms(document,p.domReadyMs)+' · '+t('fonts')+': '+ms(document,p.fontReadyMs)+' · '+t('dom')+': '+p.elements);
 if(a)lines.push((a.focusAvailable?t('focus')+': '+(a.focusChecked-a.focusFailures)+'/'+a.focusChecked+' · '+t('indicator')+': '+(a.indicatorChecked-a.indicatorMissing)+'/'+a.indicatorChecked:t('focusUnavailable'))+' · '+t('skip')+': '+Number(a.skipLink&&a.skipTarget)+'/1 · '+t('names')+': '+a.unnamedControls+' · '+t('disabledContrast')+': '+(evidence.visual?.disabledTextExcluded??t('unavailable')));
 return make(document,'p',lines.join(' · '))
}
