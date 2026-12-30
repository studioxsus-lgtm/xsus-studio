import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import {parseBusinessNumber} from './business-number.mjs';
import {tierEditKinds,isTierEditStart,parseTierEdit,tierHelp} from './tier-conversation.mjs';
import {normalizeNaturalCommand,extractPreservationRequest} from './natural-edit-request.mjs';
import {editTieredGraph} from './generative-code.mjs';
import {naturalBusinessEditKinds,hasNaturalBusinessCue,parseNaturalBusinessEdit,applyNaturalBusinessEdits,verifyNaturalBusinessHandoff,naturalBusinessHelp} from './natural-business-edit.mjs';
import {collectionSourceState} from './collection-source.mjs';
import {domainEditKinds,isDomainEditStart,parseDomainEdit,applyDomainEdit} from './program-domain-edits.mjs';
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
// Natural conversational target, in addition to the existing explicit header.
const conversationHeader=new RegExp('^(?:in (?:the )?(?:program|tool|interactive tool)|n[eë] (?:programin|mjetin(?: interaktiv)?)|dans (?:le programme|l[’\']outil(?: interactif)?))\\s+'+quoted+page+'\\s*[, :]\\s*(.*)$','iu');
const conversationStart=/^(?:in (?:the )?(?:program|tool|interactive tool)|n[eë] (?:programin|mjetin(?: interaktiv)?)|dans (?:le programme|l[’']outil(?: interactif)?))\s+["“«]/iu;
const conjunction=/^\s+(?:and|dhe|et)\s+(?=(?:change|set|add|remove|rename|increase|decrease|move|ndrysho|vendos|shto|hiq|riem[eë]rto|rrit|ul|zhvendos|modifie(?:r|z)?|d[eé]fini(?:r|ssez)|ajoute(?:r|z)?|supprime(?:r|z)?|renomme(?:r|z)?|augmente(?:r|z)?|diminue(?:r|z)?|d[eé]place(?:r|z)?)\b)/iu;
const tierWords=/(?:rate of tier|threshold of tier|tarif[eë]n e nivelit|pragun e nivelit|tarif de la tranche|seuil de la tranche)/iu;
const naturalCue=(p,language)=>p.replace(/[“”«»]/g,'"').split(/(?:[;\n]|[,:]\s+)/u).some(part=>hasNaturalBusinessCue(part.trim(),language));
const businessCommand=(p,language)=>{const normalized=normalizeNaturalCommand(p.replace(/^S’il\s/iu,"S'il "));return naturalCue(normalized,language)?extractPreservationRequest(normalized):tierCommand(p)};
const tierCommand=p=>tierWords.test(p)?extractPreservationRequest(normalizeNaturalCommand(p.replace(/^S’il\s/iu,"S'il "))):{command:p,preserve:false};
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
export const programEditKinds=Object.freeze(['program-percent','program-formula','program-add-output','program-add-input','program-remove-output','program-remove-input','program-rename-output','program-rename-input','program-move-output','program-title','program-layout','program-relative','program-link-map','program-link-create','program-unlink','program-link-peer','program-memory-restore',...domainEditKinds,...tierEditKinds,...naturalBusinessEditKinds]);
const opNames={formula:'program-formula',addOutput:'program-add-output',addInput:'program-add-input',removeOutput:'program-remove-output',removeInput:'program-remove-input',renameOutput:'program-rename-output',renameInput:'program-rename-input',moveOutput:'program-move-output',renameTitle:'program-title'};
const explain={
 en:'Specify an existing program and exact result names, e.g. Edit program "Quote": Change formula of "Tax" to "Subtotal times 10%"; Set layout to one column. Provide all dependent formulas if you remove a used field or result. To link existing tools: Connect to program "Summary" transferring "Total" to "Amount". To edit an existing transfer: Remap transfer "Base" to "Amount". To edit typed inputs: In tool "Quote", set range of "Days" to 1..45 and change value of option "Premium" in "Package" to 25.',
 sq:'Përcakto programin dhe emrat e saktë, p.sh. Ndrysho programin "Oferta": Ndrysho formulën e "TVSH" në "Nëntotali shumëzuar me 10%"; Paraqitja me një kolonë. Për heqje fushash ose rezultatesh jep edhe formulat e varura. Për krijimin e lidhjes: Lidhe me programin "Përmbledhja" duke kaluar "Totali" me "Vlera". Për lidhjen ekzistuese: Rilidh fushat "Baza" me "Vlera". Për fushat me kufij: Në mjetin "Oferta", ndrysho kufijtë e fushës "Ditët" në 1 deri 45 dhe ndrysho vlerën e opsionit "Premium" të fushës "Paketa" në 25.',
 fr:'Précisez le programme et les noms exacts, p. ex. Modifiez le programme "Devis": Modifiez la formule de "Taxe" en "Base multiplié par 10%"; Disposition en une colonne. Fournissez aussi les formules dépendantes si vous supprimez un champ ou résultat. Reliez au programme "Résumé" en transférant "Total" vers "Montant". Remappez le transfert "Base" vers "Montant". Pour un champ borné : Dans le programme "Devis", modifiez les limites de "Jours" à 1..45 et modifiez la valeur de l’option "Premium" du champ "Offre" à 25.'
};
const reject=language=>{throw clarificationError([explain[language]])};
const labelOk=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[<>\u0000-\u001f]/u.test(s);
function clauses(value){
 const normalized=value.replace(/[“”«»]/g,'"');let quote=false,start=0;const out=[];
 const conversational=conversationStart.test(normalized.trim())||isDomainEditStart(normalized.trim())||isTierEditStart(normalized.trim());
 for(let i=0;i<normalized.length;i++){
  if(normalized[i]==='"')quote=!quote;
  else if(!quote){const join=conversational?conjunction.exec(normalized.slice(i)):null;if([';','\n'].includes(normalized[i])||join){const s=normalized.slice(start,i).trim();if(s)out.push(s);if(join)i+=join[0].length-1;start=i+1}}
 }
 if(quote)throw Error('Unclosed quote');const end=normalized.slice(start).trim();if(end)out.push(end);return out;
}
function parseOperation(text,language){
 const natural=parseNaturalBusinessEdit(text,language);if(natural)return natural;
 const tier=parseTierEdit(text);if(tier)return tier;
 const domain=parseDomainEdit(text);if(domain)return domain;
 // Relative changes scale the existing expression, not a guessed replacement
 // formula. The original dependency graph and conditional predicates remain.
 const relative=/^(increase|decrease|rrit|ul|zbrit|augmente(?:r|z)?|diminue(?:r|z)?)\s+(?:the result|rezultatin|le r[eé]sultat)\s+(?:"([^"]+)"|([^"\n]+?))\s+(?:by|me|de)\s+(.+?)\s*(?:%|percent|p[eë]r qind|pour cent)[.!]?$/iu.exec(text);
 if(relative){const value=parseBusinessNumber(relative[4]);if(!Number.isFinite(value)||value<=0||value>100)throw Error('Invalid relative adjustment');return {kind:'program-relative',name:(relative[2]??relative[3]).trim(),value:/^(?:increase|rrit|augmente)/iu.test(relative[1])?value:-value}}
 const link=/^(?:remap (?:the )?transfer|rilidh fushat|remappe(?:r|z)? le transfert)\s+(.+?)\s*[.!]?$/iu.exec(text);
 const createLink=/^(?:connect to (?:the )?program|lidhe me programin|relie(?:r|z)? au programme)\s+"([^"]+)"\s+(?:transferring|duke kaluar|en transf[eé]rant)\s+(.+?)\s*[.!]?$/iu.exec(text);
 if(link||createLink){
  // Quoted names permit spaces, punctuation and localized field names.
  const part=/^"([^"]+)"\s+(?:to|me|vers)\s+"([^"]+)"$/iu;
  const mapping=(link?link[1]:createLink[2]).split(/,\s*(?=")/u).map(piece=>{const m=part.exec(piece.trim());if(!m)throw Error('Invalid transfer field mapping');return {from:m[1].trim(),to:m[2].trim()}});
  if(!mapping.length||mapping.length>4)throw Error('Too many field mappings');
  return {kind:link?'program-link-map':'program-link-create',mapping,...(createLink?{target:createLink[1].trim()}:{})};
 }
 if(/^(?:remove (?:the )?cross-page link|hiq lidhjen nd[eë]rmjet faqeve|supprime(?:r|z)? le lien interpage)[.!]?$/iu.test(text))return {kind:'program-unlink'};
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
 if(typeof prompt!=='string')return false;prompt=businessCommand(prompt,language).command;if(beginning.test(prompt.trim())||conversationStart.test(prompt.trim())||isTierEditStart(prompt.trim()))return true;
 if(!files||!focusedProgram(files,focus))return false;
 try{return !!parseOperation(clauses(prompt)[0]??'',language)}catch{return true}
}
function select(entries,files,name,pageName){
 let path=null;if(pageName)path=resolveAssistantPage(files,pageName);
 const found=entries.filter(r=>fold(r.graph.title)===fold(name)&&(!path||r.path===path));if(found.length!==1)throw Error('Ambiguous program');return found[0];
}
function editGraph(record,ops,{deferLink=false,language}={}){
 if(ops.some(o=>naturalBusinessEditKinds.includes(o.kind))){if(deferLink||ops.some(o=>!naturalBusinessEditKinds.includes(o.kind)))throw Error('Edit the natural business rules separately');return applyNaturalBusinessEdits(record.graph,ops,language)}
 if(ops.some(o=>tierEditKinds.includes(o.kind))){if(deferLink||ops.some(o=>!tierEditKinds.includes(o.kind)))throw Error('Edit tiers separately');const next=editTieredGraph(record.graph,ops);programOrder(next);return next}
 const graph=structuredClone(record.graph),pending=new Map(),initialKeys=new Set([...graph.inputs,...graph.outputs].map(n=>n.key));
 if(deferLink)delete graph.link;
 function resolve(list,raw){const match=list.filter(n=>fold(n.label)===fold(raw)||n.key===fold(raw));if(match.length!==1)throw Error('Unknown or ambiguous field');return match[0]}
 function create(label){const key=programIdentifier(label);if(!labelOk(label)||!key||key.length>24||initialKeys.has(key)||[...graph.inputs,...graph.outputs].some(n=>n.key===key)||! /^[a-z][a-z0-9_]{0,23}$/.test(key))throw Error('Invalid new field');initialKeys.add(key);return {key,label}}
 const once=new Set();const setFormula=(target,expression)=>{if(!expression||pending.has(target.key)||once.has('percent:'+target.key))throw Error('Repeated output formula');pending.set(target.key,expression)};
 for(const op of ops){
  if(domainEditKinds.includes(op.kind)){const target=resolve(graph.inputs,op.name);applyDomainEdit(target,op,once)}
  else if(op.kind==='program-formula')setFormula(resolve(graph.outputs,op.name),op.value);
  else if(op.kind==='program-relative'){
   const target=resolve(graph.outputs,op.name),p=target.program;
   if(pending.has(target.key)||once.has('percent:'+target.key))throw Error('Repeated output formula');
   const scale=tokens=>[...tokens,100,Math.abs(op.value),op.value>0?'+':'-',100,'/','*'];
   target.program=Array.isArray(p)?scale(p):{...p,yes:scale(p.yes),no:scale(p.no)};
   once.add('percent:'+target.key);
  }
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
  else if(op.kind==='program-remove-output'||op.kind==='program-remove-input'){const list=op.kind==='program-remove-output'?graph.outputs:graph.inputs,target=resolve(list,op.name);if(pending.has(target.key)||once.has('percent:'+target.key)||once.has('domain:'+target.key)||[...once].some(k=>k.startsWith('option:'+target.key+':')))throw Error('Conflicting change');list.splice(list.indexOf(target),1)}
  else if(op.kind==='program-rename-output'||op.kind==='program-rename-input'){const target=resolve(op.kind==='program-rename-output'?graph.outputs:graph.inputs,op.name);if(!labelOk(op.value)||once.has('label:'+target.key))throw Error('Conflicting rename');once.add('label:'+target.key);target.label=op.value}
  else if(op.kind==='program-move-output'){const from=resolve(graph.outputs,op.name),before=resolve(graph.outputs,op.value);if(from===before)throw Error('Invalid output order');graph.outputs.splice(graph.outputs.indexOf(from),1);graph.outputs.splice(graph.outputs.indexOf(before),0,from)}
  else if(op.kind==='program-title'){if(!labelOk(op.name)||once.has('title'))throw Error('Invalid program title');once.add('title');graph.title=op.name}
  else if(op.kind==='program-layout'){if(once.has('layout'))throw Error('Repeated layout');once.add('layout');if(op.value==='auto')delete graph.layout;else graph.layout=op.value}
  else throw Error('Unsupported edit');
 }
 // Compile against the FINAL node set, allowing forward references and
 // coordinated rewrites. The graph verifier rejects cycles and dangling fields.
 const nodes=[...graph.inputs,...graph.outputs];for(const out of graph.outputs)if(pending.has(out.key))out.program=compileProgramExpression(pending.get(out.key),nodes);
 programOrder(graph);if(!deferLink&&JSON.stringify(graph)===JSON.stringify(record.graph))throw Error('No changes');return graph;
}
export function prepareProgramEdit(files,prompt,language,{focus,projectId,revision}={}){
 if(!isProgramEditRequest(prompt,language,{files,focus}))return null;
 try{
  const request=businessCommand(prompt,language),entries=inventory(files),parts=clauses(request.command);if(!parts.length)throw Error('Missing edit');
  const groups=[];let current=null;
  for(const part of parts){const m=header.exec(part)||conversationHeader.exec(part);
   if(m){current={record:select(entries,files,m[1],m[2]),ops:[]};groups.push(current);if(m[3].trim()){const op=parseOperation(m[3],language);if(!op)throw Error('Unsupported edit');current.ops.push(op)}}
   else {if(!current){if(!focusedProgram(files,focus))throw Error('Missing target');current={record:select(entries,files,focus.name,focus.path),ops:[]};groups.push(current)}const op=parseOperation(part,language);if(!op)throw Error('Unsupported edit');current.ops.push(op)}
  }
  if(!groups.length||groups.some(g=>!g.ops.length)||groups.length>4||new Set(groups.map(g=>g.record.id)).size!==groups.length||groups.reduce((n,g)=>n+g.ops.length,0)>8)throw Error('Edit scope too large');
  const anyNatural=groups.some(g=>g.ops.some(o=>naturalBusinessEditKinds.includes(o.kind)));
  if(anyNatural&&groups.some(g=>g.ops.some(o=>!naturalBusinessEditKinds.includes(o.kind))))throw Error('Edit natural rules separately');
  const anyTier=groups.some(g=>g.ops.some(o=>tierEditKinds.includes(o.kind)));
  if((request.preserve&&!anyNatural||anyTier)&&groups.some(g=>g.ops.some(o=>!tierEditKinds.includes(o.kind))))throw Error('Edit tier schedules separately');
  // The mapped pair is one transaction. Explicitly modifying its source
  // link authorizes the reciprocal peer block, not unrelated source or fields.
  const edits=groups.flatMap(g=>g.ops.filter(o=>['program-link-map','program-link-create','program-unlink'].includes(o.kind)).map(op=>({g,op})));
  const touched=new Set();
  for(const {g,op} of edits){
   const l=g.record.graph.link,creating=op.kind==='program-link-create',peer=creating?select(entries,files,op.target):entries.find(r=>r.id===l?.peer);
   if(!peer||peer.path===g.record.path||touched.has(g.record.id)||touched.has(peer.id))throw Error('Specify two distinct and unambiguous linked pages');
   if(creating){if(l||peer.graph.link||typeof projectId!=='string'||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(projectId)||!Number.isSafeInteger(revision)||revision<0)throw Error('Creation requires unlinked tools in a saved project')}
   else if(l?.direction!=='send'||peer.graph.link?.direction!=='receive')throw Error('Specify the sending program of an existing cross-page pair');
   op.peerId=peer.id;op.peerPath=peer.path;
   touched.add(g.record.id);touched.add(peer.id);
   let peerGroup=groups.find(x=>x.record.id===peer.id);
   if(!peerGroup){peerGroup={record:peer,ops:[]};groups.unshift(peerGroup)}
   peerGroup.ops.push({kind:'program-link-peer'}); // derived, never parsed as a user command
  }
  if(groups.length>4||groups.reduce((n,g)=>n+g.ops.length,0)>8)throw Error('Edit scope too large');
  const changes=groups.map(g=>({id:g.record.id,graph:editGraph(g.record,g.ops.filter(o=>!['program-link-map','program-link-create','program-unlink','program-link-peer'].includes(o.kind)),{deferLink:touched.has(g.record.id),language})}));
  const byId=new Map(changes.map(c=>[c.id,c.graph]));
  const resolveKey=(nodes,name)=>{const a=nodes.filter(n=>fold(n.label)===fold(name)||n.key===fold(name));if(a.length!==1)throw Error('Unknown transfer field');return a[0].key};
  for(const {g,op} of edits){
   const old=g.record.graph.link,source=byId.get(g.record.id),target=byId.get(op.peerId);
   if(op.kind==='program-unlink')continue;
   const mapping=op.mapping.map(m=>({from:resolveKey([...source.inputs,...source.outputs],m.from),to:resolveKey(target.inputs,m.to)}));
   if(new Set(mapping.map(m=>m.to)).size!==mapping.length||old&&JSON.stringify(mapping)===JSON.stringify(old.mapping))throw Error('Duplicate or unchanged transfer');
   // Replay requires determinism. The old random, project-scoped binding
   // seeds the new token, invalidating links created before this change.
   const seed=old?.binding??JSON.stringify([projectId,revision,g.record.id,op.peerId]);
   const h=createHash('sha256').update(seed+'\n'+JSON.stringify(mapping)).digest('hex').slice(0,32);
   const binding=h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
   source.link={direction:'send',binding,peer:op.peerId,path:posix.relative(posix.dirname(g.record.path),op.peerPath),mapping};target.link={direction:'receive',binding,peer:g.record.id,mapping};
  }
  for(const c of changes){programOrder(c.graph);if(JSON.stringify(c.graph)===JSON.stringify(entries.find(r=>r.id===c.id).graph))throw Error('No changes')}
  if(anyNatural)for(const {graph} of changes)if(graph.link?.direction==='send')verifyNaturalBusinessHandoff(graph,byId.get(graph.link.peer)??entries.find(r=>r.id===graph.link.peer)?.graph);
  const candidate=recompileProgramSource(files,changes);
  if(anyNatural){
   const before=collectionSourceState(files),after=collectionSourceState(candidate);
   const contracts=s=>s.records.map(({id,schema,block,path})=>({id,schema,block,path}));
   if(!before.ok||!after.ok||JSON.stringify(contracts(before))!==JSON.stringify(contracts(after)))throw Error('Collection contracts changed');
  }
  assertCalculatorsPreserved(files,candidate,language,{programEditIds:changes.map(c=>c.id)});assertFiltersPreserved(files,candidate,language);assertComponentsPreserved(files,candidate,language);
  const scope=new Set([...groups.map(g=>g.record.path),'xs-program.js','design.css']);
  if(Object.keys(files).length!==Object.keys(candidate).length||Object.keys(files).some(p=>!scope.has(p)&&files[p]!==candidate[p]))throw Error('Unrelated source changed');
  const operations=groups.flatMap(g=>g.ops.map(op=>({kind:op.kind,path:g.record.path})));
  const last=groups.at(-1),lastGraph=changes.at(-1).graph;
  const nextFocus=validateAssistantFocus(candidate,{kind:'section',path:last.record.path,name:lastGraph.title});
  return {files:candidate,operations,focus:nextFocus,programEdit:{version:1,targets:groups.map((g,i)=>({path:g.record.path,id:g.record.id,title:changes[i].graph.title,operations:g.ops.length}))}};
 }catch{if(naturalCue(prompt,language))throw clarificationError([naturalBusinessHelp[language]]);if(isTierEditStart(prompt.trim())||tierWords.test(prompt))throw clarificationError([tierHelp[language]]);return reject(language)}
}
