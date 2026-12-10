// Conservative evidence extraction, not a generative language model.
const RULES=Object.freeze({
 en:{negative:/\b(?:do not|don[’\']t|without|no need for|exclude|must not|never include)\b/iu,question:/\b(?:maybe|not sure|undecided|optional|if possible|preferably)\b/iu,required:/\b(?:must|required|mandatory|shall)\b/iu},
 sq:{negative:/\b(?:mos|pa|nuk dua|përjashto|nuk duhet)\b/iu,question:/\b(?:ndoshta|opsionale|e paqartë|nëse është e mundur|mundësisht)\b/iu,required:/\b(?:duhet|detyrimisht|patjetër)\b/iu},
 fr:{negative:/\b(?:sans|ne pas|exclure|pas de|ne doit pas|ne faut pas)\b/iu,question:/\b(?:peut-être|facultatif|incertain|si possible|de préférence)\b/iu,required:/\b(?:doit|obligatoire|impératif)\b/iu}
});
export function reviewRequestEvidence(prompt,language){
 if(typeof prompt!=="string"||!prompt.trim()||prompt.length>50000)throw new TypeError("Invalid semantic review prompt");
 if(!Object.hasOwn(RULES,language))throw new TypeError("Unsupported semantic review language");
 const rules=RULES[language];
 const clauses=prompt.split(/[;\n]+|[.!?]+(?=\s|$)/u).map(x=>x.trim()).filter(Boolean);
 if(clauses.length>500)throw new RangeError("Too many request clauses");
 const evidence=clauses.map((text,index)=>{
  const signals=[];
  if(rules.negative.test(text))signals.push("exclusion");
  if(rules.question.test(text))signals.push("uncertainty");
  if(rules.required.test(text))signals.push("mandatory");
  return Object.freeze({index,text,signals:Object.freeze(signals)});
 });
 return Object.freeze({version:"1.0.0",language,method:"lexical-evidence",evidence:Object.freeze(evidence),reviewRequired:evidence.some(x=>x.signals.includes("uncertainty")||x.signals.includes("exclusion"))});
}
