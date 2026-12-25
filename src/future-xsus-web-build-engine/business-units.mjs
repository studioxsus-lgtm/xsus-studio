// Match the literal unit to the authoritative input. Never infer a conversion,
// use output currency as an input currency, or silently strip a mismatched unit.
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[’']/gu,' ').replace(/\s+/gu,' ');
const groups=[
 ['hour','hours|hour|hrs|hr|h|orë|orët|heure|heures','visit hours|working hours|hours worked|orët e punës|orët e vizitës|heures de travail|number of hours|duration hours|duration_hours|numri i orëve|numri i oreve|nombre d’heures|nombre d heures'],
 ['minute','minutes|minute|mins|min|minutë|minuta|minutat','duration minutes|duration_minutes|minutes spent|number of minutes|numri i minutave|nombre de minutes'],
 ['day','days|day|ditë|ditët|jour|jours','number of days|numri i ditëve|nombre de jours'],
 ['person','people|person|persons|personë|persona|personnes|personne|guests|guest|mysafirë|mysafir','guest count|number of guests|number of people|numri i personave|numri i mysafirëve|nombre de personnes'],
 ['visitor','visitors|visitor|vizitor|vizitorë|visiteur|visiteurs','visitor count|number of visitors|numri i vizitorëve|totali i vizitorëve|nombre de visiteurs'],
 ['ticket','tickets|ticket|biletë|bileta|biletat|billet|billets','ticket count|number of tickets|numri i biletave|nombre de billets'],
 ['item','items|item|articles|article|artikuj|artikull','item count|number of items|numri i artikujve|nombre d articles'],
 ['unit','units|unit|njësi|njësitë|unité|unités','unit count|quantity|qty|sasi|sasia|quantité|nombre d unités'],
 ['year','years|year|vjet|vite|ans|an|année|années','number of years|numri i viteve|nombre d années'],
 ['month','months|month|muaj|mois','age months|age_months|number of months|numri i muajve|nombre de mois'],
 ['week','weeks|week|javë|javët|semaine|semaines','number of weeks|numri i javëve|nombre de semaines'],
 ['kg','kg|kilograms|kilogram|kilogramë|kilogrammes|kilogramme','weight kg|weight_kg|pesha në kg|poids en kg'],
 ['km','km|kilometers|kilometres|kilometër|kilometra|kilomètres|kilomètre','distance km|distance_km|distanca në km'],
 ['m','m|meters|metres|meter|metre|metër|metra|mètres|mètre','length m|length_m|distance m'],
 ['eur','EUR|€|euro|euros','price_eur|amount_eur|price EUR|amount EUR|çmimi në euro|shuma në euro|prix en euros|montant en euros'],
 ['percent','%|percent|percentage|për qind|përqind|pour cent','percentage input|përqindja|pourcentage']
];
const literal=new Map(),names=new Map();
for(const [kind,words,labels] of groups){for(const x of words.split('|')){literal.set(fold(x),kind);names.set(fold(x),kind)}for(const x of labels.split('|'))names.set(fold(x),kind)}
// Regex escapes literal tokens (including %) and supports diacritics AS WRITTEN;
// the resolver additionally folds case and accents without accepting new units.
const alternatives=groups.flatMap(([,words])=>words.split('|')).flatMap(s=>[s,s.normalize('NFD').replace(/\p{M}/gu,'')]).sort((a,b)=>b.length-a.length);
export const businessUnitPattern='(?:'+[...new Set(alternatives)].map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+')).join('|')+')';
export const literalUnit=s=>literal.get(fold(s));
export const fieldNameUnit=s=>names.get(fold(s));
const generic=new Set(['quantity','qty','sasi','sasia','quantite']);
function evidence(s){
 const text=fold(s),out=new Set();
 const full=names.get(text);if(full)out.add(full);
 const suffix=/^(.*?)\s*[([]\s*([^()[\]]+)\s*[)\]]$/u.exec(text)??/^(.*?)\s+(?:in|ne|en)\s+([^()[\]]+)$/u.exec(text);
 if(suffix){const unit=literal.get(suffix[2]),base=names.get(suffix[1].trim());if(!unit)return {units:out,unknown:true};out.add(unit);if(base&&base!=='unit'&&!['age','mosha'].includes(suffix[1].trim()))out.add(base)}
 // A rate denominated per hour is not a duration. Do not treat its
 // denominator as a value unit or accept a currency threshold by guessing.
 if(/(?:^|\s)(?:per|par|p[eë]r)\s+|\//u.test(text))return {units:out,unknown:true};
 return {units:out,generic:generic.has(text)};
}
export function inputUnit(field){
 const a=evidence(field.key),b=evidence(field.label);
 if(a.unknown||b.unknown)return null;
 const units=new Set([...a.units,...b.units]);
 // A generic quantity key is not a contradictory dimension when a
 // concrete unit is explicitly stated in the visible label.
 if(units.size>1&&units.has('unit')&&(a.generic&&b.units.size===1&&!b.units.has('unit')||b.generic&&a.units.size===1&&!a.units.has('unit')))units.delete('unit');
 return units.size===1?[...units][0]:null;
}
export function matchesBusinessUnit(field,unit){const wanted=literalUnit(unit);return !!wanted&&inputUnit(field)===wanted}
