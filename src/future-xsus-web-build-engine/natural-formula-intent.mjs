// V14.2: explicit multilingual calculation prose -> a typed dependency DAG.
// No invented relationships, arbitrary JavaScript or sector-specific templates.
import {parseBusinessNumber} from './business-number.mjs';
import {programIdentifier,programOrder} from './program-source.mjs';
import {readNaturalCodeClause,compileNaturalCodeExpression,naturalCodeQuestion} from './natural-code-intent.mjs';
import {readNaturalDecision,compileNaturalDecision,decisionCanVary,decisionQuestion} from './natural-decision-intent.mjs';
import {readNaturalHandoff,hasHandoffCue,handoffQuestion,attachNaturalHandoffs} from './natural-handoff-intent.mjs';
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/’/gu,"'").toLowerCase().trim();
const grammar={
 en:{
  intro:/^(?:add|create|build|include) (?:a |an )?(?:multi-variable|multivariable|multi-step|chained) (?:interactive )?calculator (?:called|named) (.+)$/u,
  input:/^(?:(?:the )?(?:visitors|customers|users) (?:can |must |should )?(?:enter|specify|type)|let (?:visitors|customers|users) enter) (.+?) as (?:a |an )?(whole number|integer|decimal(?: number)?) from (.+?) to (.+)$/u,
  formula:/^(?:calculate|compute|work out) (.+?) by (multiplying|dividing|adding|subtracting) (.+)$/u,
  join:{multiplying:' by ',dividing:' by ',adding:' to ',subtracting:' from '},
  ops:{multiplying:'*',dividing:'/',adding:'+',subtracting:'-'},
  page:/^(?:show|display|place|put) (?:it|the calculator|the calculations) on (?:the )?(.+?) page$/u,
  question:'For the multi-variable calculator, specify each named numeric input with its type and range, each named result and exact operands, and an existing destination page. All references must be unique and all divisions safe throughout the declared ranges.'
 },
 sq:{
  intro:/^(?:shto|krijo|nderto|perfshi) (?:nje )?(?:kalkulator|llogarites) (?:interaktiv )?me (?:disa variabla|shume variabla|disa hapa) (?:me emrin|te quajtur) (.+)$/u,
  input:/^(?:(?:vizitoret|klientet|perdoruesit) (?:mund te |duhet te |te )?(?:vendosin|shkruajne|fusin|percaktojne)) (.+?) si (?:nje )?(numer i plote|numer dhjetor|dhjetor) nga (.+?) deri ne (.+)$/u,
  formula:/^(?:llogarit|perllogarit) (.+?) duke (shumezuar|pjesetuar|shtuar|zbritur) (.+)$/u,
  join:{shumezuar:' me ',pjesetuar:' me ',shtuar:' me ',zbritur:' nga '},
  ops:{shumezuar:'*',pjesetuar:'/',shtuar:'+',zbritur:'-'},
  page:/^(?:shfaqe|vendose) ne faqen (.+)$/u,
  question:'Për kalkulatorin me disa variabla, përcakto emrin, llojin dhe kufijtë e secilës fushë, emrin dhe veprimin e çdo rezultati dhe faqen ekzistuese. Referencat duhet të jenë unike dhe pjesëtimet të vlefshme për të gjithë kufijtë.'
 },
 fr:{
  intro:/^(?:ajoutez|creez|construisez|incluez) (?:un )?calculateur (?:interactif )?a (?:plusieurs variables|plusieurs etapes) (?:nomme|appele) (.+)$/u,
  input:/^(?:les (?:visiteurs|clients|utilisateurs) (?:peuvent |doivent )?(?:saisissent|saisir|indiquent|indiquer|entrent|entrer)) (.+?) comme (?:un )?(nombre entier|entier|nombre decimal|decimal) de (.+?) a (.+)$/u,
  formula:/^(?:calculez|determinez) (.+?) en (multipliant|divisant|additionnant|ajoutant|soustrayant) (.+)$/u,
  join:{multipliant:' par ',divisant:' par ',additionnant:' et ',ajoutant:' a ',soustrayant:' de '},
  ops:{multipliant:'*',divisant:'/',additionnant:'+',ajoutant:'+',soustrayant:'-'},
  page:/^(?:affichez|placez) (?:le calculateur|les calculs) sur la page (.+)$/u,
  question:'Pour le calculateur à plusieurs variables, précisez chaque champ nommé avec son type et ses bornes, chaque résultat avec son opération exacte et sa page existante. Les références doivent être uniques et les divisions valides sur tous les domaines.'
 }
};
const decimal=/^(?:decimal(?: number)?|numer dhjetor|dhjetor|nombre decimal)$/u;
const identifier=/^[a-z][a-z0-9_]{0,23}$/u;
const name=/^[\p{L}][\p{L}\p{M}\p{N} _'-]{0,69}$/u;
// Recover original case/accents for display; normalized tokens are only for matching.
function original(p,pattern,n){
 const m=new RegExp(pattern.source,pattern.flags+'d').exec(p.s),[a,b]=m.indices[n],label=p.raw.slice(a,b);
 return fold(label)===m[n]?label:m[n];
}
const unsafeNames=/^(?:if|and|or|nese|si|dhe|et|ose|ou|__proto__|constructor|prototype)$/u;
const safeTrailing=/^(?:no online payments?|without online payments?|pa pagesa online|sans paiements? en ligne|pas de paiement en ligne|use (?:a |an )?(?:modern|elegant|clean|responsive|dark|light|minimal|professional) design|perdor (?:nje )?dizajn (?:modern|elegant|te thjeshte|profesional)|utilisez un design (?:moderne|elegant|professionnel|minimaliste))$/u;
const excluded=/\b(?:no|without|do not add|pa|mos shto|sans|pas de)\s+(?:(?:a|an|any|nje|un|une) )?(?:(?:multi-variable|multivariable|multi-step|chained) )?(?:calculators?|interactive tools?|kalkulator\w*|llogarites\w*|mjet(?:e)? interaktiv\w*|calculateurs?|outils? interactifs?)\b/u;
// Preserve literal/structured lines and quoted copy; decimal punctuation is not a sentence boundary.
function parts(prompt){
 const out=[];
 for(const raw of prompt.normalize('NFC').split(/\r?\n/u)){
  if(/^\s*(?:[-*]\s*)?[\p{L}][\p{L}\p{M}\s’'&/()-]{0,60}:\s*/u.test(raw)){out.push({raw,s:fold(raw),protected:true});continue}
  const masked=raw.replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu,m=>' '.repeat(m.length));
  let start=0;
  for(const m of masked.matchAll(/;\s*|[.!?](?=\s+|$)\s*/gu)){
   const piece=raw.slice(start,m.index+1).trim();if(piece)out.push({raw:piece,s:fold(piece.replace(/[.!?;]$/u,'')),quoted:/["“”«»]/u.test(piece)});start=m.index+m[0].length;
  }
  const piece=raw.slice(start).trim();if(piece)out.push({raw:piece,s:fold(piece),quoted:/["“”«»]/u.test(piece)});
 }
 return out;
}
function getName(label){
 label=label.trim();const key=programIdentifier(label);
 if(!name.test(label)||!identifier.test(key)||unsafeNames.test(key)||Number.isFinite(parseBusinessNumber(label)))throw Error('Invalid name');
 return {key,label};
}
// Conservative bounds proof, including intermediate results. A range crossing
// zero is rejected rather than hiding undefined arithmetic at valid inputs.
export function proveNaturalRanges(graph){
 // Validate graph before inspecting choice metadata or proving ranges.
 const order=programOrder(graph);
 if(graph.inputs.some(f=>!['integer','decimal','choice'].includes(f.domain?.kind)))throw Error('Explicit numeric bounds required');
 const choices=new Map(graph.inputs.filter(f=>f.domain.kind==='choice').map(f=>[f.key,f.domain.options.map(o=>o.value)]));
 const ranges=new Map(graph.inputs.map(f=>[f.key,f.domain.kind==='choice'?[Math.min(...choices.get(f.key)),Math.max(...choices.get(f.key))]:[f.domain.min,f.domain.max]])),integerKeys=new Set(graph.inputs.filter(f=>f.domain.kind==='integer'||choices.get(f.key)?.every(Number.isSafeInteger)).map(f=>f.key)),integers=new Set(integerKeys);
 const integral=tokens=>tokens.every(t=>typeof t==='number'?Number.isSafeInteger(t):t.startsWith('$')?integers.has(t.slice(1)):t!=='/');
 const interval=tokens=>{
  const s=[];
  for(const t of tokens){
   if(typeof t==='number'){s.push([t,t]);continue}
   if(t.startsWith('$')){s.push(ranges.get(t.slice(1)));continue}
   const [c,d]=s.pop(),[a,b]=s.pop();
   if(t==='/'&&c<=0&&d>=0)throw Error('Possible division by zero');
   const values=[a,b].flatMap(x=>[c,d].map(y=>t==='+'?x+y:t==='-'?x-y:t==='*'?x*y:x/y));
   if(values.some(v=>!Number.isFinite(v)||Math.abs(v)>1e12))throw Error('Outside numeric limits');
   s.push([Math.min(...values),Math.max(...values)]);
  }
  return s[0];
 };
 for(const o of order){
  if(Array.isArray(o.program)){ranges.set(o.key,interval(o.program));if(integral(o.program))integers.add(o.key);continue}
  // Both branches must be safe over the complete ranges. This conservative
  // analysis deliberately refuses uncertain correlations or guarded zero
  // divisions rather than promising arithmetic it cannot prove.
  if(!decisionCanVary(o.program,ranges,integerKeys,choices))throw Error('Constant condition');
  const yes=interval(o.program.yes),no=interval(o.program.no);
  ranges.set(o.key,[Math.min(yes[0],no[0]),Math.max(yes[1],no[1])]);
 if(integral(o.program.yes)&&integral(o.program.no))integers.add(o.key);
 }
 return {ranges,integers};
}
export function parseNaturalFormulaIntent(prompt,language){
 const g=grammar[language],none={basePrompt:prompt,plans:[]};if(!g)return none;
 const fail=()=>({questions:[g.question,naturalCodeQuestion(language),...(hasDecision?[decisionQuestion[language]]:[]),...(hasHandoff?[handoffQuestion(language)]:[])],plans:[]});
 const ps=parts(prompt),active=p=>!p.protected&&!p.quoted;
 const hasHandoff=ps.some(p=>active(p)&&hasHandoffCue(p.s,language));
 const hasDecision=ps.some(p=>active(p)&&/^(?:if|nese|si)\s/u.test(p.s));
 const anchors=ps.map((p,i)=>active(p)&&g.intro.test(p.s)?i:-1).filter(i=>i>=0);
 if(!anchors.length){const incomplete=ps.some(p=>active(p)&&/^(?:(?:add|create|build|include) (?:a |an )?(?:multi-variable|multivariable|multi-step|chained) (?:interactive )?calculator|(?:shto|krijo|nderto|perfshi) (?:nje )?(?:kalkulator|llogarites) (?:interaktiv )?me (?:disa variabla|shume variabla|disa hapa)|(?:ajoutez|creez|construisez|incluez) (?:un )?calculateur (?:interactif )?a (?:plusieurs variables|plusieurs etapes))\b/u.test(p.s));return incomplete||hasHandoff?fail():none}if(anchors.length>4||ps.some(p=>active(p)&&excluded.test(p.s)))return fail();
 try{
  const start=anchors[0],base=ps.slice(0,start).map(p=>p.raw),plans=[],links=[],proofs=new Map();
  if(ps.slice(0,start).some(p=>active(p)&&hasHandoffCue(p.s,language)))throw Error('Declare the tools before the handoff');
  let title=original(ps[start],g.intro,1),inputs=[],definitions=[],page=null,layout=null,extended=false,constants=new Map();
  const finish=()=>{
   if(!name.test(title)||!page||inputs.length<(extended?1:3)||definitions.length<2)throw Error('Incomplete formula');
   const nodes=[...inputs,...definitions],refs=new Map(nodes.map(n=>[fold(n.label),n.key]));
   if(refs.size!==nodes.length||new Set(nodes.map(n=>n.key)).size!==nodes.length)throw Error('Duplicate variable');
   if([...constants.keys()].some(k=>nodes.some(n=>n.key===k||fold(n.label)===k)))throw Error('Constant name collision');
   const usedConstants=new Set();
   const operand=term=>{const key=refs.get(term.trim());if(key)return '$'+key;const n=parseBusinessNumber(term.trim());if(!Number.isFinite(n))throw Error('Unknown operand');return n};
   const graph={title,inputs,outputs:definitions.map(({key,label,terms,op,decision,expression})=>({key,label,program:expression!==undefined?compileNaturalCodeExpression(expression,nodes,language,constants,usedConstants):decision?compileNaturalDecision(decision,language,{refs,operand,number:parseBusinessNumber}):[...terms.map(operand),op]})),...(layout?{layout}:{})};
   if(usedConstants.size!==constants.size)throw Error('Unused constant');
   const plan={graph,page};proofs.set(plan,proveNaturalRanges(graph));plans.push(plan);
  };
  for(const p of ps.slice(start+1)){
   if(active(p)&&g.intro.test(p.s)){finish();title=original(p,g.intro,1);inputs=[];definitions=[];page=null;layout=null;extended=false;constants=new Map();continue}
   if(active(p)&&hasHandoffCue(p.s,language)){
    if(!page)throw Error('Complete the tool first');
    const handoff=readNaturalHandoff(p.s,language);if(!handoff)throw Error('Unresolved handoff');links.push(handoff);continue;
   }
   if(p.protected||p.quoted){
    // After a complete tool, retain only separately declared source or literal
    // website content; never silently pass a new tax or pricing directive.
    if(!page||!p.protected||!/^(?:interactive tool|mjet interaktiv|outil interactif|fields|fushat|champs|results|rezultatet|resultats|constants|konstantet|konstantat|constantes|tool page|faqja e mjetit|page de l'outil|title|titulli?|titre|headline|hero|slogan|text|tekst|texte|subtitle|nentitull|sous-titre|visitor journey|rrugetimi i vizitorit|parcours visiteur)\s*:/u.test(p.s))throw Error('Incomplete prose');
    base.push(p.raw);continue
   }
   if(safeTrailing.test(p.s)){base.push(p.raw);continue}
   const code=readNaturalCodeClause(p,language,original,getName);
   if(code){
    if(page)throw Error('Complete the custom controls before selecting a page');
    extended=true;
    if(code.kind==='input')inputs.push(code.field);
    else if(code.kind==='result')definitions.push(code.definition);
    else if(code.kind==='constant'){if(constants.has(code.key)||constants.size>=8)throw Error('Repeated or excessive constants');constants.set(code.key,code.literal)}
    else if(code.kind==='layout'){if(layout)throw Error('Repeated layout');layout=code.layout}
    continue;
   }
   let m=g.input.exec(p.s);
   if(m&&!page){
    const min=parseBusinessNumber(m[3]),max=parseBusinessNumber(m[4]);
    inputs.push({...getName(original(p,g.input,1)),domain:{kind:decimal.test(m[2])?'decimal':'integer',min,max}});continue;
   }
   m=g.formula.exec(p.s);
   if(m&&!page){
    const terms=m[3].split(g.join[m[2]]);if(terms.length!==2)throw Error('Ambiguous operands');
    // subtract X from Y -> Y minus X.
    if(g.ops[m[2]]==='-')terms.reverse();
    definitions.push({...getName(original(p,g.formula,1)),terms,op:g.ops[m[2]]});continue;
   }
   const decision=readNaturalDecision(p.s,language);
   if(decision&&!page){definitions.push({...getName(original(p,decision.pattern,2)),decision});continue}
   m=g.page.exec(p.s);
   if(m&&!page){page=m[1];if(!name.test(page)&&!/^[-a-z0-9_/]+\.html$/u.test(page))throw Error('Invalid page');continue}
   throw Error('Unsupported or ambiguous instruction');
  }
  finish();if(!base.join(' ').trim())throw Error('Missing website');
  attachNaturalHandoffs(plans,links,fold,proofs);
  return {basePrompt:base.join('\n'),plans};
 }catch{return fail()}
}
