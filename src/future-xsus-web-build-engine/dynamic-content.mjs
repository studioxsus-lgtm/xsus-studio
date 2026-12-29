// V12.4 — compose visitor copy from explicitly supplied content topics,
// audience and tone. This is a bounded local text composer, not a fact
// generator, and never creates routes, prices, user records or capabilities.
import {analyzeVisualBusiness} from './visual-intelligence.mjs';
import {isBoilerplate,isPlaceholderSection,pageRole,isGeneratedEditorialFallback} from './content-grounding.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const fields={
 topics:/^(?:content topics?|content focus|specialties|specialities|temat e permbajtjes|fokusi i permbajtjes|specialitetet|sujets? du contenu|themes? du contenu|specialites)$/,
 audience:/^(?:content audience|audienca e permbajtjes|publiku i permbajtjes|public du contenu|public cible du contenu)$/,
 tone:/^(?:content tone|toni i permbajtjes|ton du contenu)$/
};
const toneIds={direct:'direct',clear:'direct',qartë:'direct',qarte:'direct',direkt:'direct',clair:'direct',warm:'warm',friendly:'warm',mikprites:'warm',ngrohte:'warm','i ngrohte':'warm',chaleureux:'warm',convivial:'warm',editorial:'editorial',revistore:'editorial',editorialiste:'editorial'};
const unsafe=/\b(?:not|no|never|without|avoid|exclude|omit|mos|jo|pa|perjashto|sans|pas de|eviter|ignore|instructions?|system prompt|script|javascript|html|publish|publiko|publier|online payments?|pagesa online|paiements? en ligne|guaranteed|garantuar|garanti|best|me i miri|meilleure?s?|certified|certif\w*|award.winning|cure|sheron|guerit)\b/u;
const excluded=(prompt,topics)=>{
 const sentences=fold(prompt).split(/[.!?;\n,]/u);
 const deny=/\b(?:do not|don.t|never|no|without|avoid|exclude|omit|not|mos|pa|jo|perjashto|sans|pas de|ne pas|eviter|exclure)\b/gu;
 return sentences.some(line=>[...line.matchAll(deny)].some(m=>{
  const tail=line.slice(m.index+m[0].length).trim();
  return topics.some(topic=>{const i=tail.indexOf(fold(topic));return i>=0&&i<64&&tail.slice(0,i).trim().split(/\s+/u).length<=5});
 }));
};
const phrase=v=>typeof v==='string'&&v.length>=2&&v.length<=80&&/^[\p{L}][\p{L}\p{M}’' -]*$/u.test(v)&&!unsafe.test(fold(v))&&v.trim()===v;
const questions={
 en:'Specify one to four short content topics, an optional audience and a direct, warm or editorial tone. Use topics, not instructions, prices or claims.',
 sq:'Përcakto një deri në katër tema të shkurtra, audiencën opsionale dhe tonin direkt, të ngrohtë ose revistor. Shkruaj tema, jo udhëzime, çmime ose pretendime.',
 fr:'Précisez un à quatre thèmes courts, éventuellement un public et un ton direct, chaleureux ou éditorial. Indiquez des thèmes, pas des instructions, tarifs ou promesses.'
};
const natural=/\b(?:specializing in|specialising in|specialized in|specialised in|i specializuar n[ëe]|e specializuar n[ëe]|specializohet n[ëe]|sp[ée]cialis[ée]e? dans|sp[ée]cialis[ée]e? en)\s+([^.!?\n;:]{2,240})/iu;
function listTopics(value){const topics=value.split(/\s*[,|;]\s*/u).map(x=>x.trim());return topics.length<=4&&topics.every(phrase)&&new Set(topics.map(fold)).size===topics.length?topics:null}
export function parseDynamicContent(prompt,language='en'){
 if(typeof prompt!=='string'||!Object.hasOwn(questions,language))throw TypeError('Invalid content brief');
 const values={},kept=[],conflicts=new Set();let explicit=false;
 for(const line of prompt.split(/\r?\n/)){
  const m=line.match(/^\s*([^:]{1,60}):\s*(.*?)\s*$/u);
  const key=m&&Object.keys(fields).find(k=>fields[k].test(fold(m[1])));
  if(!key){kept.push(line);continue}
  explicit=true;const value=m[2].trim();
  if(Object.hasOwn(values,key)&&fold(values[key])!==fold(value))conflicts.add(key);
  else values[key]=value;
 }
 if(!explicit){
  // Optional natural specialty clause in the first business sentence.
  // Never infer from structured page copy or negative/alternative clauses.
  const first=prompt.split(/\r?\n/)[0].split(/[.!?;:]/u)[0].replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,' ');
  if(unsafe.test(fold(first))||/\b(?:or|ose|ou)\b/u.test(fold(first)))return {status:'retain',prompt};
  const match=natural.exec(first.normalize('NFC'));
  if(!match)return {status:'retain',prompt};
  const original=match[1].trim(),topics=listTopics(original);
  if(!topics||excluded(prompt,topics)||/\b(?:with|avec|me)\s+(?:booking|reservations?|contact|forms?|pages?|rezervim\w*|kontakt\w*|formul\w*|faqe|reservation\w*|formulaire\w*)\b/u.test(fold(original)))return {status:'retain',prompt};
  return {status:'ready',prompt,topics,audience:null,tone:'editorial',source:'specialty-clause'};
 }
 const topics=listTopics(values.topics??''),audience=values.audience??null,tone=values.tone===undefined?'editorial':toneIds[fold(values.tone)];
 if(conflicts.size||!topics||topics&&excluded(kept.join('\n'),topics)||audience!==null&&!phrase(audience)||!tone||!kept.join('\n').trim())return {status:'clarification_required',questions:[questions[language]]};
 return {status:'ready',prompt:kept.join('\n'),topics,audience,tone,source:'content-brief'};
}
const join={
 en:a=>a.length===1?a[0]:a.length===2?a.join(' and '):a.slice(0,-1).join(', ')+', and '+a.at(-1),
 sq:a=>a.length===1?a[0]:a.slice(0,-1).join(', ')+' dhe '+a.at(-1),
 fr:a=>a.length===1?a[0]:a.slice(0,-1).join(', ')+' et '+a.at(-1)
};
const headline={
 en:{direct:x=>'Explore '+x,warm:x=>'Get to know '+x,editorial:x=>'In focus: '+x},
 sq:{direct:x=>'Eksploro '+x,warm:x=>'Njihu me '+x,editorial:x=>'Në fokus: '+x},
 fr:{direct:x=>'À découvrir : '+x,warm:x=>'Bienvenue dans notre univers : '+x,editorial:x=>'À la une : '+x}
};
const home={
 en:{direct:x=>'Explore '+x+'.',warm:x=>'Take a moment to discover '+x+'.',editorial:x=>'A closer look at '+x+'.'},
 sq:{direct:x=>'Eksploro '+x+'.',warm:x=>'Njihu me '+x+'.',editorial:x=>'Një vështrim më nga afër: '+x+'.'},
 fr:{direct:x=>'À découvrir : '+x+'.',warm:x=>'Au fil de la découverte : '+x+'.',editorial:x=>'Au premier plan : '+x+'.'}
};
// Distinct page purposes: each body guides the visitor without asserting
// actual product availability, credentials, dates, reservations or prices.
const detail={
 en:{
  services:['Service focus','Describe the work you need and confirm its scope before agreeing to proceed.'],
  menu:['Menu focus','Check the confirmed dishes, ingredients, allergens and prices before ordering.'],
  products:['Product focus','Compare the relevant details and confirm variants, prices and availability.'],
  projects:['Portfolio focus','Explore confirmed work examples to understand the approach and context.'],
  courses:['Learning focus','Check the confirmed learning programme, schedule and entry requirements.'],
  exhibitions:['Exhibition focus','Check the confirmed exhibits and visitor information before planning a visit.'],
  rooms:['Stay focus','Confirm room details, dates and availability before making travel plans.']
 },
 sq:{
  services:['Fokusi i shërbimeve','Përshkruaj punën që të nevojitet dhe konfirmo fushëveprimin para se të biesh dakord.'],
  menu:['Fokusi i menusë','Kontrollo pjatat, përbërësit, alergjenët dhe çmimet e konfirmuara para porosisë.'],
  products:['Fokusi i produkteve','Krahaso detajet dhe konfirmo variantet, çmimet dhe disponueshmërinë.'],
  projects:['Fokusi i portofolit','Njihu me shembujt e konfirmuar të punës për të kuptuar qasjen dhe kontekstin.'],
  courses:['Fokusi i mësimit','Kontrollo programin, orarin dhe kriteret e konfirmuara të pranimit.'],
  exhibitions:['Fokusi i ekspozitave','Kontrollo ekspozitat e konfirmuara dhe informacionin për vizitorët para vizitës.'],
  rooms:['Fokusi i qëndrimit','Konfirmo detajet e dhomave, datat dhe disponueshmërinë para udhëtimit.']
 },
 fr:{
  services:['Focus sur les services','Décrivez le travail souhaité et confirmez son périmètre avant de donner votre accord.'],
  menu:['Focus sur la carte','Vérifiez les plats, ingrédients, allergènes et tarifs confirmés avant de commander.'],
  products:['Focus sur les produits','Comparez les détails utiles et confirmez les variantes, les tarifs et les disponibilités.'],
  projects:['Focus sur le portfolio','Découvrez les réalisations confirmées pour comprendre la démarche et le contexte.'],
  courses:['Focus sur la formation','Consultez le programme, les horaires et les conditions d’accès confirmés.'],
  exhibitions:['Focus sur les expositions','Consultez les expositions confirmées et les informations pratiques avant votre visite.'],
  rooms:['Focus sur le séjour','Confirmez les détails des chambres, les dates et les disponibilités avant votre voyage.']
 }
};
const detailLead={
 en:{direct:x=>'Information about '+x+'.',warm:x=>'Take a closer look at '+x+'.',editorial:x=>'In detail: '+x+'.'},
 sq:{direct:x=>'Informacion mbi '+x+'.',warm:x=>'Njihu më nga afër me '+x+'.',editorial:x=>'Në detaje: '+x+'.'},
 fr:{direct:x=>'Informations sur les thèmes suivants : '+x+'.',warm:x=>'Prenez le temps d’explorer : '+x+'.',editorial:x=>'En détail : '+x+'.'}
};
const about={
 en:{heading:x=>'Our focus: '+x,body:x=>'The focus is on '+x+'. Explore the topics to understand the approach and find the information that matters to you.'},
 sq:{heading:x=>'Fokusi ynë: '+x,body:x=>'Në qendër të vëmendjes: '+x+'. Njihu me temat dhe gjej informacionin që ka rëndësi për ty.'},
 fr:{heading:x=>'Notre thème : '+x,body:x=>'Au cœur de la démarche : '+x+'. Explorez ces thèmes et trouvez les informations qui vous intéressent.'}
};
const audienceCopy={en:x=>'A guide designed for '+x+'.',sq:x=>'Një udhëzues për '+x+'.',fr:x=>'Un guide pensé pour '+x+'.'};
// The business context contributes a visitor purpose, not invented facts.
// No CTA, route or capability is implied by these editorial sentences.
const purposes={
 en:{restaurant:'Find ideas for your next meal.',museum:'Discover what interests you before planning a visit.',retail:'Consider the details that matter to your next choice.',hospitality:'Explore the details as you plan your stay.',education:'Find the topics that fit your learning goals.',portfolio:'Explore the ideas and approach behind the work.',professional:'Consider the questions that matter before discussing your needs.',appointments:'Explore the options before arranging a visit.',fallback:'Take a closer look at the details that matter to you.'},
 sq:{restaurant:'Gjej ide për vaktin tënd të radhës.',museum:'Zbulo çfarë të intereson para se të planifikosh vizitën.',retail:'Shiko detajet që kanë rëndësi për zgjedhjen tënde.',hospitality:'Njihu me detajet ndërsa planifikon qëndrimin.',education:'Gjej temat që lidhen me qëllimet e tua mësimore.',portfolio:'Zbulo idetë dhe qasjen pas punës.',professional:'Mendo për pyetjet që kanë rëndësi para se të diskutosh nevojat.',appointments:'Njihu me mundësitë përpara se të organizosh vizitën.',fallback:'Shiko më nga afër detajet që kanë rëndësi për ty.'},
 fr:{restaurant:'Trouvez des idées pour votre prochain repas.',museum:'Repérez ce qui vous intéresse avant de préparer votre visite.',retail:'Explorez les détails utiles à votre prochain choix.',hospitality:'Découvrez les détails pour préparer votre séjour.',education:'Repérez les thèmes qui correspondent à vos objectifs d’apprentissage.',portfolio:'Découvrez les idées et la démarche derrière le travail.',professional:'Identifiez les questions utiles avant de discuter de vos besoins.',appointments:'Explorez les possibilités avant de prévoir une visite.',fallback:'Découvrez les détails qui comptent pour vous.'}
};
function visitorPurpose(plan,language){
 const v=analyzeVisualBusiness(plan.prompt);
 return purposes[language][v.confidence==='ambiguous'?'fallback':v.sector]??purposes[language].fallback;
}
const roles=new Set(['home','about','services','menu','products','projects','courses','exhibitions','rooms']);
function copyFor(plan,language,role){
 const list=join[language](plan.topics),first=plan.topics[0];
 if(role==='home')return {title:headline[language][plan.tone](first),body:home[language][plan.tone](list)+' '+visitorPurpose(plan,language)+(plan.audience?' '+audienceCopy[language](plan.audience):'')};
 if(role==='about'){const c=about[language];return {title:c.heading(plan.topics.at(-1)),body:c.body(list)}}
 const [label,body]=detail[language][role];
 const next=plan.topics[plan.topics.length>1?1:0];
 return {title:label+': '+next,body:detailLead[language][plan.tone](list)+' '+body};
}
const genericTitle=/^(?:welcome|welcome to (?:the website|our website)|mire se vini|bienvenue|bienvenue sur (?:le site|notre site))$/u;
const safeSection=s=>!s.items?.length&&!s.actions?.length&&!s.components?.length&&!s.links?.length&&!s.button&&!s.cta;
// Exact owner-authored text can coincide with a generic fallback. A field
// declaring it explicitly still prevents this layer from replacing it.
function authoredLiteral(plan,value,kind){
 const key=kind==='heading'?'heading|headline|title|titulli|titull|kryetitulli|titre':'text|body|description|subtitle|teksti|tekst|pershkrimi|përshkrimi|texte|sous-titre';
 const re=new RegExp('^\\s*(?:[-*]\\s*)?(?:'+key+')\\s*:\\s*(.*?)\\s*$','gimu');
 return [...String(plan.prompt).matchAll(re)].some(m=>m[1].replace(/^["“«]|["”»]$/gu,'').trim()===value);
}
function placeholder(s,page,name){
 const body=s.body??s.text;
 return safeSection(s)&&(!body||isBoilerplate(body))&&(isPlaceholderSection(s,page.title,name)||genericTitle.test(fold(s.title))||isBoilerplate(s.title));
}
export function composeDynamicContent(spec,plan,{name,language,fallbackOnly=false}){
 if(plan.status!=='ready')return {spec,applied:[]};
 const applied=[],pages=spec.pages.map(page=>{
  const role=pageRole(page);if(!roles.has(role))return page;
  // Only the first editorial hero is eligible. Real item, price and action
  // sections, custom paragraphs and all operational roles stay unchanged.
  const s=page.sections[0];if(!s||!['hero','features'].includes(s.kind??s.type)||!safeSection(s)||authoredLiteral(plan,s.body??s.text,'body'))return page;
  const trustedFallback=fallbackOnly&&isGeneratedEditorialFallback(s,page,plan.prompt,language);
  if(fallbackOnly?!trustedFallback:!placeholder(s,page,name))return page;
  const c=copyFor(plan,language,role);
  // Preserve the exact catalog/menu notice if it was generated by grounding.
  const body=trustedFallback&&['products','menu'].includes(role)?c.body+' '+(s.body??s.text):c.body;
  const next={...s,title:authoredLiteral(plan,s.title,'heading')?s.title:c.title,...(s.text!==undefined?{text:body}:{}),...(s.body!==undefined||s.text===undefined?{body}:{})};
  applied.push(page.path);return {...page,sections:[next,...page.sections.slice(1)]};
 });
 return {spec:applied.length?{...spec,pages}:spec,applied};
}
const catalogNotice={
 en:'The owner manages available items, prices and stock. Ordering is available only if activated; no online payments.',
 sq:'Artikujt, çmimet dhe stoku menaxhohen nga pronari. Porositë aktivizohen veçmas, pa pagesa online.',
 fr:'Le propriétaire gère les articles, tarifs et stocks. Les commandes sont activées séparément, sans paiement en ligne.'
};
const flexRole={hero:'home',about:'about',services:'services',catalog:'products',projects:'projects',portfolio:'projects',exhibitions:'exhibitions',courses:'courses',rooms:'rooms',menu:'menu'};
export function composeDynamicFlexible(model,plan,{language,implicitHeadings=false}){
 if(plan.status!=='ready')return {model,applied:[]};
 const applied=[],pages=model.pages.map(p=>{
  const s=p.sections[0],role=p.path==='index.html'&&s?.role==='hero'?'home':pageRole(p)??flexRole[s?.role];
  const catalog=s?.feature==='catalog'&&['products','menu'].includes(role);
  if(!roles.has(role)||!s||!['hero','about','services','projects','portfolio','exhibitions','courses','rooms','menu','custom','catalog'].includes(s.role)||s.body.length||s.items.length||s.actions.length||s.feature&&!catalog)return p;
  const c=copyFor(plan,language,role);
  // Structured explicit headings remain untouched. Only strict implicit page
  // layouts may receive a new title.
  applied.push(p.path);return {...p,sections:[{...s,heading:implicitHeadings?c.title:s.heading,body:catalog?[c.body,catalogNotice[language]]:[c.body]},...p.sections.slice(1)]};
 });
 return {model:applied.length?{...model,pages}:model,applied};
}
