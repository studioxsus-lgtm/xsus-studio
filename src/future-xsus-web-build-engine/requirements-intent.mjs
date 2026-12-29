// Evidence-bounded instruction interpretation. The semantic cores still review
// the original request; this layer never invents factual content or claims model learning.
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/gu,"'");
const blank=s=>s.replace(/[^\n]/g,' ');
const quoted=/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu;
const copyLine=/^\s*[-*]?\s*(?:heading|headline|title|text|body|description|subtitle|entry|entr[eé]e|item|card|question|event|button|cta|project name|titulli|titull|teksti|tekst|pershkrim(?:i)?|nentitulli|artikull|karte|pyetje|aktivitet|buton|emri i projektit|titre|texte|description|sous-titre|element|carte|evenement|bouton|nom du projet)\s*:/iu;
const fields={
 contact:'(?:contact\\s+forms?|forms?\\s+for\\s+contact|formular(?:e|in|in e)?\\s+(?:te\\s+)?kontakt\\w*|formulaires?\\s+de\\s+contact)',
 booking:'(?:online\\s+)?(?:booking\\s+forms?|reservation\\s+requests?|reservation\\s+forms?|bookings?|reservations?|appointments?|kerkes\\w*\\s+(?:per\\s+)?rezervim\\w*|rezervim\\w*|formular\\w*\\s+(?:te\\s+)?rezervim\\w*|takim\\w*|rendez-vous|prise\\s+de\\s+rendez-vous|reservations?\\s+en\\s+ligne)',
 catalog:'(?:online\\s+)?(?:catalog(?:ue)?\\w*|products?\\s+catalog(?:ue)?|katalog\\w*|katalog\\w*\\s+(?:te\\s+)?produkt\\w*|produits?\\s+du\\s+catalogue)',
 orders:'(?:online\\s+)?(?:order\\s+requests?|orders?|checkout|porosi\\w*|kerkes\\w*\\s+(?:per\\s+)?porosi\\w*|commandes?(?:\\s+en\\s+ligne)?)',
 payments:'(?:(?:online|card|electronic)\\s+)?(?:payments?|payments?\\s+online|card\\s+payments?|pagesa\\w*(?:\\s+(?:online|me\\s+karte))?|paiements?(?:\\s+(?:en\\s+ligne|par\\s+carte))?|payment\\s+gateway|stripe|paypal)',
 gallery:'(?:gallery|photo\\s+gallery|galeri\\w*|galerie(?:\\s+photos?)?)',
 announcements:'(?:announcements?|promotions?|njoftim\\w*|reklam\\w*|annonces?|publicite)',
 ticketSales:'(?:ticket\\s+sales?|sales?\\s+of\\s+tickets?|shit\\w*\\s+(?:(?:e|te|se)\\s+)?bilet\\w*|vente\\s+(?:de\\s+)?billets?)',
 pasta:'(?:pastas?|pates?|makarona\\w*)',
 pizza:'(?:pizzas?|pica\\w*|picat)',
 desserts:'(?:desserts?|embelsir\\w*)'
};
const prefix='(?:(?:any|a|an|the|nje|te|les?|des|du|un|une)\\s+)?';
const endings='(?=\\s|$|[,;.!?])';
const matchTopic=(raw)=>{
 let text=raw.trim().replace(/^(?:online\s+|any\s+|a\s+|an\s+|the\s+|nje\s+|les?\s+|des\s+|du\s+|un\s+|une\s+)/u,'');
 // longest match wins; e.g. ticket sales is not an ordinary order.
 let sorted=Object.entries(fields).map(([k,p])=>[k,new RegExp('^'+prefix+p+endings,'u').exec(text)]).filter(x=>x[1]).sort((a,b)=>b[1][0].length-a[1][0].length);
 if(!sorted.length)return null;
 const [key,m]=sorted[0];return {key,rest:text.slice(m[0].length).trim()};
};
const negative=/\b(?:do not\s+(?:add|include|enable|allow|use|activate)|don't\s+(?:add|include|enable|allow|use|activate)|no|without|exclude|omit|disable|never\s+(?:add|enable|allow)|mos\s+(?:shto|perfshi|aktivizo|lejo|vendos|perdor)|nuk\s+dua|pa|perjashto|hiq|sans|pas\s+de|ne\s+pas\s+(?:ajouter|activer|inclure|autoriser)|n'ajoutez\s+pas|n'activez\s+pas|n'incluez\s+pas|exclure|desactiver)\s+/gu;
const positive=/\b(?:add|include|enable|allow|activate|must\s+(?:include|have|support)|i\s+want|we\s+want|provide|shto|perfshi|aktivizo|lejo|dua|duhet\s+(?:te\s+)?(?:kete|perfshije|perfshije|lejoje)|ajoutez|ajouter|incluez|inclure|activez|activer|autorisez|je\s+veux|doit\s+(?:inclure|avoir))\s+/gu;
const optional=/\b(?:maybe|perhaps|optionally|if\s+possible|if\s+needed|ndoshta|nese\s+(?:eshte\s+e\s+mundur|duhet)|opsionale|peut-etre|si\s+possible|si\s+necessaire|facultatif)\s+/gu;
const conditional=/^(?:only\s+(?:after|with|if)|subject\s+to|vetem\s+(?:pas|me|nese)|me\s+konfirmim|uniquement\s+(?:apres|avec|si)|sous\s+reserve)\b/u;
const informational=/^(?:only\s+(?:information|informational)|information\s+only|informational\s+only|vetem\s+informacion|vetem\s+informuese|uniquement\s+(?:des\s+)?informations?|a\s+titre\s+informatif)\b/u;
const splitList=s=>s.split(/\s+(?:and|or|dhe|ose|et|ou|ni)\s+|\s*,\s*/u).filter(x=>x.trim());
const scopedEnd=/^(?:for now|at the moment|yet|per momentin|tani per tani|pour le moment|pour l'instant|online|en ligne|at all|fare)(?:\s|$)/u;
const operations=new Set(['contact','booking','catalog','orders','payments']);
const features=new Set(['contact','booking','catalog','orders']);
function cleanInstruction(raw){
 return raw.split('\n').map(l=>copyLine.test(fold(l))?blank(l):l.replace(quoted,blank)).join('\n');
}
function splitClauses(s){
 return s.split(/(?:[.!?;\n]+|\s+(?:but|however|instead|por|ndersa|megjithate|mais|cependant|en revanche)\s+|\s+(?:and|dhe|et)\s+(?=(?:no\s|without\s|do not\s|don't\s|add\s|include\s|enable\s|mos\s|pa\s|shto\s|perfshi\s|aktivizo\s|sans\s|pas de\s|ajoutez\s|activez\s|incluez\s)))/u).map(x=>x.trim()).filter(Boolean)
}
const labels={
 en:{contact:'contact forms',booking:'reservation requests',catalog:'the catalog',orders:'order requests',payments:'online payments',gallery:'the gallery',announcements:'announcements',ticketSales:'ticket sales',pasta:'pasta',pizza:'pizza',desserts:'desserts'},
 sq:{contact:'formularët e kontaktit',booking:'kërkesat për rezervime',catalog:'katalogun',orders:'kërkesat për porosi',payments:'pagesat online',gallery:'galerinë',announcements:'njoftimet',ticketSales:'shitjen e biletave',pasta:'pastat',pizza:'picat',desserts:'ëmbëlsirat'},
 fr:{contact:'les formulaires de contact',booking:'les demandes de réservation',catalog:'le catalogue',orders:'les demandes de commande',payments:'les paiements en ligne',gallery:'la galerie',announcements:'les annonces',ticketSales:'la vente de billets',pasta:'les pâtes',pizza:'les pizzas',desserts:'les desserts'}
};
const ask={
 en:{conflict:x=>'You both requested and excluded '+x+'. Should it be included or excluded?',optional:x=>'Should '+x+' be enabled, or left out for now?',payment:'XSUS Web does not process online payments. Can the website use information or order requests without payment instead?',count:(n,m)=>'You requested '+n+' pages but listed '+m+'. Please specify the exact page list.',duplicate:'The page list contains repeated names. Please specify unique page names.',condition:x=>'The condition for '+x+' is not supported or is unclear. Please specify exactly how it should work.'},
 sq:{conflict:x=>'Kërkove dhe njëkohësisht përjashtove '+x+'. Duhet t’i përfshijmë apo t’i përjashtojmë?',optional:x=>'A dëshiron të aktivizosh '+x+', apo t’i lëmë jashtë për momentin?',payment:'XSUS Web nuk kryen pagesa online. A të vazhdojmë me informacion ose kërkesa për porosi pa pagesë online?',count:(n,m)=>'Kërkove '+n+' faqe, por rendite '+m+'. Përcakto listën e saktë të faqeve.',duplicate:'Lista përmban emra faqesh të përsëritur. Përcakto emra të ndryshëm.',condition:x=>'Kushti për '+x+' nuk mbështetet ose nuk është i qartë. Përcakto saktësisht si duhet të funksionojë.'},
 fr:{conflict:x=>'Vous demandez et excluez '+x+'. Faut-il les inclure ou les exclure ?',optional:x=>'Faut-il activer '+x+' ou les laisser de côté pour le moment ?',payment:'XSUS Web ne traite pas de paiements en ligne. Peut-on continuer avec des informations ou des demandes de commande sans paiement ?',count:(n,m)=>'Vous demandez '+n+' pages mais en listez '+m+'. Précisez la liste exacte.',duplicate:'La liste contient des noms de pages répétés. Précisez des noms distincts.',condition:x=>'La condition pour '+x+' est ambiguë ou non prise en charge. Précisez le fonctionnement souhaité.'}
};
// Recognize ordinary written counts in the three supported languages. The
// bounded vocabulary is intentional: unknown prose is not guessed as a count.
const countWords=[
 ['one','një','nje','un','une'],
 ['two','dy','deux'],['three','tri','tre','trois'],
 ['four','katër','kater','quatre'],['five','pesë','pese','cinq'],
 ['six','gjashtë','gjashte','six'],['seven','shtatë','shtate','sept'],
 ['eight','tetë','tete','huit'],['nine','nëntë','nente','neuf'],
 ['ten','dhjetë','dhjete','dix']
];
const countByWord=new Map(countWords.flatMap((words,i)=>words.map(w=>[fold(w),i+1])));
const countPattern='(?:\\d{1,2}|'+countWords.flat().join('|')+')';
const naturalHeader=new RegExp(String.raw`\b(?:(?:with|containing|including|me|avec|comprenant)\s+(?:(?:exactly|only|vet[eë]m|sakt[eë]sisht|exactement|seulement)\s+)?(?:(${countPattern})\s+)?(?:pages?|faqe|pages du site)|(?:exactly|only|vet[eë]m|sakt[eë]sisht|exactement|seulement)\s+(?:(${countPattern})\s+)?(?:pages?|faqe)|(${countPattern})\s+(?:pages?|faqe|pages du site))\s*:\s*`,'giu');
function splitNaturalPageNames(raw,count){
 // Quoted titles may contain conjunctions; unquoted last conjunction is a list
 // separator only when a declared count needs it. Never reinterpret arbitrary prose.
 const masked=raw.replace(quoted,m=>'\u0001'.repeat(m.length));
 let points=[...masked.matchAll(/[,;]/g)].map(m=>m.index);
 if(count&&points.length+1<count){
  const joins=[...masked.matchAll(/\s+(?:and|dhe|et)\s+/giu)];
  if(points.length+1+joins.length===count)points.push(...joins.map(m=>m.index));
 }
 points.sort((a,b)=>a-b);
 let names=[],start=0;
 for(const i of points){names.push(raw.slice(start,i));const sep=/^(?:[,;]|\s+(?:and|dhe|et)\s+)/iu.exec(raw.slice(i));start=i+(sep?.[0].length??1)}
 names.push(raw.slice(start));
 return names.map(x=>x.trim().replace(/^(?:and|dhe|et)\s+/iu,'').replace(/^["“«](.*)["”»]$/u,'$1').trim()).filter(Boolean);
}
export function naturalPageList(prompt){
 if(typeof prompt!=='string')return null;
 // Preserve explicit structured templates and their page fields.
 if(/^\s*(?:website pages|pages|faqet|faqet e website-it|pages du site|website structure|website sections|seksionet|struktura|structure du site)\s*:/imu.test(prompt))return null;
 const matches=[...prompt.replace(quoted,m=>'\u0001'.repeat(m.length)).matchAll(naturalHeader)];if(matches.length!==1)return null;
 const m=matches[0],rawCount=m[1]??m[2]??m[3],count=rawCount===undefined?null:countByWord.get(fold(rawCount))??Number(rawCount);
 const strict=count!==null||/\b(?:exactly|only|vet[eë]m|sakt[eë]sisht|exactement|seulement)\b/iu.test(m[0]);if(!strict)return null;
 let body=prompt.slice(m.index+m[0].length).split('\n')[0];const mask=body.replace(quoted,blank);
 const stop=mask.search(/[.!?;](?:\s|$)|\s+(?:but|por|mais)\s+|\s+(?:and|dhe|et)\s+(?=(?:no\s|without\s|mos\s|pa\s|sans\s|pas de\s))/iu);if(stop>=0)body=body.slice(0,stop);
 const names=splitNaturalPageNames(body,count);
 if(!names.length||names.length>30||names.some(n=>n.length>120||!/[\p{L}\p{N}]/u.test(n)||/[<>\u0000-\u001f]/u.test(n)))return null;
 return {names,count,strict:true,duplicate:new Set(names.map(x=>fold(x).trim())).size!==names.length};
}
export function analyzeWebsiteIntent(prompt,language='en'){
 if(typeof prompt!=='string'||prompt.length>12000||!Object.hasOwn(ask,language))throw TypeError('Invalid intent input');
 const excluded=new Set(),required=new Set(),maybe=new Set(),conditions=new Set(),informationalOnly=new Set(),evidence=[],positiveClauses=[];
 let unknownNegation=false;
 const record=(key,mode,text)=>{if(evidence.length<80)evidence.push({key,mode,clause:text.slice(0,240)})};
 const cleaned=fold(cleanInstruction(prompt));
 for(const clause of splitClauses(cleaned)){
  const negatives=[...clause.matchAll(negative)];
  const tail=negatives[0];const affirmative=tail?clause.slice(0,tail.index).trim():clause;
  if(affirmative)positiveClauses.push(affirmative);
  for(const n of negatives){
   const fragment=clause.slice(n.index+n[0].length);
   let recognized=false;
   for(const part of splitList(fragment)){
    const topic=matchTopic(part);if(!topic){unknownNegation=true;break}
    recognized=true;excluded.add(topic.key);record(topic.key,'exclude',part);
    if(topic.rest&&!scopedEnd.test(topic.rest)&&!conditional.test(topic.rest)&&!informational.test(topic.rest))unknownNegation=true;
   }
   if(!recognized)unknownNegation=true;
  }
  for(const m of [...affirmative.matchAll(optional),...affirmative.matchAll(positive)]){
   const frag=affirmative.slice(m.index+m[0].length);
   const isOptional=[...m[0].matchAll(optional)].length>0||/\b(?:maybe|perhaps|optionally|if possible|ndoshta|nese eshte e mundur|peut-etre|si possible)\b/u.test(affirmative.slice(0,m.index));
   const strip=frag.replace(/^(?:to\s+)?(?:add|include|enable|activate|shto|perfshi|aktivizo|ajouter|activer|inclure)\s+/u,'');
   const parts=splitList(strip);
   for(const part of parts){const topic=matchTopic(part);if(!topic)break;const {key,rest}=topic;
    if(informational.test(rest)){informationalOnly.add(key);record(key,'information_only',part);continue}
    if(isOptional){maybe.add(key);record(key,'optional',part);continue}
    required.add(key);record(key,'require',part);
    if(conditional.test(rest)){conditions.add(key);record(key,'condition',rest)}
   }
  }
  // An information-only qualifier can follow a named business feature without
  // a command verb, e.g. "reservations: information only".
  for(const [key,re] of Object.entries(fields)){
   const info=new RegExp('\\b'+re+'\\s*[:,-]?\\s+(?:information only|only information|vetem informacion|uniquement (?:des )?informations?)\\b','u');
   if(info.test(affirmative)){informationalOnly.add(key);record(key,'information_only',affirmative)}
  }
 }
 const list=naturalPageList(prompt),questions=[];
 for(const key of required)if(excluded.has(key)||informationalOnly.has(key)&&operations.has(key))questions.push(ask[language].conflict(labels[language][key]));
 for(const key of maybe)if(operations.has(key)&&!required.has(key)&&!excluded.has(key))questions.push(ask[language].optional(labels[language][key]));
 if(required.has('orders')&& (excluded.has('catalog')||informationalOnly.has('catalog')))questions.push(ask[language].conflict(labels[language].catalog));
 if(required.has('payments')&&!excluded.has('payments'))questions.push(ask[language].payment);
 for(const key of conditions)if(operations.has(key)&&!excluded.has(key)){
  const ev=evidence.filter(e=>e.key===key&&e.mode==='condition').map(e=>e.clause).join(' ');
  // The actual booking/request feature supports manual owner confirmation only.
  if(!['booking','orders'].includes(key)||! /\b(?:owner|administrator|pronari|pronarit|administratori|administratorit|proprietaire|administrateur)\b/u.test(ev)||! /\b(?:confirm\w*|konfirm\w*|confirm\w*)\b/u.test(ev))questions.push(ask[language].condition(labels[language][key]));
 }
 if(list?.duplicate)questions.push(ask[language].duplicate);
 if(list?.count!==null&&list?.count!==undefined&&list.count!==list.names.length)questions.push(ask[language].count(list.count,list.names.length));
 const disabled=[...new Set([...excluded,...informationalOnly])].filter(k=>features.has(k));
 return {version:'1.0.0',required:[...required],excluded:[...excluded],optional:[...maybe],informationalOnly:[...informationalOnly],disabled,conditions:[...conditions],unknownNegation,positivePrompt:positiveClauses.join('. '),pageList:list,evidence,questions:[...new Set(questions)].slice(0,10)};
}
export function clarificationQuestions(result){
 if(result?.status!=='clarification_required')return null;
 if(!Array.isArray(result.questions)||!result.questions.length||result.questions.length>10||result.questions.some(q=>typeof q!=='string'||!q.trim()||q.length>1000))throw Error('Invalid clarification');
 return result.questions.map(q=>q.trim());
}
export function clarificationError(questions){
 const e=Error('Clarification required');e.questions=clarificationQuestions({status:'clarification_required',questions});return e;
}
