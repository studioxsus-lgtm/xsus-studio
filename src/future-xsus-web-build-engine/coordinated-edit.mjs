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
const scope=String.raw`(?:on\s+(?:the\s+)?pages?|n[eë]\s+faqe[tn]|sur\s+(?:la|les)\s+pages?|dans\s+(?:la|les)\s+pages?)`;
const all=String.raw`(?:on\s+all\s+pages|n[eë]\s+t[eë]\s+gjitha\s+faqet|sur\s+toutes\s+les\s+pages)`;
const except=String.raw`(?:except|except for|p[eë]rveç|p[eë]rvec|sauf)`;
const pluralStyle=String.raw`(?:make\s+(?:the\s+)?pages|b[eë]ji\s+faqet|rendez\s+les\s+pages)`;
const marker=new RegExp('^(?:'+scope+'|'+all+'|'+pluralStyle+')(?=\\s|$)','iu');
const re=s=>new RegExp('^'+s+'$','iu');
const exact=re(scope+'\\s+('+names+')\\s*[:,]\\s*(.+)');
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
export function isCoordinatedEditRequest(prompt,language){if(isExplicitReplacement(prompt))return false;try{return commandsOf(prompt,language).some(s=>marker.test(s))}catch{return marker.test(normalized(prompt))}}
const pagePaths=files=>Object.keys(files).filter(p=>p.endsWith('.html')).sort();
const resolveList=(files,raw)=>{const paths=extractNames(raw).map(s=>resolveAssistantPage(files,s));if(!paths.length||new Set(paths).size!==paths.length)throw Error('Ambiguous scope');return paths};
function quote(v){return '"'+v+'"'}
const styleAction=re(String.raw`(?:make\s+(?:them|the\s+pages)\s+more|b[eë]ji\s+(?:ato\s+)?m[eë]|rendez-les\s+plus|change\s+(?:the\s+)?(?:design|style)\s+to|ndrysho\s+(?:stilin|dizajnin)\s+n[eë]|modifiez\s+le\s+style\s+en)\s+(.+?)\.? `.trim());
const addSection=re(String.raw`(?:add|shto|ajoute(?:r|z)?)\s+(?:(?:a|an|nj[eë]|une|un)\s+)?(?:section|seksion(?:in)?)\s+(`+q+String.raw`)\s*:\s*(`+q+String.raw`)[.!]?`);
const sectionText=re(String.raw`(?:change|set|ndrysho|modifiko|modifiez)\s+(?:the\s+text\s+of\s+(?:the\s+)?section|tekstin\s+e\s+seksionit|le\s+texte\s+de\s+la\s+section)\s+(`+q+String.raw`)\s+(?:to|n[eë]|en|[aà])\s+(`+q+String.raw`)[.!]?`);
const layout=re(String.raw`(?:set|make|vendos|b[eë]je|mettez)\s+(?:(?:the|la)\s+)?(?:section|seksionin)\s+(`+q+String.raw`)\s+(?:to|n[eë]|en|[aà])\s+(one|two|three|nj[eë]|dy|tri|tre|une|deux|trois|[1-3])\s+(?:columns?|kolona?|colonnes?)\.? `.trim());
const buttonLink=re(String.raw`(?:link|connect|lidhe|reliez|liez)\s+(?:the\s+|le\s+)?(?:button|butonin|bouton)\s+(`+q+String.raw`)\s+(?:to\s+(?:the\s+)?page|me\s+faqen|vers\s+la\s+page)\s+(`+q+String.raw`)[.!]?`);
const styleFor=s=>compositionForName(s)||compositionForName(s.replace(/s$/iu,''));
const styleNames={balanced:'balanced',minimal:'minimalist',editorial:'editorial',showcase:'modern',elegant:'elegant'};
function scopeCommand(action,path,forcedStyle){
 const filter=parseFilterEdit(action);if(filter&&!filter.followup&&!filter.page&&filter.kind==='filter-pagination'){const target=filter.name?'list '+quote(filter.name):'list';return filter.size===null?'Disable pagination in '+target+' on page '+quote(path):'Change page size in '+target+' on page '+quote(path)+' to '+filter.size;}
 if(filter&&!filter.followup&&!filter.page&&filter.name)return action.replace(/[.!?]$/u,'')+' on page '+quote(path);
 const component=parseFunctionalComponentEdit(action);
 if(component&&!component.relative&&!component.page)return action.replace(/[.!?]$/u,'')+' on page '+quote(path);
 const name=quote(path),style=forcedStyle??styleFor(styleAction.exec(action)?.[1]?.trim()??'');
 if(style)return 'Make the page '+name+' more '+styleNames[style];
 let m;if(m=addSection.exec(action))return 'Add a section '+m[1]+' on page '+name+': '+m[2];
 if(m=sectionText.exec(action))return 'Change the text of section '+m[1]+' on page '+name+' to '+m[2];
 if(m=layout.exec(action)){const n=['one','një','nje','une','1'].includes(m[2].toLowerCase())?'one':['two','dy','deux','2'].includes(m[2].toLowerCase())?'two':'three';return 'Set section '+m[1]+' on page '+name+' to '+n+' columns'}
 if(m=buttonLink.exec(action))return 'Link button '+m[1]+' on page '+name+' to page '+m[2];
 return null;
}
const allowed=new Set([...functionalComponentKinds,'page-style','add-section','section-text','section-layout','link-button','button-label','headline','text','title','legacy-title','card-text','card-style','section-style','card-title','calculation-formula','calculation-rule','calculation-input-label','calculation-add-input','calculation-remove-input','calculation-result-label','filter-add-entry','filter-remove-entry','filter-edit-title','filter-edit-category','filter-edit-description','filter-rename-category','filter-pagination','filter-reorder-entry','component-faq-mode','component-table-sort','component-table-add-row','component-table-remove-row','component-table-cell','component-faq-add','component-faq-answer','component-faq-remove','component-choice-add','component-choice-detail','component-choice-remove']);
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
export function prepareCoordinatedEdit(original,prompt,language){
 if(!isCoordinatedEditRequest(prompt,language))return null;
 const commands=commandsOf(prompt,language),groups=[],expanded=[];
 for(const [i,c] of commands.entries()){
  try{
   let paths,action,style,m;
   if(m=exact.exec(c)){paths=resolveList(original,m[1]);action=m[2]}
   else if(m=every.exec(c)){const excluded=m[1]?resolveList(original,m[1]):[];paths=pagePaths(original).filter(p=>!excluded.includes(p));action=m[2]}
   else if(m=styleLead.exec(c)){paths=resolveList(original,m[1]);style=styleFor(m[2]);if(!style)fail(language,i,0);action=''}
   else if(marker.test(c))fail(language,i,0);
   if(paths){
    if(!paths.length)fail(language,i,0);
    for(const path of paths){const command=scopeCommand(action,path,style);if(!command)fail(language,i,0);expanded.push({step:i,command,path})}
   }else expanded.push({step:i,command:c});
   if(expanded.length>8)fail(language,i,2);
  }catch(e){if(e?.message==='Clarification required')throw e;fail(language,i,0)}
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
  }catch(e){if(e?.message==='Clarification required'&&e.questions?.some(x=>x.startsWith(langMessages[language][1])))throw e;fail(language,step)}
 }
 const changed=diff(original,files),changedPages=changed.filter(p=>p.endsWith('.html')),preservedPages=pagePaths(original).filter(p=>!changedPages.includes(p)),sharedPaths=changed.filter(p=>!p.endsWith('.html'));
 const dependency=compareSourceDependencies(original,files);if(!changedPages.length||JSON.stringify([...new Set(operations.map(o=>o.path))].sort())!==JSON.stringify(changedPages)||!dependency.scanComplete||dependency.newIssueCount||compareFunctionalImpact(original,files).newIssueCount)fail(language,0);
 return {files,operations,coordinatedEdit:{version:1,groups,changedPages,preservedPages,sharedPaths}};
}
