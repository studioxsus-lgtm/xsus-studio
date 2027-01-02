import {parseFilterEdit} from './filter-edits.mjs';
import {filterPaginationSharedChange} from './filter-synthesis.mjs';
import {parseFunctionalComponentEdit,functionalComponentKinds} from './functional-component-edits.mjs';
// Coordinated page edits are a bounded, deterministic transaction. Resolve
// explicit scope against the saved source, apply each canonical edit, verify
// its exact footprint, and return a reviewable candidate (never save here).
import {editWebsiteContextually,isExplicitReplacement} from './contextual-edit.mjs';
import {splitEditInstructions} from './compound-edit-intent.mjs';
import {extractPreservationRequest,normalizeNaturalCommand} from './natural-edit-request.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {compositionForName} from './advanced-composition.mjs';
import {calculationRuntimeUpgrade} from './source-synthesis.mjs';
import {tableSortScript} from './table-sort-runtime.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {compareSourceDependencies} from './source-dependencies.mjs';
import {compareFunctionalImpact} from './functional-impact.mjs';
const q=String.raw`(?:"[^"\r\n]+"|“[^”\r\n]+”|«[^»\r\n]+»)`;
const separator=String.raw`(?:\s*,\s*(?:(?:and|dhe|et)\s+)?|\s+(?:and|dhe|et)\s+)`;
const names=q+'(?:'+separator+q+')*';
const scope=String.raw`(?:on\s+(?:the\s+)?pages?|n[eë]\s+faqe[tn]|sur\s+(?:la|les)\s+pages?|dans\s+(?:la|les)\s+pages?|(?:te|tek)\s+(?:faqja|faqen|rubrika|rubrik[eë]n))`;
const singular=String.raw`(?:on\s+(?:the\s+)?page|n[eë]\s+faqen|sur\s+la\s+page|dans\s+la\s+page|(?:te|tek)\s+(?:faqja|faqen|rubrika|rubrik[eë]n))`;
const all=String.raw`(?:on\s+all\s+pages|n[eë]\s+t[eë]\s+gjitha\s+faqet|sur\s+toutes\s+les\s+pages)`;
const except=String.raw`(?:except|except for|p[eë]rveç|p[eë]rvec|sauf)`;
const pluralStyle=String.raw`(?:make\s+(?:the\s+)?pages|b[eë]ji\s+faqet|rendez\s+les\s+pages)`;
const marker=new RegExp('^(?:'+scope+'|'+all+'|'+pluralStyle+')(?=\\s|$)','iu');
const re=s=>new RegExp('^'+s+'$','iu');
const exact=re(scope+'\\s+('+names+')\\s*[:,]\\s*(.+)');
const singleRef=String.raw`(?:`+q+String.raw`|[\p{L}\p{N}_./ -]{1,100}?)`;
const actionStart=String.raw`(?:add|append|change|set|make|link|connect|shto|ndrysho|modifiko|b[eë]je|vendos|lidhe|ajoute(?:r|z)?|modifie(?:r|z)?|changez|rendez(?:-la)?|mettez|reliez|liez|write|shkruaj|[ée]crivez|replace|z[eë]vend[eë]so|remplace(?:r|z)?|please|t[eë] lutem|s'il vous pla[iî]t|could you|can you|would you|a mund t[eë]|pouvez-vous|pourriez-vous)`;
const single=re(singular+'\\s+('+singleRef+')\\s*(?:[:,]\\s*|\\s+)(?='+actionStart+'\\b)(.+)');
const singleEnglish=re(String.raw`(?:on|in)\s+(?:the\s+)?(`+singleRef+String.raw`)\s+page\s*(?:[:,]\s*|\s+)(?=`+actionStart+String.raw`\b)(.+)`);
const singleBareSq=re(String.raw`(?:tek|te)\s+(`+singleRef+String.raw`)\s*(?:[:,]\s*|\s+)(?=`+actionStart+String.raw`\b)(.+)`);
const singleScope=s=>single.exec(s)??singleEnglish.exec(s)??singleBareSq.exec(s);
const every=re(all+'(?:\\s+'+except+'\\s+('+names+'))?\\s*[:,]\\s*(.+)');
const styleLead=re(pluralStyle+'\\s+('+names+')\\s+(?:more|m[eë]|plus)\\s+(.+?)\\.?');
const unquote=s=>s.slice(1,-1);
const extractNames=s=>[...s.matchAll(new RegExp(q,'gu'))].map(m=>unquote(m[0]));
const langMessages={
 en:['Specify the page names in quotation marks, and the exact change for those pages.','This coordinated action could not be applied exactly. No changes were saved.','A coordinated request supports up to eight page actions. Use smaller groups.'],
 sq:['Jep emrat e faqeve në thonjëza dhe ndryshimin e saktë për to.','Ky ndryshim nuk mund të zbatohej saktësisht. Asnjë ndryshim nuk u ruajt.','Një kërkesë e koordinuar mbështet deri në tetë veprime. Përdor grupe më të vogla.'],
 fr:['Indiquez les noms des pages entre guillemets et la modification exacte.','Cette modification coordonnée ne peut pas être appliquée exactement. Rien n’a été enregistré.','Une demande coordonnée accepte huit actions au maximum. Utilisez des groupes plus petits.']
};
const fail=(l,i,reason=1)=>{throw clarificationError([langMessages[l][reason]+' ('+(i+1)+')'])};
const normalized=s=>normalizeNaturalCommand(s.replace(/^(?:then|now|pastaj|tani|puis|maintenant)\s*[:,]?\s+/iu,''));
function commandsOf(prompt,language){return splitEditInstructions(extractPreservationRequest(prompt).command,language).commands.map(normalized)}
export function isCoordinatedEditRequest(prompt,language){if(isExplicitReplacement(prompt))return false;try{return commandsOf(prompt,language).some(s=>marker.test(s)||!!singleScope(s))}catch{return marker.test(normalized(prompt))||!!singleScope(normalized(prompt))}}
const pagePaths=files=>Object.keys(files).filter(p=>p.endsWith('.html')).sort();
const resolveList=(files,raw)=>{const paths=extractNames(raw).map(s=>resolveAssistantPage(files,s));if(!paths.length||new Set(paths).size!==paths.length)throw Error('Ambiguous scope');return paths};
function quote(v){return '"'+v+'"'}
const styleAction=re(String.raw`(?:make\s+(?:it|them|the\s+pages)\s+more|b[eë]j[ei]\s+(?:ato\s+)?m[eë]|rendez-(?:les|la)\s+plus|change\s+(?:the\s+)?(?:design|style)\s+to|ndrysho\s+(?:stilin|dizajnin)\s+n[eë]|modifiez\s+le\s+style\s+en)\s+(.+?)\.? `.trim());
const addSection=re(String.raw`(?:add|shto|ajoute(?:r|z)?)\s+(?:(?:a|an|nj[eë]|une|un)\s+)?(?:section|seksion(?:in)?)\s+(`+q+String.raw`)\s*:\s*(`+q+String.raw`)[.!]?`);
const sectionText=re(String.raw`(?:change|set|ndrysho|modifiko|vendos|modifiez)\s+(?:the\s+text\s+of\s+(?:the\s+)?section|tekstin\s+e\s+seksionit|le\s+texte\s+de\s+la\s+section)\s+(`+q+String.raw`|[\p{L}\p{N}_ -]{1,120}?)\s+(?:to|n[eë]|en|[aà])\s+(`+q+String.raw`)[.!]?`);
const layout=re(String.raw`(?:set|make|vendos|b[eë]je|mettez)\s+(?:(?:the|la)\s+)?(?:section|seksionin)\s+(`+q+String.raw`)\s+(?:to|n[eë]|en|[aà])\s+(one|two|three|nj[eë]|dy|tri|tre|une|deux|trois|[1-3])\s+(?:columns?|kolona?|colonnes?)\.? `.trim());
const buttonLink=re(String.raw`(?:link|connect|lidhe|reliez|liez)\s+(?:the\s+|le\s+)?(?:button|butonin|bouton)\s+(`+q+String.raw`)\s+(?:to\s+(?:the\s+)?page|me\s+faqen|vers\s+la\s+page)\s+(`+q+String.raw`)[.!]?`);
const titleAction=re(String.raw`(?:change|set|ndrysho|modifiko|modifiez)\s+(?:(?:the|le|la)\s+)?(heading|title|titullin kryesor|titullin|titre principal|titre)\s+(?:to|n[eë]|en|[aà])\s+(`+q+String.raw`)[.!]?`);
const paragraphAction=re(String.raw`(?:add|append|shto|ajoute(?:r|z)?)\s+(?:(?:a|an|nj[eë]|un|une)\s+)?(?:paragraph|paragraf(?:in)?|paragraphe)\s+(?:to|in|n[eë]|dans)\s+(?:(?:the|la)\s+)?(?:section|seksion(?:in)?)\s+(`+q+String.raw`)\s*:\s*(`+q+String.raw`)[.!]?`);
const plainSectionAction=re(String.raw`(?:add|shto|ajoute(?:r|z)?)\s+(?:(?:a|an|nj[eë]|une|un)\s+)?(?:section|seksion(?:in)?)\s+([\p{L}\p{N}_ -]{1,120})\s*:\s*(`+q+String.raw`)[.!]?`);
const unquotedBodyAction=re(String.raw`(?:add|shto|ajoute(?:r|z)?)\s+(?:(?:a|an|nj[eë]|une|un)\s+)?(?:section|seksion(?:in)?)\s+(`+q+String.raw`|[\p{L}\p{N}_ -]{1,120})\s*:\s*([^"“”«»\r\n]{1,2000})`);
// Scoped natural editing: the saved page has already been resolved. Accept
// ordinary sentence forms for a finite set of editorial operations; never
// infer an absent price, address, paragraph, button destination or section.
const naturalLabel=String.raw`(?:`+q+String.raw`|[\p{L}\p{N}_ .’'-]{1,120}?)`;
const naturalCopy=String.raw`(?:`+q+String.raw`|[^"“”«»\r\n]{1,2000})`;
const changeVerb=String.raw`(?:change|set|modify|ndrysho|modifiko|vendos|modifie(?:r|z)?|changez|mettez|write|shkruaj|[ée]crivez|replace|z[eë]vend[eë]so|remplace(?:r|z)?)`;
const to=String.raw`(?:\s+(?:to|with|n[eë]|me|en|par|[aà])\s+|\s*:\s*)`;
const naturalTitle=re(changeVerb+String.raw`\s+(?:(?:the|le|la)\s+)?(heading|main heading|headline|title|titullin kryesor|titullin|titre principal|titre)`+to+String.raw`(`+naturalCopy+String.raw`)[.!?]?`);
const naturalIntro=re(changeVerb+String.raw`\s+(?:(?:the|le|la)\s+)?(?:intro(?:duction)?|introductory paragraph|description|main description|p[eë]rshkrimin(?: kryesor)?|tekstin(?: hyr[eë]s)?|paragrafin hyr[eë]s|texte d['’]introduction|description principale)`+to+String.raw`(`+naturalCopy+String.raw`)[.!?]?`);
const naturalSection=re(String.raw`(?:add|shto|ajoute(?:r|z)?)\s+(?:(?:a|an|nj[eë]|une|un)\s+)?(?:section|seksion(?:in)?)\s+(?:(?:called|named|me titull(?:in)?|intitul[eé]e?)\s+)?(`+naturalLabel+String.raw`)\s*(?::\s*|\s+(?:with (?:the )?text|me tekst(?:in)?|avec (?:le )?texte)\s+)(`+naturalCopy+String.raw`)[.!?]?`);
const naturalSectionText=re(changeVerb+String.raw`\s+(?:the text of (?:the )?section|tekstin e seksionit|le texte de la section)\s+(`+naturalLabel+String.raw`)`+to+String.raw`(`+naturalCopy+String.raw`)[.!?]?`);
const naturalButtonText=re(changeVerb+String.raw`\s+(?:the (?:text|label) of (?:the )?button|the button label|tekstin e butonit|etiket[eë]n e butonit|le texte du bouton|le libell[eé] du bouton)\s+(`+naturalLabel+String.raw`)`+to+String.raw`(`+naturalCopy+String.raw`)[.!?]?`);
const naturalButtonLink=re(String.raw`(?:link|connect|lidhe|lidhi|reliez|liez)\s+(?:the\s+|le\s+)?(?:button|butonin|bouton)\s+(`+naturalLabel+String.raw`)\s+(?:to (?:the )?page|me faqen|vers la page|[aà] la page)\s+(`+naturalLabel+String.raw`)[.!?]?`);
const naturalStyle=re(String.raw`(?:make\s+(?:it|the\s+(?:page|design))\s+(?:more\s+)?|b[eë]je\s+(?:(?:faqen|dizajnin|stilin)\s+)?m[eë]\s+|rendez\s+(?:la page|le design)\s+(?:plus\s+)?|rendez-la\s+plus\s+)(.+?)\.?`);
const canonicalCopy=v=>/^["“«]/u.test(v)?v:quote(v.trim());
const canonicalLabel=v=>/^["“«]/u.test(v)?v:quote(v.trim());
const styleFor=s=>compositionForName(s)||compositionForName(s.replace(/s$/iu,''));
const styleNames={balanced:'balanced',minimal:'minimalist',editorial:'editorial',showcase:'modern',elegant:'elegant'};
function scopeCommand(action,path,forcedStyle){
 action=normalizeNaturalCommand(action);
 const filter=parseFilterEdit(action);if(filter&&!filter.followup&&!filter.page&&filter.kind==='filter-pagination'){const target=filter.name?'list '+quote(filter.name):'list';return filter.size===null?'Disable pagination in '+target+' on page '+quote(path):'Change page size in '+target+' on page '+quote(path)+' to '+filter.size;}
 if(filter&&!filter.followup&&!filter.page&&filter.name)return action.replace(/[.!?]$/u,'')+' on page '+quote(path);
 const component=parseFunctionalComponentEdit(action);
 if(component&&!component.relative&&!component.page)return action.replace(/[.!?]$/u,'')+' on page '+quote(path);
 const name=quote(path),style=forcedStyle??styleFor((styleAction.exec(action)??naturalStyle.exec(action))?.[1]?.trim()??'');
 if(style)return 'Make the page '+name+' more '+styleNames[style];
 let m;if(m=titleAction.exec(action))return (/^(?:heading|titullin kryesor|titre principal)$/iu.test(m[1])?'Change the heading':'Change the title')+' on page '+name+' to '+m[2];
 if(m=naturalSection.exec(action))return 'Add a section '+canonicalLabel(m[1])+' on page '+name+': '+canonicalCopy(m[2]);
 if(m=paragraphAction.exec(action))return 'Add paragraph to section '+m[1]+' on page '+name+': '+m[2];
 if(m=addSection.exec(action))return 'Add a section '+m[1]+' on page '+name+': '+m[2];
 if(m=plainSectionAction.exec(action))return 'Add a section '+quote(m[1].trim())+' on page '+name+': '+m[2];
 if(m=unquotedBodyAction.exec(action))return 'Add a section '+quote(/^["“«]/u.test(m[1])?unquote(m[1]):m[1].trim())+' on page '+name+': '+quote(m[2].trim());
 if(m=sectionText.exec(action))return 'Change the text of section '+(/^["“«]/u.test(m[1])?m[1]:quote(m[1].trim()))+' on page '+name+' to '+m[2];
 if(m=layout.exec(action)){const n=['one','një','nje','une','1'].includes(m[2].toLowerCase())?'one':['two','dy','deux','2'].includes(m[2].toLowerCase())?'two':'three';return 'Set section '+m[1]+' on page '+name+' to '+n+' columns'}
 if(m=buttonLink.exec(action))return 'Link button '+m[1]+' on page '+name+' to page '+m[2];
 if(m=naturalTitle.exec(action))return (/^(?:heading|main heading|headline|titullin kryesor|titre principal)$/iu.test(m[1])?'Change the heading':'Change the title')+' on page '+name+' to '+canonicalCopy(m[2]);
 if(m=naturalIntro.exec(action))return 'Change the introductory paragraph on page '+name+' to '+canonicalCopy(m[1]);
 if(m=naturalSectionText.exec(action))return 'Change the text of section '+canonicalLabel(m[1])+' on page '+name+' to '+canonicalCopy(m[2]);
 if(m=naturalButtonText.exec(action))return 'Change the text of the button '+canonicalLabel(m[1])+' on page '+name+' to '+canonicalCopy(m[2]);
 if(m=naturalButtonLink.exec(action))return 'Link button '+canonicalLabel(m[1])+' on page '+name+' to page '+canonicalLabel(m[2]);
 return null;
}
const allowed=new Set([...functionalComponentKinds,'page-style','add-section','add-paragraph','section-text','section-layout','link-button','button-label','headline','text','title','legacy-title','card-text','card-style','section-style','card-title','calculation-formula','calculation-rule','calculation-input-label','calculation-add-input','calculation-remove-input','calculation-result-label','filter-add-entry','filter-remove-entry','filter-edit-title','filter-edit-category','filter-edit-description','filter-rename-category','filter-pagination','filter-reorder-entry','component-faq-mode','component-table-sort','component-table-add-row','component-table-remove-row','component-table-cell','component-faq-add','component-faq-answer','component-faq-remove','component-choice-add','component-choice-detail','component-choice-remove']);
const diff=(a,b)=>[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]).sort();
function checkStep(before,after,operation,expected){
 if(!operation||!allowed.has(operation.kind)||!operation.path?.endsWith('.html')||typeof before[operation.path]!=='string'||expected&&expected!==operation.path||!Object.hasOwn(after,operation.path))return false;
 const changes=diff(before,after);
 if(!changes.includes(operation.path))return false;
 return changes.every(p=>{
  if(p===operation.path)return true;
  if(operation.kind==='filter-pagination'&&filterPaginationSharedChange(before,after,p))return true;
  if(p==='design.css'&&['page-style','component-table-sort','section-layout','section-style','card-style'].includes(operation.kind))return typeof before[p]==='string'&&after[p]?.startsWith(before[p]);
  if(p==='xs-calculation.js'&&operation.kind==='calculation-rule')return calculationRuntimeUpgrade(before[p],after[p]);
  if(p==='xs-table-sort.js'&&operation.kind==='component-table-sort')return !Object.hasOwn(before,p)&&after[p]===tableSortScript||before[p]===tableSortScript&&!Object.hasOwn(after,p);
  return false;
 });
}
const catalogMessage={
 en:'This request includes product records, prices and stock, which are business data, not page text. Add them in the catalogue management panel or Business dashboard → AI Business Editor. Ask separately for a change to the page content. No changes were saved.',
 sq:'Kërkesa përfshin produktet, çmimet dhe stokun, që janë të dhëna biznesi, jo tekst i faqes. Shtoji te menaxhimi i katalogut ose Paneli i administrimit → Editori AI i biznesit. Kërko veçmas ndryshimin e përmbajtjes së faqes. Asnjë ndryshim nuk u ruajt.',
 fr:'Cette demande inclut les produits, prix et stocks, qui sont des données métier, pas du texte de page. Ajoutez-les dans la gestion du catalogue ou Tableau de bord → Éditeur IA métier. Demandez séparément une modification du contenu. Rien n’a été enregistré.'
};
const unsupportedAction={
 en:path=>'I identified '+path+', but could not apply the requested action. Specify one supported content or design change, with the exact text if needed. No changes were saved.',
 sq:path=>'Identifikova '+path+', por veprimi i kërkuar nuk zbatohet në këtë formë. Përcakto një ndryshim të përmbajtjes ose dizajnit, me tekstin e saktë nëse nevojitet. Asnjë ndryshim nuk u ruajt.',
 fr:path=>'J’ai identifié '+path+', mais la modification demandée ne peut pas être appliquée ainsi. Précisez un changement de contenu ou de design, avec le texte exact si nécessaire. Rien n’a été enregistré.'
};
const missingPage={
 en:list=>'I could not identify one exact page for this request. Choose from these saved pages: '+list+'. No changes were saved.',
 sq:list=>'Nuk identifikova një faqe të vetme për këtë kërkesë. Zgjidh nga faqet e ruajtura: '+list+'. Asnjë ndryshim nuk u ruajt.',
 fr:list=>'Je ne trouve pas une page unique pour cette demande. Choisissez parmi ces pages enregistrées : '+list+'. Rien n’a été enregistré.'
};
const missingContent={
 en:path=>'The page '+path+' exists, but I could not find a unique matching section, card or text. Check the exact title or current text before retrying. No changes were saved.',
 sq:path=>'Faqja '+path+' ekziston, por nuk gjeta një seksion, kartë ose tekst unik që përputhet. Kontrollo titullin ose tekstin aktual. Asnjë ndryshim nuk u ruajt.',
 fr:path=>'La page '+path+' existe, mais je ne trouve pas une section, carte ou un texte unique. Vérifiez le titre ou le texte actuel. Rien n’a été enregistré.'
};
function catalogDataRequest(prompt){
 const unquoted=prompt.replace(/"[^"\r\n]*"|“[^”\r\n]*”|«[^»\r\n]*»/gu,' ');
 return /(?:^|[:,]\s*|\s)(?:create|build|add|krijo|nd[eë]rto|shto|cr[eé]ez|ajoutez)\s+(?:(?:a|the|nj[eë]|un|une|le)\s+)?(?:(?:functional|product|interactive|real|funksional|dinamik|produkti|produktesh|fonctionnel|interactif|de produits)\s+){0,4}(?:catalogue|catalog|katalog\p{L}*)\b/iu.test(unquoted)&&/(?<![\p{L}\p{N}])(?:stock|inventory|stok\p{L}*|inventar\p{L}*)(?![\p{L}\p{N}])/iu.test(unquoted)&&/(?<![\p{L}\p{N}])(?:prices?|çmim\p{L}*|cmim\p{L}*|prix)(?![\p{L}\p{N}])/iu.test(unquoted)&&/(?<![\p{L}\p{N}])(?:owner|pronari|propri[eé]taire|stored|ruajtur|enregistr[eé])(?![\p{L}\p{N}])/iu.test(unquoted);
}
export function prepareCoordinatedEdit(original,prompt,language){
 if(!isCoordinatedEditRequest(prompt,language))return null;
 if(catalogDataRequest(prompt))throw clarificationError([catalogMessage[language]]);
 let commands;try{commands=commandsOf(prompt,language)}catch(e){if(e?.message==='Clarification required')throw e;fail(language,0,2)}
 const groups=[],expanded=[];
 for(const [i,c] of commands.entries()){
  try{
   let paths,action,style,m;
   if(m=exact.exec(c)){paths=resolveList(original,m[1]);action=m[2]}
   else if(m=singleScope(c)){paths=[resolveAssistantPage(original,m[1].trim())];action=m[2]}
   else if(m=every.exec(c)){const excluded=m[1]?resolveList(original,m[1]):[];paths=pagePaths(original).filter(p=>!excluded.includes(p));action=m[2]}
   else if(m=styleLead.exec(c)){paths=resolveList(original,m[1]);style=styleFor(m[2]);if(!style)fail(language,i,0);action=''}
   else if(marker.test(c))fail(language,i,0);
   if(paths){
    if(!paths.length)fail(language,i,0);
    for(const path of paths){const command=scopeCommand(action,path,style);if(!command)throw clarificationError([unsupportedAction[language](path)]);expanded.push({step:i,command,path})}
   }else expanded.push({step:i,command:c});
   if(expanded.length>8)fail(language,i,2);
  }catch(e){if(e?.message==='Clarification required')throw e;if(['Invalid contextual target','Ambiguous scope'].includes(e?.message))throw clarificationError([missingPage[language](pagePaths(original).slice(0,8).join(', ').slice(0,300))]);fail(language,i,0)}
 }
 let files=structuredClone(original);const operations=[];
 for(const {step,command,path} of expanded){
  try{
   // Never infer "it" from a group. Every ordinary extra instruction must
   // resolve independently against its explicit name or unique component.
   const result=editWebsiteContextually(command,files,language);
   const op=result.operations[0];
   if(result.operations.length!==1||!checkStep(files,result.files,op,path))fail(language,step);
   let g=groups.at(-1);if(!g||g.step!==step+1){g={step:step+1,operations:[]};groups.push(g)}
   g.operations.push(op);operations.push(op);files=result.files;
  }catch(e){if(e?.message==='Clarification required'&&Array.isArray(e.questions)&&e.questions.length)throw e;if(e?.message==='Invalid contextual target'&&path)throw clarificationError([missingContent[language](path)]);fail(language,step)}
 }
 const changed=diff(original,files),changedPages=changed.filter(p=>p.endsWith('.html')),preservedPages=pagePaths(original).filter(p=>!changedPages.includes(p)),sharedPaths=changed.filter(p=>!p.endsWith('.html'));
 const dependency=compareSourceDependencies(original,files);if(!changedPages.length||JSON.stringify([...new Set(operations.map(o=>o.path))].sort())!==JSON.stringify(changedPages)||!dependency.scanComplete||dependency.newIssueCount||compareFunctionalImpact(original,files).newIssueCount)fail(language,0);
 return {files,operations,coordinatedEdit:{version:1,groups,changedPages,preservedPages,sharedPaths}};
}
