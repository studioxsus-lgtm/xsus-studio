import {splitEditInstructions} from './compound-edit-intent.mjs';
// Bounded conversational edits to the canonical list definition, never
// arbitrary HTML or JavaScript. Keep the existing list ID and other sources.
import {filterSourceState,replaceFilterEntries,setFilterPageSize} from './filter-synthesis.mjs';
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {normalizeNaturalCommand,extractPreservationRequest} from './natural-edit-request.mjs';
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
// Relax syntax, not the authorization model. The same six operations lower to
// canonical list edits. Unquoted names must be actual names in the project;
// supplied copy remains literal and ambiguity never selects the first list.
const naturalRef='(?:'+quoted+'|[\\p{L}\\p{N}_&./ -]{1,100}?)';
const copy='(?:'+quoted+'|[^"“”«»<>;\\r\\n]{1,500}?)';
const unwrap=s=>s?.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c);
const n='('+naturalRef+')';
const body='('+copy+')';
const naturalSuffix='(?:\\s+(?:('+current+')|'+name+'(?:\\s+'+n+')?))(?:\\s+'+page+'\\s+'+n+')?';
const targetFields=(m,start)=>({followup:!!m[start],name:unwrap(m[start+1]),page:unwrap(m[start+2]),unique:!m[start]&&!m[start+1]});
const numeric='([-+]?\\d+(?:[.,]\\d+)?)';
const sizeWords='(?:the page size|page size|the number of (?:items|entries) per page|numrin e (?:artikujve|elementeve) p[eë]r faqe|numrin p[eë]r faqe|le nombre d[’\'](?:entr[eé]es|articles) par page|la taille de page)';
const itemsPerPage='(?:(?:items|entries) per page|artikuj p[eë]r faqe|elemente p[eë]r faqe|(?:articles|entr[eé]es) par page)';
const disable='(?:disable|turn off|remove|[çc]aktivizo|hiq|d[eé]sactive(?:r|z)?|supprime(?:r|z)?)';
const paginationWord='(?:pagination|the pagination|ndarjen n[eë] faqe|faqosjen|la pagination)';
const reorderVerb='(?:move|zhvendos|d[eé]place(?:r|z)?)';
const side='(before|after|para|pas|avant|apr[eè]s)';
const paginationPatterns=[
 [pattern(change+'\\s+'+sizeWords+'\\s+'+inList+naturalSuffix+'\\s+'+to+'\\s+'+numeric),'filter-pagination',m=>({...targetFields(m,1),size:Number(m[4].replace(',','.'))})],
 [pattern('(?:show|display|shfaq|affiche(?:r|z)?)\\s+'+numeric+'\\s+'+itemsPerPage+'\\s+'+inList+naturalSuffix),'filter-pagination',m=>({size:Number(m[1].replace(',','.')),...targetFields(m,2)})],
 [pattern(disable+'\\s+'+paginationWord+'\\s+'+inList+naturalSuffix),'filter-pagination',m=>({size:null,...targetFields(m,1)})],
 [pattern(reorderVerb+'\\s+'+item+'\\s+'+n+'\\s+'+side+'\\s+'+item+'\\s+'+n+'\\s+'+inList+naturalSuffix),'filter-reorder-entry',m=>({title:unwrap(m[1]),side:/^(?:before|para|avant)$/iu.test(m[2])?'before':'after',anchor:unwrap(m[3]),...targetFields(m,4)})]
];
const naturalPatterns=[
 [pattern(add+'\\s+'+item+'\\s+'+n+'\\s+(?:with category|me kategori|avec (?:la )?cat[eé]gorie)\\s+'+n+'\\s+(?:and description|dhe p[eë]rshkrim|et (?:la )?description)\\s+'+body+'\\s+'+inList+naturalSuffix),'filter-add-entry',m=>({title:unwrap(m[1]),category:unwrap(m[2]),body:unwrap(m[3]),...targetFields(m,4)})],
 [pattern(remove+'\\s+'+item+'\\s+'+n+'\\s+'+inList+naturalSuffix),'filter-remove-entry',m=>({title:unwrap(m[1]),...targetFields(m,2)})],
 [pattern(rename+'\\s+'+item+'\\s+'+n+'\\s+'+inList+naturalSuffix+'\\s+'+to+'\\s+'+n),'filter-edit-title',m=>({title:unwrap(m[1]),...targetFields(m,2),value:unwrap(m[5])})],
 [pattern(change+'\\s+(?:the category of|kategorin[eë] e|la cat[eé]gorie de)\\s+'+item+'\\s+'+n+'\\s+'+inList+naturalSuffix+'\\s+'+to+'\\s+'+n),'filter-edit-category',m=>({title:unwrap(m[1]),...targetFields(m,2),value:unwrap(m[5])})],
 [pattern(change+'\\s+(?:the description of|p[eë]rshkrimin e|la description de)\\s+'+item+'\\s+'+n+'\\s+'+inList+naturalSuffix+'\\s+'+to+'\\s+'+body),'filter-edit-description',m=>({title:unwrap(m[1]),...targetFields(m,2),value:unwrap(m[5])})],
 [pattern(rename+'\\s+'+category+'\\s+'+n+'\\s+'+inList+naturalSuffix+'\\s+'+to+'\\s+'+n),'filter-rename-category',m=>({category:unwrap(m[1]),...targetFields(m,2),value:unwrap(m[5])})],
 [pattern('(?:move|zhvendos|kal[oö]|d[eé]place(?:r|z)?)\\s+'+item+'\\s+'+n+'\\s+'+inList+naturalSuffix+'\\s+(?:to category|n[eë] kategorin[eë]|dans la cat[eé]gorie)\\s+'+n),'filter-edit-category',m=>({title:unwrap(m[1]),...targetFields(m,2),value:unwrap(m[5])})]
];
export const filterEditKinds=Object.freeze([...new Set([...patterns,...paginationPatterns].map(x=>x[1]))]);
const words={
 en:{target:'Specify the exact filter list name and page if repeated. Use “this list” after selecting a list.',data:'Specify a unique entry title, category and description, using quotes if needed. Keep 2–40 entries and 2–12 distinct categories.',pagination:'Specify an integer from 1 to 12 items per page, or disable pagination explicitly.',invalid:'The existing list is not valid. Repair the source before editing.'},
 sq:{target:'Përcakto emrin e saktë të listës dhe faqen nëse përsëritet. Përdor “këtë listë” pas zgjedhjes së saj.',data:'Jep titull unik, kategori dhe përshkrim; përdor thonjëza nëse nevojiten. Ruaj 2–40 artikuj dhe 2–12 kategori të ndryshme.',pagination:'Përcakto një numër të plotë nga 1 deri në 12 artikuj për faqe ose çaktivizo ndarjen në faqe shprehimisht.',invalid:'Lista ekzistuese nuk është e vlefshme. Riparo kodin para ndryshimit.'},
 fr:{target:'Précisez le nom exact de la liste et la page s’il existe en double. Utilisez « cette liste » après l’avoir sélectionnée.',data:'Indiquez un titre unique, une catégorie et une description, entre guillemets si nécessaire. Gardez 2–40 entrées et 2–12 catégories distinctes.',pagination:'Indiquez un entier de 1 à 12 entrées par page ou désactivez explicitement la pagination.',invalid:'La liste existante n’est pas valide. Réparez le code avant modification.'}
};
const reject=(lang,key)=>{throw clarificationError([words[lang][key]])};
function directFilterEdit(c){
 for(const [re,kind,fields] of [...paginationPatterns,...patterns,...naturalPatterns]){const m=re.exec(c);if(m)return {kind,...fields(m)}}
 return null;
}
export function parseFilterEdit(command){
 const c=normalizeNaturalCommand(command.replace(/^(?:then|now|pastaj|tani|puis|maintenant)\s*[:,]?\s+/iu,''));
 const scoped=/^(.+?)\s+(?:on(?: the)? page|n[eë] faqen|sur la page)\s+("[^"\n]+"|“[^”\n]+”|«[^»\n]+»)[.!?]?$/iu.exec(c);
 if(scoped){const op=directFilterEdit(scoped[1]);if(op)return op.page?null:{...op,page:unwrap(scoped[2])}}
 return directFilterEdit(c);
}
export function isAdvancedFilterEditRequest(prompt,language){
 try{return splitEditInstructions(extractPreservationRequest(prompt).command,language).commands.some(c=>['filter-pagination','filter-reorder-entry'].includes(parseFilterEdit(c)?.kind))}
 catch{return false}
}
function target(files,op,language,focus){
 let path=null,list=op.name;
 if(op.followup){if(!focus||focus.kind!=='filter'||op.page)reject(language,'target');path=focus.path;list=focus.name}
 else if(op.page){try{path=resolveAssistantPage(files,op.page)}catch{reject(language,'target')}}
 const states=Object.keys(files).filter(p=>p.endsWith('.html')).map(p=>({path:p,...filterSourceState(files,p)}));
 if(states.some(s=>s.present&&!s.ok))reject(language,'invalid');
 const found=states.filter(s=>!path||s.path===path).flatMap(s=>s.blocks.filter(b=>op.unique||fold(b.title)===fold(list)).map(b=>({...b,path:s.path})));
 if(found.length!==1){
  const options=found.length?found:states.filter(s=>!path||s.path===path).flatMap(s=>s.blocks.map(b=>({...b,path:s.path})));
  const examples=options.slice(0,6).map(b=>b.title+' ('+b.path+')').join(' · ');
  throw clarificationError([words[language].target+(examples?' '+examples:'')]);
 }return found[0];
}
export function applyFilterEdit(files,op,language,focus){
 const list=target(files,op,language,focus),rows=list.entries.map(({title,category,body})=>({title,category,body}));
 if(op.kind==='filter-pagination'){
  const updated=setFilterPageSize(files,list.path,list.id,op.size);if(!updated)reject(language,'pagination');
  Object.assign(files,updated);return {path:list.path,focus:validateAssistantFocus(files,{kind:'filter',path:list.path,name:list.title})};
 }
 const idx=rows.findIndex(r=>fold(r.title)===fold(op.title));
 if(op.kind==='filter-add-entry'){if(idx>=0)reject(language,'data');rows.push({title:op.title,category:op.category,body:op.body})}
 else if(op.kind==='filter-reorder-entry'){
  const anchor=rows.findIndex(r=>fold(r.title)===fold(op.anchor));if(idx<0||anchor<0||idx===anchor)reject(language,'data');
  const [entry]=rows.splice(idx,1),position=rows.findIndex(r=>fold(r.title)===fold(op.anchor));rows.splice(position+(op.side==='after'?1:0),0,entry);
 }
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
 return {path:list.path,focus:validateAssistantFocus(files,{kind:'filter',path:list.path,name:list.title})};
}
