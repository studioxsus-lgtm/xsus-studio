// Bounded conversational edits to the canonical list definition, never
// arbitrary HTML or JavaScript. Keep the existing list ID and other sources.
import {filterSourceState,replaceFilterEntries} from './filter-synthesis.mjs';
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {splitEditInstructions} from './compound-edit-intent.mjs';
import {extractPreservationRequest,normalizeNaturalCommand} from './natural-edit-request.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const quoted='(?:"[^"\\n]+"|“[^”\\n]+”|«[^»\\n]+»)';
const val=s=>s?.slice(1,-1).trim();
const name='(?:the list|list|lista|list[eë]n|list[eë]s|la liste|liste)';
const current='(?:this list|k[eë]t[eë] list[eë]|cette liste)';
const page='(?:on (?:the )?page|n[eë] faqen|sur la page)';
const suffix='(?:\\s+(?:'+name+'\\s+('+quoted+')|('+current+')))(?:\\s+'+page+'\\s+('+quoted+'))?';
const q='('+quoted+')';
const add='(?:add|shto|ajoute(?:r|z)?)';
const change='(?:change|set|ndrysho|modifie(?:r|z)?|changez)';
const remove='(?:remove|delete|hiq|fshi|supprime(?:r|z)?|retirez)';
const rename='(?:rename|riem[eë]rto|renomme(?:r|z)?)';
const item='(?:the entry|entry|the item|item|artikullin|artikullit|artikull|l.entry|l.entr[eé]e|entr[eé]e)';
const category='(?:the category|category|kategori|kategorin[eë]|cat[eé]gorie|la cat[eé]gorie)';
const inList='(?:in|to|from|te|tek|n[eë]|nga|dans|de|à)';
const to='(?:to|n[eë]|en|à)';
const pattern=s=>new RegExp('^'+s+'[.!]?$', 'iu');
const patterns=[
 [pattern(add+'\\s+'+item+'\\s+'+q+'\\s+(?:with category|me kategori|avec (?:la )?cat[eé]gorie)\\s+'+q+'\\s+(?:and description|dhe p[eë]rshkrim|et (?:la )?description)\\s+'+q+'\\s+'+inList+suffix),'filter-add-entry',m=>({title:val(m[1]),category:val(m[2]),body:val(m[3]),name:val(m[4]),followup:!!m[5],page:val(m[6])})],
 [pattern(remove+'\\s+'+item+'\\s+'+q+'\\s+'+inList+suffix),'filter-remove-entry',m=>({title:val(m[1]),name:val(m[2]),followup:!!m[3],page:val(m[4])})],
 [pattern(rename+'\\s+'+item+'\\s+'+q+'\\s+'+inList+suffix+'\\s+'+to+'\\s+'+q),'filter-edit-title',m=>({title:val(m[1]),name:val(m[2]),followup:!!m[3],page:val(m[4]),value:val(m[5])})],
 [pattern(change+'\\s+(?:the category of|kategorin[eë] e|la cat[eé]gorie de)\\s+'+item+'\\s+'+q+'\\s+'+inList+suffix+'\\s+'+to+'\\s+'+q),'filter-edit-category',m=>({title:val(m[1]),name:val(m[2]),followup:!!m[3],page:val(m[4]),value:val(m[5])})],
 [pattern(change+'\\s+(?:the description of|p[eë]rshkrimin e|la description de)\\s+'+item+'\\s+'+q+'\\s+'+inList+suffix+'\\s+'+to+'\\s+'+q),'filter-edit-description',m=>({title:val(m[1]),name:val(m[2]),followup:!!m[3],page:val(m[4]),value:val(m[5])})],
 [pattern(rename+'\\s+'+category+'\\s+'+q+'\\s+'+inList+suffix+'\\s+'+to+'\\s+'+q),'filter-rename-category',m=>({category:val(m[1]),name:val(m[2]),followup:!!m[3],page:val(m[4]),value:val(m[5])})]
];
export const filterEditKinds=Object.freeze(patterns.map(x=>x[1]));
const words={
 en:{target:'Specify the exact filter list name and page if repeated. Use “this list” after selecting a list.',data:'Specify a unique entry title, category and description in quotes. Keep 2–40 entries and 2–12 distinct categories.',mixed:'Use the list editing commands separately from other website changes.',invalid:'The existing list is not valid. Repair the source before editing.'},
 sq:{target:'Përcakto emrin e saktë të listës dhe faqen nëse përsëritet. Përdor “këtë listë” pas zgjedhjes së saj.',data:'Jep titull unik, kategori dhe përshkrim në thonjëza. Ruaj 2–40 artikuj dhe 2–12 kategori të ndryshme.',mixed:'Bëji ndryshimet e listës veçmas nga ndryshimet e tjera të website-it.',invalid:'Lista ekzistuese nuk është e vlefshme. Riparo kodin para ndryshimit.'},
 fr:{target:'Précisez le nom exact de la liste et la page s’il existe en double. Utilisez « cette liste » après l’avoir sélectionnée.',data:'Indiquez un titre unique, une catégorie et une description entre guillemets. Gardez 2–40 entrées et 2–12 catégories distinctes.',mixed:'Effectuez les modifications de liste séparément des autres modifications du site.',invalid:'La liste existante n’est pas valide. Réparez le code avant modification.'}
};
const reject=(lang,key)=>{throw clarificationError([words[lang][key]])};
export function parseFilterEdit(command){
 const c=normalizeNaturalCommand(command.replace(/^(?:then|now|pastaj|tani|puis|maintenant)\s*[:,]?\s+/iu,''));
 for(const [re,kind,fields] of patterns){const m=re.exec(c);if(m)return {kind,...fields(m)}}
 return null;
}
function target(files,op,language,focus){
 let path=null,list=op.name;
 if(op.followup){if(!focus||focus.kind!=='section'||op.page)reject(language,'target');path=focus.path;list=focus.name}
 else if(op.page){try{path=resolveAssistantPage(files,op.page)}catch{reject(language,'target')}}
 const states=Object.keys(files).filter(p=>p.endsWith('.html')).map(p=>({path:p,...filterSourceState(files,p)}));
 if(states.some(s=>s.present&&!s.ok))reject(language,'invalid');
 const found=states.filter(s=>!path||s.path===path).flatMap(s=>s.blocks.filter(b=>fold(b.title)===fold(list)).map(b=>({...b,path:s.path})));
 if(found.length!==1)reject(language,'target');return found[0];
}
function apply(files,op,language,focus){
 const list=target(files,op,language,focus),rows=list.entries.map(({title,category,body})=>({title,category,body}));
 const idx=rows.findIndex(r=>fold(r.title)===fold(op.title));
 if(op.kind==='filter-add-entry'){if(idx>=0)reject(language,'data');rows.push({title:op.title,category:op.category,body:op.body})}
 else if(op.kind==='filter-rename-category'){
  const matches=rows.filter(r=>fold(r.category)===fold(op.category));if(!matches.length||rows.some(r=>fold(r.category)===fold(op.value)&&fold(r.category)!==fold(op.category)))reject(language,'data');
  for(const r of matches)r.category=op.value;
 }else{
  if(idx<0)reject(language,'data');
  if(op.kind==='filter-remove-entry')rows.splice(idx,1);
  else if(op.kind==='filter-edit-title')rows[idx].title=op.value;
  else if(op.kind==='filter-edit-category')rows[idx].category=op.value;
  else if(op.kind==='filter-edit-description')rows[idx].body=op.value;
  else reject(language,'data');
 }
 const revised=replaceFilterEntries(files,list.path,list.id,rows);
 if(!revised)reject(language,'data');
 files[list.path]=revised;
 return {path:list.path,focus:validateAssistantFocus(files,{kind:'section',path:list.path,name:list.title})};
}
// Return null for ordinary edits. If a valid list command begins a batch,
// every command must be understood before any candidate is returned.
export function prepareFilterEdits(original,prompt,language,initialFocus=null){
 const request=extractPreservationRequest(prompt);
 // Avoid splitting ordinary generation/declaration prompts.
 if(!/(?:list|list[eë]|liste)\b/iu.test(request.command))return null;
 let commands;try{commands=splitEditInstructions(request.command,language).commands}catch(e){if(/(?:entry|artikull|entr[eé]e|category|kategori|cat[eé]gorie)/iu.test(request.command))throw e;return null}
 const ops=commands.map(parseFilterEdit);
 if(!ops.some(Boolean))return null;
 if(ops.some(o=>!o))reject(language,'mixed');
 const files={...original},operations=[];let focus=initialFocus;
 for(const op of ops){const r=apply(files,op,language,focus);focus=r.focus;operations.push({kind:op.kind,path:r.path})}
 if(!validateProject(files).valid||!auditGeneratedWebsite(files).valid)reject(language,'invalid');
 if(Object.keys(original).every(p=>original[p]===files[p]))reject(language,'data');
 return {files,operations,focus};
}
