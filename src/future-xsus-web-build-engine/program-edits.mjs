import {parseBusinessNumber} from './business-number.mjs';
// Explicit multilingual program edits. Apply the whole transaction to the
// saved dependency graph, then recompile the actual HTML/CSS/JS. Unknown
// requests, ambiguous targets and invalid final graphs are never guessed.
import {programState,programOrder,programIdentifier,compileProgramExpression,recompileProgramSource} from './program-source.mjs';
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {assertCalculatorsPreserved} from './calculation-edits.mjs';
import {assertFiltersPreserved} from './filter-synthesis.mjs';
import {assertComponentsPreserved} from './component-synthesis.mjs';
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const quoted='"([^"\r\n]+)"',page='(?:\\s+(?:on (?:the )?page|n[eë] faqen|sur la page)\\s+'+quoted+')?';
const header=new RegExp('^(?:edit (?:the )?(?:program|interactive tool)|ndrysho (?:programin|mjetin interaktiv)|modifie(?:r|z)? (?:le programme|l[’\']outil interactif))\\s+'+quoted+page+'\\s*:\\s*(.*)$','iu');
const beginning=/^(?:edit (?:the )?(?:program|interactive tool)|ndrysho (?:programin|mjetin interaktiv)|modifie(?:r|z)? (?:le programme|l[’']outil interactif))\b/iu;
const Q=(prefix,infix='',suffix='')=>new RegExp('^(?:'+prefix+')\\s+'+quoted+(infix?'\\s+(?:'+infix+')\\s+'+quoted:'')+suffix+'[.!]?$','iu');
const syntax={
 formula:Q('change (?:the )?formula (?:of|for)|ndrysho formul[eë]n e|modifie(?:r|z)? la formule (?:de|du)','to|n[eë]|en|à'),
 addOutput:Q('add (?:the )?result|shto rezultatin|ajoute(?:r|z)? (?:le |un )?r[eé]sultat','with (?:the )?formula|me formul[eë]n|avec la formule'),
 addInput:Q('add (?:the )?(?:field|input)|shto fush[eë]n|ajoute(?:r|z)? (?:le |un )?champ'),
 removeOutput:Q('remove (?:the )?result|hiq rezultatin|supprime(?:r|z)? le r[eé]sultat'),
 removeInput:Q('remove (?:the )?(?:field|input)|hiq fush[eë]n|supprime(?:r|z)? le champ'),
 renameOutput:Q('rename (?:the )?result|riem[eë]rto rezultatin|renomme(?:r|z)? le r[eé]sultat','to|n[eë]|en'),
 renameInput:Q('rename (?:the )?(?:field|input)|riem[eë]rto fush[eë]n|renomme(?:r|z)? le champ','to|n[eë]|en'),
 moveOutput:Q('move (?:the )?result|zhvendos rezultatin|d[eé]place(?:r|z)? le r[eé]sultat','before|para|avant'),
 renameTitle:Q('change (?:the )?program title to|ndrysho titullin e programit n[eë]|modifie(?:r|z)? le titre du programme en')
};
export const programEditKinds=Object.freeze(['program-percent','program-formula','program-add-output','program-add-input','program-remove-output','program-remove-input','program-rename-output','program-rename-input','program-move-output','program-title','program-layout']);
const opNames={formula:'program-formula',addOutput:'program-add-output',addInput:'program-add-input',removeOutput:'program-remove-output',removeInput:'program-remove-input',renameOutput:'program-rename-output',renameInput:'program-rename-input',moveOutput:'program-move-output',renameTitle:'program-title'};
const explain={
 en:'Specify an existing program and exact result names, e.g. Edit program "Quote": Change formula of "Tax" to "Subtotal times 10%"; Set layout to one column. Provide all dependent formulas if you remove a used field or result.',
 sq:'Përcakto programin dhe emrat e saktë, p.sh. Ndrysho programin "Oferta": Ndrysho formulën e "TVSH" në "Nëntotali shumëzuar me 10%"; Paraqitja me një kolonë. Për heqje fushash ose rezultatesh jep edhe formulat e varura.',
 fr:'Précisez le programme et les noms exacts, p. ex. Modifiez le programme "Devis": Modifiez la formule de "Taxe" en "Base multiplié par 10%"; Disposition en une colonne. Fournissez aussi les formules dépendantes si vous supprimez un champ ou résultat.'
};
const reject=language=>{throw clarificationError([explain[language]])};
const labelOk=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[<>\u0000-\u001f]/u.test(s);
function clauses(value){
 const normalized=value.replace(/[“”«»]/g,'"');let quote=false,start=0;const out=[];
 for(let i=0;i<normalized.length;i++){if(normalized[i]==='"')quote=!quote;else if(!quote&&[';','\n'].includes(normalized[i])){const s=normalized.slice(start,i).trim();if(s)out.push(s);start=i+1}}
 if(quote)throw Error('Unclosed quote');const end=normalized.slice(start).trim();if(end)out.push(end);return out;
}
function parseOperation(text){
 const percent=/^(?:change (?:the )?percentage of|ndrysho p[eë]rqindjen e|modifie(?:r|z)? le pourcentage de)\s+"([^"]+)"\s+(?:to|n[eë]|en|à)\s+(.+?)\s*(?:%|percent|p[eë]r qind|pour cent)[.!]?$/iu.exec(text);
 if(percent){const value=parseBusinessNumber(percent[2]);if(!Number.isFinite(value)||value<0||value>100)throw Error('Invalid percentage');return {kind:'program-percent',name:percent[1].trim(),value}}
 let m;for(const [kind,re] of Object.entries(syntax)){m=re.exec(text);if(m)return {kind:opNames[kind],name:m[1].trim(),...(m[2]?{value:m[2].trim()}: {})}}
 const layout=fold(text).replace(/[.!]$/,'').replace(/^(?:set layout to|layout|vendos paraqitjen ne|paraqitja me|disposition en|definissez la disposition en)\s+/,'');
 const options={'one column':'stack','single column':'stack','nje kolone':'stack','une colonne':'stack','two columns':'columns','dy kolona':'columns','deux colonnes':'columns','compact':'compact','kompakte':'compact','compacte':'compact','automatic':'auto','automatike':'auto','automatique':'auto'};
 if(Object.hasOwn(options,layout)&&/^(?:set layout to|layout|vendos paraqitjen ne|paraqitja me|disposition en|definissez la disposition en)\s+/i.test(fold(text)))return {kind:'program-layout',value:options[layout]};
 return null;
}
function inventory(files){
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),states=paths.map(path=>({path,...programState(files,path)}));
 if(states.some(s=>!s.ok))throw Error('Invalid program source');return states.flatMap(s=>s.records.map(r=>({...r,path:s.path})));
}
function focusedProgram(files,focus){if(focus?.kind!=='section')return false;try{return inventory(files).some(r=>r.path===focus.path&&fold(r.graph.title)===fold(focus.name))}catch{return false}}
export function isProgramEditRequest(prompt,language,{files,focus}={}){
 if(typeof prompt!=='string')return false;if(beginning.test(prompt.trim()))return true;
 if(!files||!focusedProgram(files,focus))return false;
 try{return !!parseOperation(clauses(prompt)[0]??'')}catch{return true}
}
function select(entries,files,name,pageName){
 let path=null;if(pageName)path=resolveAssistantPage(files,pageName);
 const found=entries.filter(r=>fold(r.graph.title)===fold(name)&&(!path||r.path===path));if(found.length!==1)throw Error('Ambiguous program');return found[0];
}
function editGraph(record,ops){
 const graph=structuredClone(record.graph),pending=new Map(),initialKeys=new Set([...graph.inputs,...graph.outputs].map(n=>n.key));
 function resolve(list,raw){const match=list.filter(n=>fold(n.label)===fold(raw)||n.key===fold(raw));if(match.length!==1)throw Error('Unknown or ambiguous field');return match[0]}
 function create(label){const key=programIdentifier(label);if(!labelOk(label)||!key||key.length>24||initialKeys.has(key)||[...graph.inputs,...graph.outputs].some(n=>n.key===key)||! /^[a-z][a-z0-9_]{0,23}$/.test(key))throw Error('Invalid new field');initialKeys.add(key);return {key,label}}
 const once=new Set();const setFormula=(target,expression)=>{if(!expression||pending.has(target.key)||once.has('percent:'+target.key))throw Error('Repeated output formula');pending.set(target.key,expression)};
 for(const op of ops){
  if(op.kind==='program-formula')setFormula(resolve(graph.outputs,op.name),op.value);
  else if(op.kind==='program-percent'){
   const target=resolve(graph.outputs,op.name),p=target.program;
   // A conditional graph may have exactly one explicit percentage in one
   // branch. Keep both the condition and the other branch byte-identical.
   // Multiple percentages (even across branches) remain ambiguous.
   const branches=Array.isArray(p)?[p]:[p?.yes,p?.no];
   const explicit=branches.flatMap((tokens,branch)=>Array.isArray(tokens)?tokens.flatMap((n,i)=>typeof n==='number'&&tokens[i+1]===100&&tokens[i+2]==='/'?[{branch,index:i}]:[]):[]);
   const targetBranch=explicit.length===1?branches[explicit[0].branch]:null;
   if(pending.has(target.key)||once.has('percent:'+target.key)||!targetBranch||targetBranch.length<5||targetBranch.at(-1)!=='*'||explicit[0].index!==targetBranch.length-4||targetBranch.at(-4)<0||targetBranch.at(-4)>100)throw Error('Percentage is ambiguous');
   const updated=[...targetBranch.slice(0,-4),op.value,100,'/','*'];
   once.add('percent:'+target.key);target.program=Array.isArray(p)?updated:{...p,[explicit[0].branch===0?'yes':'no']:updated};
  }
  else if(op.kind==='program-add-output'){const node={...create(op.name),program:null};graph.outputs.push(node);setFormula(node,op.value)}
  else if(op.kind==='program-add-input')graph.inputs.push(create(op.name));
  else if(op.kind==='program-remove-output'||op.kind==='program-remove-input'){const list=op.kind==='program-remove-output'?graph.outputs:graph.inputs,target=resolve(list,op.name);if(pending.has(target.key)||once.has('percent:'+target.key))throw Error('Conflicting change');list.splice(list.indexOf(target),1)}
  else if(op.kind==='program-rename-output'||op.kind==='program-rename-input'){const target=resolve(op.kind==='program-rename-output'?graph.outputs:graph.inputs,op.name);if(!labelOk(op.value)||once.has('label:'+target.key))throw Error('Conflicting rename');once.add('label:'+target.key);target.label=op.value}
  else if(op.kind==='program-move-output'){const from=resolve(graph.outputs,op.name),before=resolve(graph.outputs,op.value);if(from===before)throw Error('Invalid output order');graph.outputs.splice(graph.outputs.indexOf(from),1);graph.outputs.splice(graph.outputs.indexOf(before),0,from)}
  else if(op.kind==='program-title'){if(!labelOk(op.name)||once.has('title'))throw Error('Invalid program title');once.add('title');graph.title=op.name}
  else if(op.kind==='program-layout'){if(once.has('layout'))throw Error('Repeated layout');once.add('layout');if(op.value==='auto')delete graph.layout;else graph.layout=op.value}
  else throw Error('Unsupported edit');
 }
 // Compile against the FINAL node set, allowing forward references and
 // coordinated rewrites. The graph verifier rejects cycles and dangling fields.
 const nodes=[...graph.inputs,...graph.outputs];for(const out of graph.outputs)if(pending.has(out.key))out.program=compileProgramExpression(pending.get(out.key),nodes);
 programOrder(graph);if(JSON.stringify(graph)===JSON.stringify(record.graph))throw Error('No changes');return graph;
}
export function prepareProgramEdit(files,prompt,language,{focus}={}){
 if(!isProgramEditRequest(prompt,language,{files,focus}))return null;
 try{
  const entries=inventory(files),parts=clauses(prompt);if(!parts.length)throw Error('Missing edit');
  const groups=[];let current=null;
  for(const part of parts){const m=header.exec(part);
   if(m){current={record:select(entries,files,m[1],m[2]),ops:[]};groups.push(current);if(m[3].trim()){const op=parseOperation(m[3]);if(!op)throw Error('Unsupported edit');current.ops.push(op)}}
   else {if(!current){if(!focusedProgram(files,focus))throw Error('Missing target');current={record:select(entries,files,focus.name,focus.path),ops:[]};groups.push(current)}const op=parseOperation(part);if(!op)throw Error('Unsupported edit');current.ops.push(op)}
  }
  if(!groups.length||groups.some(g=>!g.ops.length)||groups.length>4||new Set(groups.map(g=>g.record.id)).size!==groups.length||groups.reduce((n,g)=>n+g.ops.length,0)>8)throw Error('Edit scope too large');
  const changes=groups.map(g=>({id:g.record.id,graph:editGraph(g.record,g.ops)}));
  const candidate=recompileProgramSource(files,changes);
  assertCalculatorsPreserved(files,candidate,language,{programEditIds:changes.map(c=>c.id)});assertFiltersPreserved(files,candidate,language);assertComponentsPreserved(files,candidate,language);
  const scope=new Set([...groups.map(g=>g.record.path),'xs-program.js','design.css']);
  if(Object.keys(files).length!==Object.keys(candidate).length||Object.keys(files).some(p=>!scope.has(p)&&files[p]!==candidate[p]))throw Error('Unrelated source changed');
  const operations=groups.flatMap(g=>g.ops.map(op=>({kind:op.kind,path:g.record.path})));
  const last=groups.at(-1),lastGraph=changes.at(-1).graph;
  const nextFocus=validateAssistantFocus(candidate,{kind:'section',path:last.record.path,name:lastGraph.title});
  return {files:candidate,operations,focus:nextFocus,programEdit:{version:1,targets:groups.map((g,i)=>({path:g.record.path,id:g.record.id,title:changes[i].graph.title,operations:g.ops.length}))}};
 }catch{return reject(language)}
}
