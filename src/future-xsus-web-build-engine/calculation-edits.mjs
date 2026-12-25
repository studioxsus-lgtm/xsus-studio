import {collectionSourceState} from './collection-source.mjs';
import {programState} from './program-source.mjs';
import {componentState} from './component-synthesis.mjs';
// Contextual edits of the actual independent calculator source. Exact quoted
// names/field identifiers and an explicit formula are required. No arbitrary JS.
import {compileCalculationProgram,validCalculationProgram,programUsesFields,isConditionalProgram,calculationScript,calculationRuleScript,calculationMultiRuleScript,calculationRuntimeFor,calculationRuntimeUpgrade,predicates,trustedCalculationRuntime} from './source-synthesis.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {posix} from 'node:path';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>String(s??'').replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const field=/^[a-z][a-z0-9_]{0,23}$/;
const label=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[<>\u0000-\u001f]/u.test(s);
const quoted='(?:"[^"\\n]+"|“[^”\\n]+”|«[^»\\n]+»)';
const val=s=>s.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c);
const target='(?:on (?:the )?page|n[eë] faqen|sur la page)';
const named='(?:the calculator|calculator|kalkulatorit|kalkulatori|kalkulatorin|le calculateur|du calculateur|calculateur)';
const verb='(?:change|set|ndrysho|vendos|modifie(?:r|z)?|changez)';
const to='(?:to|n[eë]|en|à)';
const regex=s=>new RegExp(s,'iu');
const caps={en:{target:'Specify the exact calculator name (and page if the name is repeated).',formula:'Use a formula with the existing field identifiers and arithmetic operators +, -, *, /, parentheses. Include every field; for a condition use if(field >= number, true formula, false formula). Do not enter JavaScript.',fields:'Specify a unique field identifier, label, and the complete revised formula. Every input must be used.',protected:'This change would alter an existing calculator or its runtime. Use a calculator-specific command instead.'},sq:{target:'Përcakto emrin e saktë të kalkulatorit dhe faqen nëse emri përsëritet.',formula:'Shkruaj formulën me identifikuesit e fushave ekzistuese dhe operatorët +, -, *, /, kllapat. Përfshi çdo fushë; për kusht përdor if(fusha >= numri, formula kur po, formula kur jo). Jo kod JavaScript.',fields:'Përcakto identifikues unik, etiketën dhe formulën e plotë të re. Çdo fushë duhet përdorur.',protected:'Ky ndryshim do të prekte një kalkulator ose kodin e tij ekzistues. Përdor një komandë specifike për kalkulatorin.'},fr:{target:'Précisez le nom exact du calculateur et la page s’il existe en double.',formula:'Utilisez les identifiants des champs existants, +, -, *, / et les parenthèses. Utilisez chaque champ ; pour une condition, if(champ >= nombre, formule vraie, formule fausse). Sans JavaScript.',fields:'Précisez un identifiant unique, le libellé et la formule complète révisée. Chaque champ doit être utilisé.',protected:'Cette modification altérerait un calculateur ou son code existant. Utilisez une commande spécifique au calculateur.'}};
const reject=(lang,key)=>{throw clarificationError([caps[lang][key]])};
// Only these bounded conversational intents authorize a functional change.
export const calculationEditKinds=Object.freeze(['calculation-formula','calculation-rule','calculation-input-label','calculation-add-input','calculation-remove-input','calculation-result-label']);
export function parseCalculationEdit(command){
 let m;
 const pageSuffix='(?:\\s+'+target+'\\s+('+quoted+'))?';
 m=regex('^(?:remove|hiq|supprimez)\\s+(?:the rule from|rule from|rregullin nga|la règle du)\\s+(?:'+named+'\\s+)?('+quoted+')'+pageSuffix+'\\s+(?:using formula|me formul[eë]n|avec la formule)\\s+('+quoted+')[.!]?$').exec(command);
 if(m)return {kind:'calculation-rule',name:val(m[1]),...(m[2]?{page:val(m[2])}:{}),formula:val(m[3]),removeRule:true};

 // Explicit multilingual condition, two supplied outcomes, no implied business rules.
 m=regex('^(?:set|change|vendos|ndrysho|modifiez|définissez)\\s+(?:the rule for|rule for|rregullin e|la règle du)\\s+(?:'+named+'\\s+)?('+quoted+')'+pageSuffix+'\\s*:\\s*(?:if|n[eë]se|si)\\s+([a-z][a-z0-9_]{0,23})\\s*(>=|<=|==|!=|>|<)\\s*(-?\\d+(?:\\.\\d{1,6})?)\\s*,?\\s*(?:then|at[eë]her[eë]|alors)\\s+('+quoted+')\\s*,?\\s*(?:else|p[eë]rndryshe|sinon)\\s+('+quoted+')(?:\\s+(?:and show|dhe shfaq|et affichez)\\s+(FAQ|table|tabel[eë]n|tableau)\\s+('+quoted+')\\s+(?:when true|kur kushti plot[eë]sohet|si la condition est vraie))?[.!]?$').exec(command);
 if(m)return {kind:'calculation-rule',name:val(m[1]),...(m[2]?{page:val(m[2])}:{}),formula:'if('+m[3]+' '+m[4]+' '+m[5]+', '+val(m[6])+', '+val(m[7])+')',...(m[8]?{show:{kind:/^faq$/iu.test(m[8])?'faq':'table',title:val(m[9])}}:{})};

 m=regex('^'+verb+'\\s+(?:the formula (?:of|for)|formul[eë]n e|la formule (?:de|du))\\s+(?:'+named+'\\s+)?('+quoted+')'+pageSuffix+'\\s+'+to+'\\s+('+quoted+')[.!]?$').exec(command);
 if(m)return {kind:/^if\s*\(/u.test(val(m[3]))?'calculation-rule':'calculation-formula',name:val(m[1]),...(m[2]?{page:val(m[2])}:{}),formula:val(m[3])};
 m=regex('^'+verb+'\\s+(?:its formula|the formula of this calculator|formul[eë]n e (?:tij|k[eë]tij kalkulatori)|sa formule|la formule de ce calculateur)\\s+'+to+'\\s+('+quoted+')[.!]?$').exec(command);
 if(m)return {kind:/^if\s*\(/u.test(val(m[1]))?'calculation-rule':'calculation-formula',followup:true,formula:val(m[1])};
 m=regex('^'+verb+'\\s+(?:the (?:field|input) label|etiket[eë]n e fush[eë]s|le libell[eé] du champ)\\s+('+quoted+')\\s+(?:in|of|te|tek|dans)\\s+(?:'+named+'\\s+)?('+quoted+')'+pageSuffix+'\\s+'+to+'\\s+('+quoted+')[.!]?$').exec(command);
 if(m)return {kind:'calculation-input-label',key:val(m[1]),name:val(m[2]),...(m[3]?{page:val(m[3])}:{}),label:val(m[4])};
 m=regex('^(?:add|shto|ajoutez|ajouter)\\s+(?:the field|field|fush[eë]n|le champ|champ)\\s+('+quoted+')\\s+(?:with label|me etiket[eë]n|avec le libell[eé])\\s+('+quoted+')\\s+(?:to|in|te|tek|dans)\\s+(?:'+named+'\\s+)?('+quoted+')'+pageSuffix+'\\s+(?:and (?:the )?formula|dhe formul[eë]n|et (?:la )?formule)\\s+('+quoted+')[.!]?$').exec(command);
 if(m)return {kind:'calculation-add-input',key:val(m[1]),label:val(m[2]),name:val(m[3]),...(m[4]?{page:val(m[4])}:{}),formula:val(m[5])};
 m=regex('^(?:remove|delete|hiq|fshi|supprimez|retirez)\\s+(?:the field|field|fush[eë]n|le champ|champ)\\s+('+quoted+')\\s+(?:from|nga|du|de)\\s+(?:'+named+'\\s+)?('+quoted+')'+pageSuffix+'\\s+(?:and (?:the )?formula|dhe formul[eë]n|et (?:la )?formule)\\s+('+quoted+')[.!]?$').exec(command);
 if(m)return {kind:'calculation-remove-input',key:val(m[1]),name:val(m[2]),...(m[3]?{page:val(m[3])}:{}),formula:val(m[4])};
 m=regex('^'+verb+'\\s+(?:the result label of|rezultatin e|etiket[eë]n e rezultatit t[eë]|le libell[eé] du r[eé]sultat de)\\s+(?:'+named+'\\s+)?('+quoted+')'+pageSuffix+'\\s+'+to+'\\s+('+quoted+')[.!]?$').exec(command);
 if(m)return {kind:'calculation-result-label',name:val(m[1]),...(m[2]?{page:val(m[2])}:{}),label:val(m[3])};
 return null;
}
const pattern=/<section\b[^>]*\bdata-xs-calculator="1"[^>]*>[\s\S]*?<\/section>/gi;
const matches=(block,regex)=>[...block.matchAll(regex)];
function extract(block,path,index){
 const h=matches(block,/<h2\b[^>]*\bid="([a-zA-Z0-9_-]+)"[^>]*>([^<>]+)<\/h2>/gi),wrap=matches(block,/<div\b[^>]*\bclass="[^"]*\bxs-synth-fields\b[^"]*"[^>]*>([\s\S]*?)<\/div>/gi),out=matches(block,/<output\b[^>]*\bdata-xs-calculation="([^"]*)"[^>]*>[\s\S]*?<\/output>/gi),result=matches(block,/<div\b[^>]*\bclass="[^"]*\bxs-synth-result\b[^"]*"[^>]*>\s*<strong>([^<>]+)<\/strong>/gi),notes=matches(block,/<p\b[^>]*>([^<>]*)<\/p>/gi);
 if(h.length!==1||wrap.length!==1||out.length!==1||result.length!==1||notes.length!==1||/<section\b/i.test(block.slice(block.indexOf('>')+1)))return null;
 const fields=matches(wrap[0][1],/<label>([^<>]+)<input\b([^<>]*)><\/label>/gi).map(m=>{const key=/\bdata-xs-number="([^"]+)"/.exec(m[2])?.[1];return {key,label:decode(m[1]),raw:m[0],attrs:m[2]}});
 if(!fields.length||fields.length>12||new Set(fields.map(f=>f.key)).size!==fields.length||fields.some(f=>!field.test(f.key??'')||!label(f.label)||! /\btype="number"/.test(f.attrs)||! /\bstep="any"/.test(f.attrs)||! /\bmin="-1000000000000"/.test(f.attrs)||! /\bmax="1000000000000"/.test(f.attrs))||wrap[0][1].replace(/<label>[^<>]+<input\b[^<>]*><\/label>/gi,'').trim())return null;
 let formula;try{formula=JSON.parse(decode(out[0][1]))}catch{return null}if(!programUsesFields(formula,fields.map(f=>f.key)))return null;
 const title=decode(h[0][2]),resultLabel=decode(result[0][1]);if(!label(title)||!label(resultLabel))return null;
 return {path,index,block,id:h[0][1],title,fields,wrapper:wrap[0],output:out[0],formula,result:result[0],resultLabel,note:notes[0][0]};
}
function scan(files){const entries=[];for(const [path,html] of Object.entries(files)){if(!path.endsWith('.html')||!html.includes('data-xs-calculator'))continue;const visible=html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length));for(const m of visible.matchAll(pattern)){const block=html.slice(m.index,m.index+m[0].length);entries.push({path,block,index:m.index,record:extract(block,path,m.index)})}}for(const e of entries){const show=e.record?.formula?.show;if(!show)continue;const state=componentState(files,e.path,{definitionOnly:true}),target=state.blocks.filter(b=>b.id===show.id&&b.kind===show.kind);
  if(!state.ok||target.length!==1||entries.filter(other=>other.path===e.path&&other.record?.formula?.show?.id===show.id).length!==1)e.invalidTarget=true;
 }
 for(const e of entries)if(e.invalidTarget)e.record=null;
 return entries}
function formatFormula(tokens){if(isConditionalProgram(tokens))return 'if('+predicates(tokens).map(c=>c.field+' '+c.compare+' '+c.threshold).join(tokens.mode==='any'?' or ':' and ')+', '+formatFormula(tokens.yes)+', '+formatFormula(tokens.no)+')';const stack=[];for(const t of tokens){if(typeof t==='number')stack.push(String(t));else if(t.startsWith('$'))stack.push(t.slice(1));else{const b=stack.pop(),a=stack.pop();stack.push('('+a+' '+t+' '+b+')')}}return stack[0]??''}
export function calculationAnalysis(files){const entries=scan(files),good=entries.filter(x=>x.record).slice(0,30);return {version:1,total:entries.length,complete:entries.length===good.length,calculators:good.map(({record:r})=>({path:r.path,title:r.title,fields:r.fields.map(({key,label})=>({key,label})),formula:formatFormula(r.formula),result:r.resultLabel,...(r.formula?.show?{visibilityTarget:{kind:r.formula.show.kind,title:componentState(files,r.path,{definitionOnly:true}).blocks.find(b=>b.id===r.formula.show.id)?.title}}:{}),runtimeLinked:!!runtimeLinked(files,r)}))}}
const signature=files=>scan(files).map(e=>{const r=e.record;return r?JSON.stringify([r.path,r.id,r.fields.map(f=>[f.key,f.label]),r.formula,r.resultLabel,r.note]):JSON.stringify([e.path,e.block])}).sort();
function runtimeLinked(files,r){const src=posix.relative(posix.dirname(r.path),'xs-calculation.js');return trustedCalculationRuntime(files['xs-calculation.js'],r.formula)&&[...(files[r.path]??'').replace(/<!--[\s\S]*?-->/g,'').matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/gi)].some(m=>m[1]===src)}
// A corrupted formula is recoverable only if the most recent prior saved
// calculator block is byte-identical outside its single formula attribute.
// Never overwrite a structurally valid new formula, changed inputs or copy.
function formulaSlot(block){
 const outputs=[...block.matchAll(/<output\b[^<>]*\bdata-xs-calculation="([^"]*)"[^<>]*>/gi)];
 const attrs=[...block.matchAll(/\bdata-xs-calculation="([^"]*)"/g)];
 if(outputs.length!==1||attrs.length!==1)return null;
 const a=attrs[0],start=a.index,end=start+a[0].length;
 return {raw:a[0],start,end,skeleton:block.slice(0,start)+'data-xs-calculation="__XSUS_FORMULA__"'+block.slice(end)};
}
export function recoverCalculationPrograms(current,previous){
 const files={...current},changes=[],old=scan(previous),damaged=scan(current),edits=new Map();
 for(const entry of damaged){
  // If the program itself is valid but a linked target is broken, recovery
  // would silently change a legitimate intent. Leave it for owner review.
  if(entry.record||extract(entry.block,entry.path,entry.index))continue;
  const slot=formulaSlot(entry.block);
  // A missing attribute can be restored only when the entire remaining
  // block equals the prior exact block with that attribute removed.
  const missing=!slot&&!/\bdata-xs-calculation\s*=/i.test(entry.block)&&[...entry.block.matchAll(/<output\b[^<>]*>/gi)].length===1;
  if(!slot&&!missing)continue;
  const matches=old.filter(e=>{
   if(e.path!==entry.path||!e.record||!/^xs-calculation-[1-9][0-9]*$/.test(e.record.id)||!runtimeLinked(previous,e.record))return false;
   const source=formulaSlot(e.block);if(!source)return false;
   return slot?source.skeleton===slot.skeleton:e.block[source.start-1]===' '&&e.block.slice(0,source.start-1)+e.block.slice(source.end)===entry.block;
  });
  if(matches.length!==1)continue;
  const prev=matches[0],source=formulaSlot(prev.block),target=slot??{start:source.start-1,end:source.start-1,raw:''},replacement=slot?source.raw:' '+source.raw;
  const repaired=entry.block.slice(0,target.start)+replacement+entry.block.slice(target.end);
  const proof=extract(repaired,entry.path,entry.index);if(!proof||proof.id!==prev.record.id||replacement===target.raw)continue;
  const list=edits.get(entry.path)??[];list.push({start:entry.index+target.start,end:entry.index+target.end,replacement});edits.set(entry.path,list);
  changes.push({path:entry.path,code:'repair-calculation-program',componentId:proof.id});
 }
 for(const [path,list] of edits){for(const e of list.sort((a,b)=>b.start-a.start))files[path]=files[path].slice(0,e.start)+e.replacement+files[path].slice(e.end)}
 if(changes.some(c=>!scan(files).some(e=>e.path===c.path&&e.record?.id===c.componentId)))return {files:{...current},changes:[]};
 return {files,changes};
}
export function assertCalculatorsPreserved(before,after,language,{repairRuntime=false,programEditIds=[]}={}){
 const beforeCollections=collectionSourceState(before),afterCollections=collectionSourceState(after);
 if(!beforeCollections.ok||!afterCollections.ok||JSON.stringify(beforeCollections.records.map(({id,schema,path})=>({id,schema,path})))!==JSON.stringify(afterCollections.records.map(({id,schema,path})=>({id,schema,path}))))reject(language,'protected');
 const programSignature=files=>Object.keys(files).filter(p=>p.endsWith('.html')).sort().flatMap(path=>{const state=programState(files,path);return !state.ok?[[path,'invalid',files[path]]]:state.records.map(r=>[path,r.id,r.graph])});
 const oldPrograms=programSignature(before),newPrograms=programSignature(after);
 const allowed=new Set(programEditIds),untouched=rows=>rows.filter(r=>!allowed.has(r[1]));
 if(JSON.stringify(untouched(oldPrograms))!==JSON.stringify(untouched(newPrograms))||allowed.size&&([...allowed].some(id=>!oldPrograms.some(r=>r[1]===id)||!newPrograms.some(r=>r[1]===id))||oldPrograms.length!==newPrograms.length)||!allowed.size&&oldPrograms.length&&before['xs-program.js']!==after['xs-program.js'])reject(language,'protected');
 const a=signature(before),b=signature(after),oldRuntime=before['xs-calculation.js'],newRuntime=after['xs-calculation.js'];
 const records=scan(before).map(e=>e.record).filter(Boolean);
 const needed=repairRuntime&&calculationRuntimeUpgrade(oldRuntime,newRuntime)&&records.some(r=>!trustedCalculationRuntime(oldRuntime,r.formula))&&newRuntime===calculationRuntimeFor(records.map(r=>r.formula));
 if(JSON.stringify(a)!==JSON.stringify(b)||a.length&&oldRuntime!==newRuntime&&!(repairRuntime&&!Object.hasOwn(before,'xs-calculation.js')&&[calculationScript,calculationRuleScript,calculationMultiRuleScript].includes(newRuntime)||needed))reject(language,'protected');
 for(const r of records){if(runtimeLinked(before,r)&&!runtimeLinked(after,r))reject(language,'protected')}
}
function select(files,op,lang,focus){let path=null,name=op.name;if(op.followup){if(!focus||focus.kind!=='section')reject(lang,'target');path=focus.path;name=focus.name}else if(op.page){try{path=resolveAssistantPage(files,op.page)}catch{reject(lang,'target')}}
 const found=scan(files).filter(e=>e.record&&fold(e.record.title)===fold(name)&&(!path||e.path===path)).map(e=>e.record);if(found.length!==1||!runtimeLinked(files,found[0]))reject(lang,'target');return found[0]}
function formulaFor(text,keys,language,error){try{return compileCalculationProgram(text,keys)}catch{reject(language,error)}}
const newField=(key,text)=>'<label>'+esc(text)+'<input type="number" data-xs-number="'+key+'" step="any" min="-1000000000000" max="1000000000000"></label>';
export function applyCalculationEdit(files,op,language,focus){const r=select(files,op,language,focus);let block=r.block;const fields=r.fields.map(f=>({...f}));let program=null;
 if(op.kind==='calculation-rule'&&op.resolvedProgram!==undefined){if(!isConditionalProgram(op.resolvedProgram)||!programUsesFields(op.resolvedProgram,fields.map(f=>f.key)))reject(language,'formula');program=structuredClone(op.resolvedProgram)}
 else if(op.kind==='calculation-formula'||op.kind==='calculation-rule')program=formulaFor(op.formula,fields.map(f=>f.key),language,'formula');
 else if(op.kind==='calculation-result-label'){if(!label(op.label))reject(language,'fields');block=block.replace(r.result[0],()=>r.result[0].replace(/<strong>[^<>]+<\/strong>/,()=>'<strong>'+esc(op.label)+'</strong>'))}
 else {if(!field.test(op.key??''))reject(language,'fields');const target=fields.find(f=>f.key===op.key);
  if(op.kind==='calculation-add-input'){if(target||fields.length>=12||!label(op.label))reject(language,'fields');program=formulaFor(op.formula,[...fields.map(f=>f.key),op.key],language,'fields');block=block.replace(r.wrapper[0],()=>r.wrapper[0].replace('</div>',()=>newField(op.key,op.label)+'</div>'))}
  else if(op.kind==='calculation-remove-input'){if(!target||fields.length<=1)reject(language,'fields');program=formulaFor(op.formula,fields.filter(f=>f.key!==op.key).map(f=>f.key),language,'fields');block=block.replace(target.raw,'')}
  else if(op.kind==='calculation-input-label'){if(!target||!label(op.label))reject(language,'fields');block=block.replace(target.raw,()=>target.raw.replace(/<label>[^<>]+/,()=>'<label>'+esc(op.label)))}
  else throw TypeError('Unsupported contextual edit');
 }
 if(program&&isConditionalProgram(program)&&op.kind!=='calculation-rule'&&!isConditionalProgram(r.formula))reject(language,'formula');
 if(op.removeRule&&(!isConditionalProgram(r.formula)||isConditionalProgram(program)))reject(language,'formula');
 if(op.show){
  const state=componentState(files,r.path),targets=state.blocks.filter(b=>b.kind===op.show.kind&&fold(b.title)===fold(op.show.title));
  if(!isConditionalProgram(program)||!state.ok||targets.length!==1||scan(files).some(e=>e.record&&e.record.path===r.path&&e.record.id!==r.id&&e.record.formula?.show?.id===targets[0]?.id))reject(language,'target');
  program={...program,show:{kind:targets[0].kind,id:targets[0].id}};
 }else if(program&&r.formula?.show&&!op.removeRule){if(op.kind!=='calculation-rule'||!isConditionalProgram(program))reject(language,'formula');program={...program,show:r.formula.show};}
 if(program)block=block.replace(/\bdata-xs-calculation="[^"]*"/,()=> 'data-xs-calculation="'+esc(JSON.stringify(program))+'"');
 const checked=extract(block,r.path,r.index);if(!checked||checked.id!==r.id)reject(language,'fields');
 const before=files[r.path];if(block===r.block)throw TypeError('No changes');files[r.path]=before.slice(0,r.index)+block+before.slice(r.index+r.block.length);
 if(isConditionalProgram(checked.formula))files['xs-calculation.js']=calculationRuntimeFor([checked.formula],files['xs-calculation.js']);
 return {path:r.path,focus:{kind:'section',path:r.path,name:r.title}};
}
// Server-only calculation evidence used by the private QA probe and the repair
// engine. Valid generated definitions are the authority; missing formulas are
// never reconstructed and no raw project script is executed.
export function calculationEvidence(files,path){
 const entries=typeof files[path]==='string'?scan({[path]:files[path]}):[];const records=entries.filter(e=>e.record).map(({record:r})=>({id:r.id,fields:r.fields.map(f=>f.key),formula:r.formula,runtimeLinked:!!runtimeLinked(files,r)}));
 return {total:entries.length,records,complete:entries.length===records.length};
}
// Server-only semantic graph input. Never includes submitted visitor values.
export function calculationImpactInventory(files,path){
 const html=files[path]??'',visible=html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
 const entries=scan({[path]:html}),records=entries.filter(e=>e.record&&e.record.id.length<=120).map(({record:r})=>({id:r.id,title:r.title,fields:r.fields.map(({key,label})=>({key,label})),formula:r.formula,result:r.resultLabel,note:r.note,runtimeLinked:!!runtimeLinked(files,r)}));
 const markers=[...visible.matchAll(/\bdata-xs-calculator\s*=/gi)].length;
 return {records,complete:markers===entries.length&&entries.length===records.length&&records.length<=6&&new Set(records.map(r=>r.id)).size===records.length};
}
export function repairCalculationRuntime(files){
 const entries=scan(files);if(!entries.length||entries.some(e=>!e.record))return [];
 // Only the engine-reserved missing artifact is reconstructible from the
 // known interpreter. Existing modified JS is left for owner review.
 const changes=[];const required=calculationRuntimeFor(entries.map(e=>e.record.formula));
 if(!Object.hasOwn(files,'xs-calculation.js')){files['xs-calculation.js']=required;changes.push({path:'xs-calculation.js',code:'repair-calculation-runtime'})}
 if(entries.some(e=>!trustedCalculationRuntime(files['xs-calculation.js'],e.record.formula))){
  if(!calculationRuntimeUpgrade(files['xs-calculation.js'],required))return [];
  files['xs-calculation.js']=required;changes.push({path:'xs-calculation.js',code:'repair-calculation-runtime'});
 }
 for(const path of new Set(entries.map(e=>e.path))){const r=entries.find(e=>e.path===path).record;if(runtimeLinked(files,r))continue;const relative=posix.relative(posix.dirname(path),'xs-calculation.js');const html=files[path];if(!html.includes('</body>'))continue;files[path]=html.replace('</body>',()=>'<script src="'+relative+'" defer></script></body>');changes.push({path,code:'repair-calculation-runtime'})}
 return changes;
}
