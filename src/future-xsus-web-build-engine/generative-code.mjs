// V13.3 high-level, data-grounded source synthesis. A tier specification
// lowers into ordinary typed numeric program nodes. Existing source renderer,
// exporter, CSP interpreter, engineering plan and repair remain authoritative.
import {parseProgramInput} from './program-input-domain.mjs';
import {compileFormula,compileCalculationProgram,validCalculationProgram} from './source-synthesis.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const text=(v,max)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max&&!/[<>\u0000-\u001f]/u.test(v);
const header=/^\s*(?:Tiered estimate|P[eë]rllogaritje me nivele|Estimation par tranches)\s*:\s*(.*?)\s*$/iu;
const fields={
 quantity:/^\s*(?:Quantity|Sasia|Quantit[eé])\s*:\s*(.*?)\s*$/iu,
 rates:/^\s*(?:Rates|Tarifat|Tarifs)\s*:\s*(.*?)\s*$/iu,
 mode:/^\s*(?:Pricing mode|M[eë]nyra e tarifimit|Mode tarifaire)\s*:\s*(.*?)\s*$/iu,
 currency:/^\s*(?:Currency|Monedha|Devise)\s*:\s*(.*?)\s*$/iu,
 page:/^\s*(?:Tool page|Faqja e mjetit|Page de l[’']outil)\s*:\s*(.*?)\s*$/iu
};
const messages={
 en:{question:'Specify Tiered estimate, Quantity with a bounded numeric domain, Rates (e.g. 10=3; 30=2; rest=1), Pricing mode (progressive or flat), Currency (EUR, USD or GBP), and optional Tool page. Provide 2–3 progressive or 2–5 flat tiers, with strictly increasing thresholds below the quantity maximum.',band:'Tier',excess:'Quantity above',total:'Estimated total',above:'above',upTo:'up to',unit:'unit',all:'all units'},
 sq:{question:'Përcakto Përllogaritje me nivele, Sasia me kufij numerikë, Tarifat (p.sh. 10=3; 30=2; mbetja=1), Mënyra e tarifimit (progresive ose unike), Monedha (EUR, USD ose GBP) dhe Faqja e mjetit. Jep 2–3 nivele progresive ose 2–5 unike, me pragje në rritje nën maksimumin e sasisë.',band:'Niveli',excess:'Sasia mbi',total:'Totali i përllogaritur',above:'mbi',upTo:'deri në',unit:'njësi',all:'të gjitha njësitë'},
 fr:{question:'Indiquez Estimation par tranches, Quantité avec limites numériques, Tarifs (ex. 10=3; 30=2; reste=1), Mode tarifaire (progressif ou unique), Devise (EUR, USD ou GBP), et Page de l’outil facultative. Fournissez 2–3 tranches progressives ou 2–5 uniques, avec seuils croissants sous le maximum.',band:'Tranche',excess:'Quantité au-delà de',total:'Total estimé',above:'au-delà de',upTo:'jusqu’à',unit:'unité',all:'toutes unités'}
};
const modeOf=s=>/^(?:progressive?|progressif|progresiv[ei]?)$/u.test(fold(s))?'progressive':/^(?:flat|unique|unike|unik)$/u.test(fold(s))?'flat':null;
const number=/^(?:0|[1-9]\d{0,6})(?:\.\d{1,6})?$/u;
const rest=/^(?:rest|remainder|mbetja|reste)$/iu;
const reserved=/^(?:if|and|or|nese|si|dhe|et|ose|ou|band[1-5]|excess[1-5]|total)$/u;
const directive=/^\s*(?:Tiered estimate|P[eë]rllogaritje me nivele|Estimation par tranches)\s*:/iu;
function readRates(raw,domain,mode){
 const parts=raw.split(';').map(s=>s.trim());
 if(parts.length<2||parts.length>(mode==='progressive'?3:5))throw Error('Invalid band count');
 let previous=0;
 return parts.map((part,i)=>{
  const pieces=part.split('=').map(s=>s.trim());
  if(pieces.length!==2||!number.test(pieces[1]))throw Error('Invalid rate');
  const rate=Number(pieces[1]);if(rate>1000000||rate*domain.max>1e12)throw Error('Rate too large');
  if(i===parts.length-1){if(!rest.test(pieces[0]))throw Error('Missing final band');return {threshold:null,rate}}
  if(!number.test(pieces[0]))throw Error('Invalid threshold');const threshold=Number(pieces[0]);
  if(threshold<=previous||threshold<=domain.min||threshold>=domain.max||domain.kind==='integer'&&!Number.isSafeInteger(threshold))throw Error('Threshold out of domain');
  previous=threshold;return {threshold,rate};
 });
}
// A compact checkpoint is data, never an executable formula or a prompt.
export function validTierCheckpoint(plan,input){
 try{
  if(!plan||Object.keys(plan).sort().join(',')!=='bands,currency,language,mode'||!Object.hasOwn(messages,plan.language)||!['progressive','flat'].includes(plan.mode)||!['EUR','USD','GBP'].includes(plan.currency)||!input?.domain||!['integer','decimal'].includes(input.domain.kind)||input.domain.min<0||input.domain.max>1000000||!Array.isArray(plan.bands)||plan.bands.some(b=>!b||Object.keys(b).sort().join(',')!=='rate,threshold'||typeof b.rate!=='number'||b.threshold!==null&&typeof b.threshold!=='number'))return false;
  const raw=plan.bands.map(b=>(b.threshold??'rest')+'='+b.rate).join(';');
  return JSON.stringify(readRates(raw,input.domain,plan.mode))===JSON.stringify(plan.bands.map(b=>({threshold:b.threshold,rate:b.rate})));
 }catch{return false}
}
function compileTierGraph(title,input,bands,mode,currency,language){
 const c=messages[language],keys=[input.key],outputs=[],costKeys=[];
 const add=(key,label,formula,conditional=false)=>{
  // Domain-bounded numeric strings only; validated postfix and known keys.
  const refs=[...new Set(formula.match(/[a-z][a-z0-9_]*/g)??[])].filter(x=>!['if','and','or'].includes(x));
  if(refs.some(x=>!keys.includes(x)))throw Error('Unknown reference');
  const program=conditional?compileCalculationProgram(formula,refs):compileFormula(formula,keys);
  if(!validCalculationProgram(program))throw Error('Invalid formula');
  outputs.push({key,label,program});keys.push(key);
 };
 const q=input.key;
 for(const [i,b] of bands.entries()){
  const key='band'+(i+1),prev=i?bands[i-1].threshold:0,cap=b.threshold;
  let formula;
  if(mode==='flat'){
   const predicate=i===0?q+' <= '+cap:cap===null?q+' > '+prev:q+' > '+prev+' and '+q+' <= '+cap;
   formula='if('+predicate+', '+q+' * '+b.rate+', 0)';
  }else if(i===0)formula='if('+q+' <= '+cap+', '+q+' * '+b.rate+', '+cap+' * '+b.rate+')';
  else if(cap===null)formula='if('+q+' > '+prev+', ('+q+' - '+prev+') * '+b.rate+', 0)';
  else {
   const excess='excess'+i;
   add(excess,c.excess+' '+prev,'if('+q+' > '+prev+', '+q+' - '+prev+', 0)',true);
   const width=Number((cap-prev).toFixed(6));
   formula='if('+excess+' <= '+width+', '+excess+' * '+b.rate+', '+width+' * '+b.rate+')';
  }
  const range=(i?c.above+' '+prev+(cap===null?'':' – '):'')+(cap===null?'':c.upTo+' '+cap);
  const label=c.band+' '+(i+1)+' · '+range+' · '+b.rate+' '+currency+'/'+c.unit+(mode==='flat'?' ('+c.all+')':'');
  add(key,label,formula,true);costKeys.push(key);
 }
 add('total',c.total+' ('+currency+')',costKeys.join(' + '));
 return {title,inputs:[input],outputs};
}
// V13.6 reverse-check the actual saved graph. Labels alone are never
// authoritative: the reconstructed plan must reproduce every output node.
export function identifyTieredGraph(graph){
 const input=graph.inputs?.[0],domain=input?.domain;
 if(graph.inputs?.length!==1||!domain||!['integer','decimal'].includes(domain.kind)||domain.min<0||domain.max>1000000||reserved.test(input.key)||domain.max===0)return null;
 const bandNodes=graph.outputs?.filter(o=>/^band[1-5]$/u.test(o.key))??[];
 const matches=[];
 for(const [language,c] of Object.entries(messages))for(const mode of ['progressive','flat']){
  try{
   let previous=0,currency=null;
   const rates=bandNodes.map((o,i)=>{
    const parts=o.label.split(' · ');if(o.key!=='band'+(i+1)||parts.length!==3||parts[0]!==c.band+' '+(i+1))throw Error();
    const prefix=i?c.above+' '+previous+(i===bandNodes.length-1?'':' – '):'';
    const tail=parts[1].slice(prefix.length);if(!parts[1].startsWith(prefix))throw Error();
    const limit=i===bandNodes.length-1?null:tail.startsWith(c.upTo+' ')?tail.slice(c.upTo.length+1):null;
    if(i===bandNodes.length-1?tail!==''||i===0:!limit||!number.test(limit))throw Error();
    const price=/^(\d+(?:\.\d+)?) (EUR|USD|GBP)\/(.+)$/u.exec(parts[2]);
    if(!price||!number.test(price[1])||price[3]!==c.unit+(mode==='flat'?' ('+c.all+')':'')||currency&&currency!==price[2])throw Error();
    currency=price[2];if(limit!==null)previous=Number(limit);
    return (limit??'rest')+'='+price[1];
   }).join(';');
   const bands=readRates(rates,domain,mode),canonical=compileTierGraph(graph.title,input,bands,mode,currency,language);
   const {layout,link,...actual}=graph;
   if(JSON.stringify(actual)===JSON.stringify(canonical))matches.push({language,mode,currency,bands});
  }catch{}
 }
 return matches.length===1?matches[0]:null;
}
export function editTieredGraph(graph,edits){
 const plan=identifyTieredGraph(graph);if(!plan||!edits.length||edits.length>8)throw Error('Not a canonical tiered estimator');
 const bands=structuredClone(plan.bands),seen=new Set();
 for(const op of edits){
  const i=op.tier-1,k=op.kind==='program-tier-rate'?'rate':op.kind==='program-tier-threshold'?'threshold':null,band=bands[i],key=i+':'+k;
  if(!k||!Number.isSafeInteger(i)||!band||seen.has(key)||band[k]===null||typeof op.value!=='number'||!Number.isFinite(op.value)||!number.test(String(op.value))||band[k]===op.value)throw Error('Invalid or repeated tier change');
  seen.add(key);band[k]=op.value;
 }
 // Validate the final configuration together: moving two boundaries may
 // temporarily overlap but only a consistent final plan can be saved.
 const checked=readRates(bands.map(b=>(b.threshold??'rest')+'='+b.rate).join(';'),graph.inputs[0].domain,plan.mode);
 const next=compileTierGraph(graph.title,graph.inputs[0],checked,plan.mode,plan.currency,plan.language);
 return {...next,...(graph.layout?{layout:graph.layout}:{}),...(graph.link?{link:graph.link}:{})};
}
export function parseTieredProgramRequests(prompt,language,identifier){
 const fail=()=>({questions:[messages[language].question]});
 const lines=prompt.split(/\r?\n/),base=[],plans=[];
 for(let i=0;i<lines.length;i++){
  const h=header.exec(lines[i]);
  if(!h){if(directive.test(lines[i]))return fail();base.push(lines[i]);continue}
  try{
   if(plans.length>=4||!text(h[1],100))throw Error();
   const q=fields.quantity.exec(lines[++i]??''),rates=fields.rates.exec(lines[++i]??''),mode=modeOf(fields.mode.exec(lines[++i]??'')?.[1]),currency=fields.currency.exec(lines[++i]??'')?.[1]?.toUpperCase();
   if(!q||!rates||!mode||!['EUR','USD','GBP'].includes(currency))throw Error();
   const input=parseProgramInput(q[1],identifier),d=input.domain;
   if(!d||!['integer','decimal'].includes(d.kind)||d.min<0||d.max>1000000||reserved.test(input.key)||d.max===0)throw Error();
   const bands=readRates(rates[1],d,mode);
   const p=fields.page.exec(lines[i+1]??'');if(p)i++;
   if(p&&!text(p[1],120))throw Error();
   plans.push({graph:compileTierGraph(h[1],input,bands,mode,currency,language),page:p?p[1]:'index.html'});
  }catch{return fail()}
 }
 const clean=base.join('\n');
 // Refuse an explicit request for this capability without a complete
 // declaration instead of returning an unrelated generic website.
 const unquoted=fold(clean).replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,' ');
 if(!plans.length&&/\b(?:add|include|create|shto|perfshi|krijo|ajoutez|incluez|creez)\s+(?:(?:an?|nje|une)\s+)?(?:tiered (?:estimate|calculator)|perllogaritje me nivele|estimation par tranches)\b/u.test(unquoted))return fail();
 if(plans.length&&(!clean.trim()||/\b(?:no|without|do not add|pa|mos shto|sans|pas de)\s+(?:(?:an?|nj[eë]|un)\s+)?(?:tiered estimates?|interactive tools?|perllogaritje me nivele|mjet(?:e)? interaktiv\w*|estimation par tranches|outils? interactifs?)\b/iu.test(fold(clean))))return fail();
 // Reject unconsumed rate-block lines to avoid presenting an incomplete
 // request as a working estimator, but leave ordinary marketing copy alone.
 if(plans.length&&base.some(line=>[fields.quantity,fields.rates,fields.mode,fields.currency].some(r=>r.test(line))))return fail();
 return {basePrompt:plans.length?clean.trim():prompt,plans};
}
