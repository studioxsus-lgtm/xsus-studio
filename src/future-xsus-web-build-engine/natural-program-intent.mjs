// Natural cost-estimate and multi-condition pricing intent lower to the audited numeric graph.
// All prices and business conditions must come from the request. This is a
// bounded language recognizer, not a learned model or a payment/booking system.
import {parseBusinessNumber} from './business-number.mjs';
import {programOrder,parseProgramRequests,programIdentifier} from './program-source.mjs';
import {parseCollectionRequests} from './collection-source.mjs';
import {parseTieredProgramRequests} from './generative-code.mjs';
import {parseNaturalTierIntent} from './natural-tier-intent.mjs';
import {parseNaturalFormulaIntent} from './natural-formula-intent.mjs';
import {parseNaturalCollectionIntent} from './natural-collection-intent.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ').replace(/[’]/gu,"'");
const unitGroups={
 en:{ticket:['ticket','tickets'],person:['person','people','guest','guests','participant','participants'],hour:['hour','hours'],day:['day','days'],night:['night','nights'],item:['item','items','product','products','unit','units'],copy:['copy','copies'],km:['km','kilometer','kilometers','kilometre','kilometres'],area:['m2','m²','square meter','square meters','square metre','square metres'],kg:['kg','kilogram','kilograms']},
 sq:{ticket:['biletë','bileta','biletave','biletës','biletash'],person:['person','persona','personave','mysafir','mysafirë','mysafirëve','pjesëmarrës','pjesëmarrësve'],hour:['orë','orët','orëve','orës','orësh'],day:['ditë','ditët','ditëve','ditës','ditësh'],night:['natë','net','netë','netëve','natës'],item:['artikull','artikuj','artikujve','produkt','produkte','produkteve','njësi','njësive','njësish'],copy:['kopje','kopjet','kopjeve'],km:['km','kilometër','kilometra','kilometrave'],area:['m2','m²','metër katror','metra katrorë','metrave katrorë'],kg:['kg','kilogram','kilogramë','kilogramëve']},
 fr:{ticket:['billet','billets','ticket','tickets'],person:['personne','personnes','participant','participants','invité','invités'],hour:['heure','heures'],day:['jour','jours'],night:['nuit','nuits'],item:['article','articles','produit','produits','unité','unités'],copy:['copie','copies','exemplaire','exemplaires'],km:['km','kilomètre','kilomètres'],area:['m2','m²','mètre carré','mètres carrés'],kg:['kg','kilogramme','kilogrammes']}
};
const unit=(lang,s)=>Object.keys(unitGroups[lang]).find(k=>unitGroups[lang][k].some(u=>fold(u)===fold(s)))??null;
const unitLabels={
 en:{ticket:'Number of tickets',person:'Number of people',hour:'Hours',day:'Days',night:'Nights',item:'Quantity',copy:'Copies',km:'Kilometres',area:'Square metres',kg:'Kilograms'},
 sq:{ticket:'Numri i biletave',person:'Numri i personave',hour:'Orët',day:'Ditët',night:'Netët',item:'Sasia',copy:'Kopjet',km:'Kilometrat',area:'Metra katrorë',kg:'Kilogramët'},
 fr:{ticket:'Nombre de billets',person:'Nombre de personnes',hour:'Heures',day:'Jours',night:'Nuits',item:'Quantité',copy:'Copies',km:'Kilomètres',area:'Mètres carrés',kg:'Kilogrammes'}
};
const words={
 en:{title:'Price estimate',base:'Subtotal',fee:'Subtotal with fixed fee',discount:'Discount',total:'Estimated total',rate:'Price per unit',question:'For the price estimate, specify what visitors enter, the price per unit, currency, and any fixed fee or discount. State which amount the discount applies to, and its exact threshold. No price or condition will be guessed.',page:'Which existing page should show the price estimate?',conflict:'The request contains incompatible or unsupported price conditions. Please clarify the costs and discount scope before generating.'},
 sq:{title:'Përllogaritja e çmimit',base:'Nëntotali',fee:'Nëntotali me tarifë fikse',discount:'Zbritja',total:'Totali i përllogaritur',rate:'Çmimi për njësi',question:'Për përllogaritjen e çmimit, trego çfarë vendos vizitori, çmimin për njësi, monedhën dhe tarifën ose zbritjen nëse ka. Trego mbi cilën shumë zbatohet zbritja dhe pragun e saktë. Nuk shpiket asnjë çmim.',page:'Në cilën faqe ekzistuese duhet përllogaritja?',conflict:'Ka kushte çmimi të papajtueshme ose të pambështetura. Sqaro kostot dhe bazën e zbritjes para gjenerimit.'},
 fr:{title:'Estimation du prix',base:'Sous-total',fee:'Sous-total avec frais fixes',discount:'Remise',total:'Total estimé',rate:'Prix par unité',question:'Pour l’estimation, précisez la quantité saisie, le prix unitaire, la devise et les éventuels frais fixes ou remises. Indiquez la base de la remise et son seuil exact. Aucun prix ne sera inventé.',page:'Sur quelle page existante afficher l’estimation ?',conflict:'Les conditions tarifaires sont incompatibles ou non prises en charge. Précisez les coûts et la base de la remise avant la génération.'}
};
const actor={
 en:/^(?:(?:i want|i would like) (?:the )?)?(?:the )?(?:visitors|customers|users) (?:can |should |will |to )?(?:enter|select|choose|specify|type) (?:the number of |the quantity of |how many |number of |quantity of )(.+?)(?: they (?:want|need|require))?$/u,
 sq:/^(?:dua qe )?(?:vizitoret|klientet|perdoruesit) (?:te |mund te |duhet te )?(?:vendosin|shkruajne|zgjedhin|fusin|percaktojne) (?:numrin e |sasine e |sa )(.+?)(?: (?:duan|deshirojne|u duhen))?$/u,
 fr:/^(?:(?:je veux que|je souhaite que) )?(?:les )?(?:visiteurs|clients|utilisateurs) (?:peuvent |doivent )?(?:saisissent|saisir|indiquent|indiquer|choisissent|choisir|entrent|entrer) (?:le nombre d[' ]|le nombre de |la quantite d[' ]|la quantite de |combien d[' ]|combien de )(.+?)(?: (?:qu'ils souhaitent|souhaites?))?$/u
};
// Split ordinary sentences, but don't treat quoted website copy as commands.
// Existing structured declarations are parsed by their own modules first.
function sentences(prompt){
 const parts=[];
 for(const raw of prompt.split(/\r?\n/u)){
  if(/^\s*(?:title|titulli?|titre|hero|headline|slogan|subtitle|nentitull|sous-titre|text|tekst|texte|description|pershkrim(?:i)?|content|permbajtja|contenu|question|pyetje|row|rreshti|ligne|columns|kolonat|colonnes|fields|fushat|champs|formula|formule|result|rezultati?|resultat|faq|section|seksioni?|sections?|faqet|pages?|calculator|kalkulatori?|calculateur|table|tableau|tabela|filter list|liste filtruese|liste filtrable)\s*:/u.test(fold(raw))){parts.push({raw,s:fold(raw),protected:true});continue}
  const masked=raw.replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu,m=>' '.repeat(m.length));
  let start=0;for(const m of masked.matchAll(/[.!?;](?:\s+|$)|,\s+(?=(?:add|charge|give|offer|apply|shto|jep|zbato|ofro|ajoutez|accordez|appliquez|offrez)\b)/giu)){const end=m.index+1;const piece=raw.slice(start,end).trim();if(piece)parts.push({raw:piece,s:fold(piece.replace(/[.!?;,]$/u,'')),protected:false});start=m.index+m[0].length}
  const piece=raw.slice(start).trim();if(piece)parts.push({raw:piece,s:fold(piece.replace(/[.!?;,]$/u,'')),protected:false});
 }return parts;
}
const money='(?:euros?|eur|€|dollars? americains?|us dollars?|usd|livres sterling|pounds? sterling|gbp|£)';
const amount='(.{1,55}?)\\s*('+money+')';
const num='(.{1,55}?)';
const rx=s=>new RegExp('^'+s+'$','u');
const ratePatterns={
 en:[[rx('each (.+?) costs '+amount),[1,2,3]],[rx('(?:charge|the price is|it costs) '+amount+' (?:per|for each) (.+?)'),[3,1,2]],[rx('(?:the price per|the rate per) (.+?) is '+amount),[1,2,3]]],
 sq:[[rx('cdo (.+?) kushton '+amount),[1,2,3]],[rx('(?:cmimi eshte|kushton) '+amount+' per (?:cdo |nje )?(.+?)'),[3,1,2]],[rx('cmimi per (.+?) eshte '+amount),[1,2,3]]],
 fr:[[rx('chaque (.+?) coute '+amount),[1,2,3]],[rx('(?:facturez|le prix est de|cela coute) '+amount+' (?:par|pour chaque) (.+?)'),[3,1,2]],[rx('le (?:prix|tarif) par (.+?) est (?:de )?'+amount),[1,2,3]]]
};
const implicitRate={
 en:[rx('(?:each costs|the unit price is|the price per unit is) '+amount),rx('they cost '+amount+' each')],
 sq:[rx('(?:secila kushton|secili kushton|cmimi per njesi eshte) '+amount)],
 fr:[rx('(?:chacun coute|chacune coute|le prix unitaire est de) '+amount)]
};
const feePatterns={
 en:[rx('(?:add|charge) '+amount+' (?:as a |as an |for a )?(?:fixed|flat) fee'),rx('(?:the )?(?:fixed|flat) fee is '+amount)],
 sq:[rx('shto '+amount+' (?:si )?tarife fikse'),rx('tarifa fikse eshte '+amount)],
 fr:[rx('ajoutez '+amount+' (?:de |comme )?frais fixes'),rx('les frais fixes sont de '+amount)]
};
const percent='(?:%|percent|per cent|per qind|pour cent)';
const discountPatterns={
 en:[[rx('(?:give|apply|offer) (?:a )?'+num+'\\s*'+percent+' (?:discount|off)(?: (on the subtotal|on the total|on the unit costs?))? (?:when (?:there are |they (?:buy|order|book) )?|for )?(at least|more than|at most|less than) '+num+' (.+?)'),[1,2,3,4,5]]],
 sq:[[rx('(?:jep|zbato|ofro) '+num+'\\s*'+percent+' zbritje(?: (mbi nentotalin|mbi totalin|mbi cmimin baze))? (?:kur (?:kane |blejne |rezervojne )?|per )?(te pakten|me shume se|maksimumi|me pak se) '+num+' (.+?)'),[1,2,3,4,5]]],
 fr:[[rx('(?:accordez|appliquez|offrez) (?:une remise de )?'+num+'\\s*'+percent+'(?: de remise)?(?: (sur le sous-total|sur le total|sur le prix de base))? (?:pour |a partir de |quand (?:ils (?:achetent|reservent) )?)?(au moins|plus de|au maximum|moins de) '+num+' (.+?)'),[1,2,3,4,5]]]
};
// Second adjustment can be a surcharge. All percentages are interpreted against
// an explicitly declared pre-adjustment amount, never an inferred compound rate.
const surchargePatterns={
 en:[[rx('(?:add|apply|charge) (?:a )?'+num+'\\s*'+percent+' surcharge(?: (on the subtotal|on the total|on the unit costs?))? (?:when (?:there are |they (?:buy|order|book) )?|for )?(at least|more than|at most|less than) '+num+' (.+?)'),[1,2,3,4,5]]],
 sq:[[rx('(?:shto|zbato) '+num+'\\s*'+percent+' shtese(?: (mbi nentotalin|mbi totalin|mbi cmimin baze))? (?:kur (?:kane |blejne |rezervojne )?|per )?(te pakten|me shume se|maksimumi|me pak se) '+num+' (.+?)'),[1,2,3,4,5]]],
 fr:[[rx('(?:ajoutez|appliquez) une majoration de '+num+'\\s*'+percent+'(?: (sur le sous-total|sur le total|sur le prix de base))? (?:pour |quand )?(au moins|plus de|au maximum|moins de) '+num+' (.+?)'),[1,2,3,4,5]]]
};
const scopes={en:{'on the subtotal':'base','on the unit cost':'base','on the unit costs':'base','on the total':'with_fee'},sq:{'mbi nentotalin':'base','mbi cmimin baze':'base','mbi totalin':'with_fee'},fr:{'sur le sous-total':'base','sur le prix de base':'base','sur le total':'with_fee'}};
const comparators={'at least':'>=','more than':'>','at most':'<=','less than':'<','te pakten':'>=','me shume se':'>','maksimumi':'<=','me pak se':'<','au moins':'>=','plus de':'>','au maximum':'<=','moins de':'<'};
const conditionWords={
 en:{comparisons:'at least|more than|at most|less than',join:'and|or',all:'and',moneyLabel:'of the subtotal',stack:/^(?:combine|add together) (?:the |both |both the )?discounts on the subtotal$/u},
 sq:{comparisons:'te pakten|me shume se|maksimumi|me pak se',join:'dhe|ose',all:'dhe',moneyLabel:'te nentotalit',stack:/^(?:bashko|mblidh) (?:te dyja )?zbritjet mbi nentotalin$/u},
 fr:{comparisons:'au moins|plus de|au maximum|moins de',join:'et|ou',all:'et',moneyLabel:'de sous-total',stack:/^(?:cumulez|additionnez) les (?:deux )?remises sur le sous-total$/u}
};
const currency=s=>/^(?:euros?|eur|€)$/u.test(s)?'EUR':/^(?:dollars? americains?|us dollars?|usd)$/u.test(s)?'USD':/^(?:livres sterling|pounds? sterling|gbp|£)$/u.test(s)?'GBP':null;
const priceCue=/(?:\b(?:costs?|pricing|price|quote|fee|discount|calculate|surcharge|vat|tax|charge|total|kushton|cmim\w*|tarif\w*|zbritj\w*|llogarit\w*|tvsh|total\w*|kosto|coute|prix|tarif|frais|remise|calcul\w*|tva|taxe|total)\b|[€$£%])/u;
const disallowed=/(?:\b(?:without|no|do not|pa|mos|sans|pas de)\s+(?:a |an |any |nje |de )?(?:calculators?|price estimates?|interactive tools?|kalkulator\w*|perllogaritje\w*|mjet\w* interaktiv\w*|calculateurs?|estimations? du prix|outils? interactifs?)\b)/u;
const paymentExclusion=/^(?:no online payments?|without online payments?|pa pagesa online|sans paiement en ligne|pas de paiement en ligne)(?: for now| at the moment| per momentin| tani per tani| pour le moment)?$/u;
const display={
 en:/^(?:show|display|calculate) (?:the )?(?:estimated |final |total )?(?:price|total|cost|estimate)(?: automatically| live| in real time)?$/u,
 sq:/^(?:shfaq|trego|llogarit) (?:ne fund )?(?:cmimin total|totalin|koston totale|cmimin)(?: automatikisht| ne kohe reale)?$/u,
 fr:/^(?:affichez|calculez|montrez) (?:le |la )?(?:prix total|cout total|total|estimation)(?: automatiquement| en temps reel)?$/u
};
const pagePattern={en:/^(?:place|put|show|display) (?:it|the estimate) on (?:the )?page (.+)$/u,sq:/^(?:vendose|shfaqe) ne faqen (.+)$/u,fr:/^(?:placez|affichez) (?:le|la|l'estimation) sur la page (.+)$/u};
const variableRate={
 en:/^(?:they|visitors|customers|users) (?:also )?(?:enter|specify) (?:the )?(?:unit price|price per unit|rate per unit) in (.+)$/u,
 sq:/^(?:ata|vizitoret|klientet|perdoruesit) (?:vendosin|shkruajne) (?:edhe )?cmimin per njesi ne (.+)$/u,
 fr:/^(?:ils|les visiteurs|les clients|les utilisateurs) (?:saisissent|indiquent) (?:aussi )?le prix unitaire en (.+)$/u
};
const adjustmentLabels={en:{surcharge:'Surcharge'},sq:{surcharge:'Shtesa'},fr:{surcharge:'Majoration'}};
function parseConditions(lang,firstCompare,firstNumber,rest,kinds){
 const w=conditionWords[lang],join=new RegExp(' ('+w.join+') (?=(?:'+w.comparisons+') )','u');
 const parts=rest.split(join);if(parts.length!==1&&parts.length!==3)return null;
 const fields=new Map(kinds.map((k,i)=>[k,i?'quantity_2':'quantity']));
 const predicate=(cmp,n,unitText)=>{
  const threshold=parseBusinessNumber(n),compare=comparators[cmp],kind=unit(lang,unitText);
  let field=fields.get(kind),curr=null;
  if(!field&&unitText.endsWith(' '+w.moneyLabel)){
   curr=currency(unitText.slice(0,-w.moneyLabel.length-1));if(curr)field='base';
  }
  if(!field||!compare||!Number.isFinite(threshold)||threshold<0||threshold>1e9)return null;
  return {condition:{field,compare,threshold},currency:curr};
 };
 const first=predicate(firstCompare,firstNumber,parts[0]);if(!first)return null;
 if(parts.length===1)return {predicates:[first],mode:'all'};
 const m=rx('('+w.comparisons+') '+num+' (.+?)').exec(parts[2]);if(!m)return null;
 const second=predicate(m[1],m[2],m[3]);if(!second)return null;
 return {predicates:[first,second],mode:parts[1]===w.all?'all':'any'};
}
function graphFor(lang,kinds,rates,fee,rules){
 const w=words[lang],cur=rates[0].currency,inputs=kinds.map((kind,i)=>({key:i?'quantity_2':'quantity',label:unitLabels[lang][kind]})),outputs=[],out=(key,label,program)=>outputs.push({key,label:label+' ('+cur+')',program});
 if(rates[0].variable)inputs.push({key:'unit_price',label:w.rate+' ('+cur+')'});
 // Guard every numeric input; dependent outputs cannot silently recover from
 // an invalid subtotal, including a non-selected adjustment.
 const baseExpr=['$quantity',rates[0].variable?'$unit_price':rates[0].value,'*'];
 if(kinds.length===2)baseExpr.push('$quantity_2',rates[1].value,'*','+');
 const bad=['$quantity',0,'/'];
 const guards=inputs.map(({key:field})=>({field,compare:'>=',threshold:0}));
 const conditional=(conditions,mode,yes,no)=>conditions.length===1?{version:1,...conditions[0],yes,no}:{version:2,mode,conditions,yes,no};
 out('base',w.base,conditional(guards,'all',baseExpr,bad));
 let beforeDiscount='base';
 if(fee!==null){out('with_fee',w.fee,['$base',fee.value,'+']);beforeDiscount='with_fee'}
 const total=['$'+beforeDiscount],counts={discount:0,surcharge:0};
 for(const rule of rules){
  const type=rule.type,number=++counts[type],key=number===1?type:type+'_'+number,duplicates=rules.filter(r=>r.type===type).length>1;
  const label=(type==='discount'?w.discount:adjustmentLabels[lang].surcharge)+(duplicates?' '+number:'');
  const amountKey=rule.scope==='with_fee'?beforeDiscount:'base';
  out(key,label,conditional(rule.predicates.map(p=>p.condition),rule.mode,['$'+amountKey,rule.percent,100,'/','*'],['$base',0,'*']));
  total.push('$'+key,type==='discount'?'-':'+');
 }
 out('total',w.total,total);
 const graph={title:w.title,inputs,outputs};programOrder(graph);return graph;
}
export function parseNaturalProgramIntent(prompt,lang){
 const w=words[lang];if(!w||typeof prompt!=='string')throw TypeError('Invalid natural program request');
 const none={basePrompt:prompt,plans:[]},fail=(key='question')=>({questions:[w[key]],plans:[]});
 const parts=sentences(prompt),anchors=[];
 const intro={en:/^(?:i want|i would like|create|add|build) (?:a |an )?(?:price estimate|price calculator|calculator) (?:where|in which) (.+)$/u,sq:/^(?:dua|krijo|shto) (?:nje )?(?:kalkulator|perllogaritje te cmimit|llogarites cmimi) ku (.+)$/u,fr:/^(?:je veux|je souhaite|creez|ajoutez) (?:un |une )?(?:calculateur|estimation du prix|estimation) (?:ou|dans lequel|dans laquelle) (.+)$/u};
 const inline={en:/^((?:create|build|make|design) (?:a |an )?(?:website|web site|site) .+?) where (.+)$/iu,sq:/^((?:krijo|nderto|beje) (?:nje |një )?(?:website|web|faqe interneti|faqe) .+?) ku (.+)$/iu,fr:/^((?:créez|creez|créer|construisez) (?:un |une )?site .+?) où (.+)$/iu};
 for(const [i,p] of parts.entries()){
  if(p.protected||/["«“]/u.test(p.raw))continue;
  const secondary={en:/^(?:they|visitors|customers|users) also (?:enter|select|choose|specify|type) (?:the number of |the quantity of |how many |number of |quantity of )(.+?)$/u,sq:/^(?:ata|vizitoret|klientet|perdoruesit) (?:vendosin|shkruajne|zgjedhin|fusin) edhe (?:numrin e |sasine e |sa )(.+?)$/u,fr:/^(?:ils|les visiteurs|les clients|les utilisateurs) (?:saisissent|indiquent|choisissent) aussi (?:le nombre d[' ]|le nombre de |la quantite d[' ]|la quantite de |combien d[' ]|combien de )(.+?)$/u};
  const direct=actor[lang].exec(p.s)??(anchors.length?secondary[lang].exec(p.s):null),wrapped=intro[lang].exec(p.s);
  if(direct){anchors.push({i,match:direct});continue}
  if(wrapped){const m=actor[lang].exec(wrapped[1]);if(m){anchors.push({i,match:m});continue}}
  const combined=inline[lang].exec(p.raw.replace(/[.!?;]$/u,''));
  if(combined){const m=actor[lang].exec(fold(combined[2]));if(m){anchors.push({i,match:m,website:combined[1].trim().replace(/[,:]$/u,'')+'.'});continue}}
 }
 if(!anchors.length){
  // If the user explicitly asks for a visitor-facing price calculator but
  // the input wording cannot be resolved, never return a generic mockup.
  const unquoted=parts.filter(p=>!p.protected&&!/["«“]/u.test(p.raw)).map(p=>p.s).join(' ');
  const explicit=/\b(?:price calculator|cost calculator|price estimate|calculate the total price|kalkulator (?:cmimi|kostoje)|perllogaritje te cmimit|llogarit cmimin total|calculateur (?:de prix|de cout)|estimation du prix|calculez le prix total)\b/u;
  const visitorInput=/\b(?:visitors|customers|users|vizitoret|klientet|perdoruesit|visiteurs|clients|utilisateurs)\b.{0,80}\b(?:enter|select|choose|type|specify|vendosin|shkruajne|zgjedhin|fusin|saisissent|indiquent|choisissent|entrent)\b/u;
  return explicit.test(unquoted)&&visitorInput.test(unquoted)?fail():none;
 }
 // A visitor activity unconnected to estimation belongs to other existing
 // features; never reinterpret an ordinary reservation or gallery request.
 const websiteIntro=/^(?:create|build|make|design|krijo|nderto|beje|creez|creer|construisez)\b/u;
 const explicitEstimate=/\b(?:price calculator|cost calculator|price estimate|kalkulator(?:i)? (?:cmimi|kostoje)|perllogaritje te cmimit|calculateur (?:de prix|de cout)|estimation du prix)\b/u;
 if(!parts.some(p=>!p.protected&&!paymentExclusion.test(p.s)&&priceCue.test(p.s)&&(!websiteIntro.test(p.s)||explicitEstimate.test(p.s))))return none;
 if(anchors.length>2||anchors.slice(1).some(a=>a.website))return fail('conflict');
 const quantityJoin={en:/ and (?:(?:the )?number of |(?:the )?quantity of |how many )?/u,sq:/ dhe (?:numrin e |sasine e |sa )?/u,fr:/ et (?:le nombre d[' ]|le nombre de |de |d'|la quantite de )?/u};
 const {i,website}=anchors[0],kinds=anchors.flatMap(a=>unit(lang,a.match[1])?[unit(lang,a.match[1])]:a.match[1].split(quantityJoin[lang]).map(piece=>unit(lang,piece)));
 if(kinds.length>2||kinds.some(k=>!k)||new Set(kinds).size!==kinds.length)return fail();
 const removed=new Set(anchors.map(a=>a.i)),rates=new Map(),rules=[];
 let fee=null,page='index.html',pageSeen=false,displayed=false,stack=false;
 for(let j=0;j<parts.length;j++){
  if(removed.has(j)||parts[j].protected)continue;
  const {s,raw}=parts[j];
  if(s.length>450&&j>i)return fail('conflict');
  let handled=false;
  for(const [re,[u,n,c]] of ratePatterns[lang]){
   const m=re.exec(s);if(!m)continue;
   const val=parseBusinessNumber(m[n]),curr=currency(m[c]);
   const kind=unit(lang,m[u]);if(!kinds.includes(kind)||rates.has(kind)||!curr||!Number.isFinite(val)||val<0||val>1e9)return fail('conflict');
   rates.set(kind,{value:val,currency:curr,variable:false});handled=true;break;
  }
  if(!handled)for(const re of implicitRate[lang]){const m=re.exec(s);if(!m)continue;const val=parseBusinessNumber(m[1]),curr=currency(m[2]);if(kinds.length!==1||rates.size||!curr||!Number.isFinite(val)||val<0||val>1e9)return fail('conflict');rates.set(kinds[0],{value:val,currency:curr,variable:false});handled=true;break}
  if(!handled){const m=variableRate[lang].exec(s);if(m){const curr=currency(m[1]);if(kinds.length!==1||rates.size||!curr)return fail('conflict');rates.set(kinds[0],{currency:curr,variable:true});handled=true}}
  if(!handled)for(const re of feePatterns[lang]){const m=re.exec(s);if(!m)continue;const val=parseBusinessNumber(m[1]),curr=currency(m[2]);if(fee!==null||!curr||!Number.isFinite(val)||val<0||val>1e9)return fail('conflict');fee={value:val,currency:curr};handled=true;break}
  if(!handled){
   for(const [type,patterns] of [['surcharge',surchargePatterns],['discount',discountPatterns]]){
    for(const [re,[p,sc,cmp,n,u]] of patterns[lang]){
     const m=re.exec(s);if(!m)continue;
     if(lang==='fr'&&type==='discount'&&!/\bremise\b/u.test(s))return fail('conflict');
     const val=parseBusinessNumber(m[p]),scope=m[sc]?scopes[lang][m[sc]]:null,conditions=parseConditions(lang,m[cmp],m[n],m[u],kinds);
     if(rules.length>=2||!Number.isFinite(val)||val<0||val>100||!conditions||m[sc]&&!scope)return fail('conflict');
     rules.push({type,percent:val,scope,...conditions});handled=true;break;
    }
    if(handled)break;
   }
  }
  if(!handled&&conditionWords[lang].stack.test(s)){if(stack)return fail('conflict');stack=true;handled=true}
  if(!handled&&display[lang].test(s)){if(displayed)return fail('conflict');displayed=true;handled=true}
  if(!handled){const m=pagePattern[lang].exec(s);if(m){if(pageSeen)return fail('page');pageSeen=true;page=m[1].replace(/^["«“]|["»”]$/gu,'');if(!page||page.length>100||/[<>\u0000-\u001f]/u.test(page))return fail('page');handled=true}}
  if(handled){removed.add(j);continue}
  // Do not swallow unsupported business clauses. Site-level negative payment
  // instruction stays in the website prompt and is never part of arithmetic.
  if(j<i&&priceCue.test(s)&&!paymentExclusion.test(s)&&! /^(?:create|build|make|design|krijo|nderto|beje|creez|creer|construisez)\b/u.test(s))return fail('conflict');
  if(j>i&&!paymentExclusion.test(s)){
   const siteInstruction=/^(?:use (?:a |an )?(?:modern|elegant|clean|responsive|dark|light|minimal|professional) design|make the website responsive|add (?:a |the )?(?:contact page|gallery|about page)|perdor (?:nje )?dizajn (?:modern|elegant|te thjeshte|profesional)|pershtate per telefon dhe kompjuter|shto (?:nje )?(?:faqe kontakti|galeri)|utilisez un design (?:moderne|elegant|professionnel|minimaliste)|adaptez le site aux mobiles|ajoutez (?:une )?(?:page de contact|galerie))$/u;
   if(!siteInstruction.test(s))return fail('conflict');
  }
 }
 const orderedRates=kinds.map(k=>rates.get(k)),cur=orderedRates[0]?.currency;
 if(!cur||orderedRates.some(r=>!r||r.currency!==cur)||fee&&fee.currency!==cur||rules.some(r=>r.predicates.some(p=>p.currency&&p.currency!==cur)))return fail('conflict');
 // Multiple adjustments require unambiguous original-subtotal scope. Two
 // discounts cannot be stacked without explicit consent, nor exceed 100%.
 const discounts=rules.filter(r=>r.type==='discount');
 if(rules.some(r=>fee&&!r.scope)||rules.length>1&&rules.some(r=>r.scope!=='base')||discounts.length===2&&(!stack||discounts.reduce((sum,r)=>sum+r.percent,0)>100)||stack&&discounts.length!==2)return fail('conflict');
 if(rules.length===2&&rules.every(r=>r.type==='surcharge'))return fail('conflict');
 if(discounts.length===2&&discounts[0].percent===discounts[1].percent&&discounts[0].mode===discounts[1].mode&&JSON.stringify(discounts[0].predicates)===JSON.stringify(discounts[1].predicates))return fail('conflict');
 if(disallowed.test(parts.filter(p=>!p.protected).map(p=>p.s).join(' ')))return fail('conflict');
 const basePrompt=parts.flatMap((p,j)=>j===i&&website?[website]:removed.has(j)?[]:[p.raw]).join('\n').trim();if(!basePrompt)return fail();
 try{return {basePrompt,plans:[{graph:graphFor(lang,kinds,orderedRates,fee,rules),page}]}}catch{return fail('conflict')}
}

// Use the SAME extraction at HTTP admission and actual generation, so inline
// page lists never conflict with a subsequently parsed visitor clause.
export function parseGenerationDeclarations(prompt,language){
 const naturalCollection=parseNaturalCollectionIntent(prompt,language);if(naturalCollection.questions)return {questions:naturalCollection.questions};
 const formula=parseNaturalFormulaIntent(naturalCollection.basePrompt,language);if(formula.questions)return {questions:formula.questions};
 const naturalTier=parseNaturalTierIntent(formula.basePrompt,language,{unit,unitLabels});if(naturalTier.questions)return {questions:naturalTier.questions};
 const tiered=parseTieredProgramRequests(naturalTier.basePrompt,language,programIdentifier);if(tiered.questions)return {questions:tiered.questions};
 try{[...naturalTier.plans,...tiered.plans].forEach(p=>programOrder(p.graph))}catch{return {questions:[{en:'The tiered estimate has conflicting field or output names.',sq:'Përllogaritja me nivele ka emra fushash ose rezultatesh në konflikt.',fr:'L’estimation par tranches contient des noms de champs ou de résultats contradictoires.'}[language]]}}
 const collections=parseCollectionRequests([tiered.basePrompt,...naturalCollection.declarations].join('\n'),language);
 if(collections.questions)return {questions:collections.questions};
 const programs=parseProgramRequests(collections.basePrompt,language);
 if(programs.questions)return {questions:programs.questions};
 const natural=parseNaturalProgramIntent(programs.basePrompt,language);
 if(natural.questions)return {questions:natural.questions};
 if(formula.plans.length+naturalTier.plans.length+tiered.plans.length+programs.plans.length+natural.plans.length>4)return {questions:[{en:'Please limit the project to four interactive programs.',sq:'Kufizo projektin në katër mjete interaktive.',fr:'Limitez le projet à quatre outils interactifs.'}[language]]};
 return {collections,programs:{...programs,plans:[...programs.plans,...natural.plans,...naturalTier.plans,...tiered.plans,...formula.plans]},basePrompt:natural.basePrompt,hasNatural:naturalCollection.hasNatural||formula.plans.length>0||natural.plans.length>0||naturalTier.plans.length>0||tiered.plans.length>0};
}
