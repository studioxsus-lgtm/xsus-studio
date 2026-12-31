// V15.3 lowers explicitly described, original UI controls and grouped arithmetic
// to the existing audited typed program compiler. Never execute prompt text.
import {canonicalProgramExpression,compileProgramExpression} from './program-source.mjs';
import {validProgramDomain} from './program-input-domain.mjs';
import {parseBusinessNumber} from './business-number.mjs';
const grammar={
 en:{
  expression:/^(?:calculate|compute|work out) (.+?) using (?:the )?formula (.+)$/u,
  choice:/^(?:the )?(?:visitors|customers|users) (?:can |must |should )?(?:choose|select) (.+?) from (.+)$/u,
  constant:/^use (?:the )?constant ([a-z][a-z0-9_]{0,23})\s*=\s*(.+)$/u,
  layout:/^use (?:a )?(stacked|two-column|compact) layout for the calculator$/u,
  layouts:{stacked:'stack','two-column':'columns',compact:'compact'},
  question:'For custom code, state each choice and its numeric value (Basic=10 | Premium=20), optional named constants (Use constant Factor = 1.1), each formula with named fields, + - * / and parentheses, min(a, b), max(a, b), abs(a), round(a), ceil(a), floor(a), clamp(a, low, high), roundto(a, digits), stepceil(a, step), stepfloor(a, step), remainder(a, step), spread(a, b, c), band(a, low, high), progressive(a, limit1, rate1, limit2, rate2, rate3), rescale(a, low, high, start, end) (use explicit numeric parameters for bounds, digits and steps), and the calculator layout (stacked, two-column or compact).'
 },
 sq:{
  expression:/^(?:llogarit|perllogarit) (.+?) me formulen (.+)$/u,
  choice:/^(?:vizitoret|klientet|perdoruesit) (?:mund te |duhet te |te )?zgjedhin (.+?) nga (.+)$/u,
  constant:/^perdor konstanten ([a-z][a-z0-9_]{0,23})\s*=\s*(.+)$/u,
  layout:/^perdor (?:nje )?kompozim (me nje kolone|me dy kolona|kompakt) per kalkulatorin$/u,
  layouts:{'me nje kolone':'stack','me dy kolona':'columns',kompakt:'compact'},
  question:'Për kod të personalizuar, jep zgjedhjet me vlerat numerike (Bazë=10 | Premium=20), konstantet opsionale (Përdor konstanten Norma = 0,9), formulat me emrat e fushave, + - * / dhe kllapa, min(a, b), max(a, b), abs(a), round(a), ceil(a), floor(a), clamp(a, low, high), roundto(a, digits), stepceil(a, step), stepfloor(a, step), remainder(a, step), spread(a, b, c), band(a, low, high), progressive(a, limit1, rate1, limit2, rate2, rate3), rescale(a, low, high, start, end) (jep numra të përcaktuar për kufijtë, shifrat dhe hapat), si dhe kompozimin e kalkulatorit (me një kolonë, me dy kolona ose kompakt).'
 },
 fr:{
  expression:/^(?:calculez|determinez) (.+?) avec (?:la )?formule (.+)$/u,
  choice:/^les (?:visiteurs|clients|utilisateurs) (?:choisissent|peuvent choisir|doivent choisir) (.+?) parmi (.+)$/u,
  constant:/^utilisez (?:la )?constante ([a-z][a-z0-9_]{0,23})\s*=\s*(.+)$/u,
  layout:/^utilisez une mise en page (a une colonne|a deux colonnes|compacte) pour le calculateur$/u,
  layouts:{'a une colonne':'stack','a deux colonnes':'columns',compacte:'compact'},
  question:'Pour le code personnalisé, indiquez chaque choix et sa valeur numérique (Base=10 | Premium=20), les constantes facultatives (Utilisez la constante Coefficient = 1,05), les formules avec les noms des champs, + - * / et parenthèses, min(a, b), max(a, b), abs(a), round(a), ceil(a), floor(a), clamp(a, low, high), roundto(a, digits), stepceil(a, step), stepfloor(a, step), remainder(a, step), spread(a, b, c), band(a, low, high), progressive(a, limit1, rate1, limit2, rate2, rate3), rescale(a, low, high, start, end) (paramètres numériques explicites pour les limites, décimales et pas), et la mise en page du calculateur.'
 }
};
export const naturalCodeQuestion=l=>grammar[l]?.question;
export function readNaturalCodeClause(p,language,original,getName){
 const g=grammar[language];let m=g.expression.exec(p.s);
 if(m)return {kind:'result',definition:{...getName(original(p,g.expression,1)),expression:original(p,g.expression,2)}};
 m=g.choice.exec(p.s);
 if(m){
  const field=getName(original(p,g.choice,1)),raw=original(p,g.choice,2);
  const domain={kind:'choice',options:raw.split('|').map(s=>{
   const halves=s.split('=');if(halves.length!==2)throw Error('Explicit choice values required');
   const label=halves[0].trim(),value=parseBusinessNumber(halves[1].trim());
   if(!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _'-]{0,69}$/u.test(label)||!Number.isFinite(value))throw Error('Invalid choice');
   return {label,value};
  })};
  if(!validProgramDomain(domain))throw Error('Invalid choice domain');
  return {kind:'input',field:{...field,domain}};
 }
 m=g.constant.exec(p.s);
 if(m){
  const n=getName(original(p,g.constant,1)),v=parseBusinessNumber(m[2]),literal=String(v);
  if(!Number.isFinite(v)||Math.abs(v)>1e9||!/^(-?)(?:0|[1-9]\d{0,9})(?:\.\d{1,6})?$/u.test(literal))throw Error('Invalid compile-time constant');
  return {kind:'constant',key:n.key,literal};
 }
 m=g.layout.exec(p.s);
 if(m)return {kind:'layout',layout:g.layouts[m[1]]};
 return null;
}
export function compileNaturalCodeExpression(raw,nodes,language,constants,usedConstants,{allowMacros=false,preserveSource=false}={}){
 // Arithmetic-only formulas: the existing DSL accepts only finite numeric
 // literals, named fields and four binary operators. Reject conditional
 // syntax here; the separate, existing explicit IF grammar handles decisions.
 const arithmetic=raw.replace(/−/gu,'-');
 const source=language==='en'?arithmetic:arithmetic.replace(/(?<=\d),(?=\d)/gu,'.');
 // Fixed-arity whitelisted numeric calls are accepted by the typed compiler.
 // All other syntax, calls and arbitrary code fail closed.
 if(/[=<>!?;:{}\[\]\\"\x60]/u.test(source))throw Error('Unsupported expression syntax');
 const result=compileProgramExpression(source,nodes,constants,usedConstants,{allowMacros});
 if(!Array.isArray(result))throw Error('Use an explicit conditional clause');
 // Preserve compact, validated canonical text for a second compiler pass.
 // Expanding macros to infix would needlessly exceed source token limits.
 return preserveSource?canonicalProgramExpression(source,nodes,constants,usedConstants):result;
}
