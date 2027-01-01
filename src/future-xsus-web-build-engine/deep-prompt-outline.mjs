import {scenarioArchitectureQuestion,applyScopedScenarioRequirements} from './scenario-intelligence.mjs';
import {parseComponents,componentState,isRichComponentBlockHeader,isComponentBlockField} from './component-synthesis.mjs';
import {compileNamedArchitecture,namedArchitectureHasEdge,namedArchitectureClarification,verifyNamedArchitecture} from './named-architecture.mjs';
import {parseDynamicArchitecture} from './dynamic-architecture.mjs';
// V15.1: Hierarchical brief understanding across SQ/EN/FR.
// Scope is inherited only from an explicit page, section or actor heading.
// The existing compilers remain the only execution authority.
import {parseFlexibleBrief,compileFlexibleBrief} from './flexible-brief.mjs';
import {parseBusinessGoals,applyBusinessGoals,validateBusinessGoals} from './business-intelligence.mjs';
import {analyzeWebsiteIntent} from './requirements-intent.mjs';
import {parseGenerationDeclarations} from './natural-program-intent.mjs';
import {programState} from './program-source.mjs';
import {collectionSourceState,schemaFingerprint} from './collection-source.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {websiteFeatures} from './website-operations.mjs';
import {ordersAllowed} from './requirement-policy.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=v=>v.trim().replace(/^["“«](.*)["”»]$/u,'$1').trim();
const textOk=(s,n)=>s.length>0&&s.length<=n&&!/[\u0000-\u001f<>]/u.test(s);
const locales={
 en:{components:['interactive components','components'],journeys:['visitor journeys','visitor architecture','navigation architecture'],pages:['pages','website pages'],roles:['functional requirements','user requirements','business requirements'],logic:['functional logic','calculations and data','business logic'],actors:{visitors:'visitor',customers:'visitor',clients:'visitor',owner:'owner',administrator:'owner','visitors must not':'deny','customers must not':'deny','visitors cannot':'deny'},prefix:{visitor:'Visitors must be able to ',owner:'The owner must be able to ',deny:'Visitors must not be able to '},header:'Website pages:',section:'Section:',end:'Technical requirements:',noPayment:'No online payments.',question:n=>'Please clarify the structured brief at line '+n+': use unique page/section names, explicit Heading, Text, Card or Button fields and supported visitor/owner actions or typed functional logic. No omitted requirements will be guessed.',verify:'The generated website could not preserve every declared page, section, action or business requirement. Please review the brief.'},
 sq:{components:['komponentet interaktive','komponentet'],journeys:['rrugetimet e vizitoreve','arkitektura e navigimit','rrugetimet'],pages:['faqet','faqet e website-it','faqet e faqes'],roles:['kerkesat funksionale','kerkesat e perdoruesve','kerkesat e biznesit'],logic:['logjika funksionale','llogaritjet dhe te dhenat','logjika e biznesit'],actors:{vizitoret:'visitor',klientet:'visitor',pronari:'owner',administratori:'owner','vizitoret nuk duhet':'deny','klientet nuk duhet':'deny','vizitoret nuk mund':'deny'},prefix:{visitor:'Vizitorët duhet të mund të ',owner:'Pronari duhet të mund të ',deny:'Vizitorët nuk duhet të mund të '},header:'Faqet:',section:'Seksion:',end:'Kërkesa teknike:',noPayment:'Pa pagesa online.',question:n=>'Sqaro kërkesën e strukturuar në rreshtin '+n+': përdor emra unikë faqesh/seksionesh, fusha Titulli, Teksti, Kartë ose Buton dhe veprime të mbështetura të vizitorit/pronarit ose logjikë të tipizuar. Nuk hamendësohen kërkesat që mungojnë.',verify:'Website-i i gjeneruar nuk ruajti çdo faqe, seksion, veprim ose kërkesë biznesi të deklaruar. Rishiko kërkesën.'},
 fr:{components:['composants interactifs','composants'],journeys:['parcours des visiteurs','parcours visiteurs','architecture de navigation'],pages:['pages','pages du site'],roles:['exigences fonctionnelles','besoins utilisateurs','exigences metier'],logic:['logique fonctionnelle','calculs et donnees','logique metier'],actors:{visiteurs:'visitor',clients:'visitor',proprietaire:'owner',administrateur:'owner','visiteurs ne doivent pas':'deny','clients ne doivent pas':'deny','visiteurs ne peuvent pas':'deny'},prefix:{visitor:'Les visiteurs doivent pouvoir ',owner:'Le propriétaire doit pouvoir ',deny:'Les visiteurs ne doivent pas pouvoir '},header:'Pages du site:',section:'Rubrique:',end:'Exigences techniques:',noPayment:'Sans paiement en ligne.',question:n=>'Précisez le cahier des charges à la ligne '+n+' : noms uniques des pages/rubriques, champs Titre, Texte, Carte ou Bouton, actions visiteurs/propriétaire prises en charge ou logique typée. Aucune exigence omise ne sera inventée.',verify:'Le site généré ne préserve pas chaque page, rubrique, action ou exigence métier déclarée. Revoyez le cahier des charges.'}
};
const fieldNames={heading:['heading','headline','title','titulli','titull','titre'],text:['text','body','description','subtitle','teksti','tekst','pershkrimi','nentitulli','texte','sous-titre'],card:['card','item','karte','artikull','carte','element'],button:['button','cta','buton','bouton'],layout:['layout','kompozimi','mise en page']};
const limitFor={heading:200,text:1000,card:800,button:195,layout:30};
const findField=k=>Object.keys(fieldNames).find(x=>fieldNames[x].includes(fold(k)));
const plainExclusions={
 en:['No contact forms.','No reservations.','No catalog.','No orders.','No online payments.'],
 sq:['Pa formularë kontakti.','Pa rezervime.','Pa katalog.','Pa porosi.','Pa pagesa online.'],
 fr:['Sans formulaire de contact.','Sans réservations.','Sans catalogue.','Sans commandes.','Sans paiement en ligne.']
};
const headings=(raw)=>/^\s*(#{2,4})\s+([^#].*?)\s*$/u.exec(raw);
const headingText=v=>clean(v.replace(/^\*\*(.*?)\*\*$/u,'$1'));
const namedHeading=(v,prefix)=>{let text=headingText(v),ordinal=null;const m=/^(\d{1,2})[.)]\s+(.+)$/u.exec(text);if(m){ordinal=Number(m[1]);text=headingText(m[2])}text=headingText(text.replace(prefix,''));return {text,ordinal}};
function block(h,c){const m=/^(.*?)(?:\s*:\s*(\d{1,2}))?\s*:?$/u.exec(h);if(!m)return null;const t=fold(m[1]);for(const k of ['pages','roles','logic','journeys','components'])if(c[k].includes(t))return {mode:k,count:m[2]===undefined?null:Number(m[2])};return null}
const bullet=raw=>raw.trim().replace(/^[-*]\s+/u,'').trim();
const noEmpty=(arr)=>arr.filter(x=>x.trim()).join('\n').trim();
function findExactTarget(model,page,target){
 const key=fold(target),sections=page.sections.filter(s=>fold(s.title)===key||fold(s.heading)===key),pages=model.pages.filter(p=>fold(p.title)===key);
 const destinations=new Set([...sections.map(s=>'#'+s.id),...pages.map(p=>p.path)]);
 return destinations.size===1?[...destinations][0]:null;
}
const failResult=(lang,n)=>({questions:[locales[lang].question(n)]});
export function analyzeDeepPromptOutline(prompt,language='en',featureBindings={},stories=[]){
 const c=locales[language];if(!c||typeof prompt!=='string')throw TypeError('Invalid structured brief');
 const lines=prompt.split(/\r?\n/u);
 // Leave every existing plain-text V6–V14 prompt byte-for-byte unchanged.
 const hasBlock=mode=>lines.some(raw=>{const h=headings(raw);return h?.[1]==='##'&&block(headingText(h[2]),c)?.mode===mode});
 if(!hasBlock('pages'))return hasBlock('journeys')||hasBlock('components')?namedArchitectureClarification(language,'outline'):{active:false,prompt};
 let mode='base',page=null,section=null,actor=null,count=null,seen=new Set(),base=[],pageRows=[],roleRows=[],logicRows=[],componentRows=[],pages=[],flows=[],flow=null,lineNo=1;
 const fail=n=>failResult(language,n??lineNo);
 for(const [i,raw] of lines.entries()){
  lineNo=i+1;if(!raw.trim())continue;if(/^\s*(?:```|~~~)/u.test(raw))return fail();const heading=headings(raw);
  if(heading){
   const depth=heading[1].length,value=headingText(heading[2]);
   if(depth===2){
    const b=block(value,c);if(!b||seen.has(b.mode)||b.mode!=='pages'&&b.count!==null)return fail();
    seen.add(b.mode);mode=b.mode;page=section=actor=flow=null;if(mode==='pages')count=b.count;continue
   }
   if(mode==='pages'){
    const named=namedHeading(value,depth===3?/^(?:Page|Faqja|Faqe)\s*:\s*/iu:/^(?:Section|Seksioni?|Rubrique)\s*:\s*/iu),title=named.text;
    if(!textOk(title,120)||/[|]/u.test(title))return fail();
    if(depth===3){if(pages.length>=30||named.ordinal!==null&&named.ordinal!==pages.length+1||pages.some(p=>fold(p.title)===fold(title)))return fail();page={title,fields:[],sections:[]};pages.push(page);section=null;continue}
    if(depth!==4||!page||page.sections.length>=25||named.ordinal!==null&&named.ordinal!==page.sections.length+1||page.sections.some(s=>fold(s.title)===fold(title))||fold(page.title)===fold(title))return fail();
    section={title,fields:[]};page.sections.push(section);continue
   }
   if(mode==='journeys'&&depth===3){
    if(!textOk(value,100)||flows.length>=6||flows.some(f=>fold(f.title)===fold(value)))return namedArchitectureClarification(language,'graph');
    flow={title:value,chains:[]};flows.push(flow);continue
   }
   if(mode==='roles'&&depth===3&&Object.hasOwn(c.actors,fold(value))){actor=c.actors[fold(value)];continue}
   return fail()
  }
  if(mode==='base'){base.push(raw);continue}
  if(mode==='pages'){
   const target=section??page;if(!target)return fail();
   const l=bullet(raw),quote=/^>\s+(.+)$/u.exec(l),parts=/^([^:]+)\s*:\s*(.+)$/u.exec(l);
   const kind=quote?'text':parts?findField(parts[1]):null;
   const val=clean(quote?quote[1]:parts?.[2]??'');
   if(!kind||!textOk(val,limitFor[kind])||kind!=='text'&&kind!=='heading'&&val.includes('\n'))return fail();
   const existing=target.fields.filter(f=>f.kind===kind);
   if(existing.length>=({heading:1,text:6,card:24,button:3,layout:1}[kind]))return fail();
   if(['card','button'].includes(kind)){
    const parts=val.split('|').map(clean);
    if(parts.length!==2||!parts.every((s,j)=>textOk(s,kind==='card'?(j?600:160):(j?120:70))))return fail();
    target.fields.push({kind,value:parts.join(' | ')});continue
   }
   if(kind==='layout'&&!/^(?:split|two columns|dy kolona|deux colonnes|grid|rrjete|grille|three columns|tri kolona|trois colonnes|stack|one column|nje kolone|une colonne)$/u.test(fold(val)))return fail();
   target.fields.push({kind,value:val});continue
  }
  if(mode==='roles'){
   if(!/^\s*[-*]\s+/u.test(raw)||roleRows.length>=40)return fail();
   const action=bullet(raw).replace(/[.!?]$/u,'');if(!textOk(action,280))return fail();
   // Under an actor heading inherit only that actor's exact modal; without
   // such a heading require a fully stated role action or a plain exclusion.
   const sentence=(actor?c.prefix[actor]:'')+action+'.',parsed=parseBusinessGoals('XSUS website.\n'+sentence,language);
   if(parsed.questions)return {questions:parsed.questions};
   const remaining=parsed.basePrompt.split('\n').filter(l=>l.trim()&&l.trim()!=='XSUS website.');
   const explicit=analyzeWebsiteIntent(remaining.join('\n'),language);
   const onlyExclusions=remaining.length>0&&explicit.excluded.length>0&&!explicit.unknownNegation&&!explicit.required.length&&!explicit.questions.length&&remaining.every(l=>plainExclusions[language].some(x=>fold(x)===fold(l)));
   if(actor==='deny'){if(!onlyExclusions||parsed.goals.length!==0)return fail()}
   else if(actor!==null){if(!parsed.goals.length||remaining.length&&!onlyExclusions)return fail()}
   else if(!parsed.goals.length&&!onlyExclusions||remaining.length&&!onlyExclusions)return fail();
   roleRows.push(sentence);continue
  }
  if(mode==='journeys'){
   if(!flow||!/^\s*[-*]\s+/u.test(raw)||flow.chains.length>=4)return namedArchitectureClarification(language,'graph');
   const chain=bullet(raw).split(/\s*(?:→|->|,\s+(?:then|pastaj|puis)\b)\s*/iu).map(clean);
   if(chain.length<2||chain.length>12||chain.some(x=>!textOk(x,120)||/[:/\\]/u.test(x)))return namedArchitectureClarification(language,'graph');
   flow.chains.push(chain);continue
  }
  if(mode==='components'){
   const value=bullet(raw);
   if(isComponentBlockField(value)){
    const index=componentRows.length-1,previous=componentRows[index];
    if(!previous||!isRichComponentBlockHeader(previous.split('\n')[0])||!textOk(value,850)||previous.length+value.length+1>12000)return fail();
    componentRows[index]+='\n'+value;continue;
   }
   if(!/^\s*[-*]\s+/u.test(raw)||componentRows.length>=6||!textOk(value,1200))return fail();
   componentRows.push(value);continue;
  }
  if(mode==='logic'){
   if(logicRows.length>=90||bullet(raw).length>1000||!bullet(raw)||/[\u0000-\u001f]/u.test(bullet(raw)))return fail();logicRows.push(bullet(raw));continue
  }
 }
 if(!base.length||pages.length<2||count!==null&&(count!==pages.length||count<2||count>30)||seen.has('roles')&&!roleRows.length||seen.has('logic')&&!logicRows.length||seen.has('components')&&!componentRows.length)return fail();
 const fieldLine=f=>({heading:'Heading',text:'Text',card:'Card',button:'Button',layout:'Layout'}[f.kind])+': '+f.value;
 for(const [i,p] of pages.entries()){
  pageRows.push((i+1)+'. '+p.title,...p.fields.map(fieldLine));
  for(const s of p.sections)pageRows.push(c.section+' '+s.title,...s.fields.map(fieldLine));
 }
 const structure=[...base,c.header,...pageRows,c.end,...roleRows,c.noPayment].join('\n');
 const rolePlan=parseBusinessGoals(structure,language);if(rolePlan.questions)return rolePlan;
 const requirements=applyScopedScenarioRequirements(applyBusinessGoals(analyzeWebsiteIntent(rolePlan.basePrompt,language),rolePlan.goals,language),stories,language);
 if(requirements.questions.length)return {questions:requirements.questions};
 const parsed=parseFlexibleBrief(rolePlan.basePrompt,language);
 if(!parsed||parsed.mode!=='pages'||parsed.entries.length!==pages.length)return fail();
 parsed.required=requirements.required;parsed.featureBindings=featureBindings;parsed.excluded=[...new Set([...requirements.excluded,...requirements.disabled])];
 let model;try{model=compileFlexibleBrief(parsed,'XSUS outline')}catch{return Object.keys(featureBindings).length?scenarioArchitectureQuestion(language):fail()}
 if(model.pages.length!==pages.length)return fail();
 // The existing flexible compiler deliberately omits footer placeholders and
 // may truncate malformed fields. A strict outline never treats that as success.
 const exactFields=(raw,compiled)=>raw.fields.every(f=>{
  if(f.kind==='heading')return compiled.heading===f.value;
  if(f.kind==='text')return compiled.body.includes(f.value);
  if(f.kind==='card'||f.kind==='button'){const [a,b]=f.value.split(' | ');return f.kind==='card'?compiled.items.some(x=>x.title===a&&x.body===b):compiled.actions.some(x=>x.label===a&&x.target===b)}
  return compiled.layout!==null;
 });
 for(const input of pages){
  const compiled=model.pages.find(x=>x.title===input.title);if(!compiled)return fail();
  if(input.fields.length&&!compiled.sections.some(x=>x.title===input.title&&exactFields(input,x)))return fail();
  for(const s of input.sections)if(!compiled.sections.some(x=>x.title===s.title&&exactFields(s,x)))return fail();
 }
 // Reject a missing or ambiguous literal target rather than produce a dead CTA.
 for(const p of model.pages)for(const s of p.sections)for(const action of s.actions)if(!findExactTarget(model,p,action.target))return fail();
 let logic=null;
 if(logicRows.length){
  const check=parseGenerationDeclarations(['XSUS website.',...logicRows].join('\n'),language);
  if(check.questions)return check;
  if(noEmpty(check.basePrompt.split('\n'))!=='XSUS website.'||check.programs.plans.length+check.collections.plans.length===0)return fail();
  const all=[...check.programs.plans,...check.collections.plans];
  if(all.some(x=>!x.page||model.pages.filter(p=>fold(p.title)===fold(x.page)||p.path===x.page).length!==1))return fail();
  logic={programs:check.programs.plans,collections:check.collections.plans};
 }
 let componentPlans=null;
 if(componentRows.length){
  const check=parseComponents(['XSUS website.',...componentRows].join('\n'),language);
  if(check.status!=='ready')return {questions:check.questions};
  if(check.basePrompt!=='XSUS website.'||check.plans.length!==componentRows.length||check.plans.some(p=>model.pages.filter(x=>fold(x.title)===fold(p.page)||x.path===p.page).length!==1))return fail();
  const whole=parseComponents([structure,...componentRows].join('\n'),language);if(whole.status!=='ready'||whole.plans.length!==check.plans.length||JSON.stringify(whole.plans)!==JSON.stringify(check.plans))return fail();
  const identity=p=>model.pages.find(x=>fold(x.title)===fold(p.page)||x.path===p.page).path+'\n'+fold(p.title);
  if(new Set(check.plans.map(identity)).size!==check.plans.length)return fail();
  componentPlans=check.plans;
 }
 let namedArchitecture=null;
 if(seen.has('journeys')){
  if(!flows.length||flows.some(f=>!f.chains.length))return namedArchitectureClarification(language,'graph');
  // Do not mix the legacy anonymous journey format or separate inferred
  // navigation with an explicitly named architecture.
  const legacy=parseDynamicArchitecture(structure,language);
  if(legacy.questions||legacy.routes.length||/\b(?:no navigation|no links|without links|without navigation|no extra sections|no additional sections|pa navigim|pa lidhje|mos shto lidhje|pa seksione shtese|sans navigation|sans liens|sans sections supplementaires)\b/u.test(fold(base.join("\n"))))return namedArchitectureClarification(language,'graph');
  namedArchitecture=compileNamedArchitecture(flows,model.pages,language);
  if(namedArchitecture.questions)return namedArchitecture;
  const target=p=>model.pages.find(x=>fold(x.title)===fold(p)||x.path===p)?.path;
  for(const p of logic?.programs??[])if(p.transfer){
   const peer=logic.programs.find(x=>fold(x.graph.title)===fold(p.transfer.target));
   if(!peer||!namedArchitectureHasEdge(namedArchitecture,target(p.page),target(peer.page)))return namedArchitectureClarification(language,'dependency');
  }
 }
 const normalized=[structure,...logicRows,...componentRows].join('\n');
 if(normalized.length>12000)return fail();
 return {active:true,prompt:structure,model,declaredPages:pages.map(p=>p.title),goals:rolePlan.goals,requirements,logic,...(componentPlans?{componentPlans}:{}),...(namedArchitecture?{namedArchitecture}:{})};
}
export function outlineClarification(language){return {status:'clarification_required',questions:[locales[language].verify],executable:false,publicationAuthorized:false}}
export function verifyDeepPromptOutline(files,outline,language,name){
 if(!outline.active)return true;
 const model=outline.model,html=Object.keys(files).filter(k=>k.endsWith('.html')).sort(),paths=model.pages.map(p=>p.path).sort();
 if(JSON.stringify(html)!==JSON.stringify(paths))return false;
 for(const p of model.pages){
  const source=files[p.path];if(typeof source!=='string'||!source.includes('data-xs-flex'))return false;
  let previous=-1;
  for(const s of p.sections){
   const matches=[...source.matchAll(new RegExp('<section\\b[^>]*\\bid="'+s.id+'"[^>]*>[\\s\\S]*?<\\/section>','gu'))];const section=matches[0]?.[0];
   if(matches.length!==1||matches[0].index<=previous||!section)return false;previous=matches[0].index;
   // Home title can be the project name when there was no explicit headline.
   if(!section.includes(esc(s.heading==='XSUS outline'?name:s.heading))||s.body.some(v=>!section.includes(esc(v)))||s.items.some(x=>!section.includes(esc(x.title))||!section.includes(esc(x.body))))return false;
   if(s.layout&&s.role!=='gallery'&&!section.includes('xs-flex-'+s.layout))return false;
   if(s.feature&&!section.includes('data-xs-feature="'+s.feature+'"'))return false;
   for(const a of s.actions){const target=findExactTarget(model,p,a.target);if(!target||![...section.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gu)].some(m=>m[1].includes('href="'+target+'"')&&m[2]===esc(a.label)))return false}
  }
 }
 if(outline.namedArchitecture&&!verifyNamedArchitecture(files,outline.namedArchitecture))return false;
 if(validateBusinessGoals(files,outline.goals,language,outline.requirements))return false;
 const features=websiteFeatures(files);
 if(outline.requirements.disabled.some(k=>k==='orders'?ordersAllowed(files):Object.hasOwn(features,k)&&features[k]))return false;
 if(outline.componentPlans){
  const states=html.map(path=>({path,...componentState(files,path)}));
  if(states.some(s=>!s.ok))return false;
  const actual=states.flatMap(s=>s.blocks.map(b=>({...b,path:s.path})));if(actual.length!==outline.componentPlans.length)return false;
  for(const plan of outline.componentPlans){
   const path=resolveAssistantPage(files,plan.page),row=actual.find(b=>b.path===path&&b.kind===plan.kind&&b.title===plan.title);
   if(!row||Object.keys(plan).filter(k=>!['page','kind','title'].includes(k)).some(k=>JSON.stringify(row[k])!==JSON.stringify(plan[k])))return false;
  }
 }
 if(outline.logic){
  const actualPrograms=html.flatMap(path=>programState(files,path).records.map(r=>({...r,path})));
  if(actualPrograms.length!==outline.logic.programs.length)return false;
  for(const x of outline.logic.programs){
   const path=resolveAssistantPage(files,x.page),match=actualPrograms.filter(y=>y.path===path&&y.graph.title===x.graph.title);
   if(match.length!==1)return false;
   const {link:ignored,...graph}=match[0].graph;
   if(JSON.stringify(graph)!==JSON.stringify(x.graph))return false;
   // Cross-page transfers are verified by the existing engineering graph; also
   // ensure an expressly requested sender is represented in the compiled file.
   if(x.transfer&&match[0].graph.link?.direction!=='send')return false;
  }
  const state=collectionSourceState(files);if(!state.ok||state.records.length!==outline.logic.collections.length)return false;
  for(const x of outline.logic.collections)if(!state.records.some(y=>y.id===schemaFingerprint(x.schema)&&y.path===resolveAssistantPage(files,x.page)))return false;
 }
 return true;
}
