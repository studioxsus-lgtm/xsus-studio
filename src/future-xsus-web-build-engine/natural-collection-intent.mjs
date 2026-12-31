// V14.5–V14.6: natural-language, server-authoritative collection declarations.
// Lower only explicitly named fields/ranges, decisions and obligations to the
// existing collection compiler. No schema guesses, SQL or new storage.
import {readNaturalReport,compileNaturalReports,reportCue,reportHelp} from './natural-report-intent.mjs';
import {readNaturalCodeClause,compileNaturalCodeExpression} from './natural-code-intent.mjs';
import {numericMacroArity} from './numeric-macros.mjs';
import {numericArity} from './numeric-functions.mjs';
import {parseBusinessNumber} from './business-number.mjs';
import {readNaturalDecision,compileNaturalDecision} from './natural-decision-intent.mjs';
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').replace(/’/gu,"'").toLowerCase().trim();
const name=/^[\p{L}][\p{L}\p{M}\p{N} _'’-]{0,69}$/u;
const key=s=>fold(s).replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const keyOk=/^[a-z][a-z0-9_]{0,23}$/u;
const reserved=new Set(['if','and','or','constructor','prototype']);
const fieldName=s=>name.test(s)&&keyOk.test(key(s))&&!reserved.has(key(s))&&!Number.isFinite(parseBusinessNumber(s));
const grammar={
 en:{
  intro:/^(?:create|add|build) (?:a )?(private|public request) data collection (?:called|named) (.+)$/u,
  cue:/^(?:create|add|build) (?:a )?(?:(?:private|public request) )?data collection\b/u,
  numeric:/^record (.+?) as (?:a |an )?(required|optional) (integer|whole number|decimal(?: number)?) from (.+?) to (.+)$/u,
  basic:/^record (.+?) as (?:a |an )?(required|optional) (text|email|date)$/u,
  choice:/^record (.+?) as (?:a )?(required|optional) choice between (.+)$/u,
  reference:/^record (.+?) as (?:a |an )?(required|optional) reference to (.+?) by (.+)$/u,
  lookup:/^derive (.+?) from (.+?) through (.+)$/u,
  allocation:/^reserve (.+?) from (.+?) using (.+)$/u,
  workflow:/^after approval of (.+?), create this record$/u,
  copy:/^copy (.+?) from (.+)$/u,
  group:/^make (.+?) unique together$/u,
  cap:/^(?:limit|allow) (?:the collection to |up to )?(.+?) records$/u,
  unique:/^make (.+?) unique$/u,
  calc:/^(?:calculate|compute) (.+?) by (multiplying|dividing|adding|subtracting) (.+)$/u,
  join:{multiplying:' by ',dividing:' by ',adding:' to ',subtracting:' from '},
  ops:{multiplying:'*',dividing:'/',adding:'+',subtracting:'-'},
  guard:/^accept only if (.+)$/u,
  require:/^require (.+)$/u,
  page:/^(?:show|place|manage) (?:the collection|it) on (?:the )?(.+?) page$/u,
  question:'Specify the named private or public request collection, required/optional named fields and their ranges or quoted choices, record limit, explicit calculations, references, lookup sources or approval mappings when needed, and destination page. No fields, prices or rules will be guessed.'
 },
 sq:{
  intro:/^(?:krijo|shto|nderto) (?:nje )?koleksion (?:te dhenash )?(privat|per kerkesa publike) (?:me emrin|te quajtur) (.+)$/u,
  cue:/^(?:krijo|shto|nderto) (?:nje )?koleksion(?: te dhenash)?\b/u,
  numeric:/^regjistro (.+?) si (?:nje )?(numer i plote|numer dhjetor|dhjetor) (te detyrueshem|opsional) nga (.+?) deri ne (.+)$/u,
  basic:/^regjistro (.+?) si (tekst|email|date) (te detyrueshem|opsional)$/u,
  choice:/^regjistro (.+?) si zgjedhje (te detyrueshme|opsionale) midis (.+)$/u,
  reference:/^regjistro (.+?) si lidhje (te detyrueshme|opsionale) me (.+?) sipas (.+)$/u,
  lookup:/^merr (.+?) nga (.+?) permes (.+)$/u,
  allocation:/^rezervo (.+?) nga (.+?) sipas (.+)$/u,
  workflow:/^pas miratimit te (.+?), krijo kete regjister$/u,
  copy:/^kopjo (.+?) nga (.+)$/u,
  group:/^beji (.+?) unike se bashku$/u,
  cap:/^(?:kufizo koleksionin ne|lejo deri ne) (.+?) regjistra$/u,
  unique:/^beje (.+?) unik$/u,
  calc:/^(?:llogarit|perllogarit) (.+?) duke (shumezuar|pjesetuar|shtuar|zbritur) (.+)$/u,
  join:{shumezuar:' me ',pjesetuar:' me ',shtuar:' me ',zbritur:' nga '},
  ops:{shumezuar:'*',pjesetuar:'/',shtuar:'+',zbritur:'-'},
  guard:/^prano vetem nese (.+)$/u,
  require:/^kerko (.+)$/u,
  page:/^(?:shfaqe|vendose|shfaq koleksionin|menaxho koleksionin) ne faqen (.+)$/u,
  question:'Emërto koleksionin privat ose për kërkesa publike, fushat e detyrueshme/opsionale me kufij ose zgjedhje të cituara, numrin maksimal të regjistrave, llogaritjet, lidhjet, burimet e vlerave ose hartëzimet pas miratimit kur kërkohen dhe faqen. Nuk shpiken fusha, çmime ose kushte.'
 },
 fr:{
  intro:/^(?:creez|ajoutez|construisez) (?:une )?collection de donnees (privee|de demandes publiques) (?:nommee|appelee) (.+)$/u,
  cue:/^(?:creez|ajoutez|construisez) (?:une )?collection de donnees\b/u,
  numeric:/^enregistrez (.+?) comme (?:un )?(nombre entier|entier|nombre decimal|decimal) (obligatoire|facultatif) de (.+?) a (.+)$/u,
  basic:/^enregistrez (.+?) comme (texte|email|date) (obligatoire|facultatif)$/u,
  choice:/^enregistrez (.+?) comme (?:un )?choix (obligatoire|facultatif) entre (.+)$/u,
  reference:/^enregistrez (.+?) comme (?:une )?reference (obligatoire|facultative) vers (.+?) par (.+)$/u,
  lookup:/^derivez (.+?) de (.+?) via (.+)$/u,
  allocation:/^reservez (.+?) depuis (.+?) selon (.+)$/u,
  workflow:/^apres approbation de (.+?), creez ce dossier$/u,
  copy:/^copiez (.+?) depuis (.+)$/u,
  group:/^rendez (.+?) uniques ensemble$/u,
  cap:/^(?:limitez la collection a|autorisez jusqu'a) (.+?) (?:dossiers|enregistrements)$/u,
  unique:/^rendez (.+?) unique$/u,
  calc:/^(?:calculez|determinez) (.+?) en (multipliant|divisant|additionnant|ajoutant|soustrayant) (.+)$/u,
  join:{multipliant:' par ',divisant:' par ',additionnant:' et ',ajoutant:' a ',soustrayant:' de '},
  ops:{multipliant:'*',divisant:'/',additionnant:'+',ajoutant:'+',soustrayant:'-'},
  guard:/^acceptez seulement si (.+)$/u,
  require:/^exigez (.+)$/u,
  page:/^(?:affichez|placez|gerez) (?:la collection|les dossiers) sur la page (.+)$/u,
  question:'Nommez la collection privée ou de demandes publiques, précisez chaque champ obligatoire/facultatif, ses bornes ou choix cités, la limite de dossiers, les calculs, références, sources de valeurs ou correspondances après approbation si nécessaires et la page. Aucun champ, prix ou règle ne sera inventé.'
 }
};
function parts(prompt){
 const out=[];
 for(const raw of prompt.normalize('NFC').split(/\r?\n/u)){
  // Previously structured declarations and literal copy stay intact.
  if(/^\s*(?:[-*]\s*)?[\p{L}][\p{L}\p{M}\s’'&/()-]{0,60}:\s*/u.test(raw)){out.push({raw,s:fold(raw),protected:true});continue}
  const masked=raw.replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu,m=>' '.repeat(m.length));
  let start=0;
  for(const m of masked.matchAll(/;\s*|[.!?](?=\s+|$)\s*/gu)){
   const piece=raw.slice(start,m.index+1).trim();if(piece)out.push({raw:piece,s:fold(piece.replace(/[.!?;]$/u,''))});start=m.index+m[0].length;
  }
  const piece=raw.slice(start).trim();if(piece)out.push({raw:piece,s:fold(piece)});
 }
 return out;
}
function original(p,pattern,n){
 const m=new RegExp(pattern.source,pattern.flags+'d').exec(p.s),[a,b]=m.indices[n],r=p.raw.slice(a,b);
 if(fold(r)!==m[n])throw Error('Ambiguous original label');return r;
}
const isRequired=s=>/^(?:required|te detyrueshem|te detyrueshme|obligatoire)$/u.test(s);
const int=s=>/^(?:integer|whole number|numer i plote|nombre entier|entier)$/u.test(s);
const excluded=/\b(?:no|without|pa|sans|pas de)\s+(?:forms|public submissions|formulare|formulareve|kerkesa publike|formulaires|demandes publiques)\b/u;
const safeTrailing=/^(?:no online payments?|without online payments?|pa pagesa online|sans paiements? en ligne|pas de paiement en ligne|use (?:a |an )?(?:modern|elegant|clean|responsive|dark|light|minimal|professional) design|perdor (?:nje )?dizajn (?:modern|elegant|te thjeshte|profesional)|utilisez un design (?:moderne|elegant|professionnel|minimaliste))$/u;
function choices(raw){
 const quoted=/"([^"\n]+)"|“([^”\n]+)”|«([^»\n]+)»/gu,values=[...raw.matchAll(quoted)].map(m=>m[1]??m[2]??m[3]);
 if(values.length<2||values.length>12||values.some(v=>!name.test(v)||v.length>80)||new Set(values.map(fold)).size!==values.length)throw Error('Explicit unique choice values required');
 if(!/^\s*(?:(?:,|and|or|dhe|ose|et|ou)\s*)*$/u.test(fold(raw.replace(quoted,''))))throw Error('Unrecognized choice syntax');
 // Require a separator between each pair; no unquoted values.
 const matches=[...raw.matchAll(quoted)];for(let i=1;i<matches.length;i++){const gap=fold(raw.slice(matches[i-1].index+matches[i-1][0].length,matches[i].index));if(!/^(?:,\s*)?(?:and|or|dhe|ose|et|ou)?$/u.test(gap)||!gap)throw Error('Missing choice separator')}
 return values;
}
function numericText(n){if(!Number.isFinite(n)||Math.abs(n)>1e9)throw Error('Invalid explicit number');return String(n)}
// Emit only canonical arithmetic from the finite program graph. The existing
// collection compiler independently validates all references, guards and DAG.
function expression(tokens){
 const s=[];for(const t of tokens){if(typeof t==='number')s.push(numericText(t));else if(t.startsWith('$'))s.push(t.slice(1));else if(numericArity(t)===1){const a=s.pop();if(a===undefined)throw Error('Invalid unary expression');s.push(t+'('+a+')')}else{const b=s.pop(),a=s.pop();if(a===undefined||b===undefined)throw Error('Invalid binary expression');s.push(numericArity(t)===2?t+'('+a+', '+b+')':'('+a+' '+t+' '+b+')')}}
 if(s.length!==1)throw Error('Invalid expression');return s[0];
}
function conditionalText(p){const conditions=p.version===2?p.conditions:[p],c=conditions.map(x=>x.field+' '+x.compare+' '+numericText(x.threshold)).join(p.mode==='any'?' or ':' and ');return 'if('+c+', '+expression(p.yes)+', '+expression(p.no)+')'}
function normalizeGuard(raw){
 // Preserve original quoted choices; only unquoted grammar is normalized.
 const segments=raw.split(/("[^"\n]*")/u);
 return segments.map((part,i)=>{
  if(i%2)return part;
  let normalized=fold(part).replace(/\s+/gu,' ');
  normalized=normalized.replace(/(?:\s+(?:is not equal to|does not equal|is not|nuk eshte e barabarte me|nuk eshte|ndryshe nga|n'est pas|est different de|est differente de))$/u,' !=').replace(/(?:\s+(?:is equal to|equals|is|eshte e barabarte me|eshte|baraz me|est egal a|est egale a|est))$/u,' ==');
  return (/^\s/u.test(part)?' ':'')+normalized+(/\s$/u.test(part)?' ':'');
 }).join('').trim();
}
export function parseNaturalCollectionIntent(prompt,language){
 const g=grammar[language],none={basePrompt:prompt,declarations:[],hasNatural:false};if(!g)return none;
 const fail=()=>({questions:[g.question,reportHelp(language)]});
 const ps=parts(prompt),active=p=>!p.protected&&!/^["“«]/u.test(p.s);
 const anchors=ps.map((p,i)=>active(p)&&g.intro.test(p.s)?i:-1).filter(i=>i>=0);
 if(!anchors.length)return ps.some(p=>active(p)&&(g.cue.test(p.s)||reportCue(p.s,language)))?fail():none;
 try{
  const base=[],declarations=[],titles=new Set();let current=null,completed=0,separateTool=false;
  function finish(){
   const {title,access,fields,derived,guards,limit,unique,page,groups,allocations,workflow,condition,copies,reports,constants}=current;
   if(!page||!fields.length||limit===null||completed>=4||!name.test(title)||titles.has(fold(title)))throw Error('Incomplete or ambiguous collection');
   titles.add(fold(title));
   const all=[...fields,...derived],refs=new Map(all.filter(f=>f.numeric&&f.required).map(n=>[fold(n.label),key(n.label)]));
   if(all.length>8||new Set(all.map(n=>key(n.label))).size!==all.length||all.some(n=>!fieldName(n.label)))throw Error('Duplicate or invalid field');
   const operand=t=>{const k=refs.get(t.trim());if(k)return '$'+k;const n=parseBusinessNumber(t.trim());if(!Number.isFinite(n))throw Error('Unknown reference');return n};
   if([...constants.keys()].some(k=>all.some(f=>key(f.label)===k||fold(f.label)===k)))throw Error('Constant name collision');
   const usedConstants=new Set(),nodes=all.filter(f=>f.numeric&&f.required).map(f=>({key:key(f.label),label:f.label}));
   const formula=raw=>{
    const macro=[...raw.matchAll(/([a-z][a-z0-9_]*)\s*\(/giu)].some(m=>numericMacroArity(m[1].toLowerCase()));
    return macro?compileNaturalCodeExpression(raw,nodes,language,constants,usedConstants,{allowMacros:true,preserveSource:true}):expression(compileNaturalCodeExpression(raw,nodes,language,constants,usedConstants));
   };
   const rules=derived.map(d=>{const v=d.expression!==undefined?formula(d.expression):d.decision?conditionalText(compileNaturalDecision(d.decision,language,{refs,operand,number:parseBusinessNumber})):expression([...d.terms.map(operand),d.op]);return 'Calculate '+d.label+' as '+v});
   if(usedConstants.size!==constants.size)throw Error('Unused constant');
   const compiledReports=compileNaturalReports(reports,all,access,key);
   rules.push(...guards);
   if((copies.length||condition)&&!workflow)throw Error('Missing approval trigger');
   const fieldsText=fields.map(f=>f.label+(f.required?'':'?')+' = '+f.type).join('; ');
   // Structural headers are intentionally language-neutral; labels retain
   // original language. Existing parser supports these exact canonical headers.
   declarations.push('Data collection: '+title+'\nFields: '+fieldsText+'\nAccess: '+access+'\nRules: maximum '+limit+unique.map(x=>'; unique '+x).join('')+groups.map(x=>'; unique together '+x.join(', ')).join('')+allocations.map(x=>'; Reserve '+x[0]+' from '+x[1]+' using '+x[2]).join('')+(rules.length?'\nBusiness rules: '+rules.join('; '):'')+(workflow?'\nWorkflow: After approval of '+workflow+(condition?'; When '+condition:'')+copies.map(x=>'; Copy '+x[0]+' from '+x[1]).join(''):'')+(compiledReports.length?'\nReports: '+JSON.stringify(compiledReports):'')+'\nCollection page: '+page);
   completed++;current=null;separateTool=false;
  }
  for(const p of ps){
   const start=active(p)&&g.intro.exec(p.s);
   if(start){if(current)throw Error('Missing page');current={title:original(p,g.intro,2),access:['private','privat','privee'].includes(start[1])?'private':'public requests',fields:[],derived:[],guards:[],limit:null,unique:[],page:null,groups:[],allocations:[],workflow:null,condition:null,copies:[],reports:[],constants:new Map()};continue}
   if(!current){
    if(active(p)&&(g.cue.test(p.s)||reportCue(p.s,language)))throw Error('Incomplete collection intro or misplaced report');
    if(completed&&!separateTool){
     if(p.protected&&/^(?:interactive tool|mjet interaktiv|outil interactif|data collection|koleksion te dhenash|collection de donnees)\s*:/u.test(p.s)||active(p)&&/^(?:(?:add|create|build|include) (?:a |an )?(?:multi-variable|multivariable|multi-step|chained) (?:interactive )?calculator|(?:shto|krijo|nderto|perfshi) (?:nje )?(?:kalkulator|llogarites) (?:interaktiv )?me (?:disa variabla|shume variabla|disa hapa)|(?:ajoutez|creez|construisez|incluez) (?:un )?calculateur (?:interactif )?a (?:plusieurs variables|plusieurs etapes))\b/u.test(p.s))separateTool=true;
     else if(!safeTrailing.test(p.s)&&!(p.protected&&/^(?:title|titulli?|titre|headline|hero|slogan|text|tekst|texte|subtitle|nentitull|sous-titre|visitor journey|rrugetimi i vizitorit|parcours visiteur)\s*:/u.test(p.s)))throw Error('Unsupported clause after collection page');
    }
    base.push(p.raw);continue
   }
   if(p.protected||!active(p))throw Error('Unexpected declaration in collection');
   if(safeTrailing.test(p.s)){base.push(p.raw);continue}
   const labels=(pattern,indices)=>indices.map(i=>{const v=original(p,pattern,i);if(!fieldName(v))throw Error('Invalid relation field');return v});
   const report=readNaturalReport(p,language,original);if(report){current.reports.push(report);continue}
   const code=readNaturalCodeClause(p,language,original,label=>{if(!fieldName(label))throw Error('Invalid name');return {key:key(label),label}});
   if(code){
    if(code.kind==='result'){current.derived.push({...code.definition,numeric:true,required:true});continue}
    if(code.kind==='constant'){if(current.constants.has(code.key)||current.constants.size>=8)throw Error('Duplicate constant');current.constants.set(code.key,code.literal);continue}
    throw Error('Unsupported collection code clause');
   }
   let m=g.reference.exec(p.s);
   if(m){const [label,display]=labels(g.reference,[1,4]),target=original(p,g.reference,3);if(!name.test(target))throw Error('Invalid target');current.fields.push({label,required:isRequired(m[2]),type:'Reference('+target+'|'+display+')'});continue}
   m=g.lookup.exec(p.s);
   if(m){const [label,source,via]=labels(g.lookup,[1,2,3]);current.fields.push({label,required:true,numeric:true,type:'Lookup('+via+'|'+source+')'});continue}
   m=g.allocation.exec(p.s);
   if(m){current.allocations.push(labels(g.allocation,[1,2,3]));continue}
   m=g.workflow.exec(p.s);
   if(m){if(current.workflow)throw Error('Duplicate trigger');current.workflow=labels(g.workflow,[1])[0];continue}
   const routeCondition={en:/^run only when (.+)$/u,sq:/^ekzekuto vetem kur (.+)$/u,fr:/^executez seulement lorsque (.+)$/u}[language];
   if(routeCondition.test(p.s)){if(!current.workflow||current.condition)throw Error('Invalid route condition');current.condition=original(p,routeCondition,1);if(/[;\n]/u.test(current.condition))throw Error('Invalid route condition');continue}
   m=g.copy.exec(p.s);
   if(m){if(!current.workflow)throw Error('Missing trigger');current.copies.push(labels(g.copy,[1,2]));continue}
   m=g.group.exec(p.s);
   if(m){const members=original(p,g.group,1).split(',').map(x=>x.trim());if(members.length<2||members.length>4||!members.every(fieldName))throw Error('Invalid composite uniqueness');current.groups.push(members);continue}
   m=g.numeric.exec(p.s);
   if(m){const label=original(p,g.numeric,1),type=language==='en'?m[3]:m[2],required=isRequired(language==='en'?m[2]:m[3]);current.fields.push({label,required,numeric:true,type:(int(type)?'integer':'decimal')+' '+numericText(parseBusinessNumber(m[4]))+' to '+numericText(parseBusinessNumber(m[5]))});continue}
   m=g.basic.exec(p.s);
   if(m){const label=original(p,g.basic,1),type=language==='en'?m[3]:m[2],required=isRequired(language==='en'?m[2]:m[3]);current.fields.push({label,required,type:/^(?:text|texte|tekst)$/u.test(type)?'text':type});continue}
   m=g.choice.exec(p.s);
   if(m){current.fields.push({label:original(p,g.choice,1),required:isRequired(m[2]),type:'choice('+choices(original(p,g.choice,3)).join('|')+')'});continue}
   m=g.cap.exec(p.s);
   if(m){if(current.limit!==null)throw Error('Duplicate record limit');const n=parseBusinessNumber(m[1]);if(!Number.isSafeInteger(n)||n<1||n>250)throw Error('Invalid record limit');current.limit=n;continue}
   m=g.unique.exec(p.s);
   if(m){const label=original(p,g.unique,1);if(!fieldName(label))throw Error('Invalid unique field');current.unique.push(label);continue}
   m=g.calc.exec(p.s);
   if(m){const terms=m[3].split(g.join[m[2]]);if(terms.length!==2)throw Error('Ambiguous arithmetic');if(g.ops[m[2]]==='-')terms.reverse();current.derived.push({label:original(p,g.calc,1),numeric:true,required:true,terms,op:g.ops[m[2]]});continue}
   const decision=readNaturalDecision(p.s,language);
   if(decision){current.derived.push({label:original(p,decision.pattern,2),numeric:true,required:true,decision});continue}
   m=g.guard.exec(p.s);if(m){current.guards.push('Accept only if '+original(p,g.guard,1));continue}
   m=g.require.exec(p.s);if(m){const raw=original(p,g.require,1);current.guards.push('Require '+normalizeGuard(raw));continue}
   m=g.page.exec(p.s);if(m){current.page=original(p,g.page,1);if(!name.test(current.page)&&!/^[-a-z0-9_/]+\.html$/u.test(current.page))throw Error('Invalid page');finish();continue}
   throw Error('Unsupported or ambiguous collection instruction');
  }
  if(current||!base.join(' ').trim()||!declarations.length)throw Error('Incomplete website or collection');
  // Explicit exclusion cannot be overridden by a generated public form.
  if(declarations.some(d=>d.includes('\nAccess: public requests\n'))&&base.some(p=>excluded.test(fold(p))))throw Error('Public forms excluded');
  return {basePrompt:base.join('\n'),declarations,hasNatural:true};
 }catch{return fail()}
}
