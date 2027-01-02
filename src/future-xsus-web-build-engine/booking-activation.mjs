// Explicit single-page activation of the existing server booking capability.
// No new booking endpoint, invented availability, publication or settings.
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {disabledWebsiteFeature} from './requirement-policy.mjs';
import {pageWebsiteFeature,websiteFeatures} from './website-operations.mjs';
import {readSeo} from './seo.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
import {clarificationError} from './requirements-intent.mjs';
const request=/^(?:activate|enable)\s+(?:real\s+|online\s+)?(?:bookings?|reservations?|appointments?)\s+on\s+page\s+"([^"<>\r\n]{1,120})"[.!]?$/iu;
const sq=/^(?:aktivizo|shto)\s+rezervimet(?:\s+(?:reale|online))?\s+n[eë]\s+faqen\s+"([^"<>\r\n]{1,120})"[.!]?$/iu;
const fr=/^(?:activez|ajoutez)\s+les\s+r[eé]servations(?:\s+en\s+ligne)?\s+sur\s+la\s+page\s+"([^"<>\r\n]{1,120})"[.!]?$/iu;
const normalize=s=>String(s??'').trim().replace(/[“”«»]/g,'"');
const copy={
 en:{heading:'Appointment requests',body:'Reservation requests require confirmation. Opening hours and capacity are managed by the owner.',question:'Choose one existing page in quotes on a website where booking is not disabled or already active on another page. No content was changed.'},
 sq:{heading:'Kërko një rezervim',body:'Kërkesat për rezervime kërkojnë konfirmim. Orari dhe kapaciteti menaxhohen nga pronari.',question:'Zgjidh një faqe ekzistuese në thonjëza ku rezervimet nuk janë të çaktivizuara ose të aktivizuara më parë në një faqe tjetër. Asgjë nuk ndryshoi.'},
 fr:{heading:'Demander un rendez-vous',body:'Toute demande nécessite une confirmation. Les horaires et la capacité sont gérés par le propriétaire.',question:'Choisissez une page existante entre guillemets sur un site où les réservations ne sont pas désactivées ou déjà actives sur une autre page. Aucun contenu modifié.'}
};
export function parseBookingActivation(prompt){
 if(typeof prompt!=='string'||prompt.length>1000)return null;
 const s=normalize(prompt),m=request.exec(s)??sq.exec(s)??fr.exec(s);
 return m?{target:m[1]}:null;
}
export function prepareBookingActivation(original,prompt,language='en'){
 const op=parseBookingActivation(prompt);if(!op)return null;
 const c=copy[language]??copy.en,fail=()=>{throw clarificationError([c.question])};
 let path;try{path=resolveAssistantPage(original,op.target)}catch{fail()}
 if(!validateProject(original).valid||typeof original[path]!=='string'||typeof original['design.css']!=='string')fail();
 const pages=Object.entries(original).filter(([p,h])=>p.endsWith('.html')&&typeof h==='string');
 if(pages.some(([,html])=>disabledWebsiteFeature(html,'booking')))fail();
 if(pageWebsiteFeature(path,original[path],'booking'))throw TypeError('No changes');
 if(websiteFeatures(original).booking)fail();
 const html=original[path];
 if([...html.matchAll(/<\/main>/gi)].length!==1||/\bid="xs-booking-activation(?:-title)?"/.test(html))fail();
 const actualLanguage=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1]?.toLowerCase()??language;
 const words=copy[actualLanguage]??copy.en;
 const block='<section id="xs-booking-activation" aria-labelledby="xs-booking-activation-title" data-section-kind="features" data-xs-feature="booking"><h2 id="xs-booking-activation-title">'+words.heading+'</h2><p>'+words.body+'</p></section>';
 const files={...original,[path]:html.replace(/<\/main>/i,()=>block+'</main>')};
 if(!validateProject(files).valid||!auditGeneratedWebsite(files).valid||!inspectPublicationSource(files,path).ok||!pageWebsiteFeature(path,files[path],'booking'))fail();
 const before=websiteFeatures(original),after=websiteFeatures(files);
 if(after.contact!==before.contact||after.catalog!==before.catalog||!after.booking||Object.keys(original).some(p=>p!==path&&files[p]!==original[p]))fail();
 return {files,operations:[{kind:'add-section',path}],focus:validateAssistantFocus(files,{kind:'page',path,name:readSeo(files[path]).heading})};
}
