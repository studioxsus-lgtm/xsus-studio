import {clarificationError} from './requirements-intent.mjs';

// A bounded edit plan, not free-form code execution. A command delimiter is
// recognized only outside quoted content; copy punctuation remains verbatim.
const starts=String.raw`(?:(?:then|now|pastaj|tani|puis|maintenant|ensuite|first|second|finally|fillimisht|ne fund|në fund|d'abord|enfin)\s*[:,]?\s+)*(?:(?:please|te lutem|të lutem|ju lutem|s'il vous pla[iî]t)\s*[, ]+)?(?:on\s+(?:(?:the|all)\s+)?pages?|n[eë]\s+(?:faqe[tn]|t[eë]\s+gjitha\s+faqet)|(?:te|tek)\s+(?:faqja|faqen|rubrika|rubrik[eë]n)|sur\s+(?:(?:la|les)\s+pages?|toutes\s+les\s+pages)|dans\s+(?:la|les)\s+pages?|b[eë]ji|apply|apliko|appliquez|d[eé]finissez|fixez|give|jep|allow|lejo|autorisez|increase|raise|reduce|decrease|lower|rrit(?:e)?|rris|rrit[eë]sh|ul(?:e|[ëe]sh)?|zvog[eë]lo|augmente(?:r|z)?|r[eé]dui(?:re|sez)|baisse(?:r|z)?|subtract|zbrit|soustra(?:ire|yez)|add|shto|shtoj|shtosh|ajoute(?:r|z)?|(?:show|display|shfaq|affiche(?:r|z)?)(?=\s+[-+]?\d+(?:[.,]\d+)?\s+(?:items|entries|artikuj|elemente|articles|entr[eé]es))|change|ndrysho|modifiko|modifie(?:r|z)?|changez|edit|modifier|rename|riem[ëe]rto(?:je)?|renomme(?:r|z)?|aktivizo|çaktivizo|caktivizo|enable|disable|active(?:r|z)?|désactive(?:r|z)?|set|vendos|move|place|leviz|lëviz|zhvendos(?:e)?|déplace(?:r|z)?|deplace(?:r|z)?|levize|lëvize|link|connect|lidhe|lidhi|relie(?:r|z)?|liez|make|bëje|beje|rendez|mettez|mettez-la|hiq|turn off|replace|zevend[eë]so|z[eë]vend[eë]so|remplace(?:r|z)?|duplicate|copy|kopjo|dyfisho|duplique(?:r|z)?|copiez|delete|remove|fshi(?:j|ji)?|supprime(?:r|z)?|create|build|krijo|nderto|ndërto|créez|creer|créer|could you|can you|would you|i want|i would like|a mund|dua|pouvez-vous|pourriez-vous|peux-tu|pourrais-tu|je voudrais|j[’']aimerais|do not|don't|mos|pa\s+ndryshuar|ne\s+pas|sans\s+modifier|ne\s+modifiez\s+pas|keep|retain|ruaj|mbaj|gardez|conservez)\b`;
const starter=new RegExp('^'+starts,'iu');
const join=new RegExp(String.raw`^\s+(?:(?:and|dhe|et)\s+(?:(?:then|pastaj|puis)\s+)?|(?:then|pastaj|puis)\s+)(?=${starts})`,'iu');
const bullet=/^(?:\d{1,2}[.)]|[-*•])\s+/u;
const transition=/^(?:first|second|finally|fillimisht|n[eë] fund|d'abord|ensuite|enfin)\s*[:,]?\s+/iu;
const quoteClose={ '"':'"', '“':'”', '«':'»' };
const question={
 en:i=>'Please clarify change '+i+'. No part of this request has been saved. Use quotation marks for exact replacement text.',
 sq:i=>'Sqaro ndryshimin '+i+'. Asnjë pjesë e kësaj kërkese nuk është ruajtur. Përdor thonjëza për tekstin e saktë.',
 fr:i=>'Précisez la modification '+i+'. Aucune partie de cette demande n’a été enregistrée. Utilisez des guillemets pour le texte exact.'
};
const unsupported=()=>{throw TypeError('Unsupported contextual edit')};
export function clarifyCompoundStep(language,index){throw clarificationError([question[language](index+1)])}
export function splitEditInstructions(prompt,language){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>12000)unsupported();
 const parts=[];let start=0,quote=null,structured=false;
 function append(end){
  let part=prompt.slice(start,end).trim();
  if(bullet.test(part)){structured=true;part=part.replace(bullet,'')}
  if(transition.test(part)){structured=true;part=part.replace(transition,'')}
  if(!part)unsupported();parts.push(part);
 }
 for(let i=0;i<prompt.length;i++){
  if(i===start){const marker=/^\s*(?:\d{1,2}[.)]|[-*•])\s+/u.exec(prompt.slice(i));if(marker){i+=marker[0].length-1;continue}}
  const c=prompt[i];if(quote){if(c===quote)quote=null;continue}
  if(Object.hasOwn(quoteClose,c)){quote=quoteClose[c];continue}
  let separator=null;
  const hard=/^(?:\s*;\s*|\r?\n+)/u.exec(prompt.slice(i));
  if(hard)separator={length:hard[0].length};
  else{
   // Sentence separators need a new supported action/wrapper, not ordinary
   // prose, a URL, a decimal, an HTML filename or punctuation inside quotes.
   const sentence=/^[.!?]+[ \t]+/u.exec(prompt.slice(i));
   if(sentence&&starter.test(prompt.slice(i+sentence[0].length))){
    structured=true;separator={length:sentence[0].length,sentence:true};
   }else{
    const j=join.exec(prompt.slice(i));if(j)separator={length:j[0].length};
   }
  }
  if(separator){
   // A period inside an unquoted explicit copy block may be punctuation or
   // an instruction. Require clear quoting rather than silently truncating it.
   if(separator.sentence){
    const previous=prompt.slice(start,i).trim();
    if(/:/u.test(previous)&&!/[”»"]$/u.test(previous))clarifyCompoundStep(language,parts.length);
   }
   append(i);start=i+separator.length;i=start-1;
  }
 }
 if(quote)unsupported();append(prompt.length);
 if(parts.length>8)unsupported();
 return {commands:parts,structured};
}
