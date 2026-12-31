import {parseConfiguratorEdit,configuratorEditKinds,configuratorEditMention,isConfiguratorEditAttempt,editConfiguratorDefinition} from './configurator-edits.mjs';
import {parseWizardEdit,wizardEditKinds,wizardEditMention,editWizardDefinition} from './wizard-edits.mjs';
import {choiceName} from './choice-component.mjs';
import {componentState,replaceComponent} from './component-synthesis.mjs';
import {tableSortScript} from './table-sort-runtime.mjs';
import {splitEditInstructions} from './compound-edit-intent.mjs';
import {extractPreservationRequest,normalizeNaturalCommand} from './natural-edit-request.mjs';
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const q='(?:"[^"\\n]+"|“[^”\\n]+”|«[^»\\n]+»)';
const ref='(?:'+q+'|[\\p{L}\\p{N}_./ -]{1,100}?)';
const val=s=>s?.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c);
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const page='(?:\\s+(?:on(?: the)? page|n[eë] faqen|sur la page)\\s+('+ref+'))?';
const faq='(?:FAQ|FAQ-n[eë]|la FAQ|dans la FAQ)';
const table='(?:table|tabel[eë]n|tabel[eë]s|tabela|tableau|le tableau)';
// A relative target is a separate grammar alternative; quoted names are never pronouns.
const tableTarget='(?:'+table+'\\s+('+ref+')|(?:this|that) table|k[eë]t[eë] tabel[eë]|k[eë]saj tabele|kjo tabel[eë]|ce tableau)';
const faqTarget='(?:'+faq+'\\s+('+ref+')|(?:this|that) FAQ|k[eë]t[eë] FAQ|k[eë]saj FAQ|cette FAQ)';
const re=s=>new RegExp('^'+s+'[.!?]?$','iu');
const choiceTarget='(?:'+choiceName+'\\s+('+ref+')|(?:this selector|k[eë]t[eë] zgjedh[eë]s|ce s[eé]lecteur))';
const patterns=[
 [re('(?:add|shto|ajoutez)\\s+(?:option|opsionin|option)\\s+('+q+')\\s+(?:with details|me detajet|avec les d[eé]tails)\\s+('+q+')\\s+(?:to|n[eë]|dans)\\s+'+choiceTarget+page),'component-choice-add','choice',m=>({name:val(m[3]),page:val(m[4]),option:val(m[1]),detail:val(m[2])})],
 [re('(?:change|ndrysho|modifiez)\\s+(?:the details of option|detajet e opsionit|les d[eé]tails de l.option)\\s+('+q+')\\s+(?:in|n[eë]|dans)\\s+'+choiceTarget+page+'\\s+(?:to|n[eë]|à)\\s+('+q+')'),'component-choice-detail','choice',m=>({name:val(m[2]),page:val(m[3]),option:val(m[1]),detail:val(m[4])})],
 [re('(?:remove|hiq|supprimez)\\s+(?:option|opsionin|option)\\s+('+q+')\\s+(?:from|nga|de)\\s+'+choiceTarget+page),'component-choice-remove','choice',m=>({name:val(m[2]),page:val(m[3]),option:val(m[1])})],
 [re('(?:enable|activate|aktivizo|active(?:r|z)?)\\s+(?:sorting|renditjen|le tri)\\s+(?:in(?: the)?|on(?: the)?|n[eë]|dans)\\s+'+tableTarget+page),'component-table-sort','table',m=>({name:val(m[1]),page:val(m[2]),update:{sortable:true}})],
 [re('(?:disable|turn off|çaktivizo|caktivizo|d[eé]sactive(?:r|z)?)\\s+(?:sorting|renditjen|le tri)\\s+(?:in(?: the)?|on(?: the)?|n[eë]|dans)\\s+'+tableTarget+page),'component-table-sort','table',m=>({name:val(m[1]),page:val(m[2]),update:{sortable:false}})],
 [re('(?:make (?:the )?|b[eë]je |rendez (?:la )?)'+faqTarget+page+'\\s+(?:open only one question at a time|t[eë] hap[eë] vet[eë]m nj[eë] pyetje nj[eë]her[eë]sh|ouvrir une seule question à la fois)'),'component-faq-mode','faq',m=>({name:val(m[1]),page:val(m[2]),update:{exclusive:true}})],
 [re('(?:allow multiple questions open in(?: the)?|lejo disa pyetje t[eë] hapura n[eë]|autorisez plusieurs questions ouvertes dans(?: la)?)\\s+'+faqTarget+page),'component-faq-mode','faq',m=>({name:val(m[1]),page:val(m[2]),update:{exclusive:false}})],
 [re('(?:add|shto|ajoutez)\\s+(?:a |nj[eë] )?(?:row|rreshtin|ligne)\\s+('+q+')\\s+(?:to(?: the)?|in(?: the)?|n[eë]|dans)\\s+'+tableTarget+page),'component-table-add-row','table',m=>({name:val(m[2]),page:val(m[3]),row:val(m[1]).split('|').map(v=>v.trim())})],
 [re('(?:remove|delete|hiq|fshi|supprimez)\\s+(?:the )?(?:row|rreshtin|ligne)\\s+('+q+')\\s+(?:from(?: the)?|nga|du|de)\\s+'+tableTarget+page),'component-table-remove-row','table',m=>({name:val(m[2]),page:val(m[3]),key:val(m[1])})],
 [re('(?:change|set|ndrysho|modifiez)\\s+(?:the cell|cell|qeliz[eë]n|la cellule)\\s+('+q+')\\s+(?:in row|n[eë] rreshtin|dans la ligne)\\s+('+q+')\\s+(?:of(?: the)?|e|du|de)\\s+'+tableTarget+page+'\\s+(?:to|n[eë]|en|à)\\s+('+q+')'),'component-table-cell','table',m=>({name:val(m[3]),page:val(m[4]),column:val(m[1]),key:val(m[2]),value:val(m[5])})],
 [re('(?:add|shto|ajoutez)\\s+(?:question|pyetjen|question)\\s+('+q+')\\s+(?:with answer|me p[eë]rgjigje|avec réponse)\\s+('+q+')\\s+(?:to|n[eë]|dans)\\s+'+faqTarget+page),'component-faq-add','faq',m=>({name:val(m[3]),page:val(m[4]),question:val(m[1]),answer:val(m[2])})],
 [re('(?:change|ndrysho|modifiez)\\s+(?:the answer to question|p[eë]rgjigjen e pyetjes|la réponse à la question)\\s+('+q+')\\s+(?:in|n[eë]|dans)\\s+'+faqTarget+page+'\\s+(?:to|n[eë]|en|à)\\s+('+q+')'),'component-faq-answer','faq',m=>({name:val(m[2]),page:val(m[3]),question:val(m[1]),answer:val(m[4])})],
 [re('(?:remove|hiq|supprimez)\\s+(?:question|pyetjen|question)\\s+('+q+')\\s+(?:from|nga|de)\\s+'+faqTarget+page),'component-faq-remove','faq',m=>({name:val(m[2]),page:val(m[3]),question:val(m[1])})]
];
export const functionalComponentKinds=Object.freeze([...new Set([...patterns.map(x=>x[1]),...wizardEditKinds,...configuratorEditKinds])]);
const words={en:'Specify the exact component title, its page if repeated, and an unambiguous functional change. No part of the request was saved.',sq:'Përcakto emrin e saktë të komponentit, faqen nëse përsëritet dhe ndryshimin funksional. Asnjë pjesë nuk u ruajt.',fr:'Précisez le titre exact du composant, sa page si répété et la modification fonctionnelle. Aucune partie n’a été enregistrée.'};
const reject=(lang,choices=[])=>{throw clarificationError([words[lang]+(choices.length?' '+choices.slice(0,6).map(b=>b.title+' ('+b.page+')').join(' · '):'')])};
function directComponentEdit(cmd){
 const configurator=parseConfiguratorEdit(cmd);if(configurator)return configurator;
 const wizard=parseWizardEdit(cmd);if(wizard)return wizard;
 for(const [pattern,kind,type,extract] of patterns){const m=pattern.exec(cmd);if(m){const op=extract(m);return {kind,type,...op,...(!op.name?{relative:true}:{})}}}
 return null;
}
export function parseFunctionalComponentEdit(raw){
 const cmd=normalizeNaturalCommand(raw.replace(/^(?:then|now|pastaj|tani|puis|maintenant)\s*[:,]?\s+/iu,''));
 // A grouped page scope is appended after the complete typed instruction.
 // Resolve it without changing the operation or inferring any target.
 const suffix=new RegExp(String.raw`^(.+?)\s+(?:on(?: the)? page|n[eë] faqen|sur la page)\s+(${q})[.!?]?$`,'iu').exec(cmd);
 if(suffix){const op=directComponentEdit(suffix[1]);if(op)return op.page?null:{...op,page:val(suffix[2])}}
 return directComponentEdit(cmd);
}
export function prepareFunctionalComponentEdits(original,prompt,lang,{focus:initialFocus}={}){
 const request=extractPreservationRequest(prompt);
 if(!configuratorEditMention.test(request.command)&&!wizardEditMention.test(request.command)&&!/(?<![\p{L}\p{N}_])(?:selector|zgjedh[eë]s|s[eé]lecteur|FAQ|tabel[eë]n|tabel[eë]s|tabela|tabel[eë]|tabele|table|tableau)(?![\p{L}\p{N}_])/iu.test(request.command))return null;
 let cmds;try{cmds=splitEditInstructions(request.command,lang).commands}catch(e){throw e}
 const parsed=cmds.map(parseFunctionalComponentEdit);if(!parsed.some(Boolean)){if(cmds.some(c=>isConfiguratorEditAttempt(normalizeNaturalCommand(c))))reject(lang);return null;}
 if(parsed.some(p=>!p))reject(lang);
 const files={...original},operations=[];let focus=initialFocus?validateAssistantFocus(original,initialFocus):null;
 if(Object.hasOwn(files,'xs-table-sort.js')&&files['xs-table-sort.js']!==tableSortScript)reject(lang);
 for(const op of parsed){
  const states=Object.keys(files).filter(p=>p.endsWith('.html')).map(p=>componentState(files,p));if(states.some(s=>!s.ok))reject(lang);
  let page;try{if(op.page)page=resolveAssistantPage(files,op.page)}catch{reject(lang)}
  const candidates=states.flatMap(s=>s.blocks).filter(b=>b.kind===op.type&&(!page||b.page===page));
  if(op.relative&&(!focus||focus.kind!==op.type||page&&page!==focus.path))reject(lang,candidates);
  const matches=candidates.filter(b=>op.relative?b.page===focus.path&&fold(b.title)===fold(focus.name):fold(b.title)===fold(op.name));if(matches.length!==1)reject(lang,candidates);
  const old=matches[0];let update=op.update;
  if(op.type==='configurator')update=editConfiguratorDefinition(old,op);
  if(op.type==='wizard'){
   const siteLanguage=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(files[old.page])?.[1]??lang;
   update=editWizardDefinition(old,op,files[old.page],siteLanguage);
  }
  if(op.kind==='component-table-add-row'){if(old.rows.some(r=>fold(r[0])===fold(op.row[0])))reject(lang);update={rows:[...old.rows,op.row]}}
  if(['component-table-remove-row','component-table-cell'].includes(op.kind)){const ids=old.rows.map((r,i)=>fold(r[0])===fold(op.key)?i:-1).filter(i=>i>=0);if(ids.length!==1)reject(lang);const rows=structuredClone(old.rows);if(op.kind==='component-table-remove-row')rows.splice(ids[0],1);else{const col=old.columns.findIndex(c=>fold(c)===fold(op.column));if(col<0||col===0&&rows.some((r,i)=>i!==ids[0]&&fold(r[0])===fold(op.value)))reject(lang);rows[ids[0]][col]=op.value}update={rows}}
  if(op.kind==='component-choice-add')update={items:[...old.items,[op.option,op.detail]]};
  if(['component-choice-detail','component-choice-remove'].includes(op.kind)){const idx=old.items.findIndex(r=>fold(r[0])===fold(op.option));if(idx<0)reject(lang);const items=structuredClone(old.items);if(op.kind==='component-choice-remove')items.splice(idx,1);else items[idx][1]=op.detail;update={items}}
  if(op.kind==='component-faq-add')update={items:[...old.items,[op.question,op.answer]]};
  if(['component-faq-answer','component-faq-remove'].includes(op.kind)){const idx=old.items.findIndex(r=>fold(r[0])===fold(op.question));if(idx<0)reject(lang);const items=structuredClone(old.items);if(op.kind==='component-faq-remove')items.splice(idx,1);else items[idx][1]=op.answer;update={items}}
  if(!update||!replaceComponent(files,old.page,old.id,update))reject(lang);
  operations.push({kind:op.kind,path:old.page});
  focus=validateAssistantFocus(files,{kind:old.kind,path:old.page,name:old.title});
 }
 if(Object.keys(files).length===Object.keys(original).length&&Object.keys(files).every(p=>files[p]===original[p]))reject(lang);
 if(!validateProject(files).valid||!auditGeneratedWebsite(files).valid||Object.keys(files).filter(p=>p.endsWith('.html')).some(p=>!componentState(files,p).ok))reject(lang);
 return {files,operations,focus};
}
