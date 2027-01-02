// A name cue in a creation brief is not an edit command or a data field.
// Accept typographic quotation marks and a bounded terminal proper name;
// do not silently consume a trailing instruction as part of the name.
const nameCue=/(?:\bme\s+em(?:[ëe])?rin|\bme\s+em[ëe]r|\bquajtur|\bquhet|\bnamed|\bcalled|\bwith\s+(?:the\s+)?name|\bnomm[ée]e?|\bappel[ée]e?)(?:\s*:\s*|\s+)/giu;
const safe=/^[\p{L}\p{N}][\p{L}\p{N} .&’'\-]{0,69}$/u;
const titleWord=/^[\p{Lu}\p{N}][\p{L}\p{N}'’\-]*$/u;
const conjunction=/^(?:&|and|et|dhe|de|du|des|of|the|la|le|i|e)$/u;
const reserved=/\b(?:with|include|enable|allow|add|without|no|not|only|create|generate|pages?|section|booking|reservations?|payment|calculator|price|photos?|images?|please|want|should|our|my|me|pa|mos|jo|vetem|dua|duhet|foto|imazhe|krijo|gjenero|shto|perfshi|aktivizo|rezervime|formular|cmime|faqet|seksion|avec|sans|pas|uniquement|ajoutez|inclure|reservation|paiement|images?|photos?|veuillez|doit|pages|rubrique)\b/u;
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const trailer=/(?:[.;\n]\s*|\s*\n\s*)(?:(?:no online payments|without online payments|pa pagesa online|sans paiements? en ligne)|(?:website language|language|gjuha(?: e website-it)?|gjuhe|gjuhë|langue(?: du site)?)\s*:?\s*(?:albanian|english|french|shqip|anglisht|frengjisht|frëngjisht|albanais|anglais|francais|français|sq|en|fr)(?:\s*\((?:sq|en|fr)\))?)\s*[.!]?\s*$/iu;
export function stripBriefTrailingPreferences(prompt){
 let value=String(prompt??'').trim();
 // Only complete explicit language/payment preference clauses are removable.
 for(let i=0;i<4;i++){const m=trailer.exec(value);if(!m)break;value=value.slice(0,m.index).trimEnd();}
 return value;
}
export function extractNaturalProjectName(prompt){
 const first=stripBriefTrailingPreferences(prompt).split(/\r?\n/u)[0]?.trim()??'';
 const cues=[...first.matchAll(new RegExp(nameCue.source,nameCue.flags))];
 if(cues.length!==1)return null;
 const m=cues[0],tail=first.slice(m.index+m[0].length).trim();
 const q=/^(?:"([^"\n]{1,70})"|“([^”\n]{1,70})”|„([^“\n]{1,70})“|«\s*([^»\n]{1,70}?)\s*»|'([^'\n]{1,70})'|‘([^’\n]{1,70})’)(?=\s|[.!?,;:]|$)/u.exec(tail);
 if(q){const name=q.slice(1).find(x=>x!==undefined)?.trim();if(name&&safe.test(name))return {name,span:m[0]+q[0],quoted:true};return null;}
 // Without quotes, require a proper-name shaped last phrase (or a brief lowercase name), with no trailing
 // operations or conjunction introducing an instruction. Capitalization is
 // evidence, not a sector classifier, and quoted lowercase brands still work.
 const terminal=tail.replace(/[.!?]+$/u,'').trim();
 if(!safe.test(terminal)||terminal.includes('.')||reserved.test(fold(terminal)))return null;
 const parts=terminal.split(/\s+/u);
 const proper=parts.length<=9&&titleWord.test(parts[0])&&titleWord.test(parts.at(-1))&&parts.every(x=>titleWord.test(x)||conjunction.test(x));
 const lower=parts.length<=3&&parts.every(x=>/^[\p{Ll}\p{N}][\p{Ll}\p{N}'’\-]*$/u.test(x)&&!conjunction.test(x));
 if(!proper&&!lower)return null;
 return {name:terminal,span:m[0]+terminal,quoted:false};
}
