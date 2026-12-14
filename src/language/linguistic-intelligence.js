/** XSUS AI V4 Phase II — bounded lexical evidence; not a full grammar parser.
 * Offsets are UTF-16 indices into the unchanged input. */
export const LINGUISTIC_ENGINE_VERSION="1.0.0";
export const MAX_LINGUISTIC_LENGTH=8000;
const languages=["sq","en","fr"];
const commands={
 sq:/^(?:vazhdo(?:je)?|sukses vazhdo|më shumë|me shume|përsërite|perserite|shpjegoje më shumë|shpjegoje me shume)$/,
 en:/^(?:go on|keep going|tell me more|more details|explain further|repeat that)$/,
 fr:/^(?:continuez|poursuivez|plus de détails|plus de details|expliquez davantage|répétez|repetez)$/
};
const markers={
 sq:{question:"çfarë cfare çka cka kush ku kur pse si sa cilin cila cilat",negation:"nuk mos",connector:"dhe ose por sepse nëse nese ndërsa ndersa"},
 en:{question:"what which who whom whose where when why how",negation:"not never don't doesn't didn't can't cannot won't isn't aren't wasn't weren't shouldn't",connector:"and or but because if although while however"},
 fr:{question:"qui quoi quel quelle quels quelles où quand pourquoi comment combien",negation:"ne pas jamais aucun aucune",connector:"et ou mais car parce si pourtant donc"}
};
function base(value){const key=typeof value==="string"?value.trim().toLowerCase().split("-")[0]:"";return languages.includes(key)?key:null}
function canonical(text){return text.normalize("NFC").toLowerCase().replace(/[’‘]/gu,"'").replace(/\s+/gu," ").trim()}
function commandKey(text){return canonical(text).replace(/[.!?…]+$/u,"").trim()}
export function identifyShortCommandLanguage(text){
 if(typeof text!=="string"||text.length>100)return null;
 return languages.find(lang=>commands[lang].test(commandKey(text)))??null;
}
export function resolveLinguisticLanguage({query,requestedLanguage,history=[],detect}={}){
 const explicit=base(requestedLanguage);
 const identify=text=>typeof text==="string"&&text.length<=MAX_LINGUISTIC_LENGTH?(identifyShortCommandLanguage(text)??(typeof detect==="function"?base(detect(text)):null)):null;
 const detected=identify(query);
 const result=(language,source)=>Object.freeze({language,source,detectedLanguage:detected??"und"});
 if(explicit)return result(explicit,"requested");
 if(detected)return result(detected,identifyShortCommandLanguage(query)?"short_command":"detected");
 if(typeof query==="string"&&query.length<=100&&/^(?:continue|ok|okay)$/u.test(commandKey(query))&&Array.isArray(history)){
  for(const message of history.slice(-20).reverse()){
   if(message?.role!=="user")continue;
   const previous=identify(message.content);
   if(previous)return result(previous,"conversation");
  }
 }
 return result("sq","default");
}
export function analyzeLinguisticText(input,{language}={}){
 const lang=base(language);
 const valid=typeof input==="string"&&input.length<=MAX_LINGUISTIC_LENGTH&&Boolean(input.trim())&&Boolean(lang);
 let wordCount=0,sentenceCount=0,questionCount=0,negationMarkers=0,connectorMarkers=0;
 const evidence=[];
 const add=(kind,start,end)=>{if(evidence.length<128)evidence.push(Object.freeze({kind,start,end}))};
 if(valid){
  for(const m of input.matchAll(/[\p{L}\p{M}\p{N}]+(?:['’‐‑-][\p{L}\p{M}\p{N}]+)*/gu)){
   wordCount++;
   const word=canonical(m[0]);
   for(const [kind,list] of Object.entries(markers[lang])){
    if(!list.split(" ").includes(word)&&!(kind==="negation"&&((lang==="fr"&&word.startsWith("n'"))||(lang==="sq"&&word.startsWith("s'")))))continue;
    if(kind==="negation")negationMarkers++;
    if(kind==="connector")connectorMarkers++;
    add(kind,m.index,m.index+m[0].length);
   }
  }
  for(const {segment,index} of new Intl.Segmenter(lang,{granularity:"sentence"}).segment(input)){
   if(!/[\p{L}\p{N}]/u.test(segment))continue;
   sentenceCount++;
   if(/[?？]\s*["'”’»)\]]*\s*$/u.test(segment)){questionCount++;add("question_sentence",index,index+segment.trimEnd().length)}
  }
 }
 evidence.sort((a,b)=>a.start-b.start||a.end-b.end);
 return Object.freeze({version:LINGUISTIC_ENGINE_VERSION,status:valid?"analyzed":"unavailable",language:lang,wordCount,sentenceCount,questionCount,negationMarkers,connectorMarkers,evidence:Object.freeze(evidence)});
}
export function summarizeLinguisticText(input,options){
 const {evidence,...summary}=analyzeLinguisticText(input,options);
 return Object.freeze(summary);
}
