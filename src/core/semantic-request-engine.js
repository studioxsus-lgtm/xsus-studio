/** XSUS AI V4 Phase III: bounded lexical-semantic request structure.
 * Evidence spans refer to original UTF-16 input. Never executes tasks. */
export const SEMANTIC_ENGINE_VERSION="1.0.0";
export const MAX_SEMANTIC_QUERY_LENGTH=8000;
const rules={
 en:{verbs:{summarize:"summarize|summarise",translate:"translate",compare:"compare",explain:"explain|describe|what is|what are",analyze:"analyze|analyse|evaluate",compose:"write|draft|create",reason:"calculate|solve",verify:"verify|check|validate",modify:"modify|edit|change|update|rewrite"},negative:/^(?:do not|don't|don’t|never)\s+/iu,polite:/^(?:please\s+|(?:can|could|would) you\s+)?/iu,boundary:/[;.!?\n]+|(?:^|[\s,])(?:and then|then|and|but|or)\s+/giu,relations:{sequence:"then|after that|before",comparison:"versus|compared with|compared to",contrast:"but|however|although",cause:"because|therefore",condition:"if|unless|provided that",alternative:"or"},constraints:{exclusion:"without|do not|don't|don’t|never",restriction:"only|at most|at least|exactly",preservation:"keep unchanged|preserve|without changing",format:"in a table|as a table|bullet points|as json|in json"}},
 sq:{verbs:{summarize:"përmblidh|permblidh",translate:"përkthe|perkthe",compare:"krahaso",explain:"shpjego|përshkruaj|pershkruaj|çfarë është|cfare eshte|çfarë janë|si funksionon",analyze:"analizo|vlerëso|vlereso",compose:"shkruaj|harto|krijo",reason:"llogarit|zgjidh",verify:"verifiko|kontrollo|valido",modify:"ndrysho|modifiko|përditëso|perditeso|rishkruaj|prek"},negative:/^mos\s+/iu,polite:/^(?:të lutem\s+|te lutem\s+|ju lutem\s+)?/iu,boundary:/[;.!?\n]+|(?:^|[\s,])(?:dhe pastaj|më pas|me pas|pastaj|dhe|por|ose)\s+/giu,relations:{sequence:"pastaj|më pas|me pas|para se",comparison:"krahasuar me|kundrejt",contrast:"por|megjithatë|megjithate",cause:"sepse|prandaj",condition:"nëse|nese",alternative:"ose"},constraints:{exclusion:"mos|pa",restriction:"vetëm|vetem|maksimumi|minimalisht|saktësisht|saktesisht",preservation:"ruaj|pa ndryshuar",format:"në tabelë|ne tabele|me pika|në json|ne json"}},
 fr:{verbs:{summarize:"résumez?|resumez?",translate:"traduis|traduisez",compare:"comparez?",explain:"expliquez?|décris|décrivez|qu['’]est-ce que|comment fonctionne",analyze:"analysez?|évaluez?|evaluez?",compose:"écris|ecris|écrivez|rédigez?|redigez?|créez?|creez?",reason:"calculez?|résous|résolvez",verify:"vérifiez?|verifiez?|contrôlez?|controlez?|validez?",modify:"modifiez?|changez?|réécris|réécrivez|mettez à jour"},negative:/^(?:ne\s+|n['’])/iu,polite:/^(?:s['’]il vous plaît\s*,?\s*|s['’]il te plaît\s*,?\s*)?/iu,boundary:/[;.!?\n]+|(?:^|[\s,])(?:et puis|ensuite|puis|et|mais|ou)\s+/giu,relations:{sequence:"ensuite|puis|avant de",comparison:"comparé à|par rapport à",contrast:"mais|cependant|pourtant",cause:"parce que|donc",condition:"si|sauf si",alternative:"ou"},constraints:{exclusion:"sans|ne",restriction:"seulement|uniquement|au maximum|au minimum|exactement",preservation:"conservez?|sans modifier",format:"en tableau|dans un tableau|en json|liste à puces"}}
};
function locale(value){const lang=typeof value==="string"?value.trim().toLowerCase().split("-")[0]:"";return Object.hasOwn(rules,lang)?lang:null}
function surface(input){
 const chars=input.split("");let quote=null;
 for(let i=0;i<chars.length;i++){
  const c=input[i],prev=input[i-1]??"",next=input[i+1]??"";
  if(quote){
   chars[i]=" ";
   if(c===quote&&prev!=="\\"&&!((c==="'"||c==="’")&&/[\p{L}\p{N}]/u.test(prev)&&/[\p{L}\p{N}]/u.test(next)))quote=null;
   continue;
  }
  if(c===":"){chars.fill(" ",i);break;}
  if(c.charCodeAt(0)===96||c==='"'||c==="“"||c==="«"||((c==="'"||c==="‘")&&!/[\p{L}\p{N}]/u.test(prev))){
   quote=({"“":"”","«":"»","‘":"’"})[c]??c;chars[i]=" ";
  }
 }
 return chars.join("");
}
function goalAt(text,start,r,lang){
 const offset=start+text.slice(start).match(/^\s*/u)[0].length;
 let rest=text.slice(offset),skip=rest.match(r.polite)?.[0].length??0;
 rest=rest.slice(skip);
 const neg=rest.match(r.negative);
 if(neg){
  if(lang==="fr"&&!/\b(?:pas|jamais|plus)\b/iu.test(rest.slice(0,100)))return null;
  skip+=neg[0].length;rest=rest.slice(neg[0].length);
 }
 for(const [kind,words] of Object.entries(r.verbs)){
  const m=rest.match(new RegExp("^(?:"+words+")(?![\\p{L}\\p{M}\\p{N}])","iu"));
  if(m)return {kind,polarity:neg?"excluded":"requested",start:offset,end:offset+skip+m[0].length};
 }
 return null;
}
function signals(text,patterns){
 const found=[];
 for(const [kind,words] of Object.entries(patterns)){
  for(const m of text.matchAll(new RegExp("(?<![\\p{L}\\p{M}\\p{N}])(?:"+words+")(?![\\p{L}\\p{M}\\p{N}])","giu"))){
   if(found.length>=32)break;
   found.push(Object.freeze({kind,start:m.index,end:m.index+m[0].length}));
  }
 }
 return Object.freeze(found.sort((a,b)=>a.start-b.start||a.end-b.end));
}
export function analyzeSemanticRequest({query,language}={}){
 const lang=locale(language);
 const valid=typeof query==="string"&&query.length<=MAX_SEMANTIC_QUERY_LENGTH&&Boolean(query.trim())&&Boolean(lang);
 const goals=[];
 let relations=Object.freeze([]),constraints=Object.freeze([]);
 if(valid){
  const r=rules[lang],text=surface(query),starts=[{start:0,delimiter:""}];
  for(const m of text.matchAll(r.boundary)){
   if(starts.length>=256)break;
   starts.push({start:m.index+m[0].length,delimiter:m[0].trim().toLowerCase()});
  }
  for(const {start,delimiter} of starts){
   if(goals.length>=12)break;
   const goal=goalAt(text,start,r,lang);
   if(!goal||goals.some(g=>g.start===goal.start))continue;
   if(goal.polarity==="requested"&&["excluded","uncertain"].includes(goals.at(-1)?.polarity)&&/^(?:and|or|dhe|ose|et|ou)$/u.test(delimiter))goal.polarity="uncertain";
   goals.push(Object.freeze(goal));
  }
  relations=signals(text,r.relations);constraints=signals(text,r.constraints);
 }
 return Object.freeze({version:SEMANTIC_ENGINE_VERSION,status:valid?(goals.length?"recognized":"unresolved"):"unavailable",language:lang,goals:Object.freeze(goals),relations,constraints,multipleGoals:goals.filter(g=>g.polarity==="requested").length>1,executionAuthorized:false});
}
export function summarizeSemanticRequest(input){
 const r=analyzeSemanticRequest(input);
 return Object.freeze({version:r.version,status:r.status,language:r.language,goals:Object.freeze(r.goals.map(({kind,polarity})=>Object.freeze({kind,polarity}))),relations:Object.freeze([...new Set(r.relations.map(x=>x.kind))]),constraints:Object.freeze([...new Set(r.constraints.map(x=>x.kind))]),multipleGoals:r.multipleGoals,executionAuthorized:false});
}
