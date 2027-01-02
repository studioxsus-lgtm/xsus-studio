// A short named-business brief delegates the initial information architecture.
// This is an inferred private draft, not a rewrite of explicit instructions.
// Never infer inventory, confirmed appointments, real prices or payments.
import {completionSector,isCompletionBrief} from './page-completion.mjs';
import {recognizeCreativeBusiness} from './creative-content.mjs';
import {parseFlexibleBrief} from './flexible-brief.mjs';
import {declaredProjectName} from './structured-brief.mjs';
import {extractNaturalProjectName,stripBriefTrailingPreferences} from './natural-project-name.mjs';
const rolesBySector={
 restaurant:['menu','gallery','booking'], bakery:['products','gallery'],
 retail:['products','gallery'], homegoods:['products','gallery'], fashion:['products','gallery'], tech:['products','gallery'],
 hospitality:['rooms','gallery','booking'], travel:['destinations','offers','booking'],
 auto:['services','booking'], bike:['services','booking'], 'bike-shop':['products','gallery'],
 cleaning:['services','gallery'], museum:['exhibitions','gallery'],
 architecture:['services','projects','gallery'], photography:['services','projects','gallery'],
 portfolio:['projects','gallery'], education:['courses','admissions'], professional:['services'],
 appointments:['services','booking'], florist:['products','gallery'], fitness:['services','booking']
};
const titles={
 en:{home:'Home',about:'About',menu:'Menu',gallery:'Gallery',booking:'Reservations',products:'Products',rooms:'Rooms',destinations:'Destinations',offers:'Offers',services:'Services',exhibitions:'Exhibitions',projects:'Projects',courses:'Courses',admissions:'Admissions',contact:'Contact'},
 sq:{home:'Kreu',about:'Rreth nesh',menu:'Menuja',gallery:'Galeria',booking:'Rezervime',products:'Katalogu',rooms:'Dhomat',destinations:'Destinacionet',offers:'Ofertat',services:'Shërbimet',exhibitions:'Ekspozitat',projects:'Projektet',courses:'Kurset',admissions:'Pranimet',contact:'Kontakt'},
 fr:{home:'Accueil',about:'À propos',menu:'Menu',gallery:'Galerie',booking:'Réservations',products:'Catalogue',rooms:'Chambres',destinations:'Destinations',offers:'Offres',services:'Services',exhibitions:'Expositions',projects:'Projets',courses:'Cours',admissions:'Admissions',contact:'Contact'}
};
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/gu,' ');
const create=/^(?:create|build|design|make|generate|krijo|nderto|bej|gjenero|creez|creer|construisez|concevez|generez|generer)\b/u;
const site=/\b(?:website|web|site|faqe)\b/u;
const paymentOnly=/^(?:no online payments|without online payments|pa pagesa online|sans paiements? en ligne)[.!]?$/iu;
const nameLine=/^(?:project name|emri i projektit|nom du projet)\s*:/iu;
const languageOnly=/^(?:website language|language|gjuha(?: e website-it)?|gjuhe|gjuhë|langue(?: du site)?)\s*:?\s*(?:albanian|english|french|shqip|anglisht|frëngjisht|frengjisht|albanais|anglais|français|francais|sq|en|fr)(?:\s*\((?:sq|en|fr)\))?[.!]?$/iu;
export function inferFirstDraftPlan(prompt,language,{fallbackName=null}={}){
 if(typeof prompt!=='string'||prompt.length>400||!titles[language]||!isCompletionBrief(prompt))return null;
 const lines=prompt.trim().split(/\r?\n/u).map(x=>x.trim()).filter(Boolean);
 const nameMatches=lines.filter(x=>nameLine.test(x));if(nameMatches.length>1)return null;
 const first=lines.filter(x=>!paymentOnly.test(x)&&!languageOnly.test(x)&&!nameLine.test(x));if(first.length!==1)return null;
 const opening=stripBriefTrailingPreferences(first[0]);
 const named=extractNaturalProjectName(opening),declared=declaredProjectName(prompt);
 if(!named&&!declared&&!fallbackName||named&&declared&&named.name!==declared)return null;
 let name=declared??named?.name??null;
 if(name&&!/^[\p{L}\p{N}][\p{L}\p{N} .&’'\-]{0,69}$/u.test(name.trim()))return null;
 const businessOpening=named?opening.replace(named.span,''):opening;
 const business=fold(businessOpening);
 if(!create.test(business)||!site.test(business))return null;
 // A single short business description only. Any further instructions, limits,
 // numbers, excluded features, or explicit structures use the existing parser.
 if(/[\d,:;!?()[\]"“«]/u.test(business)||/\.(?!\s*$)/u.test(business)||/\b(?:only|single|one.page|one|two|three|four|five|six|seven|eight|nine|ten|landing|static|informational|page|pages|section|sections|without|no|not|exclude|omit|optional|maybe|or|include|add|with|enable|allow|form|payment|price|calculator|booking|reservation|vetem|vetme|dy|tri|tre|kater|pese|gjashte|shtate|tete|nente|dhjete|statik\w*|informues\w*|faqet|seksion\w*|pa|mos|jo|ose|shto|perfshi|aktivizo|formular\w*|cmim\w*|rezervim\w*|une seule|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|statique|informatif|uniquement|sans|pas|ou|ajoutez|incluez|avec|page unique|pages|rubrique|formulaire|paiement|tarif|reservation)\b/u.test(business))return null;
 // Only recognize delegated business types; do not guess a generic site's pages.
 const sector=completionSector(businessOpening);if(sector==='generic')return null;
 const niche=recognizeCreativeBusiness(businessOpening)?.id;
 const specific=rolesBySector[niche]?niche:sector,roles=rolesBySector[specific];if(!roles)return null;
 // A nameless, known gym brief received with the generic UI project name
 // should still receive a useful draft rather than a fictional brand. Other
 // unnamed or customized briefs continue through their existing route policy.
 if(!name){if(specific!=='fitness'||!['Website i ri','New website','Nouveau site'].includes(fallbackName))return null;name={sq:'Palestër',en:'Fitness studio',fr:'Salle de sport'}[language];}
 name=name.trim();
 const labels=['home','about',...roles,'contact'].map(r=>titles[language][r]);
 const header={en:'Pages',sq:'Faqet',fr:'Pages'}[language];
 const flex=parseFlexibleBrief(prompt+'\n'+header+': '+labels.join(', '),language);
 if(!flex||flex.mode!=='pages'||flex.explicit||flex.entries.length!==labels.length)return null;
 return {name,sector:specific,flex};
}
