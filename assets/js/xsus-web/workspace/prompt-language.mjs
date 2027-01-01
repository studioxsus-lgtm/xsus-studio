import {suggestProjectIdentity} from './project-identity.mjs?v=37';
// Preserve an explicit language choice; only infer a language from a clear request.
export function inferWebsiteLanguage(prompt,fallback='en'){
 const declared=String(prompt).match(/^\s*Website language:\s*(English \(en\)|Albanian \(sq\)|French \(fr\))\s*\.\s*(?:\r?\n|$)/i);
 if(declared)return declared[1].slice(-3,-1).toLowerCase();
 const text=String(prompt).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const tests={sq:/\b(?:me bej|me krijo|krijo|nderto|zhvillo|dua nje|faqe interneti|ku shfaqen|biletat|shitjet|nje website)\b/g,fr:/\b(?:cree|creez|creer|construis|construire|je veux|site web pour|billets|vente de billets|un site)\b/g,en:/\b(?:create|build|make me|design|website for|ticket sales|make a website)\b/g};
 const scores=Object.entries(tests).map(([k,re])=>[k,(text.match(re)||[]).length]).sort((a,b)=>b[1]-a[1]);
 return scores[0][1]>0&&scores[0][1]>scores[1][1]?scores[0][0]:fallback;
}
export function suggestWebsiteName(prompt,language='en'){return suggestProjectIdentity(prompt,language)}
