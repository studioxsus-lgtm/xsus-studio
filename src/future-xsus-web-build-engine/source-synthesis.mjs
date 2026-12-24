// Independent, deterministic code synthesis from explicitly supplied calculation rules.
// This is a bounded compiler, not a learned language model or arbitrary JS execution.
import {posix} from 'node:path';
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fieldName=/^[a-z][a-z0-9_]{0,23}$/;
const labelOk=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[<>\u0000-\u001f]/u.test(s);
const maxNumber=1e12;
const operator=new Set(['+','-','*','/']);
// Expressions are lowered to a postfix program of literals, known fields and four operators.
// No JavaScript, member access, assignments, functions or dynamic evaluation is allowed.
export function compileFormula(source,fields){
 if(typeof source!=='string'||source.length>240||!Array.isArray(fields)||!fields.length||fields.length>12||fields.some(x=>!fieldName.test(x))||new Set(fields).size!==fields.length)throw TypeError('Invalid calculation formula');
 const tokens=source.match(/\d+(?:\.\d+)?|[a-z][a-z0-9_]*|[()+*/-]|\s+/g);if(!tokens||tokens.join('')!==source)throw TypeError('Unsupported formula token');
 const input=tokens.filter(x=>!/\s/.test(x));if(input.length>80)throw TypeError('Calculation too complex');let i=0;
 function factor(depth){if(depth>16)throw TypeError('Formula depth');const token=input[i++];if(token==='('){const v=expression(depth+1);if(input[i++]!==')')throw TypeError('Unclosed expression');return v}if(token==='-')return [0,...factor(depth+1),'-'];if(token&&/^\d/.test(token)){const n=Number(token);if(!Number.isFinite(n)||Math.abs(n)>maxNumber)throw TypeError('Invalid literal');return [n]}if(typeof token==='string'&&fields.includes(token))return ['$'+token];throw TypeError('Unknown field or incomplete formula')}
 function product(depth){let v=factor(depth);while(['*','/'].includes(input[i])){const op=input[i++];v=[...v,...factor(depth),op]}return v}
 function expression(depth){let v=product(depth);while(['+','-'].includes(input[i])){const op=input[i++];v=[...v,...product(depth),op]}return v}
 const result=expression(0);if(i!==input.length||!validFormula(result))throw TypeError('Invalid calculation');return result;
}
export function validFormula(tokens){
 if(!Array.isArray(tokens)||!tokens.length||tokens.length>160)return false;
 let depth=0,field=false;for(const token of tokens){if(typeof token==='number'&&Number.isFinite(token)&&Math.abs(token)<=maxNumber)depth++;else if(typeof token==='string'&&token.startsWith('$')&&fieldName.test(token.slice(1))){depth++;field=true}else if(operator.has(token)&&depth>=2)depth--;else return false}return depth===1&&field;
}
const headers={title:/^\s*(?:calculator|kalkulatori?|calculateur)\s*:\s*(.*)$/iu,fields:/^\s*(?:fields|fushat|champs)\s*:\s*(.*)$/iu,formula:/^\s*(?:formula|formule)\s*:\s*(.*)$/iu,result:/^\s*(?:result|rezultati?|résultat|resultat)\s*:\s*(.*)$/iu,page:/^\s*(?:calculator page|faqja e kalkulatorit|page du calculateur)\s*:\s*(.*)$/iu};
const local={en:{question:'Specify Calculator, Fields (field=label; field=label), Formula using those field names, and Result on separate lines. Optional Calculator page: index.html.',invalidPage:'Which existing page should contain the calculator? Specify its HTML path.',empty:'Enter valid numbers in every required field.',undefined:'The calculation is undefined for these values.',note:'Calculated locally. No information is submitted.'},sq:{question:'Përcakto Kalkulatori, Fushat (fushe=etiketë; fushe=etiketë), Formula me emrat e fushave dhe Rezultati në rreshta të veçantë. Opsionale: Faqja e kalkulatorit: index.html.',invalidPage:'Në cilën faqe ekzistuese duhet kalkulatori? Përcakto skedarin HTML.',empty:'Vendos numra të vlefshëm në çdo fushë.',undefined:'Llogaritja nuk përcaktohet me këto vlera.',note:'Llogaritet lokalisht. Nuk dërgohet asnjë e dhënë.'},fr:{question:'Précisez Calculateur, Champs (champ=libellé; champ=libellé), Formule avec les noms des champs et Résultat, sur des lignes séparées. Facultatif : Page du calculateur: index.html.',invalidPage:'Sur quelle page existante faut-il placer le calculateur ? Indiquez son fichier HTML.',empty:'Saisissez des nombres valides dans chaque champ.',undefined:'Le calcul est indéfini pour ces valeurs.',note:'Calcul local. Aucune donnée n’est envoyée.'}};
export function parseCalculations(prompt,language='en'){
 const words=local[language];if(!words||typeof prompt!=='string')throw TypeError('Invalid synthesis request');const lines=prompt.split(/\r?\n/);const plans=[];
 for(let i=0;i<lines.length;i++){
  const start=headers.title.exec(lines[i]);if(!start)continue;
  try{if(plans.length>=6||!labelOk(start[1].trim()))throw Error();const fields=headers.fields.exec(lines[++i]??''),formula=headers.formula.exec(lines[++i]??''),result=headers.result.exec(lines[++i]??'');if(!fields||!formula||!result||!labelOk(result[1].trim()))throw Error();
  const inputs=fields[1].split(';').map(s=>{const m=/^\s*([a-z][a-z0-9_]{0,23})\s*=\s*(.*?)\s*$/.exec(s);if(!m||!labelOk(m[2]))throw Error();return {key:m[1],label:m[2]}});const keys=inputs.map(x=>x.key);const expression=compileFormula(formula[1].trim(),keys);if(keys.some(k=>!expression.includes('$'+k)))throw Error();const target=headers.page.exec(lines[i+1]??'');if(target)i++;const path=target?target[1].trim():'index.html';if(!/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\.html$/i.test(path))throw Error();plans.push({title:start[1].trim(),inputs,formula:expression,result:result[1].trim(),path});
  }catch{return {status:'clarification_required',questions:[words.question]}}
 }
 const excluded=/\b(?:no|without|do not (?:add|include)|don't (?:add|include)|mos (?:shto|krijo|përfshi)|pa|sans|pas de|ne pas ajouter)\s+(?:(?:a|an|the|një|un|une)\s+)?(?:calculator|kalkulator\w*|calculateur)\b/iu.test(prompt);
 if(plans.length&&excluded)return {status:'clarification_required',questions:[words.question]};
 if(!plans.length&&!excluded&&/\b(?:add|create|include|build|with|including|shto|krijo|përfshi|me|ajoutez|créez|incluez|avec)\s+(?:(?:a|an|the|një|un|une)\s+)?(?:calculator|kalkulator\w*|calculateur)\b/iu.test(prompt))return {status:'clarification_required',questions:[words.question]};
 return {status:'ready',plans};
}
// Static, DOM-only runtime. It reads only local numeric inputs; no eval, network,
// storage, arbitrary JS, event handlers from prompts or backend side effects.
export const calculationScript=`(()=>{const L=1e12;for(const box of document.querySelectorAll('[data-xs-calculator]')){const out=box.querySelector('[data-xs-calculation]');if(!out)continue;const fields=[...box.querySelectorAll('input[data-xs-number]')];let tokens;try{tokens=JSON.parse(out.getAttribute('data-xs-calculation'))}catch{continue}function update(){const values=new Map();for(const f of fields){const n=f.valueAsNumber;if(f.value.trim()===''||!Number.isFinite(n)||Math.abs(n)>L){out.textContent=out.getAttribute('data-xs-empty');return}values.set('$'+f.getAttribute('data-xs-number'),n)}let stack=[];try{if(!Array.isArray(tokens)||tokens.length>160)throw Error();for(const t of tokens){if(typeof t==='number'&&Number.isFinite(t)&&Math.abs(t)<=L){stack.push(t);continue}if(values.has(t)){stack.push(values.get(t));continue}if(stack.length<2||!['+','-','*','/'].includes(t))throw Error();const b=stack.pop(),a=stack.pop(),r=t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b;if(!Number.isFinite(r)||Math.abs(r)>L)throw Error();stack.push(r)}if(stack.length!==1)throw Error();out.textContent=String(Number(stack[0].toPrecision(12)))}catch{out.textContent=out.getAttribute('data-xs-undefined')}}for(const f of fields)f.addEventListener('input',update);update()}})();`;
export const calculationCss='\n.xs-synth-calculator{max-width:100%;overflow-wrap:anywhere;min-width:0}.xs-synth-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem}.xs-synth-fields label{min-width:0;display:grid;gap:.45rem}.xs-synth-fields input{width:100%;max-width:100%;min-height:44px;padding:.7rem;font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--accent);border-radius:.5rem}.xs-synth-result{padding:1rem;border-inline-start:4px solid var(--accent);margin-top:1rem}.xs-synth-result output{display:block;font-size:clamp(1.25rem,3vw,2rem);font-weight:bold;overflow-wrap:anywhere}@media(max-width:640px){.xs-synth-fields{grid-template-columns:1fr}}';
export function synthesizeCalculationSource(project,plans,language='en'){
 if(!plans.length||project.status!=='draft')return project;
 const words=local[language],files={...project.files};
 if(plans.some(p=>!Object.hasOwn(files,p.path)))return {status:'clarification_required',questions:[words.invalidPage]};
 for(const [index,p] of plans.entries()){
  const prefix='xs-calculation-'+(index+1),fields=p.inputs.map(f=>'<label>'+esc(f.label)+'<input type="number" data-xs-number="'+f.key+'" step="any" min="-1000000000000" max="1000000000000"></label>').join('');
  const markup='<section class="xs-synth-calculator" data-xs-calculator="1" aria-labelledby="'+prefix+'"><h2 id="'+prefix+'">'+esc(p.title)+'</h2><div class="xs-synth-fields">'+fields+'</div><div class="xs-synth-result"><strong>'+esc(p.result)+'</strong><output aria-live="polite" data-xs-calculation="'+esc(JSON.stringify(p.formula))+'" data-xs-empty="'+esc(words.empty)+'" data-xs-undefined="'+esc(words.undefined)+'">'+esc(words.empty)+'</output></div><p>'+esc(words.note)+'</p></section>';
  files[p.path]=files[p.path].replace('</main>',()=>markup+'</main>');const src=posix.relative(posix.dirname(p.path),'xs-calculation.js');if(!files[p.path].includes('src="'+src+'"'))files[p.path]=files[p.path].replace('</body>','<script src="'+src+'" defer></script></body>');
 }
 files['xs-calculation.js']=calculationScript;files['design.css']+=calculationCss;
 const base=validateProject(files),audit=auditGeneratedWebsite(files),validation={valid:base.valid&&audit.valid,errors:[...base.errors,...audit.errors],technical:audit};
 if(!validation.valid)return {...project,status:'validation_failed',validation};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {...project,files,manifest,validation};
}
