// V7 phase 1: evidence-bound visual business understanding. The output is
// presentation advice only. It never grants business capabilities or changes
// any content, money, inventory, customer data or accepted business rule.
import {inferPresentationProfile,presentationSectorConflict} from './adaptive-design.mjs';
import {naturalCreativeIntent} from './natural-intent.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const boundary=/^\s*(?:website structure|website sections|sections|pages|website pages|seksionet|struktura(?: e website-it)?|faqet(?: e website-it)?|structure du site|sections du site|pages du site|heading|headline|text|title|item|card|button|titulli|teksti|artikull|karte|buton|titre|texte|element|carte|bouton)\s*:/im;
// The project name, product list and supplied copy are not brand instructions.
function scopeOf(prompt){return fold(prompt).split(boundary)[0].slice(0,1200).replace(/^\s*(?:project name|emri i projektit|nom du projet)\s*:.*$/gmu,' ').replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,' ').replace(/^\s*[-*]\s+.*$/gmu,' ')}
const negated=(s,index)=>/\b(?:not|no|without|avoid|never|do not|don.t|mos|jo|pa|nuk|sans|pas de|pas un|pas une|eviter)\s+(?:[\w'-]+\s+){0,4}$/u.test(s.slice(Math.max(0,index-65),index));
function evidence(s,re){for(const m of s.matchAll(new RegExp(re.source,'gu')))if(!negated(s,m.index))return true;return false}
const restaurant=/\b(?:restaurant\w*|restorant\w*|ristorante|pizzeri\w*|piceri\w*|bistro\w*|brasserie\w*)\b/u;
const segmentRules={
 'fine-dining':{
  explicit:/\b(?:fine dining|haute cuisine|gastronomique|gastronomik\w*|restaurant (?:haut de gamme|luxury)|restorant\w* (?:luksoz\w*|gustator\w*))\b/,
  concept:/\b(?:tasting menu|menu degustimi|menu de degustation|degustation menu|menu gastronomik|special occasions|raste te vecanta|occasions speciales)\b/
 },
 'family-dining':{
  explicit:/\b(?:family restaurant|family[- ]friendly restaurant|restorant\w* familjar\w*|restaurant familial|pizzeria familiale|family pizzeria)\b/,
  concept:/\b(?:families with children|parents with children|familj\w* me femij\w*|prinder\w* me femij\w*|familles avec enfants|parents avec enfants|family meals|vakt\w* familjar\w*|repas en famille)\b/
 },
 'quick-service':{
  explicit:/\b(?:quick[- ]service restaurant|fast[- ]food restaurant|fast food|restorant\w* (?:i |te )?shpejt\w*|ushqim\w* i shpejt\w*|restauration rapide|restaurant a service rapide|restaurant rapide)\b/,
  concept:/\b(?:takeaway counter|takeout counter|counter service|quick lunch counter|sherbim\w* ne banak|ushqim me vete ne banak|banak\w* per drek\w*|service au comptoir|comptoir a emporter|comptoir dejeuner)\b/
 },
 'neighborhood-bistro':{
  explicit:/\b(?:neighborhood bistro|neighbourhood bistro|local bistro|neighborhood restaurant|neighbourhood restaurant|restorant\w* (?:i |te )?lagje\w*|bistro\w* (?:i |te )?lagje\w*|bistro\w* de quartier|restaurant de quartier|brasserie de quartier)\b/,
  concept:/\b(?:local regulars|neighborhood regulars|neighbourhood regulars|klient\w* te rregullt\w* te lagjes|banor\w* te lagjes|habitues du quartier|habitants du quartier)\b/
 }
};
const audienceRules={family:/\b(?:families|parents|children|familj\w*|prinder\w*|femij\w*|familles|parents|enfants)\b/,local:/\b(?:local regulars|locals|neighborhood|neighbourhood|lagje\w*|banor\w*|quartier|habitues)\b/,busy:/\b(?:busy workers|office workers|commuters|punonjes\w*|travailleurs|employes de bureau)\b/,occasion:/\b(?:special occasions|couples|raste te vecanta|cifte\w*|occasions speciales|couples)\b/};
const field=(s,re)=>re.exec(s)?.[1]?.trim()??'';
export function analyzeVisualBusiness(prompt,{industry=''}={}){
 if(typeof prompt!=='string')throw TypeError('Invalid visual brief');
 const scope=scopeOf(prompt),declared=fold(industry)||field(scope,/^\s*(?:industry|business type|sector|activity|sektori|lloji i biznesit|aktiviteti|secteur|type d.activite)\s*:\s*(.+)$/im),subject=declared||scope;
 const natural=naturalCreativeIntent(prompt);
 const audienceText=field(scope,/^\s*(?:audience|target audience|public|audienca|publiku|public cible)\s*:\s*(.+)$/im)||natural.audience;
 const audience=Object.entries(audienceRules).filter(([,re])=>evidence(audienceText,re)).map(([id])=>id);
 // A boutique hotel is lodging, not a simultaneous retail claim. Preserve
 // ambiguity if an independent shop/restaurant sector is also present.
 const normalizedSubject=subject.replace(/\b(?:boutique hotel|hotel boutique)\b/gu,'hotel');
 if(presentationSectorConflict(normalizedSubject))return {version:1,sector:null,positioning:null,confidence:'ambiguous',signals:[],audience};
 let sector=inferPresentationProfile(normalizedSubject);
 // Quick-service may be stated without the word "restaurant"; only the explicit
 // service model, not an item in a menu, permits this visual-only classification.
 if(!sector&&evidence(subject,segmentRules['quick-service'].explicit)&&!restaurant.test(subject))sector='restaurant';
 const signals=[];
 if(sector==='restaurant'&&(evidence(subject,restaurant)||evidence(subject,segmentRules['quick-service'].explicit))){
  for(const [id,r] of Object.entries(segmentRules)){
   if(evidence(subject,r.explicit)||evidence(scope,r.concept)||id==='family-dining'&&audience.includes('family'))signals.push(id);
  }
  if(signals.length>1)return {version:1,sector,positioning:null,confidence:'ambiguous',signals,audience};
  return {version:1,sector,positioning:signals[0]??'restaurant-general',confidence:signals.length?'supported':'sector-only',signals,audience}
 }
 return {version:1,sector:sector??null,positioning:null,confidence:sector?'sector-only':'unclassified',signals:[],audience};
}
// Early, intentionally coarse similarity control based on actual rendered
// source classes. Ignore names, copy, colors and the selected identity label.
// This is NOT a pixel-level originality measurement or an 85/100 quality score.
export function visualStructureSignature(files){
 const source=files?.['index.html'];if(typeof source!=='string')throw TypeError('Missing home page');
 const classes=/<body\b[^>]*\bclass="([^"]*)"/i.exec(source)?.[1]?.split(/\s+/)??[];
 const axes=['hero','type','cards','nav','motif'].map(key=>classes.find(c=>c.startsWith('xs-creative-'+key+'-'))?.slice(('xs-creative-'+key+'-').length)??classes.find(c=>c.startsWith('xs-'+key+'-'))??'default');
 const sections=[...source.matchAll(/<section\b[^>]*>/gi)].map(m=>/data-section-kind="([^"]+)"/i.exec(m[0])?.[1]??/data-xs-feature="([^"]+)"/i.exec(m[0])?.[1]??'section');
 return {axes,sections};
}
export function compareVisualStructure(a,b){
 const left=visualStructureSignature(a),right=visualStructureSignature(b),axisMatches=left.axes.filter((v,i)=>v===right.axes[i]).length,sectionMatch=JSON.stringify(left.sections)===JSON.stringify(right.sections);
 return {axisMatches,axisTotal:5,sectionMatch,close:axisMatches>=4&&sectionMatch};
}
