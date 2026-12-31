import {numericMacroArity,lowerNumericMacro} from './numeric-macros.mjs';
import {numericArity} from './numeric-functions.mjs';
// Independent, deterministic code synthesis from explicitly supplied calculation rules.
// This is a bounded compiler, not a learned language model or arbitrary JS execution.
import {posix} from 'node:path';
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {parseNaturalCreation,naturalCreationQuestion,splitCreationLines} from './natural-creation.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fieldName=/^[a-z][a-z0-9_]{0,23}$/;
const labelOk=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[<>\u0000-\u001f]/u.test(s);
const maxNumber=1e12;
const operator=new Set(['+','-','*','/']);
// Expressions are lowered to a postfix program of literals, known fields and four operators.
// No JavaScript, member access, assignments, functions or dynamic evaluation is allowed.
export function compileFormula(source,fields,{allowConstant=false,allowFunctions=false,allowMacros=false}={}){
 if(typeof source!=='string'||source.length>240||!Array.isArray(fields)||!fields.length||fields.length>12||fields.some(x=>!fieldName.test(x))||new Set(fields).size!==fields.length)throw TypeError('Invalid calculation formula');
 const tokens=source.match(/\d+(?:\.\d+)?|[a-z][a-z0-9_]*|[(),+*/-]|\s+/g);if(!tokens||tokens.join('')!==source)throw TypeError('Unsupported formula token');
 const input=tokens.filter(x=>!/\s/.test(x));if(input.length>80)throw TypeError('Calculation too complex');let i=0;
 function factor(depth){if(depth>16)throw TypeError('Formula depth');const token=input[i++];if(token==='('){const v=expression(depth+1);if(input[i++]!==')')throw TypeError('Unclosed expression');return v}if(allowFunctions&&(numericArity(token)||allowMacros&&numericMacroArity(token))&&input[i]==='('){i++;const macro=allowMacros&&numericMacroArity(token),arity=macro||numericArity(token),args=[expression(depth+1)];for(let j=1;j<arity;j++){if(input[i++]!==',')throw TypeError('Expected function separator');args.push(expression(depth+1))}if(input[i++]!==')')throw TypeError('Invalid function arity');return macro?lowerNumericMacro(token,args):[...args.flat(),token]}if(token==='-')return [0,...factor(depth+1),'-'];if(token&&/^\d/.test(token)){const n=Number(token);if(!Number.isFinite(n)||Math.abs(n)>maxNumber)throw TypeError('Invalid literal');return [n]}if(typeof token==='string'&&fields.includes(token))return ['$'+token];throw TypeError('Unknown field or incomplete formula')}
 function product(depth){let v=factor(depth);while(['*','/'].includes(input[i])){const op=input[i++];v=[...v,...factor(depth),op]}return v}
 function expression(depth){let v=product(depth);while(['+','-'].includes(input[i])){const op=input[i++];v=[...v,...product(depth),op]}return v}
 const result=expression(0);if(i!==input.length||!validFormula(result,{allowConstant,allowFunctions}))throw TypeError('Invalid calculation');return result;
}
export function validFormula(tokens,{allowConstant=false,allowFunctions=false}={}){
 if(!Array.isArray(tokens)||!tokens.length||tokens.length>160)return false;
 let depth=0,field=false;for(const token of tokens){if(typeof token==='number'&&Number.isFinite(token)&&Math.abs(token)<=maxNumber)depth++;else if(typeof token==='string'&&token.startsWith('$')&&fieldName.test(token.slice(1))){depth++;field=true}else if(allowFunctions&&numericArity(token)&&depth>=numericArity(token))depth-=numericArity(token)-1;else if(operator.has(token)&&depth>=2)depth--;else return false}return depth===1&&(field||allowConstant);
}
// A rule has one comparison (v1), or two comparisons joined by AND/OR (v2).
// Branches are evaluated lazily; unselected division by zero does not poison the result.
export const ruleComparators=Object.freeze(['>=','>','<=','<','==','!=']);
const ruleThreshold=1e9;
export function isConditionalProgram(p){return !!p&&typeof p==='object'&&!Array.isArray(p)}
export function validPredicate(p){
 return !!p&&typeof p==='object'&&Object.keys(p).length===3&&typeof p.field==='string'&&fieldName.test(p.field)&&ruleComparators.includes(p.compare)&&typeof p.threshold==='number'&&Number.isFinite(p.threshold)&&Math.abs(p.threshold)<=ruleThreshold;
}
export function predicates(p){return p.version===2?p.conditions:[{field:p.field,compare:p.compare,threshold:p.threshold}]}
// For two predicates on the same input, inspect every interval and exact
// boundary. A tautology or impossible rule is not a useful adjustment.
function meaningfulCombination(p){
 if(p.conditions[0].field!==p.conditions[1].field)return true;
 const [a,b]=p.conditions.map(c=>c.threshold).sort((a,b)=>a-b);
 const truth=(c,n)=>({'>=':n>=c.threshold,'>':n>c.threshold,'<=':n<=c.threshold,'<':n<c.threshold,'==':n===c.threshold,'!=':n!==c.threshold}[c.compare]);
 const results=[a-1,a,(a+b)/2,b,b+1].map(n=>p.mode==='all'?p.conditions.every(c=>truth(c,n)):p.conditions.some(c=>truth(c,n)));
 return results.includes(true)&&results.includes(false);
}
export function validCalculationProgram(p,{allowFunctions=false}={}){
 if(!isConditionalProgram(p))return validFormula(p,{allowFunctions});
 const showOk=!Object.hasOwn(p,'show')||p.show&&Object.keys(p.show).length===2&&['faq','table'].includes(p.show.kind)&&typeof p.show.id==='string'&&/^xs-component-[1-9][0-9]?$/.test(p.show.id);
 const shape=p.version===1&&Object.keys(p).length===(p.show===undefined?6:7)&&validPredicate({field:p.field,compare:p.compare,threshold:p.threshold})||
 p.version===2&&Object.keys(p).length===(p.show===undefined?5:6)&&['all','any'].includes(p.mode)&&Array.isArray(p.conditions)&&p.conditions.length===2&&p.conditions.every(validPredicate)&&!['field','compare','threshold'].every(k=>p.conditions[0][k]===p.conditions[1][k])&&meaningfulCombination(p);
 return !!(shape&&showOk&&validFormula(p.yes,{allowConstant:true})&&validFormula(p.no,{allowConstant:true}));
}
export function programFields(p,{allowFunctions=false}={}){
 if(!validCalculationProgram(p,{allowFunctions}))return [];
 const tokens=isConditionalProgram(p)?[...predicates(p).map(c=>'$'+c.field),...p.yes,...p.no]:p;
 return [...new Set(tokens.filter(t=>typeof t==='string'&&t.startsWith('$')).map(t=>t.slice(1)))];
}
export function programUsesFields(p,fields){
 if(!validCalculationProgram(p))return false;
 const used=programFields(p);return used.length===fields.length&&fields.every(k=>used.includes(k));
}
export function compileCalculationProgram(source,fields){
 if(typeof source!=='string'||source.length>600)throw TypeError('Invalid calculation');
 const rule=/^if\s*\(\s*([a-z][a-z0-9_]{0,23})\s*(>=|<=|==|!=|>|<)\s*(-?\d+(?:\.\d{1,6})?)\s*,\s*([^,]+),\s*([^,]+)\s*\)$/u.exec(source.trim());
 const multi=/^if\s*\(\s*([a-z][a-z0-9_]{0,23})\s*(>=|<=|==|!=|>|<)\s*(-?\d+(?:\.\d{1,6})?)\s+(and|or)\s+([a-z][a-z0-9_]{0,23})\s*(>=|<=|==|!=|>|<)\s*(-?\d+(?:\.\d{1,6})?)\s*,\s*([^,]+),\s*([^,]+)\s*\)$/iu.exec(source.trim());
 const p=multi?{version:2,mode:multi[4].toLowerCase()==='and'?'all':'any',conditions:[{field:multi[1],compare:multi[2],threshold:Number(multi[3])},{field:multi[5],compare:multi[6],threshold:Number(multi[7])}],yes:compileFormula(multi[8].trim(),fields,{allowConstant:true}),no:compileFormula(multi[9].trim(),fields,{allowConstant:true})}:rule?{version:1,field:rule[1],compare:rule[2],threshold:Number(rule[3]),yes:compileFormula(rule[4].trim(),fields,{allowConstant:true}),no:compileFormula(rule[5].trim(),fields,{allowConstant:true})}:compileFormula(source,fields);
 if(!programUsesFields(p,fields))throw TypeError('Invalid calculation fields');
 return p;
}
const headers={title:/^\s*(?:calculator|kalkulatori?|calculateur)\s*:\s*(.*)$/iu,fields:/^\s*(?:fields|fushat|champs)\s*:\s*(.*)$/iu,formula:/^\s*(?:formula|formule)\s*:\s*(.*)$/iu,result:/^\s*(?:result|rezultati?|résultat|resultat)\s*:\s*(.*)$/iu,page:/^\s*(?:calculator page|faqja e kalkulatorit|page du calculateur)\s*:\s*(.*)$/iu};
const local={en:{question:'Specify Calculator, Fields (field=label; field=label), Formula using those field names, and Result on separate lines. Optional Calculator page: index.html.',invalidPage:'Which existing page should contain the calculator? Specify its HTML path.',empty:'Enter valid numbers in every required field.',undefined:'The calculation is undefined for these values.',note:'Calculated locally. No information is submitted.'},sq:{question:'Përcakto Kalkulatori, Fushat (fushe=etiketë; fushe=etiketë), Formula me emrat e fushave dhe Rezultati në rreshta të veçantë. Opsionale: Faqja e kalkulatorit: index.html.',invalidPage:'Në cilën faqe ekzistuese duhet kalkulatori? Përcakto skedarin HTML.',empty:'Vendos numra të vlefshëm në çdo fushë.',undefined:'Llogaritja nuk përcaktohet me këto vlera.',note:'Llogaritet lokalisht. Nuk dërgohet asnjë e dhënë.'},fr:{question:'Précisez Calculateur, Champs (champ=libellé; champ=libellé), Formule avec les noms des champs et Résultat, sur des lignes séparées. Facultatif : Page du calculateur: index.html.',invalidPage:'Sur quelle page existante faut-il placer le calculateur ? Indiquez son fichier HTML.',empty:'Saisissez des nombres valides dans chaque champ.',undefined:'Le calcul est indéfini pour ces valeurs.',note:'Calcul local. Aucune donnée n’est envoyée.'}};
export function parseCalculations(prompt,language='en'){
 const words=local[language];if(!words||typeof prompt!=='string')throw TypeError('Invalid synthesis request');const lines=splitCreationLines(prompt);const plans=[],naturalLines=new Set();
 for(let i=0;i<lines.length;i++){
  const start=headers.title.exec(lines[i]);if(!start){const natural=parseNaturalCreation(lines[i],language);if(natural?.kind==='calculator'){if(natural.invalid||plans.length>=6)return {status:'clarification_required',questions:[naturalCreationQuestion[language]]};plans.push(natural.plan);naturalLines.add(i)}continue;}
  try{if(plans.length>=6||!labelOk(start[1].trim()))throw Error();const fields=headers.fields.exec(lines[++i]??''),formula=headers.formula.exec(lines[++i]??''),result=headers.result.exec(lines[++i]??'');if(!fields||!formula||!result||!labelOk(result[1].trim()))throw Error();
  const inputs=fields[1].split(';').map(s=>{const m=/^\s*([a-z][a-z0-9_]{0,23})\s*=\s*(.*?)\s*$/.exec(s);if(!m||!labelOk(m[2]))throw Error();return {key:m[1],label:m[2]}});const keys=inputs.map(x=>x.key);const expression=compileCalculationProgram(formula[1].trim(),keys);const target=headers.page.exec(lines[i+1]??'');if(target)i++;const path=target?target[1].trim():'index.html';if(!/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\.html$/i.test(path))throw Error();plans.push({title:start[1].trim(),inputs,formula:expression,result:result[1].trim(),path});
  }catch{return {status:'clarification_required',questions:[words.question]}}
 }
 const excluded=/\b(?:no|without|do not (?:add|include)|don't (?:add|include)|mos (?:shto|krijo|përfshi)|pa|sans|pas de|ne pas ajouter)\s+(?:(?:a|an|the|një|un|une)\s+)?(?:calculator|kalkulator\w*|calculateur)\b/iu.test(prompt);
 if(plans.length&&excluded)return {status:'clarification_required',questions:[words.question]};
 if(!plans.length&&!excluded&&/\b(?:add|create|include|build|with|including|shto|krijo|përfshi|me|ajoutez|créez|incluez|avec)\s+(?:(?:a|an|the|një|un|une)\s+)?(?:calculator|kalkulator\w*|calculateur)\b/iu.test(prompt))return {status:'clarification_required',questions:[words.question]};
 return {status:'ready',plans,...(naturalLines.size?{basePrompt:lines.filter((_,i)=>!naturalLines.has(i)).join('\n').trim()}: {})};
}
// Static, DOM-only runtime. It reads only local numeric inputs; no eval, network,
// storage, arbitrary JS, event handlers from prompts or backend side effects.
export const calculationScript=`(()=>{const L=1e12;for(const box of document.querySelectorAll('[data-xs-calculator]')){const out=box.querySelector('[data-xs-calculation]');if(!out)continue;const fields=[...box.querySelectorAll('input[data-xs-number]')];let tokens;try{tokens=JSON.parse(out.getAttribute('data-xs-calculation'))}catch{continue}function update(){const values=new Map();for(const f of fields){const n=f.valueAsNumber;if(f.value.trim()===''||!Number.isFinite(n)||Math.abs(n)>L){out.textContent=out.getAttribute('data-xs-empty');return}values.set('$'+f.getAttribute('data-xs-number'),n)}let stack=[];try{if(!Array.isArray(tokens)||tokens.length>160)throw Error();for(const t of tokens){if(typeof t==='number'&&Number.isFinite(t)&&Math.abs(t)<=L){stack.push(t);continue}if(values.has(t)){stack.push(values.get(t));continue}if(stack.length<2||!['+','-','*','/'].includes(t))throw Error();const b=stack.pop(),a=stack.pop(),r=t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b;if(!Number.isFinite(r)||Math.abs(r)>L)throw Error();stack.push(r)}if(stack.length!==1)throw Error();out.textContent=String(Number(stack[0].toPrecision(12)))}catch{out.textContent=out.getAttribute('data-xs-undefined')}}for(const f of fields)f.addEventListener('input',update);update()}})();`;
export const calculationRuleScript=`(()=>{const L=1e12;function calculate(tokens,values){if(!Array.isArray(tokens)||!tokens.length||tokens.length>160)throw Error();const stack=[];for(const t of tokens){if(typeof t==='number'&&Number.isFinite(t)&&Math.abs(t)<=L){stack.push(t);continue}if(values.has(t)){stack.push(values.get(t));continue}if(stack.length<2||!['+','-','*','/'].includes(t))throw Error();const b=stack.pop(),a=stack.pop(),r=t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b;if(!Number.isFinite(r)||Math.abs(r)>L)throw Error();stack.push(r)}if(stack.length!==1)throw Error();return stack[0]}function select(p,values){if(Array.isArray(p))return {tokens:p,matched:true};if(!p||Object.keys(p).length!==(p.show===undefined?6:7)||p.version!==1||typeof p.field!=='string'||!values.has('$'+p.field)||!Number.isFinite(p.threshold)||Math.abs(p.threshold)>1e9)throw Error();const a=values.get('$'+p.field),b=p.threshold;let yes;switch(p.compare){case '>=':yes=a>=b;break;case '>':yes=a>b;break;case '<=':yes=a<=b;break;case '<':yes=a<b;break;case '==':yes=a===b;break;case '!=':yes=a!==b;break;default:throw Error()}return {tokens:yes?p.yes:p.no,matched:yes}}for(const box of document.querySelectorAll('[data-xs-calculator]')){const out=box.querySelector('[data-xs-calculation]');if(!out)continue;const fields=[...box.querySelectorAll('input[data-xs-number]')];let program;try{program=JSON.parse(out.getAttribute('data-xs-calculation'))}catch{continue}function targetVisible(show){if(!program||Array.isArray(program)||!program.show)return;const t=program.show;if(!['faq','table'].includes(t.kind)||!/^xs-component-[1-9][0-9]?$/.test(t.id))throw Error();const heading=document.getElementById(t.id),section=heading?.closest('[data-xs-component]');if(!section||section.getAttribute('data-xs-component')!==t.kind||section.getAttribute('aria-labelledby')!==t.id)throw Error();section.hidden=!show;if(show)section.style.removeProperty('display');else section.style.setProperty('display','none','important')}function update(){const values=new Map();for(const f of fields){const n=f.valueAsNumber;if(f.value.trim()===''||!Number.isFinite(n)||Math.abs(n)>L){try{targetVisible(true)}catch{}out.textContent=out.getAttribute('data-xs-empty');return}values.set('$'+f.getAttribute('data-xs-number'),n)}try{const selected=select(program,values);targetVisible(selected.matched);const result=calculate(selected.tokens,values);out.textContent=String(Number(result.toPrecision(12)))}catch{out.textContent=out.getAttribute('data-xs-undefined')}}for(const f of fields)f.addEventListener('input',update);update()}})();`;
export const calculationMultiRuleScript=calculationRuleScript.replace('if(!p||Object.keys(p).length', ()=>"if(p?.version===2){if(Object.keys(p).length!==(p.show===undefined?5:6)||!['all','any'].includes(p.mode)||!Array.isArray(p.conditions)||p.conditions.length!==2)throw Error();const results=p.conditions.map(c=>{if(!c||Object.keys(c).length!==3||typeof c.field!=='string'||!values.has('$'+c.field)||!Number.isFinite(c.threshold)||Math.abs(c.threshold)>1e9)throw Error();const a=values.get('$'+c.field),b=c.threshold;switch(c.compare){case '>=':return a>=b;case '>':return a>b;case '<=':return a<=b;case '<':return a<b;case '==':return a===b;case '!=':return a!==b;default:throw Error()}});const yes=p.mode==='all'?results.every(Boolean):results.some(Boolean);return {tokens:yes?p.yes:p.no,matched:yes}}if(!p||Object.keys(p).length");
export function trustedCalculationRuntime(script,program){return script===calculationMultiRuleScript||script===calculationRuleScript&&program?.version!==2||script===calculationScript&&!isConditionalProgram(program)}
export function calculationRuntimeFor(programs,previous){return previous===calculationMultiRuleScript||programs.some(p=>p?.version===2)?calculationMultiRuleScript:previous===calculationRuleScript||programs.some(isConditionalProgram)?calculationRuleScript:calculationScript}
export function calculationRuntimeUpgrade(before,after){return before===calculationScript&&[calculationRuleScript,calculationMultiRuleScript].includes(after)||before===calculationRuleScript&&after===calculationMultiRuleScript}
export const calculationCss='\n.xs-synth-calculator{max-width:100%;overflow-wrap:anywhere;min-width:0}.xs-synth-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem}.xs-synth-fields label{min-width:0;display:grid;gap:.45rem}.xs-synth-fields input{width:100%;max-width:100%;min-height:44px;padding:.7rem;font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--accent);border-radius:.5rem}.xs-synth-result{padding:1rem;border-inline-start:4px solid var(--accent);margin-top:1rem}.xs-synth-result output{display:block;font-size:clamp(1.25rem,3vw,2rem);font-weight:bold;overflow-wrap:anywhere}@media(max-width:640px){.xs-synth-fields{grid-template-columns:1fr}}';
export function synthesizeCalculationSource(project,plans,language='en'){
 if(!plans.length||project.status!=='draft')return project;
 const words=local[language],files={...project.files};
 const invalid=()=>({status:'clarification_required',questions:[words.invalidPage]});
 let paths;try{paths=plans.map(p=>resolveAssistantPage(files,p.path))}catch{return invalid()}
 if(typeof files['design.css']!=='string'||Object.hasOwn(files,'xs-calculation.js')&&![calculationScript,calculationRuleScript,calculationMultiRuleScript].includes(files['xs-calculation.js']))return invalid();
 for(const [index,raw] of plans.entries()){
  const p={...raw,path:paths[index]},html=files[p.path],siteWords=local[/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1]]??words;
  if(!labelOk(p.title)||!labelOk(p.result)||!Array.isArray(p.inputs)||p.inputs.some(f=>!fieldName.test(f.key)||!labelOk(f.label))||new Set(p.inputs.map(f=>f.key)).size!==p.inputs.length||!programUsesFields(p.formula,p.inputs.map(f=>f.key))||html.split('</main>').length!==2||html.split('</body>').length!==2||[...html.matchAll(/data-xs-calculator="1"/g)].length>=6)return invalid();
  let n=index+1;while(Object.entries(files).some(([path,source])=>path.endsWith('.html')&&source.includes('id="xs-calculation-'+n+'"')))n++;
  const prefix='xs-calculation-'+n,fields=p.inputs.map(f=>'<label>'+esc(f.label)+'<input type="number" data-xs-number="'+f.key+'" step="any" min="-1000000000000" max="1000000000000"></label>').join('');
  const markup='<section class="xs-synth-calculator" data-xs-calculator="1" aria-labelledby="'+prefix+'"><h2 id="'+prefix+'">'+esc(p.title)+'</h2><div class="xs-synth-fields">'+fields+'</div><div class="xs-synth-result"><strong>'+esc(p.result)+'</strong><output aria-live="polite" data-xs-calculation="'+esc(JSON.stringify(p.formula))+'" data-xs-empty="'+esc(siteWords.empty)+'" data-xs-undefined="'+esc(siteWords.undefined)+'">'+esc(siteWords.empty)+'</output></div><p>'+esc(siteWords.note)+'</p></section>';
  files[p.path]=files[p.path].replace('</main>',()=>markup+'</main>');const src=posix.relative(posix.dirname(p.path),'xs-calculation.js');if(!files[p.path].includes('src="'+src+'"'))files[p.path]=files[p.path].replace('</body>','<script src="'+src+'" defer></script></body>');
 }
 files['xs-calculation.js']=calculationRuntimeFor(plans.map(p=>p.formula),files['xs-calculation.js']);if(!files['design.css'].includes(calculationCss))files['design.css']+=calculationCss;
 const base=validateProject(files),audit=auditGeneratedWebsite(files),validation={valid:base.valid&&audit.valid,errors:[...base.errors,...audit.errors],technical:audit};
 if(!validation.valid)return {...project,status:'validation_failed',validation};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {...project,files,manifest,validation};
}
