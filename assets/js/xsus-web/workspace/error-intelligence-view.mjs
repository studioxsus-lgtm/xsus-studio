// V9.8: evidence-bound diagnostic inventory. Source, backend and browser
// findings are kept distinct. A failed measurement is not a proven code bug.
import {validSearch} from './transfer-quality.mjs?v=125';
const path=p=>typeof p==='string'&&p.length<=220&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(html|css|js)$/.test(p);
const code=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s);
const program=s=>typeof s==='string'&&/^xs-program-[1-9][0-9]*$/.test(s);
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
export function checkedSourceIntelligence(raw,revision){
 if(raw===undefined)return null;
 if(!raw||raw.version!==1||raw.sourceRevision!==revision||raw.method!=='saved-source-and-finite-transfer-search'||typeof raw.complete!=='boolean'||!count(raw.findingCount)||typeof raw.truncated!=='boolean'||raw.truncated!==(raw.findingCount>100)||!Array.isArray(raw.findings)||raw.findings.length!==Math.min(raw.findingCount,100))throw Error('Invalid source error intelligence');
 const seen=new Set(),findings=[];
 for(const f of raw.findings){
  if(!f||!path(f.path)||!code(f.code)||!['source','planning'].includes(f.stage))throw Error('Invalid error finding');
  const k=[f.stage,f.path,f.code,f.component??'',f.target??''].join('|');if(seen.has(k))throw Error('Duplicate error finding');seen.add(k);
  if(f.stage==='source'){
   if(f.line!==undefined&&(!count(f.line)||f.line<1)||f.reference!==undefined&&(typeof f.reference!=='string'||f.reference.length>220||! /^(?:\.\.\/|\.\/)*(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:html|css|js)(?:#[a-zA-Z0-9_-]+)?$/.test(f.reference))||f.search!==undefined||f.component!==undefined||f.target!==undefined||f.peer!==undefined)throw Error('Invalid source location');
   findings.push({stage:f.stage,path:f.path,code:f.code,...(f.line?{line:f.line}:{}),...(f.reference?{reference:f.reference}:{})});
  }else{
   if(f.code!=='transfer_no_valid_witness'||!program(f.component)||!program(f.peer)||!path(f.target)||!f.target.endsWith('.html')||f.target===f.path||!validSearch(f.search,f.search?.example?[f.search.example.field]:[])||f.line!==undefined||f.reference!==undefined)throw Error('Invalid transfer search diagnosis');
   if(f.search.example&&!/^[a-z][a-z0-9_]{0,23}$/.test(f.search.example.field))throw Error('Invalid receiving field');
   findings.push({stage:f.stage,path:f.path,code:f.code,component:f.component,target:f.target,peer:f.peer,search:structuredClone(f.search)});
  }
 }
 return {version:1,sourceRevision:revision,complete:raw.complete,findingCount:raw.findingCount,truncated:raw.truncated,findings};
}
// Keep explanations and recommended actions localized. Unknown diagnostic
// codes stay visible, but are never assigned an invented cause or remedy.
const words={
 title:['Error Intelligence','Inteligjenca e gabimeve','Intelligence des erreurs'],
 empty:['No findings in the completed checks. This is not exhaustive.','Nuk u gjetën probleme në kontrollet e përfunduara. Testimi nuk është shterues.','Aucun problème dans les contrôles terminés. Les tests ne sont pas exhaustifs.'],
 disclaimer:['Diagnosis only. No changes were made.','Vetëm diagnostikim. Nuk është bërë asnjë ndryshim.','Diagnostic uniquement. Aucune modification effectuée.'],
 source:['Saved source','Kodi i ruajtur','Source enregistrée'],planning:['Finite transfer search','Kërkim i kufizuar i transferimit','Recherche finie du transfert'],browser:['Browser evidence','Prova në shfletues','Preuves navigateur'],backend:['Isolated backend','Backend i izoluar','Backend isolé'],transport:['Verification interruption','Ndërprerje e verifikimit','Interruption de vérification'],
 line:['line','rreshti','ligne'],component:['Component','Komponenti','Composant'],field:['Field','Fusha','Champ'],scenario:['Case','Prova','Cas'],attempts:['Synthetic combinations','Kombinime sintetike','Combinaisons synthétiques'],undefined:['Undefined source results','Rezultate burimore të papërcaktuara','Résultats source indéfinis'],rejected:['Rejected by receiving domain','Refuzuar nga kufijtë pritës','Rejetés par le domaine destinataire'],example:['Observed rejected value','Vlera e refuzuar e matur','Valeur rejetée observée'],domain:['Allowed domain','Domeni i lejuar','Domaine autorisé'],devices:['Devices','Pajisjet','Appareils'],mobile:['Phone','Telefon','Téléphone'],tablet:['Tablet','Tablet','Tablette'],desktop:['Desktop','Kompjuter','Ordinateur'],truncated:['Further findings omitted from this bounded report.','Raporti i kufizuar nuk shfaq çdo gjetje.','Autres problèmes omis de ce rapport limité.'],
 noWitness:['No valid handoff witnessed. Review the sending formula and receiving field domain; the finite search cannot prove impossibility.','Nuk u gjet asnjë kalim i vlefshëm. Kontrollo formulën dërguese dhe kufijtë e fushës pritëse; kërkimi i kufizuar nuk provon pamundësinë.','Aucun transfert valide observé. Vérifiez la formule source et le domaine destinataire ; la recherche finie ne prouve pas une impossibilité.'],
 symbol:['Review the identified source and then rerun the checks.','Kontrollo burimin e identifikuar dhe ripërsërit testet.','Vérifiez la source identifiée puis relancez les contrôles.'],
 syntax:['Syntax is invalid. Review the indicated file before testing again.','Sintaksa është e pavlefshme. Kontrollo skedarin e treguar para ritestimit.','La syntaxe est invalide. Vérifiez le fichier indiqué avant de retester.'],
 reference:['A referenced page, target or asset is missing or invalid. Restore the exact intended reference.','Mungon ose është i pavlefshëm një link, destinacion apo skedar. Rikthe referencën e saktë.','Une page, une cible ou une ressource référencée manque ou est invalide. Rétablissez la référence attendue.'],
 runtime:['The generated runtime or its reference does not match the saved definition. Review the canonical definition and script; do not overwrite custom code blindly.','Motori i gjeneruar ose referenca nuk përputhet me përkufizimin e ruajtur. Kontrollo përkufizimin dhe skriptin; mos mbishkruaj kodin e personalizuar verbërisht.','Le moteur généré ou sa référence ne correspond pas à la définition enregistrée. Vérifiez la définition et le script ; ne remplacez pas aveuglément le code personnalisé.'],
 schema:['The generated definition or identity is invalid. Review the exact tool or collection contract.','Përkufizimi ose identiteti i gjeneruar është i pavlefshëm. Kontrollo kontratën e mjetit ose koleksionit.','La définition ou l’identité générée est invalide. Vérifiez le contrat exact de l’outil ou de la collection.'],
 componentMissing:['The expected generated control is missing. Review the component markup and its identity.','Mungon kontrolli i gjeneruar i pritur. Kontrollo kodin dhe identitetin e komponentit.','Le contrôle généré attendu est absent. Vérifiez le balisage et l’identité du composant.'],
 hidden:['The transfer link stayed hidden for a valid synthetic case. Review input validation and formula output.','Lidhja mbeti e fshehur për një provë sintetike të vlefshme. Kontrollo validimin dhe rezultatin e formulës.','Le lien est resté masqué pour un cas synthétique valide. Vérifiez la validation et le résultat.'],
 fragment:['The click did not produce the expected fragment. Review the transfer binding and field mapping.','Klikimi nuk prodhoi fragmentin e pritur. Kontrollo lidhjen dhe hartëzimin e fushave.','Le clic n’a pas produit le fragment attendu. Vérifiez la liaison et la correspondance des champs.'],
 receiving:['The receiver did not assign the expected value. Review the indicated receiving field and transfer mapping.','Faqja pritëse nuk vendosi vlerën e pritur. Kontrollo fushën dhe hartëzimin e transferimit.','Le destinataire n’a pas affecté la valeur attendue. Vérifiez le champ et sa correspondance.'],
 output:['Measured calculation differs from the independent expected result. Review this output formula and dependencies.','Llogaritja e matur ndryshon nga rezultati i pritur i pavarur. Kontrollo formulën dhe varësitë e kësaj daljeje.','Le calcul mesuré diffère du résultat indépendant attendu. Vérifiez la formule et ses dépendances.'],
 validation:['Invalid or empty input was not handled as expected. Review the input constraints and error behavior.','Hyrja e pavlefshme ose bosh nuk u trajtua siç pritej. Kontrollo kufijtë e hyrjes dhe trajtimin e gabimit.','Une entrée invalide ou vide n’a pas été traitée comme prévu. Vérifiez les contraintes et la gestion des erreurs.'],
 nonAtomic:['A rejected transfer changed a receiving field. Review validation before assignment.','Një kalim i refuzuar ndryshoi një fushë pritëse. Kontrollo validimin para vendosjes së vlerave.','Un transfert rejeté a modifié un champ destinataire. Vérifiez la validation avant affectation.'],
 missingProof:['No valid measurement was obtained; this is not proof of a code defect. Retry the isolated check.','Nuk u mor matje e vlefshme; kjo nuk provon gabim në kod. Riprovo kontrollin e izoluar.','Aucune mesure valide obtenue ; cela ne prouve pas un défaut du code. Relancez le contrôle isolé.'],
 prerequisite:['This dependent negative test was not executed: a valid source click was not available. Resolve the earlier failure first.','Kjo provë negative e varur nuk u ekzekutua: mungoi klikimi i vlefshëm burimor. Zgjidh më parë problemin fillestar.','Ce test négatif dépendant n’a pas été exécuté : aucun clic source valide. Résolvez d’abord l’échec initial.'],
 blockedPointer:['The control cannot receive pointer input in this view. Review its interaction or an overlapping element.','Kontrolli nuk pranon prekje në këtë pamje. Kontrollo ndërveprimin ose elementin që e mbulon.','Le contrôle ne reçoit pas le pointeur dans cette vue. Vérifiez son interaction ou un élément qui le recouvre.'],
 layout:['The measured layout does not fit the tested device. Review widths, wrapping and spacing.','Paraqitja e matur nuk përshtatet me pajisjen. Kontrollo gjerësitë, mbështjelljen dhe hapësirat.','La mise en page mesurée ne tient pas sur l’appareil. Vérifiez largeurs, retours et espacements.'],
 backendCheck:['An isolated backend check failed or was inconclusive. Review the named rule; real records were not modified.','Një kontroll i izoluar backend dështoi ose nuk dha rezultat të sigurt. Kontrollo rregullin; të dhënat reale nuk u ndryshuan.','Un contrôle backend isolé a échoué ou est non concluant. Vérifiez la règle ; les données réelles n’ont pas été modifiées.']
};
const messageKey=f=>{
 const c=f.reason??f.code;
 if(['transfer_no_valid_witness','no-valid-witness','no-valid-handoff'].includes(c))return 'noWitness';
 if(['frame-not-ready','frame-timeout','missing-evidence','probe-error','probe_exception','measurement_unavailable','behavior_unavailable','preview-batch','preview-contract','browser-measurement','cross-page-measurement','calculator_behavior_inconclusive'].includes(c))return 'missingProof';
 if(c==='source_scan_unavailable')return 'missingProof';
 if(c==='prerequisite-missing')return 'prerequisite';
 if(['component-missing','link-missing','receiver-controls-missing','program_controls_missing','program_controls_markup_invalid','configurator_controls_markup_invalid','wizard_controls_markup_invalid','calculator_controls_missing','collection_structure'].includes(c))return 'componentMissing';
 if(c==='source-hidden')return 'hidden';
 if(['source-no-fragment','source-fragment-mismatch','source-click-or-fragment'].includes(c))return 'fragment';
 if(c==='receiver-value-mismatch')return 'receiving';
 if(['receiver-output-mismatch','program_output_mismatch','calculator_output_mismatch'].includes(c))return 'output';
 if(c==='receiver-non-atomic')return 'nonAtomic';
 if(['unexpected-transfer','program_input_validation','calculator_input_validation','collection_invalid_acceptance','collection_valid_rejection','recipient-rejection','recipient-invalid-domain','duplicate-fragment','wrong-binding','invalid-source','empty-source'].includes(c))return 'validation';
 if(c==='blocked_target')return 'blockedPointer';
 if(['horizontal_overflow','clipped_text','small_controls'].includes(c))return 'layout';
 if(f.stage==='backend')return 'backendCheck';
 if(c==='invalid_script_syntax'||c==='invalid_css_structure'||c==='invalid_html_structure')return 'syntax';
 if(/runtime|reference_invalid|reference_missing|style_missing/.test(c))return 'runtime';
 if(/definition_invalid|collection_definition|invalid_program_source|invalid_collection_source/.test(c))return 'schema';
 if(['program_transfer_markup_invalid','MISSING_TARGET','missing_link','missing_fragment','missing_stylesheet','missing_script','inactive_link','UNSUPPORTED_REFERENCE'].includes(c))return 'reference';
 return 'symbol';
};
export function buildErrorIntelligence({source=null,publication=null,browser=null}={}){
 const findings=new Map();
 function add(f){const k=[f.stage,f.path,f.code,f.reason??'',f.component??'',f.field??'',f.target??'',f.scenario??''].join('|');const old=findings.get(k);
  if(old){if(f.device&&!old.devices.includes(f.device))old.devices.push(f.device);if(f.observation)old.observations.push(f.observation);return}
  if(findings.size>=150)return;const {device,observation,...rest}=f;findings.set(k,{...rest,devices:device?[device]:[],observations:observation?[observation]:[]});
 }
 for(const f of source?.findings??[])add(f);if(source?.complete===false)add({stage:'transport',path:'index.html',code:'source_scan_unavailable'});
 // Publication-specific rendered failures, already validated by its report.
 for(const p of publication?.pages??[]){if(!p.ok&&!(source?.findings??[]).some(f=>f.path===p.path&&f.code==='publication_'+p.reason))add({stage:'source',path:p.path,code:p.reason});for(const c of p.technical?.issues??[])add({stage:'source',path:p.path,code:c})}
 for(const code of publication?.issues??[])if(code!=='page_validation_failed'&&code!=='backend_verification_failed')add({stage:'source',code,path:'index.html'});
 for(const q of publication?.backendVerification?.tests??[])if(['failed','inconclusive'].includes(q.status))add({stage:'backend',path:q.path??'index.html',code:q.code,...(q.reason?{reason:q.reason}:{}),...(q.collectionId?{component:q.collectionId}:{})});
 if(browser?.status==='failed'&&browser.interruption)add({stage:'transport',path:browser.interruption.path??'index.html',code:browser.interruption.stage});
 for(const row of browser?.rows??[]){
  const at={stage:'browser',path:row.path,device:row.device};
  for(const d of row.behavior?.diagnosticCases??[])add({...at,code:d.code,component:d.id,scenario:d.caseIndex,...(d.field?{field:d.field}:{})});
  for(const c of row.behavior?.componentFailures??[])add({...at,code:c});
  for(const check of row.transferChecks??[]){
   if(check.details?.length)for(const d of check.details)add({...at,code:d.code,reason:d.reason,component:d.component,target:check.path,scenario:d.scenario,...(d.field?{field:d.field}:{})});
   else for(const c of check.failures??[])add({...at,code:c,target:check.path});
  }
  for(const c of row.issues??[]){if(c==='cross_page_transfer_failed'&&row.transferChecks?.some(x=>x.failed))continue;if(['interactive_behavior_failed','calculator_behavior_failed'].includes(c)&&(row.behavior?.diagnosticCases?.length||row.behavior?.componentFailures?.length))continue;const e=row.evidence;let observation;if(c==='horizontal_overflow'&&count(e?.width)&&count(e?.scrollWidth)&&e.scrollWidth>e.width)observation={device:row.device,width:e.width,scrollWidth:e.scrollWidth};else if(c==='browser_errors'&&count(e?.errors))observation={device:row.device,count:e.errors};else if(c==='broken_images'&&count(e?.brokenImages))observation={device:row.device,count:e.brokenImages};else if(c==='unlabelled_fields'&&count(e?.unlabelledFields))observation={device:row.device,count:e.unlabelledFields};add({...at,code:c,...(observation?{observation}:{})})}
 }
 const rows=[...findings.values()];
 return {findings:rows,truncated:source?.truncated===true||rows.length===150,measured:!!source||!!publication||browser?.status==='complete'||browser?.status==='failed'};
}
export function renderErrorIntelligence(document,container,input){
 const report=buildErrorIntelligence(input),lang=document.documentElement.lang,l=lang==='sq'?1:lang==='fr'?2:0,t=k=>words[k]?.[l]??k;
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
 container.replaceChildren();container.hidden=!report.measured;if(container.hidden)return;
 container.append(make('h3',t('title')),make('p',t('disclaimer')));
 if(!report.findings.length){container.append(make('p',t('empty')));return}
 const list=make('ul');
 for(const f of report.findings){
  const li=make('li'),parts=[t(f.stage),f.path,f.code];if(f.line)parts.push(t('line')+' '+f.line);if(f.reference)parts.push(f.reference);if(f.component)parts.push(t('component')+' '+f.component);if(f.target)parts.push('→ '+f.target);if(f.field)parts.push(t('field')+' '+f.field);if(f.scenario!==undefined)parts.push(t('scenario')+' '+(f.scenario+1));if(f.devices.length)parts.push(t('devices')+': '+f.devices.map(t).join(', '));
  li.append(make('strong',parts.join(' · ')),make('p',t(messageKey(f))));for(const o of f.observations??[])li.append(make('p',t(o.device)+': '+(o.width!==undefined?o.width+' → '+o.scrollWidth+' px':o.count)));
  if(f.search){const a=f.search,e=a.example;li.append(make('p',t('attempts')+': '+a.attempted+' · '+t('undefined')+': '+a.undefinedValues+' · '+t('rejected')+': '+a.receiverRejected));if(e){const d=e.domain,allowed=d.kind==='choice'?d.options.map(o=>o.value).join(' | '):d.min+' … '+d.max;li.append(make('p',t('example')+': '+e.field+' = '+e.value+' · '+t('domain')+': '+allowed))}}
  list.append(li);
 }
 container.append(list);if(report.truncated)container.append(make('p',t('truncated')));
}
