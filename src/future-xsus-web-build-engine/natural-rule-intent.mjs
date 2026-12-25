// Natural business-rule requests are lowered to a bounded, typed program.
// No invented base price, fields, thresholds, discounts or executable JS.
import {calculationImpactInventory} from './calculation-edits.mjs';
import {isConditionalProgram,programUsesFields} from './source-synthesis.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {businessNumberPattern,parseBusinessNumber} from './business-number.mjs';
import {businessUnitPattern,fieldNameUnit,inputUnit,matchesBusinessUnit} from './business-units.mjs';
const q=String.raw`(?:"[^"\n]+"|“[^”\n]+”|«[^»\n]+»)`;
const ref=String.raw`(?:${q}|[\p{L}\p{N}_./’' -]{1,100}?)`;
// Keep quoted names exact before matching their normalized spelling.
const value=s=>s?.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c);
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const number=businessNumberPattern;
const kind=String.raw`(?:discount|reduction|ulje|zbritje|réduction|remise|surcharge|fee|shtes[eë]|supplément|frais)`;
const unit=String.raw`(?:%|percent|per cent|p[eë]r ?qind|pour cent|EUR|€|euro(?:s)?)`;
const amount=String.raw`(?<amount>${number})\s*(?<unit>${unit})`;
const article=String.raw`(?:(?:a|an|the|nj[eë]|une?|la|le)\s+)?`;
const adjustment=[String.raw`${article}${amount}\s+(?<adjustment>${kind})`,String.raw`${article}(?<adjustment>${kind})\s+(?:(?:of|prej|de)\s+)?${amount}`];
const calc=String.raw`(?:calculator|kalkulator(?:i|in|it|it)?|calculateur)`;
const target=String.raw`(?:in|to|for|on|n[eë]|te[k]?|p[eë]r|dans|pour|au)\s+${article}${calc}(?:\s+(?<name>${ref}))?(?:\s+(?:on(?: the)? page|n[eë] faqen|sur la page)\s+(?<page>${ref}))?`;
const verb=String.raw`(?<verb>apply|set|add|give|apliko|vendos|shto|jep|appliquez|ajoutez|définissez|replace (?:the )?rule with|z[eë]vend[eë]so rregullin me|remplacez la r[eè]gle par)`;
const when=String.raw`(?:when|if|kur|n[eë]se|lorsque|quand|si)`;
const compare=String.raw`(?:no less than|not less than|no fewer than|not fewer than|no more than|not more than|minimum(?: of)?|maximum(?: of)?|minimumi|jo m[eë] pak se|jo m[eë] shum[eë] se|pas moins de|pas plus de|au minimum|au maximum|at or above|at or below|greater than or equal to|less than or equal to|≥|≤|at least|at most|more than|greater than|less than|below|equal to|not equal to|jo baraz me|ndryshe nga|diff[eé]rent de|t[eë] pakt[eë]n|minimalisht|maksimumi|m[eë] shum[eë] se|m[eë] pak se|baraz me|au moins|au plus|plus de|moins de|[eé]gal [aà]|sup[eé]rieur [aà]|inf[eé]rieur [aà]|>=|<=|==|!=|>|<)`;
const compareValues=new Map(Object.entries({
 'no less than':'>=','not less than':'>=','no fewer than':'>=','not fewer than':'>=','minimum':'>=','minimum of':'>=',minimumi:'>=','jo me pak se':'>=','pas moins de':'>=','au minimum':'>=','at or above':'>=','greater than or equal to':'>=','≥':'>=',
 'no more than':'<=','not more than':'<=','maximum':'<=','maximum of':'<=','jo me shume se':'<=','pas plus de':'<=','au maximum':'<=','at or below':'<=','less than or equal to':'<=','≤':'<=',
 'or more':'>=','or above':'>=','ose me shume':'>=','ose me lart':'>=','ou plus':'>=',
 'or less':'<=','or fewer':'<=','or below':'<=','ose me pak':'<=','ose me poshte':'<=','ou moins':'<=',
 'at least':'>=','te pakten':'>=',minimalisht:'>=','au moins':'>=',
 'at most':'<=',maksimumi:'<=','au plus':'<=',
 'more than':'>','greater than':'>','me shume se':'>','plus de':'>','superieur a':'>',
 'less than':'<',below:'<','me pak se':'<','moins de':'<','inferieur a':'<',
 'equal to':'==','baraz me':'==','egal a':'==','not equal to':'!=','jo baraz me':'!=','ndryshe nga':'!=','different de':'!=','>=':'>=','<=':'<=','==':'==','!=':'!=','>':'>','<':'<'
}));
const threshold=String.raw`(?<threshold>${number})(?:\s*(?<thresholdUnit>${businessUnitPattern}))?`;
const fieldIntro=String.raw`(?<field>${ref})\s+(?:(?:is|are|[eë]sht[eë]|jan[eë]|est|sont)\s+)?`;
const postCompare=String.raw`(?:or more|or above|or less|or fewer|or below|ose m[eë] shum[eë]|ose m[eë] lart|ose m[eë] pak|ose m[eë] posht[eë]|ou plus|ou moins)`;
const conditions=[fieldIntro+String.raw`(?<compare>${compare})\s+${threshold}`,fieldIntro+threshold+String.raw`\s+(?<compare>${postCompare})`];
const show=String.raw`(?:\s+(?:and show|dhe shfaq|et affichez)\s+(?<showKind>FAQ|table|tabel[eë]n|tableau)\s+(?<showTitle>${ref})\s+(?:when true|kur kushti plot[eë]sohet|si la condition est vraie))?`;
const otherwise=String.raw`(?:\s*,?\s*(?:otherwise keep (?:the )?(?:normal|base) (?:price|total)|p[eë]rndryshe ruaj (?:çmimin|totalin) normal|sinon gardez le (?:prix|total) normal))?`;
const re=s=>new RegExp('^'+s+'[.!?]?$','iu');
const actions=adjustment.flatMap(a=>conditions.flatMap(condition=>[
 re(verb+'\\s+'+a+'\\s+'+target+'\\s+'+when+'\\s+'+condition+otherwise+show),
 re(when+'\\s+'+condition+'\\s*,\\s*'+verb+'\\s+'+a+'\\s+'+target+otherwise+show)
]));
const renamed=(condition,suffix)=>condition.replace(/\(\?<([a-zA-Z]+)>/g,(_,name)=>'(?<'+name+suffix+'>');
const joiner=String.raw`\s+(?<joiner>and|or|dhe|ose|et|ou)\s+`;
const multiActions=adjustment.flatMap(a=>conditions.flatMap(first=>conditions.flatMap(second=>[
 re(verb+'\\s+'+a+'\\s+'+target+'\\s+'+when+'\\s+'+renamed(first,'A')+joiner+renamed(second,'B')+otherwise+show),
 re(when+'\\s+'+renamed(first,'A')+joiner+renamed(second,'B')+'\\s*,\\s*'+verb+'\\s+'+a+'\\s+'+target+otherwise+show)
])));
const updateVerb=String.raw`(?:change|set|ndrysho|vendos|modifiez|fixez)`;
const to=String.raw`(?:to|n[eë]|en|[aà])`;
const namedCalc=String.raw`${article}${calc}\s+(?<name>${ref})(?:\s+(?:on(?: the)? page|n[eë] faqen|sur la page)\s+(?<page>${ref}))?`;
const followThreshold=String.raw`(?:its threshold|the threshold of this calculator|kufirin e tij|kufirin e k[eë]tij kalkulatori|son seuil)`;
const followCondition=String.raw`(?:its condition|the condition of this calculator|kushtin e tij|kushtin e k[eë]tij kalkulatori|sa condition)`;
const followDiscount=String.raw`(?:its discount|the discount of this calculator|zbritjen e tij|uljen e tij|zbritjen e k[eë]tij kalkulatori|sa r[eé]duction)`;
const thresholds=[re(updateVerb+'\\s+(?:the threshold (?:of|for)|kufirin e rregullit t[eë]|kufirin e|le seuil du)\\s+'+namedCalc+'\\s+'+to+'\\s+'+threshold),re(updateVerb+'\\s+'+followThreshold+'\\s+'+to+'\\s+'+threshold)];
const conditionUpdates=[String.raw`(?<compare>${compare})\s+${threshold}`,threshold+String.raw`\s+(?<compare>${postCompare})`].flatMap(c=>[
 re(updateVerb+'\\s+(?:the condition (?:of|for)|kushtin e|la condition du)\\s+'+namedCalc+'\\s+'+to+'\\s+'+c),
 re(updateVerb+'\\s+'+followCondition+'\\s+'+to+'\\s+'+c)
]);
const discounts=[re(updateVerb+'\\s+(?:the discount (?:of|for)|zbritjen e|uljen e|la r[eé]duction du)\\s+'+namedCalc+'\\s+'+to+'\\s+(?<amount>'+number+')\\s*(?<unit>%|percent|per cent|p[eë]r ?qind|pour cent)'),re(updateVerb+'\\s+'+followDiscount+'\\s+'+to+'\\s+(?<amount>'+number+')\\s*(?<unit>%|percent|per cent|p[eë]r ?qind|pour cent)')];
// A lone three-digit group can mean a thousands separator or a decimal.
const numeric=parseBusinessNumber;
const percent=s=>['%','percent','per cent','per qind','perqind','pour cent'].includes(fold(s));
const surcharge=s=>['surcharge','fee','shtese','supplement','frais'].includes(fold(s));
export function parseNaturalRule(command){
 if([...command.matchAll(new RegExp(compare+'|'+postCompare,'giu'))].length>=2)for(const pattern of multiActions){const m=pattern.exec(command);if(m){const g=m.groups;const parts=['A','B'].map(k=>({field:value(g['field'+k]),compare:compareValues.get(fold(g['compare'+k])),threshold:numeric(g['threshold'+k]),...(g['thresholdUnit'+k]?{thresholdUnit:g['thresholdUnit'+k]}:{})}));
  return {kind:'calculation-rule',naturalRule:{type:'create',name:value(g.name),page:value(g.page),mode:['and','dhe','et'].includes(fold(g.joiner))?'all':'any',conditions:parts,amount:numeric(g.amount),percent:percent(g.unit),surcharge:surcharge(g.adjustment),replace:/^(?:replace|z[eë]vend[eë]so|remplacez)/iu.test(g.verb),...(g.showKind?{show:{kind:/^FAQ$/iu.test(g.showKind)?'faq':'table',title:value(g.showTitle)}}:{})}};
 }}

 for(const pattern of actions){const m=pattern.exec(command);if(m){const g=m.groups;return {kind:'calculation-rule',naturalRule:{type:'create',name:value(g.name),page:value(g.page),field:value(g.field),compare:compareValues.get(fold(g.compare)),threshold:numeric(g.threshold),...(g.thresholdUnit?{thresholdUnit:g.thresholdUnit}:{}),amount:numeric(g.amount),percent:percent(g.unit),surcharge:surcharge(g.adjustment),replace:/^(?:replace|z[eë]vend[eë]so|remplacez)/iu.test(g.verb),...(g.showKind?{show:{kind:/^FAQ$/iu.test(g.showKind)?'faq':'table',title:value(g.showTitle)}}:{})}}}}
 for(const pattern of thresholds){const m=pattern.exec(command);if(m)return {kind:'calculation-rule',naturalRule:{type:'threshold',name:value(m.groups.name),page:value(m.groups.page),followup:!m.groups.name,threshold:numeric(m.groups.threshold),...(m.groups.thresholdUnit?{thresholdUnit:m.groups.thresholdUnit}:{})}}}
 for(const pattern of conditionUpdates){const m=pattern.exec(command);if(m)return {kind:'calculation-rule',naturalRule:{type:'condition',name:value(m.groups.name),page:value(m.groups.page),followup:!m.groups.name,compare:compareValues.get(fold(m.groups.compare)),threshold:numeric(m.groups.threshold),...(m.groups.thresholdUnit?{thresholdUnit:m.groups.thresholdUnit}:{})}}}
 for(const pattern of discounts){const m=pattern.exec(command);if(m)return {kind:'calculation-rule',naturalRule:{type:'discount',name:value(m.groups.name),page:value(m.groups.page),followup:!m.groups.name,amount:numeric(m.groups.amount)}}}
 // Only clearly rule-shaped incomplete requests are sent for clarification.
 // Ordinary text edits and existing unconditional arithmetic commands remain
 // on their existing paths.
 const ruleWords=/(?:discount|reduction|ulje|zbritje|réduction|remise|surcharge|fee|shtes[eë]|supplément|frais)(?![\p{L}\p{N}_])/iu;
 const calcWords=/(?:calculator|kalkulator(?:i|in|it)?|calculateur)(?![\p{L}\p{N}_])/iu;
 if(ruleWords.test(command)&&calcWords.test(command)&&/^(?:apply|set|add|give|apliko|vendos|shto|jep|appliquez|ajoutez|d[eé]finissez|replace (?:the )?rule with|z[eë]vend[eë]so rregullin me|remplacez la r[eè]gle par|when|if|kur|n[eë]se|lorsque|quand|si)\b/iu.test(command))return {kind:'calculation-rule',naturalRule:{type:'clarify'}};
 const ruleUpdate=new RegExp(String.raw`^${updateVerb}\s+(?:${followThreshold}|${followDiscount}|${followCondition}|the condition (?:of|for)|kushtin e|la condition du|the threshold (?:of|for)|kufirin e rregullit t[eë]|kufirin e|le seuil du|the discount (?:of|for)|zbritjen e|uljen e|la r[eé]duction du)(?=\s|$)`,'iu');
 if(ruleUpdate.test(command))return {kind:'calculation-rule',naturalRule:{type:'clarify'}};
 return null;
}
const messages={
 en:{clarify:'Specify the calculator, the input and comparison, the numeric threshold, and the discount or surcharge amount with % or a currency. No formula was changed.',target:'Name an existing calculator and its page if there is more than one.',field:'Which calculator input should decide this rule? Use its name or field identifier.',condition:'Specify an unambiguous numeric threshold (no thousands separators) and comparison, such as at least five.',unit:'The unit does not match the saved input. Specify its actual unit or use a bare number; no unit conversion is assumed.',amount:'Specify an unambiguous positive adjustment (no thousands separators), up to 100% for discounts.',replace:'This calculator already has a condition. Say replace the rule with the new discount or change its threshold/discount explicitly.',discount:'The current rule is not a recognizable percentage discount. Specify the new rule explicitly instead.',missing:'There is no existing conditional rule to update.',invalid:'The rule cannot be represented without losing existing inputs.'},
 sq:{clarify:'Jep kalkulatorin, fushën dhe krahasimin, kufirin numerik dhe shumën e uljes ose shtesës me % ose monedhë. Nuk u ndryshua formula.',target:'Përcakto kalkulatorin ekzistues dhe faqen nëse ka më shumë se një.',field:'Cila fushë e kalkulatorit duhet të vendosë kushtin? Jep emrin ose identifikuesin e fushës.',condition:'Jep një kufi numerik pa ndarës mijëshe dhe krahasimin, p.sh. të paktën pesë.',unit:'Njësia nuk përputhet me fushën e ruajtur. Jep njësinë e saj ose vetëm numrin; nuk bëhet konvertim automatik.',amount:'Jep një ndryshim pozitiv pa ndarës mijëshe, deri në 100% për uljet.',replace:'Kalkulatori ka tashmë një kusht. Shkruaj zëvendëso rregullin me uljen e re ose ndrysho kufirin/zbritjen shprehimisht.',discount:'Rregulli aktual nuk është një ulje e njohur me përqindje. Përcakto rregullin e ri shprehimisht.',missing:'Nuk ka rregull ekzistues me kusht për t’u ndryshuar.',invalid:'Rregulli nuk mund të ndërtohet pa humbur fushat ekzistuese.'},
 fr:{clarify:'Précisez le calculateur, le champ et sa comparaison, le seuil numérique et la réduction ou le supplément en % ou en devise. Aucune formule modifiée.',target:'Indiquez le calculateur existant et sa page s’il existe en double.',field:'Quel champ du calculateur doit déterminer la règle ? Indiquez son nom ou son identifiant.',condition:'Indiquez un seuil numérique sans séparateur de milliers et une comparaison, par exemple au moins cinq.',unit:'L’unité ne correspond pas au champ enregistré. Précisez son unité ou donnez le nombre seul ; aucune conversion automatique.',amount:'Indiquez un ajustement positif sans séparateur de milliers, de 100 % maximum pour une réduction.',replace:'Ce calculateur a déjà une condition. Demandez explicitement de remplacer la règle ou de modifier son seuil ou sa réduction.',discount:'La règle actuelle n’est pas une réduction en pourcentage identifiable. Précisez la nouvelle règle.',missing:'Il n’existe aucune règle conditionnelle à modifier.',invalid:'Cette règle ne peut pas être représentée sans perdre les champs existants.'}
};
const reject=(lang,reason,choices=[])=>{throw clarificationError([messages[lang][reason]+(choices.length?' '+choices.slice(0,6).join(' · '):'')])};
const aliases=[
 ['hours','hour','visit hours','ore','oret','numri i oreve','koha','heures',"nombre d'heures","nombre d’heures",'nombre d heures','duree'],
 ['quantity','qty','units','unit count','sasi','sasia','numri i artikujve','quantite','nombre d unites'],
 ['guests','guest count','people','persona','numri i personave','mysafire','personnes','nombre de personnes'],
 ['age','mosha','age'],
 ['rate','hourly rate','tarifa','tarifa per ore','taux','tarif horaire'],
 ['price','unit price','cmim','cmimi','cmimi per njesi','prix','prix unitaire'],
 ['amount','shuma','montant']
].map(group=>new Set(group.map(fold)));
function resolveField(record,name,language){
 const n=fold(name),exact=record.fields.filter(f=>fold(f.key)===n||fold(f.label)===n);
 if(exact.length===1)return exact[0].key;if(exact.length>1)reject(language,'field',record.fields.map(f=>f.key+' = '+f.label));
 const concept=aliases.filter(a=>a.has(n)),unit=fieldNameUnit(name);
 const matches=record.fields.filter(f=>concept.length===1&&(concept[0].has(fold(f.key))||concept[0].has(fold(f.label)))||unit&&inputUnit(f)===unit);
 if(matches.length!==1)reject(language,'field',record.fields.map(f=>f.key+' = '+f.label));
 return matches[0].key;
}
function calculator(files,rule,language,focus){
 const entries=[];
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
  const inventory=calculationImpactInventory(files,path);if(!inventory.complete)reject(language,'target');
  entries.push(...inventory.records.map(r=>({...r,path})));
 }
 let path,name=rule.name;
 if(rule.followup){if(!focus||focus.kind!=='section')reject(language,'target');path=focus.path;name=focus.name}
 else if(rule.page){try{path=resolveAssistantPage(files,rule.page)}catch{reject(language,'target')}}
 const matches=entries.filter(r=>(!path||r.path===path)&&(!name||fold(r.title)===fold(name)));
 if(matches.length!==1||!matches[0].runtimeLinked)reject(language,'target',entries.map(r=>r.title+' ('+r.path+')'));
 return matches[0];
}
function verifyUnit(record,key,unit,language){
 if(!unit)return;
 const field=record.fields.find(f=>f.key===key);
 if(!field||!matchesBusinessUnit(field,unit))reject(language,'unit',field?[field.key+' = '+field.label]:[]);
}
function thresholdOk(n){return Number.isFinite(n)&&Math.abs(n)<=1e9}
function amountOk(n,isPercent,isSurcharge){return Number.isFinite(n)&&n>0&&n<=1e9&&(!isPercent||n<=100||isSurcharge)}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Describe a recognized adjustment from actual postfix bytes, not its prompt.
export function describeBusinessAdjustment(program){
 const yes=program?.yes,no=program?.no;if(!isConditionalProgram(program)||!Array.isArray(yes)||!Array.isArray(no)||yes.length!==no.length+2||!same(yes.slice(0,-2),no))return null;
 const n=yes.at(-2),op=yes.at(-1);if(typeof n!=='number'||!Number.isFinite(n))return null;
 if(op==='*'&&n>=0&&n!==1){const amount=Number((Math.abs(n-1)*100).toFixed(6));return amount>0&&amount<=1e9?{kind:n<1?'discount':'surcharge',unit:'percent',amount}:null}
 if((op==='+'||op==='-')&&n>0&&n<=1e9)return {kind:op==='-'?'discount':'surcharge',unit:'amount',amount:n};
 return null;
}

export function resolveNaturalRule(files,op,language,focus){
 const rule=op.naturalRule;if(!rule)return op;
 if(rule.type==='clarify')reject(language,'clarify');
 const r=calculator(files,rule,language,focus),old=r.formula;
 let program;
 if(rule.type==='create'){
  const conditions=rule.conditions??[rule];if(conditions.some(c=>!thresholdOk(c.threshold)||!c.compare))reject(language,'condition');
  if(!amountOk(rule.amount,rule.percent,rule.surcharge))reject(language,'amount');
  const resolved=conditions.map(c=>{const field=resolveField(r,c.field,language);verifyUnit(r,field,c.thresholdUnit,language);return {field,compare:c.compare,threshold:c.threshold}});
  if(isConditionalProgram(old)&&!rule.replace)reject(language,'replace');
  const base=structuredClone(isConditionalProgram(old)?old.no:old);
  const direction=rule.surcharge?1:-1;
  const yes=rule.percent?[...base,Number((1+direction*rule.amount/100).toPrecision(12)),'*']:[...base,rule.amount,rule.surcharge?'+':'-'];
  program={...(rule.conditions?{version:2,mode:rule.mode,conditions:resolved}:{version:1,...resolved[0]}),yes,no:base,...(old?.show?{show:structuredClone(old.show)}:{})};
 }else{
  if(!isConditionalProgram(old))reject(language,'missing');program=structuredClone(old);
  if(rule.type==='threshold'||rule.type==='condition'){if(old.version===2)throw clarificationError([{en:'This rule has two conditions. Replace the rule explicitly with both conditions so neither is lost.',sq:'Ky rregull ka dy kushte. Zëvendëso rregullin duke përcaktuar të dy kushtet që të mos humbasë asnjëri.',fr:'Cette règle a deux conditions. Remplacez-la en précisant les deux conditions pour ne perdre aucune.'}[language]]);if(!thresholdOk(rule.threshold)||rule.type==='condition'&&!rule.compare)reject(language,'condition');verifyUnit(r,old.field,rule.thresholdUnit,language);program.threshold=rule.threshold;if(rule.type==='condition')program.compare=rule.compare}
  else{
   if(!amountOk(rule.amount,true,false))reject(language,'amount');
   const previous=describeBusinessAdjustment(old);if(previous?.kind!=='discount'||previous.unit!=='percent')reject(language,'discount');
   program.yes=[...old.no,Number((1-rule.amount/100).toPrecision(12)),'*'];
  }
 }
 if(!programUsesFields(program,r.fields.map(f=>f.key)))reject(language,'invalid');
 return {kind:'calculation-rule',name:r.title,page:r.path,resolvedProgram:program,...(rule.show?{show:rule.show}:{})};
}
