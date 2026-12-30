// V14.7: natural conditional and arithmetic revisions of a bounded saved
// calculator. The existing proposal pipeline independently replays the
// candidate and requires review. Collection schemas and stored rows are not
// migrated or rewritten by a calculator edit.
import {readNaturalDecision,compileNaturalDecision} from './natural-decision-intent.mjs';
import {parseBusinessNumber} from './business-number.mjs';
import {proveNaturalRanges} from './natural-formula-intent.mjs';

const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').replace(/’/gu,"'").toLowerCase().trim();
const forms={
 en:{cue:/^(?:(?:if|calculate|compute|work out)\s|(?:change|set) (?:the )?threshold of (?!tier\b))/u,threshold:/^(?:change|set) (?:the )?threshold of (.+?) in (.+?) to (.+)$/u,arithmetic:/^(?:calculate|compute|work out) (.+?) by (multiplying|dividing|adding|subtracting) (.+)$/u,joins:{multiplying:' by ',dividing:' by ',adding:' to ',subtracting:' from '},ops:{multiplying:'*',dividing:'/',adding:'+',subtracting:'-'}},
 sq:{cue:/^(?:(?:nese|llogarit|perllogarit)\s|(?:ndrysho|vendos) pragun e (?!nivelit\b))/u,threshold:/^(?:ndrysho|vendos) pragun e (.+?) te (.+?) ne (.+)$/u,arithmetic:/^(?:llogarit|perllogarit) (.+?) duke (shumezuar|pjesetuar|shtuar|zbritur) (.+)$/u,joins:{shumezuar:' me ',pjesetuar:' me ',shtuar:' me ',zbritur:' nga '},ops:{shumezuar:'*',pjesetuar:'/',shtuar:'+',zbritur:'-'}},
 fr:{cue:/^(?:(?:si|calculez|determinez)\s|(?:modifiez|changez|fixez) le seuil de (?!la tranche\b))/u,threshold:/^(?:modifiez|changez|fixez) le seuil de (.+?) dans (.+?) a (.+)$/u,arithmetic:/^(?:calculez|determinez) (.+?) en (multipliant|divisant|additionnant|ajoutant|soustrayant) (.+)$/u,joins:{multipliant:' par ',divisant:' par ',additionnant:' et ',ajoutant:' a ',soustrayant:' de '},ops:{multipliant:'*',divisant:'/',additionnant:'+',ajoutant:'+',soustrayant:'-'}}
};
export const naturalBusinessEditKinds=Object.freeze(['program-natural-decision','program-natural-formula','program-natural-threshold']);
export const naturalBusinessHelp={
 en:'Specify the saved bounded tool and result: In tool "Repair estimate", if Quantity is at least 15, set Discount to 20 percent of Base, otherwise set it to zero. You can also say Calculate Total by adding Base to Fee. Use exact existing fields and both branches. Existing records and other tools stay unchanged.',
 sq:'Përcakto mjetin me kufij dhe rezultatin ekzistues: Në mjetin "Oferta e mobiljeve", nëse Sasia është të paktën 15, vendos Zbritja në 20 për qind të Baza, përndryshe vendose në zero. Ose: Llogarit Totali duke shtuar Baza me Transporti. Përdor emrat ekzistues dhe të dyja degët. Regjistrat dhe mjetet e tjera ruhen.',
 fr:'Précisez l’outil borné et le résultat existant : Dans l’outil "Devis couture", si Heures est plus de cinq, fixez Travail à Base plus vingt, sinon fixez-le à Base. Ou : Calculez Total en additionnant Matériaux et Travail. Utilisez les champs existants et les deux branches. Les dossiers et autres outils sont conservés.'
};
export function hasNaturalBusinessCue(text,language){
 const f=forms[language];return !!f&&f.cue.test(fold(text));
}
export function parseNaturalBusinessEdit(text,language){
 const f=forms[language],s=fold(text).replace(/[.!]$/u,'');
 if(!f||!f.cue.test(s))return null;
 const threshold=f.threshold.exec(s);
 if(threshold){const value=parseBusinessNumber(threshold[3]);if(!Number.isFinite(value)||Math.abs(value)>1e9)throw Error('Explicit threshold required');return {kind:'program-natural-threshold',field:threshold[1],name:threshold[2],value}}
 const decision=readNaturalDecision(s,language);
 if(decision)return {kind:'program-natural-decision',name:decision.label,decision};
 const m=f.arithmetic.exec(s);
 if(!m)throw Error('Explicit natural business rule required');
 const terms=m[3].split(f.joins[m[2]]),op=f.ops[m[2]];
 if(terms.length!==2)throw Error('Ambiguous operands');
 if(op==='-')terms.reverse();
 return {kind:'program-natural-formula',name:m[1],terms,op};
}
export function applyNaturalBusinessEdits(graph,operations,language){
 const refs=new Map();
 for(const node of [...graph.inputs,...graph.outputs])for(const alias of [fold(node.label),node.key]){
  if(refs.has(alias)&&refs.get(alias)!==node.key)throw Error('Ambiguous reference');
  refs.set(alias,node.key);
 }
 const operand=term=>{const key=refs.get(term.trim());if(key)return '$'+key;const n=parseBusinessNumber(term.trim());if(!Number.isFinite(n))throw Error('Unknown operand');return n};
 const next=structuredClone(graph),seen=new Set();
 for(const edit of operations){
  const key=refs.get(fold(edit.name)),target=next.outputs.find(o=>o.key===key);
  if(!target||seen.has(key))throw Error('Specify one existing result per instruction');
  seen.add(key);
  let updated;
  if(edit.kind==='program-natural-threshold'){
   updated=structuredClone(target.program);
   const field=refs.get(fold(edit.field)),predicates=updated.version===2?updated.conditions:updated.version===1?[updated]:[];
   const matches=predicates.filter(c=>c.field===field);
   if(!field||matches.length!==1)throw Error('Specify a unique existing conditional comparison');
   matches[0].threshold=edit.value;
  }else updated=edit.kind==='program-natural-decision'?compileNaturalDecision(edit.decision,language,{refs,operand,number:parseBusinessNumber}):[...edit.terms.map(operand),edit.op];
  if(JSON.stringify(target.program)===JSON.stringify(updated))throw Error('Unchanged rule');
  target.program=updated;
 }
 // Recheck the entire graph, including dependent formulas and both decision
 // branches, not just the edited output or a sampled input.
 proveNaturalRanges(next);
 return next;
}

// A revised sending calculation must still fit its existing receiving fields
// for every allowed input, including rounded displayed results. No receiver
// bound, mapping or peer source is silently changed to make the edit pass.
export function verifyNaturalBusinessHandoff(graph,peer){
 if(graph.link?.direction!=='send')return;
 if(!peer||peer.link?.direction!=='receive')throw Error('Missing receiving tool');
 const proof=proveNaturalRanges(graph);
 for(const map of graph.link.mapping){
  const domain=peer.inputs.find(f=>f.key===map.to)?.domain,bounds=proof.ranges.get(map.from);
  if(!bounds||!['integer','decimal'].includes(domain?.kind))throw Error('Unproven receiving range');
  const [min,max]=bounds,low=Math.min(min,Number(min.toPrecision(12))),high=Math.max(max,Number(max.toPrecision(12)));
  if(low<domain.min||high>domain.max||domain.kind==='integer'&&!proof.integers.has(map.from))throw Error('Receiver cannot accept every value');
 }
}
