// V17.2: bind an explicitly ordered visitor outcome journey to the reviewed
// page model. A journey is navigation, never an authorization or transaction.
import {naturalJourneyLines} from './natural-journey-intent.mjs';
import {compileNamedArchitecture} from './named-architecture.mjs';
import {scenarioActionReference} from './scenario-intelligence.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const quoted=/^["“«]([^"”»\n]+)["”»]$/u;
const safe=(v,n)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n&&!/[<>\u0000-\u001f]/u.test(v);
const locales={
 en:{prefix:/^Outcome journey\b/iu,header:/^Outcome journey\s+["“«]([^"”»]+)["”»]\s*:\s*(.+)$/iu,func:/^function\s+/iu,question:'Specify each outcome journey with a quoted name, an existing entry page in quotes, and the exact visitor actions or named functions already requested. Every outcome needs a unique declared page. Avoid cycles, private actions and conflicting navigation.'},
 sq:{prefix:/^Rrug[eë]tim i rezultateve\b/iu,header:/^Rrug[eë]tim i rezultateve\s+["“«]([^"”»]+)["”»]\s*:\s*(.+)$/iu,func:/^funksioni\s+/iu,question:'Përcakto çdo rrugëtim të rezultateve me emër në thonjëza, faqen hyrëse ekzistuese në thonjëza dhe veprimet e vizitorit ose funksionet e kërkuara me emër. Çdo rezultat kërkon faqe unike. Shmang ciklet, veprimet private dhe navigimin konfliktual.'},
 fr:{prefix:/^Parcours de r[eé]sultats\b/iu,header:/^Parcours de r[eé]sultats\s+["“«]([^"”»]+)["”»]\s*:\s*(.+)$/iu,func:/^fonction\s+/iu,question:'Définissez chaque parcours de résultats avec un nom entre guillemets, une page d’entrée existante entre guillemets et les actions visiteur ou fonctions nommées déjà demandées. Chaque résultat nécessite une page unique. Évitez les cycles, actions privées et navigations contradictoires.'}
};
export const outcomeClarification=language=>({status:'clarification_required',questions:[locales[language].question],executable:false,publicationAuthorized:false});
export function parseOutcomeJourneys(prompt,language){
 const c=locales[language],rest=[],flows=[];
 const lines=naturalJourneyLines(prompt,language);if(!lines)return outcomeClarification(language);
 for(const raw of lines){
  let title,chains;
  if(typeof raw==='string'){
   const line=raw.trim();if(!c.prefix.test(line)){rest.push(raw);continue}
   const m=c.header.exec(line);if(!m||!safe(m[1],100))return outcomeClarification(language);
   title=m[1];const body=m[2].replace(/\.$/u,'');
   const mask=body.replace(/["“«][^"”»\n]+["”»]/gu,v=>'X'.repeat(v.length));
   const parts=[];let start=0;for(const arrow of mask.matchAll(/\s*(?:→|->)\s*/gu)){parts.push(body.slice(start,arrow.index).trim());start=arrow.index+arrow[0].length}
   parts.push(body.slice(start).trim());chains=[parts];
  }else{title=raw.title;chains=raw.chains}
  if(!safe(title,100))return outcomeClarification(language);
  for(const parts of chains){
   if(parts.length<2||parts.length>12||!quoted.test(parts[0])||parts.some(x=>!safe(x,160)))return outcomeClarification(language);
   const steps=parts.map(part=>{
    const page=quoted.exec(part);if(page)return {kind:'page',value:page[1]};
    if(c.func.test(part)){const ref=quoted.exec(part.replace(c.func,''));return ref?{kind:'function',value:ref[1]}:null}
    if(/["“«"”»]/u.test(part))return null;
    return {kind:'action',value:part};
   });
   if(steps.some(s=>!s)||!steps.some(s=>s.kind!=='page')||steps.some(s=>!safe(s.value,120)))return outcomeClarification(language);
   let flow=flows.find(f=>fold(f.title)===fold(title));
   if(!flow){flow={title,chains:[]};flows.push(flow)}
   if(flow.title!==title||flow.chains.length>=4||flows.length>6)return outcomeClarification(language);
   flow.chains.push(steps);
  }
 }
 if(!flows.length)return {prompt,flows};
 const clean=rest.join('\n');
 if(!clean.trim()||/\b(?:no navigation|no links|without links|without navigation|no extra sections|no additional sections|only the specified sections|do not add sections|pa navigim|pa lidhje|mos shto lidhje|pa seksione shtese|vetem seksionet e kerkuara|sans navigation|sans liens|sans sections supplementaires|uniquement les sections demandees)\b/u.test(fold(clean)))return outcomeClarification(language);
 return {prompt:clean,flows};
}
export function compileOutcomeArchitecture(flows,stories,pages,language){
 if(!flows.length)return null;
 if(!Array.isArray(pages)||!pages.length||!stories.length)return outcomeClarification(language);
 const page=value=>{const hits=pages.filter(p=>fold(p.title)===fold(value)||p.path===value);return hits.length===1?hits[0].path:null};
 const resolve=step=>{
  if(step.kind==='page')return page(step.value);
  const hits=stories.filter(s=>s.role==='visitor'&&!s.deny&&(step.kind==='function'?['component','program'].includes(s.kind)&&fold(s.title)===fold(step.value):s.kind==='capability'&&scenarioActionReference(step.value,language)===s.action));
  return hits.length===1&&hits[0].target?page(hits[0].target):null;
 };
 const converted=flows.map(f=>({title:f.title,chains:f.chains.map(c=>c.map(resolve))}));
 if(converted.some(f=>f.chains.some(c=>c.some(p=>!p))))return outcomeClarification(language);
 return compileNamedArchitecture(converted,pages,language);
}
