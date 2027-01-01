import {scoreDesignView,summarizeDesignQuality} from './design-quality-score.mjs?v=173';
const copy={
 repairBefore:['Before design','Dizajni para','Design avant'],repairAfter:['After design','Dizajni pas','Design après'],repairImproved:['Improved views','Pamje të përmirësuara','Vues améliorées'],repairRegressed:['Regressed views','Pamje të përkeqësuara','Vues dégradées'],repairAccepted:['Measured improvement verified','Përmirësimi i matur u verifikua','Amélioration mesurée vérifiée'],repairBlocked:['No verified improvement without regression; saving is blocked.','Nuk u verifikua përmirësim pa regresion; ruajtja është bllokuar.','Aucune amélioration vérifiée sans régression ; enregistrement bloqué.'],repairMissing:['Before/after measurement incomplete; saving is blocked.','Matja para/pas është e paplotë; ruajtja është bllokuar.','Comparaison avant/après incomplète ; enregistrement bloqué.'],
 title:['Design quality','Cilësia e dizajnit','Qualité du design'],
 average:['Average','Mesatarja','Moyenne'],
 worst:['Lowest measured view','Pamja me pikët më të ulëta','Vue mesurée la plus faible'],
 target:['Target','Objektivi','Objectif'],
 met:['Visual target reached','Objektivi vizual u arrit','Objectif visuel atteint'],
 below:['Visual target not reached','Objektivi vizual nuk u arrit','Objectif visuel non atteint'],
 incomplete:['Provisional: some visual evidence is unmeasured','Paraprak: disa prova vizuale janë të pamatura','Provisoire : certaines mesures visuelles sont manquantes'],
 pending:['Run all device views to obtain a design score.','Kontrollo të gjitha pamjet për të marrë pikët e dizajnit.','Vérifiez toutes les vues pour obtenir une note de design.'],
 unavailable:['Design measurement unavailable. No complete score.','Matja e dizajnit nuk është e disponueshme. Nuk ka pikëzim të plotë.','Mesures du design indisponibles. Pas de note complète.'],
 measured:['Measured device views','Pamje të matura','Vues mesurées'],
 note:['Based on actual private-render layout and legibility checks, not artistic taste or certification. The website score is the lowest device-view score.','Bazohet në matje reale të paraqitjes private dhe lexueshmërisë, jo në shije artistike apo certifikim. Pikët e website-it janë pikët e pamjes më të dobët.','Mesures réelles de mise en page et lisibilité dans l’aperçu privé, pas une appréciation artistique ni une certification. La note du site est celle de la vue la plus faible.'],
 recommendations:['Visual recommendations','Rekomandime vizuale','Recommandations visuelles'],
 contrastCoverage:['Contrast measured','Kontrasti i matur','Contraste mesuré'],
 lineCoverage:['Line height measured','Lartësia e rreshtave e matur','Interligne mesuré'],
 capped:['Score limited by findings','Pikët u kufizuan nga problemet','Note plafonnée par les constats'],
 layout:['Layout','Kompozimi','Mise en page'],
 typography:['Typography','Tipografia','Typographie'],
 contrast:['Contrast','Kontrasti','Contraste'],
 interaction:['Controls and navigation','Kontrollet dhe navigimi','Contrôles et navigation'],
 integrity:['Visual integrity','Integriteti vizual','Intégrité visuelle'],
 na:['Not applicable','Nuk aplikohet','Non applicable'],
 overflow:['Remove horizontal overflow.','Elimino daljen horizontale nga ekrani.','Supprimez le débordement horizontal.'],
 clipping:['Allow text to fit without clipping.','Lejo tekstin të shfaqet pa u prerë.','Évitez le texte tronqué.'],
 overlap:['Separate overlapping content panels.','Ndaji panelet e përmbajtjes që mbivendosen.','Séparez les panneaux de contenu qui se chevauchent.'],
 small_text:['Increase text smaller than 14 px.','Zmadho tekstin nën 14 px.','Agrandissez le texte inférieur à 14 px.'],
 line_height:['Increase tight text line spacing.','Rrit hapësirën e ngushtë ndërmjet rreshtave.','Augmentez les interlignes trop serrés.'],
 long_lines:['Limit the width of unusually long prose lines.','Kufizo gjerësinë e rreshtave shumë të gjatë.','Limitez la largeur des lignes de texte trop longues.'],
 weak_heading:['Strengthen the main visible heading hierarchy.','Bëje titullin kryesor të dukshëm më të dallueshëm.','Renforcez la hiérarchie du titre principal visible.'],
 missing_heading:['Add a visible main heading.','Shto titull kryesor të dukshëm.','Ajoutez un titre principal visible.'],
 low_contrast:['Improve confirmed low text contrast.','Përmirëso kontrastin e ulët të konfirmuar.','Améliorez le contraste faible confirmé.'],
 uncertain_contrast:['Review text on images or translucent backgrounds manually.','Rishiko manualisht tekstin mbi imazhe ose sfonde transparente.','Vérifiez manuellement le texte sur images ou fonds translucides.'],
 deep_blocked_target:['A control below the fold is obstructed.','Një kontroll më poshtë në faqe është i bllokuar.','Un contrôle sous la ligne de flottaison est obstrué.'],
 deep_scan_limited:['Below-fold check reached its limit.','Kontrolli i pjesës së poshtme arriti kufirin.','La vérification du bas de page a atteint sa limite.'],
 deep_unmeasured:['Some below-fold controls could not be measured.','Disa kontrolle më poshtë nuk u matën.','Certains contrôles en bas de page n’ont pas pu être mesurés.'],
 deep_blocked_count:['Blocked below-fold controls','Kontrolle të bllokuara më poshtë','Contrôles bloqués en bas de page'],
 deep_checked:['Below-fold controls checked','Kontrolle të matura më poshtë','Contrôles mesurés en bas de page'],
 blocked_target:['Restore blocked interactive controls or remove the obstruction.','Riparo kontrollet interaktive të bllokuara ose hiq pengesën.','Rétablissez les contrôles bloqués ou retirez l’obstacle.'],
 hit_scan_limited:['Pointer check reached its limit.','Kontrolli i prekjes arriti kufirin.','La vérification du pointeur a atteint sa limite.'],
 target_size:['Increase small interactive target areas.','Zmadho zonat e vogla interaktive.','Agrandissez les petites cibles interactives.'],
 unlabelled_fields:['Add labels to unlabelled fields.','Shto etiketa në fushat pa emërtim.','Ajoutez des libellés aux champs non étiquetés.'],
 navigation:['Repair the mobile navigation toggle.','Riparo menunë në telefon.','Réparez le menu mobile.'],
 scoped_media_hidden:['Restore the generated illustration and its visible image.','Rikthe ilustrimin e gjeneruar dhe imazhin e dukshëm.','Rétablissez l’illustration générée et son image visible.'],
 scoped_media_caption:['Restore the visible illustration disclosure.','Rikthe shënimin e dukshëm të ilustrimit.','Rétablissez la légende visible de l’illustration.'],
 scoped_media_crop:['Preserve the complete subject without cropping.','Ruaj subjektin e plotë pa prerje.','Préservez le sujet entier sans recadrage.'],
 scoped_media_overlap:['Separate the illustration and disclosure.','Ndaji ilustrimin dhe shënimin shpjegues.','Séparez l’illustration de sa légende.'],
 scoped_media_limited:['Illustration measurement reached its limit.','Matja e ilustrimeve arriti kufirin.','La mesure des illustrations a atteint sa limite.'],
 scoped_media_checked:['Scoped illustrations checked','Ilustrime të kontrolluara sipas faqes','Illustrations contrôlées par page'],
 broken_images:['Resolve broken images.','Rregullo imazhet që nuk hapen.','Corrigez les images cassées.'],
 browser_errors:['Investigate browser errors.','Kontrollo gabimet e shfletuesit.','Examinez les erreurs du navigateur.'],
 semantic_structure:['Ensure one main region and one main heading.','Siguro një hapësirë main dhe një titull kryesor.','Assurez une région principale et un titre principal.'],
 scan_limited:['Visual scan reached its limit.','Kontrolli arriti kufirin e matjeve.','La vérification visuelle a atteint sa limite.'],
 insufficient_contrast:['Too little contrast evidence; inspect the backgrounds.','Prova e kontrastit është e pamjaftueshme; kontrollo sfondet.','Contraste insuffisamment mesuré ; vérifiez les fonds.'],
 insufficient_line_height:['Too little measured line-height evidence.','Matja e lartësisë së rreshtave është e pamjaftueshme.','Interligne insuffisamment mesuré.']
};
const L=(document,k)=>copy[k]?.[document.documentElement.lang==='sq'?1:document.documentElement.lang==='fr'?2:0]??k;
const element=(document,tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
export function designQualityText(document,result){
 const q=summarizeDesignQuality(result),t=k=>L(document,k);
 if(!q||!q.completeRun)return null;
 return t('title')+': '+q.score+'/100 · '+t('target')+' '+q.target+'/100 · '+t(!q.complete?'incomplete':q.targetMet?'met':'below');
}
export function renderDesignQuality(document,root,result){
 root.replaceChildren();
 const t=k=>L(document,k),q=summarizeDesignQuality(result);
 root.append(element(document,'h3',t('title')));
 if(!q||!q.completeRun){
  const msg=result?.status==='complete'||result?.status==='failed'||result?.status==='cancelled'?t('unavailable'):t('pending');
  root.append(element(document,'p',msg+(q?' · '+t('measured')+': '+q.measured+'/'+q.total:'')));return
 }
 const headline=element(document,'p',t('worst')+': '+q.score+'/100 · '+t('average')+': '+q.average+'/100 · '+t('target')+': '+q.target+'/100');
 headline.className=q.targetMet?'studio-pub-ready':'studio-pub-warning';root.append(headline,element(document,'p',t(!q.complete?'incomplete':q.targetMet?'met':'below')),element(document,'p',t('measured')+': '+q.measured+'/'+q.total),element(document,'p',t('note')));
 if(q.reachability){const r=q.reachability;root.append(element(document,'p',t('deep_checked')+': '+r.checked+'/'+r.eligible+' · '+t('deep_blocked_count')+': '+r.blocked+' · '+t('measured')+': '+r.measuredViews+'/'+q.total))}
 if(q.findings.length){const details=element(document,'details'),list=element(document,'ul');details.append(element(document,'summary',t('recommendations')));for(const code of q.findings)list.append(element(document,'li',t(code==='contrast'?'low_contrast':code)));details.append(list);root.append(details)}
}
export function designQualityRow(document,evidence){
 const score=scoreDesignView(evidence);if(!score)return null;
 const t=k=>L(document,k),p=element(document,'p',t('title')+': '+score.score+'/100 · '+t(!score.complete?'incomplete':score.targetMet?'met':'below')+' · '+score.categories.map(c=>t(c.key)+': '+(c.points===null?t('na'):c.points+'/'+c.weight)).join(' · ')+' · '+t('contrastCoverage')+': '+score.contrastCoverage+'% · '+t('lineCoverage')+': '+score.lineCoverage+'%'+(score.cap<score.rawScore?' · '+t('capped')+': '+score.cap+'/100':''));
 if(score.reachability)p.textContent+=' · '+t('deep_checked')+': '+score.reachability.checked+'/'+score.reachability.eligible;
 if(score.scopedMedia)p.textContent+=' · '+t('scoped_media_checked')+': '+score.scopedMedia.scopedMediaChecked;
 p.className=score.targetMet?'studio-pub-ready':'studio-pub-warning';return p
}

export function repairComparisonText(document,report){
 const t=k=>L(document,k);if(!report)return t('repairMissing');
 return t('repairBefore')+': '+report.before+'/100 → '+t('repairAfter')+': '+report.after+'/100 · '+t('repairImproved')+': '+report.improvedViews+'/'+report.total+' · '+t('repairRegressed')+': '+report.regressedViews+' · '+t(report.verified?'repairAccepted':'repairBlocked')+' · '+t(report.targetMet?'met':'below');
}
