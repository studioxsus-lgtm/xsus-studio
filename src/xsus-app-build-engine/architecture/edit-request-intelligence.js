const verbs={
 add:/^(?:add|shto|ajoute(?:r)?)\s+/iu,
 remove:/^(?:remove|delete|hiq|fshi|supprime(?:r)?)\s+/iu,
 update:/^(?:change|update|modify|ndrysho|përditëso|modifie(?:r)?|change(?:r)?)\s+/iu
};
const targets={page:/^(?:page|faqe|faqen|la page|une page)\s+/iu,component:/^(?:component|komponent|komponentin|composant|le composant)\s+/iu,design:/^(?:design|dizajn|dizajnin|le design)\s+/iu};
export function interpretEditRequest(prompt,{language="en"}={}){
 if(typeof prompt!=="string"||!prompt.trim()||prompt.length>20000||!["en","sq","fr"].includes(language))throw new TypeError("Invalid edit request");
 const clauses=prompt.trim().split(/[;\n]+/u).map(x=>x.trim()).filter(Boolean);
 if(clauses.length>50)throw new TypeError("Too many edit clauses");
 const operations=clauses.map(clause=>{
  const verb=Object.entries(verbs).find(([,pattern])=>pattern.test(clause));
  const remainder=verb?clause.replace(verb[1],""):"";
  const target=Object.entries(targets).find(([,pattern])=>pattern.test(remainder));
  const reference=target?remainder.replace(target[1],"").trim():"";
  const recognized=Boolean(verb&&target&&reference&&reference.length<=120&&!/[!?]/u.test(reference)&&! /\b(?:and|or|dhe|ose|et|ou)\b/iu.test(reference));
  return Object.freeze({clause,operation:recognized?verb[0]:null,targetType:recognized?target[0]:null,reference:recognized?reference:null,recognized,requiresApproval:true});
 });
 return Object.freeze({language,operations:Object.freeze(operations),reviewRequired:true,allRecognized:operations.every(o=>o.recognized),executed:false,contextVerified:false});
}
