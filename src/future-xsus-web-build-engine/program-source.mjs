import {numericMacroArity} from './numeric-macros.mjs';
import {numericArity,hasNumericFunctions,numericInterval,extendedRuntime} from './numeric-functions.mjs';
import {hasTypedTransfer,transferScriptV2} from './typed-transfer-runtime.mjs';
import {parseProgramInput,validProgramInput,hasTypedInputs,typedProgramCss,typedInputMarkup,runTypedPrograms,compiledInputDomains,programScriptV2} from './program-input-domain.mjs';
export {hasNumericFunctions};
export const programScriptV3=extendedRuntime(programScriptV2);
export {programScriptV2,typedProgramCss,hasTypedInputs} from './program-input-domain.mjs';
// Compositional compiler for original, bounded numeric applications. A request
// defines its own dependency graph, not a sector-specific calculator template.
import {posix} from 'node:path';
import {transferHeader,parseTransfer,validTransfer,bindTransfers,verifyTransfers,transferMarkup,transferScript} from './program-transfer.mjs';
import {createHash} from 'node:crypto';
import {compileFormula,compileCalculationProgram,validCalculationProgram,programFields} from './source-synthesis.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const key=/^[a-z][a-z0-9_]{0,23}$/;
const label=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[<>\u0000-\u001f]/u.test(s);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const words={
 sq:{question:'Përshkruaj mjetin me rreshtat Mjet interaktiv: emri; Fushat: Orët; Tarifa; Rezultatet: Baza = Orët shumëzuar me Tarifa; Totali = Baza plus 10. Përdor identifikues unikë, pa cikle. Faqja e mjetit: index.html (opsionale).',empty:'Plotëso fushat me numra të vlefshëm.',bad:'Nuk llogaritet me këto vlera.',note:'Llogaritje lokale. Nuk dërgohen të dhëna.'},
 en:{question:'Describe the tool using Interactive tool: name; Fields: Hours; Rate; Results: Base = Hours times Rate; Total = Base plus 10. Use unique identifiers and no cycles. Tool page: index.html (optional).',empty:'Enter valid numbers in every required field.',bad:'Undefined for these values.',note:'Calculated locally. No information is submitted.'},
 fr:{question:'Décrivez l’outil : Outil interactif: nom; Champs: Heures; Tarif; Résultats: Base = Heures multiplié par Tarif; Total = Base plus 10. Identifiants uniques, sans cycles. Page de l’outil: index.html (facultative).',empty:'Saisissez des nombres valides dans chaque champ.',bad:'Indéfini pour ces valeurs.',note:'Calcul local. Aucune donnée n’est envoyée.'}
};
const headers={title:/^(?:mjet interaktiv|interactive tool|outil interactif)\s*:\s*(.+)$/iu,fields:/^(?:fushat|fields|champs)\s*:\s*(.+)$/iu,results:/^(?:rezultatet|results|résultats|resultats)\s*:\s*(.+)$/iu,page:/^(?:faqja e mjetit|tool page|page de l[’']outil)\s*:\s*(.+)$/iu};
const constantHeader=/^(?:constants|konstantet|konstantat|constantes)\s*:\s*(.+)$/iu;
const constantStart=/^(?:constants|konstantet|konstantat|constantes)\s*:/iu;
const constantLiteral=/^-?(?:0|[1-9]\d{0,8})(?:\.\d{1,6})?$/u;
const reservedConstant=/^(?:if|and|or|nese|si|dhe|et|ose|ou|times|plus|minus|percent|multiplied|divided|me|shumezuar|pjesetuar|shtuar|zbritur|par|pour|cent|fois|moins)$/u;
function readConstants(source,nodes){
 const result=new Map(),aliases=new Set(nodes.flatMap(n=>[n.key,fold(n.label)]));
 for(const field of source.split(';')){const m=/^\s*([a-z][a-z0-9_]{0,23})\s*=\s*(.*?)\s*$/u.exec(field);if(!m||!constantLiteral.test(m[2])||Math.abs(Number(m[2]))>1e9||reservedConstant.test(m[1])||aliases.has(m[1])||result.has(m[1])||result.size>=8)throw Error('Invalid constant');result.set(m[1],m[2])}
 return result;
}
const idLabel=/^([a-z][a-z0-9_]{0,23})\s*=\s*(.+)$/u;
const operations=[
 [/\b(?:shumëzuar me|times|multiplied by|multiplié par)\b|[×]/giu,'*'],
 [/\b(?:pjesëtuar me|divided by|divisé par)\b|[÷]/giu,'/'],
 [/\b(?:plus|shtuar me|additionné à)\b/giu,'+'],
 [/\b(?:minus|zbritur me|moins)\b/giu,'-']
];
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export const programIdentifier=label=>fold(label).replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
function normalize(expression,nodes){
 for(const [pattern,op] of operations)expression=expression.replace(pattern,op);
 expression=expression.replace(/(\d+(?:\.\d+)?)\s*(?:%|për qind|percent|pour cent)/giu,'($1/100)');
 expression=fold(expression);
 const aliases=new Map();
 for(const n of nodes){for(const name of [fold(n.label),n.key]){if(aliases.has(name)&&aliases.get(name)!==n.key)throw Error('Ambiguous field alias');aliases.set(name,n.key)}}
 const escaped=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const names=[...aliases.keys()].sort((a,b)=>b.length-a.length);
 if(names.length)expression=expression.replace(new RegExp('(?<![a-z0-9_])(?:'+names.map(escaped).join('|')+')(?![a-z0-9_])','g'),m=>aliases.get(m));
 return expression.replace(/\b(?:nese|si)\s*\(/g,'if(').replace(/\b(?:dhe|et)\b/g,'and').replace(/\b(?:ose|ou)\b/g,'or');
}
function validateGraph(graph){
 if(!graph||Object.keys(graph).length!==3+(graph.layout===undefined?0:1)+(graph.link===undefined?0:1)||graph.layout!==undefined&&!['stack','columns','compact'].includes(graph.layout)||!label(graph.title)||!Array.isArray(graph.inputs)||graph.inputs.length<1||graph.inputs.length>8||!Array.isArray(graph.outputs)||graph.outputs.length<2||graph.outputs.length>6||graph.inputs.length+graph.outputs.length>12)throw Error('Invalid graph shape');
 const nodes=[...graph.inputs,...graph.outputs];if(nodes.some(n=>!n||typeof n.key!=='string'||!key.test(n.key)||['if','and','or'].includes(n.key)||!label(n.label))||new Set(nodes.map(n=>n.key)).size!==nodes.length)throw Error('Invalid graph identifiers');
 if(graph.inputs.some(n=>!validProgramInput(n))||graph.outputs.some(n=>Object.keys(n).length!==3||!validCalculationProgram(n.program,{allowFunctions:true})||n.program?.show))throw Error('Invalid program');
 const aliases=new Map();for(const n of nodes){for(const alias of [fold(n.label),n.key]){if(aliases.has(alias)&&aliases.get(alias)!==n.key)throw Error('Ambiguous field alias');aliases.set(alias,n.key)}}
 const available=new Set(graph.inputs.map(n=>n.key)),used=new Set();
 const pending=[...graph.outputs],order=[];
 while(pending.length){
  const next=pending.findIndex(n=>programFields(n.program,{allowFunctions:true}).every(k=>available.has(k)));if(next<0)throw Error('Missing variable or cyclic dependency');
  const [node]=pending.splice(next,1);for(const dep of programFields(node.program,{allowFunctions:true}))used.add(dep);available.add(node.key);order.push(node);
 }
 if(graph.inputs.some(n=>!used.has(n.key)))throw Error('Unused input');
 if(hasNumericFunctions(graph)){
  if(graph.inputs.some(f=>!f.domain))throw Error('Explicit typed bounds required for numeric functions');
  const ranges=new Map(graph.inputs.map(f=>[f.key,f.domain.kind==='choice'?[Math.min(...f.domain.options.map(o=>o.value)),Math.max(...f.domain.options.map(o=>o.value))]:[f.domain.min,f.domain.max]]));
  const integers=new Set(graph.inputs.filter(f=>f.domain.kind==='integer'||f.domain.kind==='choice'&&f.domain.options.every(o=>Number.isSafeInteger(o.value))).map(f=>f.key));
  for(const n of order){const branches=Array.isArray(n.program)?[n.program]:[n.program.yes,n.program.no],proofs=branches.map(t=>numericInterval(t,ranges,integers));ranges.set(n.key,[Math.min(...proofs.map(p=>p.range[0])),Math.max(...proofs.map(p=>p.range[1]))]);if(proofs.every(p=>p.integral))integers.add(n.key)}
 }
 if(!validTransfer(graph))throw Error('Invalid transfer');
 return order;
}
export function canonicalProgramExpression(rawExpression,nodes,constants=null,usedConstants=null){
 if(typeof rawExpression!=='string'||!rawExpression.trim()||rawExpression.length>600)throw Error('Invalid expression');
 let expression=normalize(rawExpression,nodes);
 if(constants)expression=expression.replace(/(?<![a-z0-9_])[a-z][a-z0-9_]*(?![a-z0-9_])/g,k=>{if(!constants.has(k))return k;usedConstants?.add(k);return constants.get(k)});
 if(expression.length>600)throw Error('Invalid expression');
 return expression;
}
export function compileProgramExpression(rawExpression,nodes,constants=null,usedConstants=null,{allowMacros=true}={}){
 const keys=nodes.map(n=>n.key),expression=canonicalProgramExpression(rawExpression,nodes,constants,usedConstants);
 const refs=[...new Set([...expression.matchAll(/[a-z][a-z0-9_]*/g)].filter(m=>!((numericArity(m[0])||allowMacros&&numericMacroArity(m[0]))&&/^\s*\(/.test(expression.slice(m.index+m[0].length)))).map(m=>m[0]))].filter(k=>!['if','and','or'].includes(k));
 if(refs.some(k=>!keys.includes(k)))throw Error('Unknown reference');
 return /^if\s*\(/u.test(expression)?compileCalculationProgram(expression,refs):compileFormula(expression,keys,{allowFunctions:true,allowMacros});
}
export function parseProgramRequests(prompt,lang){
 const lines=prompt.split(/\r?\n/),base=[],plans=[],question=()=>({questions:[words[lang].question,{en:'Optional explicit domains: Days [integer 1..30]; Package [choice Basic=10|Premium=20].',sq:'Kufijtë opsionalë: Ditët [numër i plotë 1..30]; Paketa [zgjedhje Bazë=10|Premium=20].',fr:'Domaines facultatifs : Jours [entier 1..30]; Offre [choix Base=10|Premium=20].'}[lang]]});
 for(let i=0;i<lines.length;i++){
  const line=lines[i].trim(),m=headers.title.exec(line);
  if(!m){if(constantStart.test(line)||/^(?:transfer to|lidh mjetin me|transférer vers|transferer vers)\s*:/iu.test(line)||/^(?:mjet interaktiv|interactive tool|outil interactif)\s*:/iu.test(line))return question();base.push(lines[i]);continue}
  try{
   if(plans.length>=4)throw Error();
   const title=m[1].trim(),fields=headers.fields.exec(lines[++i]?.trim()??'');let constantsLine=constantHeader.exec(lines[i+1]?.trim()??'');if(constantsLine)i++;const results=headers.results.exec(lines[++i]?.trim()??'');if(!fields||!results)throw Error();
   const inputs=fields[1].split(';').map(s=>parseProgramInput(s,programIdentifier));
   const definitions=results[1].split(';').map(s=>{const text=s.trim(),f=/^([a-z][a-z0-9_]{0,23})\s*=\s*([^:]+):\s*(.+)$/u.exec(text);if(f)return {key:f[1],label:f[2].trim(),expression:f[3]};const n=/^([^=]+)=\s*(.+)$/u.exec(text);if(!n)throw Error();const label=n[1].trim();return {key:programIdentifier(label),label,expression:n[2]}});
   const constants=constantsLine?readConstants(constantsLine[1],[...inputs,...definitions]):null,usedConstants=new Set();
   const outputs=definitions.map(({key:id,label,expression})=>({key:id,label,program:compileProgramExpression(expression,[...inputs,...definitions],constants,usedConstants)}));
   if(constants&&usedConstants.size!==constants.size)throw Error('Unused constant');
   const graph={title,inputs,outputs};validateGraph(graph);
   const p=headers.page.exec(lines[i+1]?.trim()??'');if(p)i++;
   const t=transferHeader.exec(lines[i+1]?.trim()??'');if(t)i++;
   plans.push({graph,page:p?p[1].trim():'index.html',...(t?{transfer:parseTransfer(t[1])}:{})});
  }catch{return question()}
 }
 if(plans.length&&(!base.join('\n').trim()||/\b(?:no|without|pa|sans|pas de)\s+(?:interactive tools?|mjet(?:e)? interaktiv\w*|outils? interactifs?)\b/iu.test(base.join('\n'))))return question();
 return {basePrompt:plans.length?base.join('\n').trim():prompt,plans};
}
// Fixed interpreter: no eval, network, storage or arbitrary JS execution. The
// independently compiled graph in source defines the actual new program.
function runPrograms(compiled){
 const limit=1e12,checked=n=>{if(!Number.isFinite(n)||Math.abs(n)>limit)throw Error();return n};
 function evaluate(tokens,values){
  if(!Array.isArray(tokens)||!tokens.length||tokens.length>160)throw Error();
  const stack=[];for(const t of tokens){if(typeof t==='number'){stack.push(checked(t));continue}if(typeof t==='string'&&t.startsWith('$')&&values.has(t.slice(1))){stack.push(checked(values.get(t.slice(1))));continue}if(stack.length<2||!['+','-','*','/'].includes(t))throw Error();const b=stack.pop(),a=stack.pop();stack.push(checked(t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b))}if(stack.length!==1)throw Error();return stack[0];
 }
 function predicate(c,values){
  const a=checked(values.get(c.field)),b=checked(c.threshold);
  switch(c.compare){case '>=':return a>=b;case '<=':return a<=b;case '>':return a>b;case '<':return a<b;case '==':return a===b;case '!=':return a!==b;default:throw Error()}
 }
 for(const box of document.querySelectorAll('section[data-xs-program]')){
  let graph;try{graph=JSON.parse(box.getAttribute('data-xs-program'));if(!Array.isArray(graph.inputs)||!Array.isArray(graph.outputs)||graph.inputs.length>8||graph.outputs.length>6)continue}catch{continue}
  const fields=[...box.querySelectorAll('input[data-xs-program-input]')],outputs=[...box.querySelectorAll('output[data-xs-program-output]')];
  const byInput=new Map(fields.map(e=>[e.getAttribute('data-xs-program-input'),e])),byOutput=new Map(outputs.map(e=>[e.getAttribute('data-xs-program-output'),e]));
  if(fields.length!==graph.inputs.length||outputs.length!==graph.outputs.length||byInput.size!==fields.length||byOutput.size!==outputs.length)continue;
  function update(){
   const values=new Map();
   for(const f of graph.inputs){const el=byInput.get(f.key);if(!el||el.value.trim()===''||!Number.isFinite(el.valueAsNumber)||Math.abs(el.valueAsNumber)>limit){for(const out of outputs)out.textContent=box.getAttribute('data-xs-program-empty');return}values.set(f.key,el.valueAsNumber)}
   const pending=[...graph.outputs];
   // Each iteration can expose newly available derived values. Undefined
   // outputs do not invalidate independent branches of the graph.
   for(let pass=0;pass<graph.outputs.length&&pending.length;pass++){
    for(let i=pending.length-1;i>=0;i--){
     const n=pending[i],p=n.program;if(!byOutput.has(n.key))continue;
     const tokens=Array.isArray(p)?p:[...(p.yes??[]),...(p.no??[]),...(p.version===2?p.conditions??[]:[p]).map(c=>'$'+c.field)];
     if(tokens.some(t=>typeof t==='string'&&t.startsWith('$')&&!values.has(t.slice(1))))continue;
     let value;try{const matches=Array.isArray(p)?null:p.version===2?p.conditions.map(c=>predicate(c,values)):[predicate(p,values)];const selected=Array.isArray(p)?p:((p.mode==='any'?matches.some(Boolean):matches.every(Boolean))?p.yes:p.no);value=compiled?compiled[box.getAttribute('aria-labelledby')][n.key](values,checked):evaluate(selected,values)}catch{value=NaN}
     values.set(n.key,value);byOutput.get(n.key).textContent=Number.isFinite(value)?String(Number(value.toPrecision(12))):box.getAttribute('data-xs-program-bad');pending.splice(i,1);
    }
   }
   for(const n of pending)if(byOutput.has(n.key))byOutput.get(n.key).textContent=box.getAttribute('data-xs-program-bad');
  }
  for(const field of fields)field.addEventListener('input',update);update();
 }
}
export const programScript='('+runPrograms.toString()+')();';
function emitExpression(tokens){
 if(!Array.isArray(tokens)||!tokens.length||tokens.length>160)throw Error('Invalid numeric source');
 const stack=[];for(const t of tokens){
  if(typeof t==='number'){if(!Number.isFinite(t)||Math.abs(t)>1e12)throw Error('Invalid literal');stack.push(String(t))}
  else if(typeof t==='string'&&/^\$[a-z][a-z0-9_]{0,23}$/u.test(t))stack.push('check(values.get('+JSON.stringify(t.slice(1))+'))');
  else if(numericArity(t)){if(stack.length<numericArity(t))throw Error('Invalid function arity');const args=stack.splice(stack.length-numericArity(t));stack.push('check(Math.'+t+'('+args.join(',')+'))')}
  else {if(!['+','-','*','/'].includes(t)||stack.length<2)throw Error('Unsupported operator');const b=stack.pop(),a=stack.pop();stack.push('check(('+a+')'+t+'('+b+'))')}
 }
 if(stack.length!==1)throw Error('Invalid numeric source');return stack[0];
}
function emitPredicate(c){return '(check(values.get('+JSON.stringify(c.field)+'))'+({'==':'===','!=':'!=='}[c.compare]??c.compare)+String(c.threshold)+')'}
function emitNode(p){if(Array.isArray(p))return emitExpression(p);
 const condition=p.version===2?p.conditions.map(emitPredicate).join(p.mode==='all'?'&&':'||'):emitPredicate(p);
 return '(('+condition+')?('+emitExpression(p.yes)+'):('+emitExpression(p.no)+'))';
}
// Original JS source for offline export. Only validated numeric AST nodes
// participate; labels, descriptions and raw prompt text are never executable.
export function compileProgramArtifact(records){
 const bodies=records.map(({id,graph})=>{validateGraph(graph);
  return JSON.stringify(id)+':{'+graph.outputs.map(n=>JSON.stringify(n.key)+':(values,check)=>check('+emitNode(n.program)+')').join(',\n')+'}';
 });
 const typed=records.some(r=>hasTypedInputs(r.graph));
 return '('+(typed?runTypedPrograms:runPrograms).toString()+')({\n'+bodies.join(',\n')+'\n}'+(typed?','+JSON.stringify(compiledInputDomains(records)):'')+');'+(records.some(r=>r.graph.link)?'\n'+(hasTypedTransfer(records)?transferScriptV2:transferScript):'');
}

export const programCss='\n.xs-program{min-width:0;max-width:100%;overflow-wrap:anywhere}.xs-program-inputs,.xs-program-results{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem;margin-block:1rem}.xs-program-inputs label{display:grid;gap:.45rem;min-width:0}.xs-program-inputs input{width:100%;min-width:0;min-height:44px;padding:.7rem;font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--accent);border-radius:.5rem}.xs-program-results article{padding:1rem;border-inline-start:4px solid var(--accent);min-width:0}.xs-program-results output{display:block;font-size:clamp(1.25rem,3vw,2rem);font-weight:bold;overflow-wrap:anywhere}@media(max-width:640px){.xs-program-inputs,.xs-program-results{grid-template-columns:1fr}}';
export const programLayoutCss='\n/* XSUS generated program layout */.xs-program.xs-program-stack :is(.xs-program-inputs,.xs-program-results){grid-template-columns:minmax(0,1fr)}.xs-program.xs-program-columns :is(.xs-program-inputs,.xs-program-results){grid-template-columns:repeat(2,minmax(0,1fr))}.xs-program.xs-program-compact :is(.xs-program-inputs,.xs-program-results){gap:.5rem;margin-block:.6rem}.xs-program.xs-program-compact .xs-program-results article{padding:.75rem}@media(max-width:640px){.xs-program.xs-program-columns :is(.xs-program-inputs,.xs-program-results){grid-template-columns:minmax(0,1fr)}}';
export function programMarkup(graph,id,lang){
 const w=words[lang];validateGraph(graph);
 return '<section class="xs-program'+(graph.layout?' xs-program-'+graph.layout:'')+'" data-xs-program="'+escape(JSON.stringify(graph))+'" data-xs-program-empty="'+escape(w.empty)+'" data-xs-program-bad="'+escape(w.bad)+'" aria-labelledby="'+id+'"><h2 id="'+id+'">'+escape(graph.title)+'</h2><div class="xs-program-inputs">'+graph.inputs.map(f=>'<label>'+escape(f.label)+(f.domain?typedInputMarkup(f,lang,escape):'<input type="number" data-xs-program-input="'+f.key+'" step="any" min="-1000000000000" max="1000000000000">')+'</label>').join('')+'</div><div class="xs-program-results">'+graph.outputs.map(o=>'<article><strong>'+escape(o.label)+'</strong><output aria-live="polite" data-xs-program-output="'+o.key+'">'+escape(w.empty)+'</output></article>').join('')+'</div><p>'+escape(w.note)+'</p>'+transferMarkup(graph,lang)+'</section>';
}
export function programScriptReferences(files,path){
 const html=(files[path]??'').replace(/<!--[\s\S]*?-->/g,m=>' '.repeat(m.length));
 const expected='<script src="'+posix.relative(posix.dirname(path),'xs-program.js')+'" defer></script>';
 const references=[...html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)].flatMap(m=>{
  const opening=m[0].match(/^<script\b[^>]*>/i)?.[0]??'',src=/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i.exec(opening);
  const target=src?posix.normalize(posix.join(posix.dirname(path),src[1]??src[2])):null;
  if(!target||target.toLowerCase()!=='xs-program.js')return [];
  return [{raw:m[0],index:m.index,canonical:m[0]===expected,repairable:/^<script src="[^"]+" defer><\/script>$/.test(m[0])}];
 });
 return {expected,references,linked:references.length===1&&references[0].canonical};
}
export function programStyleReferences(files,path){
 const html=(files[path]??'').replace(/<!--[\s\S]*?-->|<(script|style|template|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length));
 const expected='<link rel="stylesheet" href="'+posix.relative(posix.dirname(path),'design.css')+'">';
 const references=[...html.matchAll(/<link\b[^>]*>/gi)].flatMap(m=>{
  if(!/\brel="stylesheet"/i.test(m[0]))return [];
  const href=/\bhref="([^"]+)"/i.exec(m[0])?.[1],target=href?posix.normalize(posix.join(posix.dirname(path),href)):null;
  if(!target||target.toLowerCase()!=='design.css')return [];
  return [{raw:m[0],index:m.index,canonical:m[0]===expected,repairable:/^<link rel="stylesheet" href="[^"]+">$/.test(m[0]),resolved:target==='design.css'}];
 });
 return {expected,references,linked:references.length===1&&references[0].resolved};
}
export function readProgramPage(files,path,{definitionOnly=false}={}){
 const html=files[path]??'',visible=html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length)),markers=Math.max([...visible.matchAll(/\bdata-xs-program\s*=/gi)].length,[...visible.matchAll(/<section\b[^>]*>/gi)].filter(m=>/\baria-labelledby="xs-program-[1-9][0-9]*"/i.test(m[0])||/\bclass="xs-program(?:[ "])/i.test(m[0])).length);
 const blocks=[...visible.matchAll(/<section\b[^>]*\bdata-xs-program="([^"]*)"[^>]*>[\s\S]*?<\/section>/gi)],records=[],lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1];
 try{
  if(markers!==blocks.length||blocks.length>4)throw Error();
  if(markers&&!definitionOnly&&(!programScriptReferences(files,path).linked||!programStyleReferences(files,path).linked))throw Error();
  for(const b of blocks){const graph=JSON.parse(decode(b[1])),id=/\baria-labelledby="(xs-program-[1-9][0-9]*)"/.exec(b[0])?.[1];if(!id||!lang||programMarkup(graph,id,lang)!==b[0]||records.some(r=>r.id===id))throw Error();records.push({id,graph,block:b[0],index:b.index})}
  return {ok:true,records,total:markers};
 }catch{return {ok:false,records:[],total:markers}}
}
export function programState(files,path){
 const local=readProgramPage(files,path);
 if(!local.ok||!local.total)return local;
 const all=Object.keys(files).filter(p=>p.endsWith('.html')).sort().map(path=>({path,...readProgramPage(files,path)}));
 const records=all.flatMap(x=>x.records.map(r=>({...r,path:x.path})));
 try{verifyTransfers(records)}catch{return {ok:false,records:[],total:local.total}}
 if(all.some(x=>!x.ok)||!files['design.css']?.includes(programCss)||records.some(r=>r.graph.layout)&&!files['design.css']?.includes(programLayoutCss)||records.some(r=>hasTypedInputs(r.graph))&&!files['design.css']?.includes(typedProgramCss)||records.length>4||new Set(records.map(r=>r.id)).size!==records.length||files['xs-program.js']!==compileProgramArtifact(records))return {ok:false,records:[],total:local.total};
 return local;
}
export function synthesizeProgramSource(project,plans,lang){
 if(!plans.length||project.status!=='draft')return project;
 const files={...project.files},invalid=()=>({status:'clarification_required',questions:[plans.some(p=>p.transfer)?{sq:'Përcakto dy mjete në faqe të ndryshme, me emra unikë dhe fushat që kalojnë nga njëri te tjetri: Lidh mjetin me: Përmbledhja; Totali = Vlera',en:'Specify two uniquely named tools on different pages and map the fields: Transfer to: Summary; Total = Amount',fr:'Indiquez deux outils de noms uniques sur des pages différentes : Transférer vers: Récapitulatif; Total = Montant'}[lang]:words[lang].question]});
 try{
  if(typeof files['design.css']!=='string'||Object.hasOwn(files,'xs-program.js'))throw Error();
  let n=1;
  const allocated=plans.map(p=>{const path=resolveAssistantPage(files,p.page);while(Object.values(files).some(s=>s.includes('id="xs-program-'+n+'"')))n++;return {...p,path,id:'xs-program-'+n++}});
  bindTransfers(allocated);
  for(const p of allocated){const path=p.path,html=files[path],siteLang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1]??lang;
   if(html.split('</main>').length!==2||html.split('</body>').length!==2)throw Error();
   const src=posix.relative(posix.dirname(path),'xs-program.js');
   files[path]=html.replace('</main>',()=>programMarkup(p.graph,p.id,siteLang)+'</main>');
   if(!files[path].includes('<script src="'+src+'" defer></script>'))files[path]=files[path].replace('</body>','<script src="'+src+'" defer></script></body>');
  }
  files['xs-program.js']=compileProgramArtifact(Object.keys(files).filter(p=>p.endsWith('.html')).sort().flatMap(p=>readProgramPage(files,p).records));if(!files['design.css'].includes(programCss))files['design.css']+=programCss;if(allocated.some(r=>r.graph.layout)&&!files['design.css'].includes(programLayoutCss))files['design.css']+=programLayoutCss;if(allocated.some(r=>hasTypedInputs(r.graph))&&!files['design.css'].includes(typedProgramCss))files['design.css']+=typedProgramCss;
  if(Object.keys(files).filter(p=>p.endsWith('.html')).some(p=>!programState(files,p).ok))throw Error();
  const base=validateProject(files),audit=auditGeneratedWebsite(files),validation={valid:base.valid&&audit.valid,errors:[...base.errors,...audit.errors],technical:audit};
  if(!validation.valid)return {...project,status:'validation_failed',validation};
  const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
  return {...project,files,manifest,validation};
 }catch{return invalid()}
}
export function programOrder(graph){return validateGraph(graph)}
export function recompileProgramSource(files,changes){
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),states=paths.map(path=>({path,...programState(files,path)}));
 if(states.some(s=>!s.ok)||!Array.isArray(changes)||!changes.length||new Set(changes.map(r=>r.id)).size!==changes.length)throw Error('Invalid program source');
 const next={...files},targets=new Map(changes.map(c=>[c.id,c.graph])),known=new Set(states.flatMap(s=>s.records.map(r=>r.id)));
 if([...targets.keys()].some(id=>!known.has(id)))throw Error('Unknown program');
 for(const state of states){
  const found=state.records.filter(r=>targets.has(r.id)).sort((a,b)=>b.index-a.index);
  for(const record of found){
   const graph=targets.get(record.id),lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(files[state.path])?.[1];
   if(!lang||next[state.path].slice(record.index,record.index+record.block.length)!==record.block)throw Error('Invalid source scope');
   next[state.path]=next[state.path].slice(0,record.index)+programMarkup(graph,record.id,lang)+next[state.path].slice(record.index+record.block.length);
  }
 }
 if(changes.some(c=>c.graph.layout)&&!next['design.css'].includes(programLayoutCss))next['design.css']+=programLayoutCss;if(changes.some(c=>hasTypedInputs(c.graph))&&!next['design.css'].includes(typedProgramCss))next['design.css']+=typedProgramCss;
 const rebuilt=paths.map(p=>readProgramPage(next,p));if(rebuilt.some(s=>!s.ok))throw Error('Invalid program edit');
 next['xs-program.js']=compileProgramArtifact(rebuilt.flatMap(s=>s.records));
 if(paths.some(p=>!programState(next,p).ok)||!validateProject(next).valid||!auditGeneratedWebsite(next).valid)throw Error('Invalid program edit');
 return next;
}

export function programAnalysis(files){
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),states=paths.map(path=>({path,...programState(files,path)})),total=states.reduce((n,x)=>n+x.total,0);
 if(!total)return null;
 const programs=states.flatMap(s=>s.records.map(({id,graph})=>({id,path:s.path,title:graph.title,...(graph.link?{link:graph.link}:{}),...(graph.layout?{layout:graph.layout}:{}),inputs:graph.inputs,outputs:graph.outputs.map(n=>({key:n.key,label:n.label,dependsOn:programFields(n.program,{allowFunctions:true})}))}))).slice(0,30);
 return {version:1,total,complete:states.every(s=>s.ok)&&programs.length===total,programs};
}
