import {normalizeHospitalityPhrase} from './adaptive-design.mjs';
import {declaredProjectName} from './structured-brief.mjs';
import {extractNaturalProjectName} from './natural-project-name.mjs';
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const labels={
 museum:{sq:'Muzeu',en:'Museum',fr:'Musée'},
 restaurant:{sq:'Restoranti',en:'Restaurant',fr:'Restaurant'},
 italian:{sq:'Restorant italian',en:'Italian restaurant',fr:'Restaurant italien'},
 retail:{sq:'Dyqani',en:'Shop',fr:'Boutique'},
 portfolio:{sq:'Portofoli',en:'Portfolio',fr:'Portfolio'},
 clinic:{sq:'Klinika',en:'Clinic',fr:'Clinique'},
 professional:{sq:'Shërbime profesionale',en:'Professional services',fr:'Services professionnels'},
 education:{sq:'Shkolla',en:'School',fr:'École'},
 hospitality:{sq:'Hoteli',en:'Hotel',fr:'Hôtel'},
 appointments:{sq:'Rezervime takimesh',en:'Appointments',fr:'Rendez-vous'},
 unknown:{sq:'Website i ri',en:'New website',fr:'Nouveau site'}
};
const sectors=[
 ['museum',/\b(?:muze\w*|museum\w*|musee\w*)\b/u],
 ['restaurant',/\b(?:restorant\w*|restaurant\w*|ristorante|pizzeri\w*|piceri\w*|bistro\w*|brasserie\w*)\b/u],
 ['retail',/\b(?:dyqan\w*|butik\w*|boutique\w*|e-commerce|ecommerce|online shop|online store|(?:clothing|fashion|apparel|electronics|technology) (?:shop|store)|magasin\w*)\b/u],
 ['portfolio',/\b(?:portofol\w*|portfolio\w*|photographer\w*|fotograf\w*|photographe\w*)\b/u],
 ['clinic',/\b(?:klinik\w*|clinic\w*|clinique\w*|dentist\w*|dentiste\w*)\b/u],
 ['professional',/\b(?:avokat\w*|law firm|law office|legal practice|legal advisory firm|legal consultancy|lawyer(?: office)?|cabinet d.avocats|cabinet juridique|cabinet de conseil juridique|studio ligjor\w*|accounting firm|accountancy firm|cabinet comptable|studio kontabiliteti|consulting|konsulenc\w*)\b/u],
 ['education',/\b(?:shkoll\w*|school\w*|ecole\w*|universitet\w*|universit\w*|academy\w*|akademi\w*)\b/u]
];
const extraSectors=[
 ['hospitality',/\b(?:hotel\w*|resort\w*|guesthouse\w*|bujtin\w*|auberge\w*)\b/u],
 ['appointments',/\b(?:salon\w*|berber\w*|barber\w*|coiffeur\w*|parukeri\w*|spa|appointment booking|rezervim\w*\s+(?:te\s+)?takim\w*|prise de rendez-vous)\b/u]
];
export function suggestProjectIdentity(prompt,language='en'){
 const raw=String(prompt).trim(),s=normalizeHospitalityPhrase(fold(raw));
 const declared=declaredProjectName(raw);if(declared)return declared;
 const natural=extractNaturalProjectName(raw);if(natural)return natural.name;
 const explicit=raw.match(/(?:\bme\s+emrin|\bquajtur|\bnamed|\bcalled|\bnomm[ée]e?|\bappel[ée]e?)\s+["“«]([^"”»\n]{1,70})["”»]/iu);
 if(explicit&&/^[\p{L}\p{N}][\p{L}\p{N} .&’'\-]{0,69}$/u.test(explicit[1].trim()))return explicit[1].trim();
 const first=raw.split(/[\r\n]/u).find(line=>line.trim())??'';
 const appositive=first.match(/^(?:[Cc]reate|[Bb]uild|[Dd]esign|[Mm]ake|[Kk]rijo|[Nn]dërto|[Nn]derto|[Cc]réez|[Cc]reez|[Cc]réer|[Cc]onstruisez)\b[^;\n]{0,100}?\b(?:for|për|per|pour)\s+([\p{Lu}\p{N}][\p{L}\p{N} .&’'\-]{1,69}),\s+(?:a|an|një|nje|un|une)\s+\p{L}/u);
 if(appositive&&appositive[1].trim().split(/\s+/u).every(w=>/^[\p{Lu}\p{N}]/u.test(w)||/^(?:&|and|et|dhe|de|du|of|the)$/u.test(w)))return appositive[1].trim();
 let matches=sectors.filter(([,re])=>re.test(s));if(/\b(?:not|without|mos|jo|pa|sans|pas de)\s+(?:\w+\s+){0,2}(?:restaurant\w*|restorant\w*|museum|muze\w*|shop|dyqan\w*|school|shkoll\w*)\b/u.test(s))matches=[];
 if(matches.length===0&&!/\b(?:not|without|mos|jo|pa|sans|pas de)\s+(?:\w+\s+){0,2}(?:hotel\w*|resort\w*|salon\w*|spa|appointment\w*|rezervim\w*)\b/u.test(s))matches=extraSectors.filter(([,re])=>re.test(s));
 let key=matches.length===1?matches[0][0]:'unknown';
 if(key==='restaurant'&&/\b(?:italian\w*|italien\w*|italian[ea]?)\b/u.test(s))key='italian';
 return labels[key][language]??labels[key].en;
}
export function normalizeProjectIdentity(name,prompt,language){
 const value=String(name).trim(),raw=String(prompt).trim();
 const declared=declaredProjectName(raw);if(declared)return declared;
 const natural=extractNaturalProjectName(raw);if(natural&&['New website','Website i ri','Nouveau site'].includes(value))return natural.name;
 // Compatibility with old clients that sent the first 65 characters of the prompt.
 return value===raw||value===raw.slice(0,65).trim()?suggestProjectIdentity(raw,language):value;
}


