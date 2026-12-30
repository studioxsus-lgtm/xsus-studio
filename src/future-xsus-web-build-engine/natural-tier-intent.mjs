// V14.1: lower explicit natural-language tiered pricing into the same
// reviewed V13 compiler. No inferred rates, bounds, modes or currency.
import {parseBusinessNumber} from './business-number.mjs';
import {parseTieredProgramRequests} from './generative-code.mjs';
import {programIdentifier} from './program-source.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/’/gu,"'").toLowerCase().trim().replace(/\s+/gu,' ');
const amount="(.{1,40}?)\\s*(euros?|eur|€|us dollars?|dollars? americains?|usd|livres sterling|pounds? sterling|gbp|£)";
const currency=s=>/^(?:euros?|eur|€)$/u.test(s)?'EUR':/^(?:us dollars?|dollars? americains?|usd)$/u.test(s)?'USD':/^(?:livres sterling|pounds? sterling|gbp|£)$/u.test(s)?'GBP':null;
const rx=s=>new RegExp('^'+s+'$','u');
const grammar={
 en:{
  anchor:/^(?:(?:i want|create|add) (?:a |an )?(?:price estimate|price calculator|calculator) (?:where|in which) )?(?:(?:the )?(?:visitors|customers|users) (?:can |should |must )?(?:enter|choose|specify)|let (?:visitors|customers|users) enter) (?:a )?(whole|decimal) number of (.+?) from (.{1,40}?) to (.{1,40}?)$/u,
  first:rx('(?:the )?first (.{1,40}?) (.+?) (?:cost(?:s)?|are (?:charged|billed) at) '+amount+' (?:each|per (.+?))'),
  next:rx('(?:the )?next (.{1,40}?) (.+?) (?:cost(?:s)?|are (?:charged|billed) at) '+amount+' (?:each|per (.+?))'),
  rest:rx('(?:and )?(?:the )?(?:remaining|additional) (.+?) (?:cost(?:s)?|are (?:charged|billed) at) '+amount+' (?:each|per (.+?))'),
  flat:rx('(?:for )?(?:up to|at most) (.{1,40}?) (.+?),? (?:charge|use) '+amount+' (?:per (.+?)) for all (.+?)'),
  flatRest:rx('(?:and )?(?:for )?(?:more than|over) (.{1,40}?) (.+?),? (?:charge|use) '+amount+' (?:per (.+?)) for all (.+?)'),
  page:/^(?:show|display|put|place) (?:it|the estimate|the calculator) on (?:the )?(?:page (.+?)|(.+?) page)$/u,
  cue:/^(?:and )?(?:the )?(?:(?:first|next) .+? cost|(?:remaining|additional) .+? cost|(?:for )?(?:up to|at most|more than|over) .+? (?:charge|use) )/u,
  intro:/^(?:add|create|include|build) (?:a |an )?(?:tiered estimate|tiered calculator|progressive price estimate|progressive price calculator)$/u,
  display:/^(?:show|display|calculate) (?:the )?(?:estimated |final |total )?(?:price|total|cost|estimate)(?: automatically| live| in real time)?$/u,
  title:'Tiered price estimate',domain:['integer','decimal'],fields:['Tiered estimate','Quantity','Rates','Pricing mode','Currency','Tool page'],question:'Specify one bounded quantity (whole or decimal), the first and next quantities and their prices per unit, plus the remaining rate; or explicitly say the rate applies to all units. Use one currency and an existing destination page.'
 },
 sq:{
  anchor:/^(?:(?:dua|krijo|shto) (?:nje )?(?:kalkulator|perllogaritje me nivele) ku )?(?:dua qe )?(?:vizitoret|klientet|perdoruesit) (?:te |mund te |duhet te )?(?:vendosin|shkruajne|zgjedhin|fusin) (?:nje |numrin e )?(?:numer )?(i plote|te plote|plote|dhjetor) (?:te |i )?(.+?) nga (.{1,40}?) deri ne (.{1,40}?)$/u,
  first:rx('(?:te )?(?:parat|pare|para) (.{1,40}?) (.+?) (?:kushtojne|tarifohen me) '+amount+' (?:secila|secili|per (.+?))'),
  firstAlt:rx('(.{1,40}?) (.+?) e par[ae] (?:kushtojne|tarifohen me) '+amount+' (?:secila|secili|per (.+?))'),
  nextAlt:rx('(.{1,40}?) (.+?) e (?:ardhshme|tjera|tjerat) (?:kushtojne|tarifohen me) '+amount+' (?:secila|secili|per (.+?))'),
  restAlt:rx('(?:dhe )?(.+?) e mbetura (?:kushtojne|tarifohen me) '+amount+' (?:secila|secili|per (.+?))'),
  next:rx('(?:te )?(?:tjerat|tjera|tjeret|ardhshme) (.{1,40}?) (.+?) (?:kushtojne|tarifohen me) '+amount+' (?:secila|secili|per (.+?))'),
  rest:rx('(?:dhe )?(?:te )?(?:mbetura|mbetur) (.+?) (?:kushtojne|tarifohen me) '+amount+' (?:secila|secili|per (.+?))'),
  flat:rx('(?:per )?(?:deri ne|maksimumi) (.{1,40}?) (.+?),? (?:zbato|perdor) '+amount+' (?:per (.+?)) per te gjitha (.+?)'),
  flatRest:rx('(?:dhe )?(?:per )?(?:me shume se|mbi) (.{1,40}?) (.+?),? (?:zbato|perdor) '+amount+' (?:per (.+?)) per te gjitha (.+?)'),
  page:/^(?:vendose|shfaqe) ne faqen (.+)$/u,
  cue:/^(?:dhe )?(?:te )?(?:(?:parat|pare|para|tjerat|tjera|tjeret|ardhshme|mbetura|mbetur) .+? kushtojne|(?:per )?(?:deri ne|maksimumi|me shume se|mbi) .+? (?:zbato|perdor) )/u,
  intro:/^(?:shto|krijo|perfshi) (?:nje )?(?:perllogaritje me nivele|kalkulator me nivele|perllogaritje progresive)$/u,
  display:/^(?:shfaq|trego|llogarit) (?:ne fund )?(?:cmimin total|totalin|koston totale|cmimin)(?: automatikisht| ne kohe reale)?$/u,
  title:'Përllogaritja me nivele',domain:['numër i plotë','dhjetor'],fields:['Përllogaritje me nivele','Sasia','Tarifat','Mënyra e tarifimit','Monedha','Faqja e mjetit'],question:'Trego njësinë, kufijtë dhe nëse sasia është numër i plotë apo dhjetor; çmimin për secilën nga njësitë e para, të tjerat dhe njësitë e mbetura, ose tarifën për të gjitha njësitë. Përdor një monedhë dhe një faqe ekzistuese.'
 },
 fr:{
  anchor:/^(?:(?:je veux|creez|ajoutez) (?:un |une )?(?:calculateur|estimation) (?:ou|dans lequel|dans laquelle) )?(?:(?:les )?(?:visiteurs|clients|utilisateurs) (?:peuvent |doivent )?(?:saisissent|saisir|indiquent|indiquer|choisissent|choisir)|laissez les (?:visiteurs|clients|utilisateurs) saisir) (?:un )?nombre (entier|decimal) (?:d'|de )(.+?) de (.{1,40}?) a (.{1,40}?)$/u,
  first:rx('les (.{1,40}?) premier(?:es|s)? (.+?) (?:coutent|sont facture(?:es|s)?(?: a)?) '+amount+' (?:chacun|chacune|par (.+?))'),
  next:rx('les (.{1,40}?) (.+?) suivant(?:es|s)? (?:coutent|sont facture(?:es|s)?(?: a)?) '+amount+' (?:chacun|chacune|par (.+?))'),
  rest:rx('(?:et )?les (.+?) restant(?:es|s)? (?:coutent|sont facture(?:es|s)?(?: a)?) '+amount+' (?:chacun|chacune|par (.+?))'),
  flat:rx('(?:pour )?(?:jusqu\'a|au maximum) (.{1,40}?) (.+?),? (?:facturez|appliquez) '+amount+' (?:par (.+?)) pour tou(?:s|tes) les (.+?)'),
  flatRest:rx('(?:et )?(?:pour )?(?:plus de|au-dela de) (.{1,40}?) (.+?),? (?:facturez|appliquez) '+amount+' (?:par (.+?)) pour tou(?:s|tes) les (.+?)'),
  page:/^(?:placez|affichez) (?:le|la|l'estimation|le calculateur) sur la page (.+)$/u,
  cue:/^(?:et )?(?:(?:les )?.+? (?:premier(?:es|s)?|suivant(?:es|s)?|restant(?:es|s)?) .{0,80}?coutent|(?:pour )?(?:jusqu'a|au maximum|plus de|au-dela de) .+? (?:facturez|appliquez) )/u,
  intro:/^(?:ajoutez|creez|incluez) (?:une? )?(?:estimation par tranches|calculateur par tranches|estimation progressive)$/u,
  display:/^(?:affichez|calculez|montrez) (?:le |la )?(?:prix total|cout total|total|estimation)(?: automatiquement| en temps reel)?$/u,
  title:'Estimation par tranches',domain:['entier','décimal'],fields:['Estimation par tranches','Quantité','Tarifs','Mode tarifaire','Devise','Page de l’outil'],question:'Précisez une quantité bornée, entière ou décimale, le prix unitaire des premières unités, des suivantes et du reste, ou le tarif applicable à toutes les unités. Utilisez une seule devise et une page existante.'
 }
};
// A colon introduces a structured declaration or literal copy. Do not scan
// such lines. Splitting is limited to complete sentences and tier boundaries,
// and decimal commas and quoted website copy are never interpreted.
function partsOf(prompt){
 const out=[];
 for(const raw of prompt.split(/\r?\n/u)){
  if(/^\s*(?:[-*]\s*)?[\p{L}][\p{L}\p{M}\s’'&/()-]{0,60}:\s*/u.test(raw)){out.push({raw,s:fold(raw),protected:true});continue}
  for(const p of raw.split(/;\s*|[.!?](?=\s+|$)\s*|,\s+(?=(?:and )?(?:the )?(?:next|remaining|additional|for (?:up to|over|more than))\b|(?:dhe )?(?:te )?(?:tjera|tjerat|mbetura|mbetur|per mbi)\b|(?:et )?les\s|.{1,25}? or[eë]t e (?:ardhshme|mbetura)\b)|\s+(?=and (?:the )?(?:remaining|additional|next)\b|dhe (?:or[eë]t|dit[eë]t|nj[eë]sit[eë]) e mbetura\b|et les [^,;.!?]{1,40} restant(?:es|s)?\b)/iu)){
   if(p.trim())out.push({raw:p.trim(),s:fold(p),protected:false,quoted:/["“”«»]/u.test(p),separator:raw.endsWith('.')?'.':''});
  }
 }
 return out;
}
const isDecimal=s=>s==='decimal'||s==='dhjetor';
const negative=/\b(?:no|without|do not add|pa|mos shto|sans|pas de)\s+(?:a |an |nje |un |une )?(?:tiered estimates?|tiered calculator|interactive tools?|price calculators?|perllogaritje me nivele|kalkulator|mjet(?:e)? interaktiv\w*|estimation par tranches|calculateur|outils? interactifs?)\b/u;
const safeTrailing=/^(?:no online payments?|without online payments?|pa pagesa online|sans paiements? en ligne|pas de paiement en ligne|use (?:a |an )?(?:modern|elegant|clean|responsive|dark|light|minimal|professional) design|perdor (?:nje )?dizajn (?:modern|elegant|te thjeshte|profesional)|utilisez un design (?:moderne|elegant|professionnel|minimaliste))$/u;
export function parseNaturalTierIntent(prompt,language,{unit,unitLabels}){
 const g=grammar[language],none={basePrompt:prompt,plans:[]},fail=()=>({questions:[g.question]});
 const parts=partsOf(prompt),active=parts.filter(p=>!p.protected&&!p.quoted);
 const hasCue=active.some(p=>g.cue.test(p.s)||(/\b(?:first|next|remaining|additional|para|parat|pare|ardhshme|mbetura|premieres?|premiers?|suivantes?|restantes?)\b/u.test(p.s)&&/\b(?:eur|euros?|usd|gbp|dollars?)\b|[€£]/u.test(p.s))||g.first.test(p.s)||g.firstAlt?.test(p.s)||g.next.test(p.s)||g.nextAlt?.test(p.s)||g.rest.test(p.s)||g.restAlt?.test(p.s)||g.flat.test(p.s)||g.flatRest.test(p.s));
 if(!hasCue)return none;
 const anchors=active.filter(p=>g.anchor.test(p.s));
 // Require a recognized bounded visitor quantity; a tier-like price that is
 // merely embedded in marketing text is not invented as a calculator.
 if(!anchors.length){return active.some(p=>g.intro.test(p.s)||/\b(?:visitors|customers|users|vizitoret|klientet|perdoruesit|visiteurs|clients|utilisateurs)\b.{0,80}\b(?:enter|choose|specify|vendosin|shkruajne|zgjedhin|fusin|saisissent|saisir|indiquent|indiquer|choisissent|choisir)\b/u.test(p.s))?fail():none}
 if(anchors.length!==1||negative.test(active.map(p=>p.s).join(' ')))return fail();
 const anchor=anchors[0],m=g.anchor.exec(anchor.s),kind=unit(language,m[2]),min=parseBusinessNumber(m[3]),max=parseBusinessNumber(m[4]),decimal=isDecimal(m[1]);
 if(!kind||!Number.isFinite(min)||!Number.isFinite(max)||min<0||max<=min||max>1000000||!decimal&&(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)))return fail();
 let mode=null,rest=null,currencyCode=null,threshold=0,page=null,displayed=false,started=false;const bands=[],removed=new Set([anchor]);
 const rate=(v,c,u,explicitUnit)=>{const n=parseBusinessNumber(v),curr=currency(c);if(!curr||currencyCode&&curr!==currencyCode||!Number.isFinite(n)||n<0||n>1000000||unit(language,u)!==kind||explicitUnit&&unit(language,explicitUnit)!==kind)throw Error();currencyCode=curr;return n};
 try{
 for(const p of parts){
  if(p===anchor){started=true;continue}
  if(p.protected){if(/^(?:tax|vat|discount|surcharge|fixed fee|tvsh|zbritje|shtese|tarife fikse|tva|taxe|remise|majoration|frais fixes)\s*:/u.test(p.s))throw Error();continue}
  const s=p.s;let match;
  if(p.quoted){const q=g.page.exec(s);if(q&&started&&page===null){page=(q[1]??q[2]).replace(/^["“«]|["”»]$/gu,'');if(!page||page.length>100||/[<>\u0000-\u001f]/u.test(page))throw Error();removed.add(p);continue}if(started)throw Error();continue}
  if(g.intro.test(s)){removed.add(p);continue}
  if((match=g.first.exec(s))||(match=g.firstAlt?.exec(s))||(match=g.next.exec(s))||(match=g.nextAlt?.exec(s))){
   const first=g.first.test(s)||!!g.firstAlt?.test(s);if(!started||rest!==null||mode&&mode!=='progressive'||first!==!bands.length||bands.length>=2)throw Error();
   const n=parseBusinessNumber(match[1]);if(!Number.isFinite(n)||n<=0||!decimal&&!Number.isSafeInteger(n))throw Error();
   threshold=Number((threshold+n).toFixed(6));bands.push({threshold,rate:rate(match[3],match[4],match[2],match[5])});mode='progressive';removed.add(p);continue;
  }
  if((match=g.rest.exec(s))||(match=g.restAlt?.exec(s))){
   if(!started||mode!=='progressive'||rest!==null||!bands.length)throw Error();rest=rate(match[2],match[3],match[1],match[4]);removed.add(p);continue;
  }
  if((match=g.flat.exec(s))){
   if(!started||rest!==null||mode&&mode!=='flat'||bands.length>=4)throw Error();
   const n=parseBusinessNumber(match[1]);if(!Number.isFinite(n)||n<=threshold||!decimal&&!Number.isSafeInteger(n)||unit(language,match[6])!==kind)throw Error();threshold=n;bands.push({threshold,rate:rate(match[3],match[4],match[2],match[5])});mode='flat';removed.add(p);continue;
  }
  if((match=g.flatRest.exec(s))){
   const n=parseBusinessNumber(match[1]);if(!started||mode!=='flat'||rest!==null||!bands.length||n!==threshold||unit(language,match[6])!==kind)throw Error();rest=rate(match[3],match[4],match[2],match[5]);removed.add(p);continue;
  }
  if((match=g.page.exec(s))){if(page!==null||!started)throw Error();page=match[1]??match[2];if(!page||page.length>100||/[<>\u0000-\u001f]/u.test(page))throw Error();removed.add(p);continue}
  if(g.display.test(s)){if(displayed||!started)throw Error();displayed=true;removed.add(p);continue}
  if(g.cue.test(s)||started&&!safeTrailing.test(s))throw Error();
  if(!started&&/\b(?:vat|tax|discount|surcharge|fee|tvsh|zbritje|shtese|tarife fikse|tva|taxe|remise|majoration|frais fixes)\b/u.test(s)&&!/^(?:create|build|make|krijo|nderto|creez|construisez)\b/u.test(s))throw Error();
 }
 if(!mode||!bands.length||rest===null||threshold>=max)throw Error();
 const base=parts.filter(p=>!removed.has(p)).map(p=>p.protected?p.raw:p.raw+(p.separator||'.')).join('\n').trim();if(!base)throw Error();
 // The existing canonical compiler verifies domain, rates, graph and mode,
 // including memory/repair compatibility, before the graph is accepted.
 const f=g.fields,decl=[f[0]+': '+g.title,f[1]+': quantity='+unitLabels[language][kind]+' ['+g.domain[decimal?1:0]+' '+min+'..'+max+']',f[2]+': '+bands.map(b=>b.threshold+'='+b.rate).concat('rest='+rest).join('; '),f[3]+': '+mode,f[4]+': '+currencyCode,...(page?[f[5]+': '+page]:[])].join('\n');
 const parsed=parseTieredProgramRequests('Website.\n'+decl,language,programIdentifier);if(parsed.questions||parsed.plans.length!==1)throw Error();
 return {basePrompt:base,plans:parsed.plans};
 }catch{return fail()}
}
