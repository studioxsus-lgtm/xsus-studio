import {richSelectionHeading,richSelectionFields,isRichSelectionField,richSelectionKind} from './rich-component-intent.mjs';
import {configuratorCss,configuratorScript,configuratorQuestion,validConfigurator,parseMinor,renderConfigurator,readConfigurator} from './configurator-component.mjs';
import {wizardCss,wizardScript,wizardQuestion,validWizardSteps,renderWizard,readWizardSteps} from './wizard-component.mjs';
import {choiceCss,choiceQuestion,validChoices,renderChoices,readChoices} from './choice-component.mjs';
import {posix} from 'node:path';
import {tableSortScript,tableSortCss} from './table-sort-runtime.mjs';
// Canonical, data-grounded components. Native controls or the existing
// authenticated contact publication path only; no arbitrary script or fake API.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {disabledWebsiteFeature} from './requirement-policy.mjs';
import {hasWebsiteFeature} from './website-operations.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {parseNaturalCreation,splitCreationLines,creationKind} from './natural-creation.mjs';
import {extractPreservationRequest} from './natural-edit-request.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const text=(s,n)=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=n&&!/[<>\u0000-\u001f]/u.test(s);
const words={
 en:{question:'Provide the component title, its exact data and a page. For sortable tables give 2–5 columns and complete rows; for accordion FAQs give 2–12 question/answer pairs. You can paste separate Columns, Row or Question lines with | separators and an explicit Component page, or use quoted prose. Choice selectors, wizards and configurators also support Choice option, Wizard step, Base price, Choice limits and Priced option lines. Standard declarations remain supported. Contact form uses the existing name, email and message fields.',target:'Choose an existing page and a unique component title. Contact forms cannot override a previous exclusion.',name:'Name',email:'Email',message:'Message',send:'Send message',note:'Contact messages are available only after approved publication using XSUS Web. No message is sent in preview.'},
 sq:{question:'Jep titullin, të dhënat e sakta dhe faqen. Për tabelë me renditje jep 2–5 kolona dhe rreshta të plotë; për FAQ me harmonikë jep 2–12 pyetje dhe përgjigje. Mund të përdorësh rreshta Kolonat, Rreshti ose Pyetje me ndarës | dhe Faqja e komponentit, ose fjali me thonjëza. Zgjedhësit, udhëzuesit dhe konfiguruesit pranojnë Opsioni i zgjedhësit, Hapi i udhëzuesit, Çmimi bazë, Kufijtë e zgjedhjes dhe Opsioni me çmim. Deklaratat standarde mbështeten. Formulari i kontaktit përdor emrin, emailin dhe mesazhin.',target:'Zgjidh një faqe ekzistuese dhe titull unik. Formulari nuk mund të anashkalojë një përjashtim të mëparshëm.',name:'Emri',email:'Email',message:'Mesazhi',send:'Dërgo mesazhin',note:'Mesazhet e kontaktit aktivizohen pas publikimit të miratuar në XSUS Web. Në parapamje nuk dërgohet mesazh.'},
 fr:{question:'Indiquez le titre, les données exactes et la page. Pour un tableau triable, indiquez 2–5 colonnes et des lignes complètes ; pour un FAQ accordéon, 2–12 questions et réponses. Utilisez des lignes Colonnes, Ligne ou Question séparées par | et Page du composant, ou des phrases entre guillemets. Les sélecteurs, assistants et configurateurs acceptent Option du sélecteur, Étape de l’assistant, Prix de base, Limites de choix et Option chiffrée. Les déclarations standard restent prises en charge. Le formulaire utilise les champs nom, courriel et message.',target:'Choisissez une page existante et un titre unique. Un formulaire ne peut pas contourner une exclusion antérieure.',name:'Nom',email:'E-mail',message:'Message',send:'Envoyer',note:'Les messages de contact sont disponibles après publication approuvée avec XSUS Web. Aucun message n’est envoyé dans l’aperçu.'}
};
const head=new RegExp(String.raw`^\s*(Sortable comparison table|Sortable table|Tabel[eë] krahasimi me renditje|Tabel[eë] me renditje|Tableau comparatif triable|Tableau triable|Accordion FAQ|Exclusive FAQ|FAQ me harmonik[eë]|FAQ me nj[eë] pyetje t[eë] hapur|FAQ accord[eé]on|FAQ exclusive|FAQ component|Komponent FAQ|Composant FAQ|Comparison table|Tabel[eë] krahasimi|Tableau comparatif|Contact component|Komponent kontakti|Composant contact|${richSelectionHeading})\s*:\s*(.*?)\s*$`,'iu');
const question=/^\s*(?:Question|Pyetje)\s*:\s*(.*?)\s*$/iu;
const columns=/^\s*(?:Columns|Kolonat|Colonnes)\s*:\s*(.*?)\s*$/iu;
const row=/^\s*(?:Row|Rreshti|Ligne)\s*:\s*(.*?)\s*$/iu;
const page=/^\s*(?:Component page|Faqja e komponentit|Page du composant)\s*:\s*(.*?)\s*$/iu;
const richHead=/^(?:sortable|tabel[eë](?: krahasimi)? me renditje|tableau(?: comparatif)? triable|accordion faq|exclusive faq|faq me |faq accord[eé]on|faq exclusive)/iu;
export const isRichComponentBlockHeader=line=>{const h=head.exec(line);return Boolean(h&&(richHead.test(h[1])||richSelectionKind(h[1])))};
export const isRichComponentBlockRequest=prompt=>typeof prompt==='string'&&prompt.split(/\r?\n/u).some(isRichComponentBlockHeader);
export const isComponentBlockField=line=>[columns,row,page,question].some(r=>r.test(line))||isRichSelectionField(line);
const kindOf=s=>richSelectionKind(s)??(/faq/iu.test(s)?'faq':/table|tabel/iu.test(s)?'table':'contact');
const split=s=>s.split('|').map(v=>v.trim());
const unique=a=>new Set(a.map(fold)).size===a.length;
const valid=p=>p&&text(p.title,100)&&text(p.page,120)&&(
 p.kind==='faq'&&(p.exclusive===undefined||typeof p.exclusive==='boolean')&&Array.isArray(p.items)&&p.items.length>=1&&p.items.length<=12&&p.items.every(r=>r.length===2&&text(r[0],160)&&text(r[1],600))&&unique(p.items.map(r=>r[0]))||
 p.kind==='table'&&(p.sortable===undefined||typeof p.sortable==='boolean')&&Array.isArray(p.columns)&&p.columns.length>=2&&p.columns.length<=5&&p.columns.every(c=>text(c,80))&&unique(p.columns)&&Array.isArray(p.rows)&&p.rows.length>=1&&p.rows.length<=20&&p.rows.every(r=>r.length===p.columns.length&&r.every(c=>text(c,160)))||
 p.kind==='configurator'&&validConfigurator(p.configuration)||p.kind==='choice'&&validChoices(p.items)||p.kind==='wizard'&&validWizardSteps(p.steps)||p.kind==='contact');
const clarify=(l,k='question')=>({status:'clarification_required',questions:[words[l][k]]});
export const componentKinds=Object.freeze(['add-faq-component','add-table-component','add-contact-component','add-choice-component','add-wizard-component','add-configurator-component']);
export function parseComponents(prompt,language='en'){
 if(typeof prompt!=='string'||prompt.length>12000||!words[language])throw TypeError('Invalid component request');
 const natural=/^(?:(?:please|t[eë] lutem|s'il vous pla[iî]t)[, ]+)?(?:add|shto|ajoute(?:r|z)?)\s+(?:(?:a|an|nj[eë]|un)\s+)?(?:contact form|formular(?:in)? (?:e |t[eë] )?kontakt(?:i|it)?|formulaire de contact)\s+(?:on (?:the )?page|n[eë] faqen|sur la page)\s+(?:"([^"\n]+)"|“([^”\n]+)”|«([^»\n]+)»|([\p{L}\p{N}_./ -]{1,120}?))[.!]?$/iu.exec(prompt.trim());
 if(natural){const page=(natural[1]??natural[2]??natural[3]??natural[4]).trim();return {status:'ready',plans:[{kind:'contact',title:{en:'Contact us',sq:'Na kontakto',fr:'Contactez-nous'}[language],page}],basePrompt:''}}
 const lines=splitCreationLines(prompt),plans=[],remaining=[];
 for(let i=0;i<lines.length;i++){
  const h=head.exec(lines[i]);if(!h){const natural=parseNaturalCreation(lines[i],language);if(natural&&natural.kind!=='calculator'){if(natural.invalid||!valid(natural.plan)||plans.length>=6)return natural.kind==='configurator'?{status:'clarification_required',questions:[configuratorQuestion[language]]}:natural.kind==='choice'?{status:'clarification_required',questions:[choiceQuestion[language]]}:natural.kind==='wizard'?{status:'clarification_required',questions:[wizardQuestion[language]]}:clarify(language);plans.push(natural.plan);continue}remaining.push(lines[i]);continue}
  const p={kind:kindOf(h[1]),title:h[2],page:'index.html'};const rich=isRichComponentBlockHeader(lines[i]);let j=i+1;
  if(rich){if(p.kind==='table')p.sortable=true;else if(p.kind==='faq')p.exclusive=true;}
  if(p.kind==='faq'){p.items=[];for(;j<lines.length&&question.test(lines[j]);j++)p.items.push(split(question.exec(lines[j])[1]))}
  if(p.kind==='table'){const c=columns.exec(lines[j]??'');if(!c)return clarify(language);p.columns=split(c[1]);p.rows=[];for(j++;j<lines.length&&row.test(lines[j]);j++)p.rows.push(split(row.exec(lines[j])[1]))}
  if(p.kind==='choice'){p.items=[];for(;j<lines.length&&richSelectionFields.choice.test(lines[j]);j++)p.items.push(split(richSelectionFields.choice.exec(lines[j])[1]))}
  if(p.kind==='wizard'){p.steps=[];for(;j<lines.length&&richSelectionFields.step.test(lines[j]);j++){const [label,...options]=split(richSelectionFields.step.exec(lines[j])[1]);p.steps.push({label,options})}}
  if(p.kind==='configurator'){
   const base=richSelectionFields.base.exec(lines[j++]??''),limits=richSelectionFields.limits.exec(lines[j++]??'');
   const b=/^(\d+(?:[.,]\d{1,2})?)\s+(EUR|USD|GBP)$/iu.exec(base?.[1]??''),l=/^(\d)\s*\|\s*(\d)$/u.exec(limits?.[1]??'');
   if(!b||!l)return clarify(language);
   try{
    p.configuration={currency:b[2].toUpperCase(),base:parseMinor(b[1]),min:Number(l[1]),max:Number(l[2]),options:[]};
    for(;j<lines.length&&richSelectionFields.price.test(lines[j]);j++){
     const parts=split(richSelectionFields.price.exec(lines[j])[1]);if(parts.length!==2)return clarify(language);
     p.configuration.options.push({label:parts[0],price:parseMinor(parts[1])});
    }
   }catch{return clarify(language)}
  }
  const route=page.exec(lines[j]??'');if(route){p.page=route[1];j++}else if(rich)return clarify(language);
  if(!valid(p)||p.exclusive&&p.items.length<2||plans.length>=6)return clarify(language);
  // A block is self-contained: follow with another typed block or an empty line.
  if(j<lines.length&&lines[j].trim()&&!head.test(lines[j])&&!(rich&&creationKind(lines[j]))&&!/^(?:Calculator|Kalkulatori?|Calculateur|Filter list|Lista me filtra|Liste filtrable)\s*:/iu.test(lines[j]))return clarify(language);
  plans.push(p);i=j-1;
 }
 if(plans.length&&remaining.some(isComponentBlockField))return clarify(language);
 const basePrompt=remaining.join('\n').trim();
 const excluded={configurator:/\b(?:no|without|do not add|mos shto|pa|sans|pas de)\s+(?:an? |nj[eë] |un |une |le |la )?(?:package configurator|estimate configurator|konfigurues paketash|konfigurues oferte|configurateur de forfait|configurateur de devis)\b/iu,wizard:/\b(?:no|without|do not add|mos shto|pa|sans|pas de)\s+(?:an? |nj[eë] |un |une |le |la )?(?:step-by-step selector|step-by-step guide|multi-step selector|guided selector|udh[eë]zues(?:in)? me hapa|zgjedh[eë]s me hapa|assistant par [eé]tapes|s[eé]lecteur par [eé]tapes)\b/iu,choice:/\b(?:no|without|do not add|mos shto|pa|sans|pas de)\s+(?:an? |nj[eë] |un |une |le |la )?(?:option selectors?|package selectors?|zgjedh[eë]s|s[eé]lecteur)\b/iu,faq:/\b(?:no|without|do not add|mos shto|pa|sans|pas de)\s+(?:a |nj[eë] |un )?(?:accordion faq|exclusive faq|faq|component faq|komponent faq|composant faq)\b/iu,table:/\b(?:no|without|do not add|mos shto|pa|sans|pas de)\s+(?:a |nj[eë] |un )?(?:sortable comparison tables?|sortable tables?|comparison tables?|tables?|tabel[eë] krahasimi|tabel[eë]n?|tabela|tableau(?:x)? comparatif(?:s)?|tableau(?:x)?)\b/iu};
 if(plans.some(p=>excluded[p.kind]?.test(basePrompt)))return clarify(language);
 // Never ignore an explicit component request without its required data.
 const requirement=/\b(?:add|create|include|shto|krijo|p[eë]rfshi|ajoutez|cr[eé]ez|incluez)\s+(?:(?:a|an|nj[eë]|une|un)\s+)?(?:faq component|komponent faq|composant faq|comparison table|tabel[eë] krahasimi|tableau comparatif|contact component|komponent kontakti|composant contact)\b/iu;
 if(!plans.length&&requirement.test(basePrompt))return clarify(language);
 return {status:'ready',plans,basePrompt};
}
export const componentCss='\n/* XSUS native components */ .xs-synth-component{min-width:0;max-width:100%;overflow-wrap:anywhere}.xs-component-faq details{border:1px solid var(--accent);border-radius:.6rem;background:var(--surface);margin:.7rem 0;padding:.6rem 1rem}.xs-component-faq summary{cursor:pointer;min-height:44px;padding:.7rem 0;font-weight:650}.xs-component-faq details p{margin:.5rem 0 1rem}.xs-component-table table{border-collapse:collapse;table-layout:fixed;width:100%;max-width:100%;font-size:clamp(.8rem,2vw,1rem)}.xs-component-table caption{text-align:start;font-weight:650;margin-bottom:.75rem}.xs-component-table th,.xs-component-table td{border:1px solid var(--accent);padding:clamp(.35rem,1.5vw,.9rem);text-align:start;overflow-wrap:anywhere;vertical-align:top}.xs-component-table th{background:var(--surface)}.xs-component-contact label{display:grid;gap:.3rem;margin:.75rem 0}.xs-component-contact :is(input,textarea){max-width:100%;width:min(100%,30rem);font:inherit;padding:.6rem;background:var(--bg);color:var(--fg);border:1px solid var(--accent);border-radius:.4rem}';
function render(p,lang,id){
 const w=words[lang];let content='';
 if(p.kind==='faq')content=p.items.map(([q,a])=>'<details'+(p.exclusive?' name="'+id+'"':'')+'><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('');
 if(p.kind==='table')content='<table'+(p.sortable?' data-xs-sortable="1"':'')+'><caption>'+esc(p.title)+'</caption><thead><tr>'+p.columns.map((c,i)=>p.sortable?'<th scope="col" aria-sort="none"><button type="button" data-xs-sort-column="'+i+'">'+esc(c)+'</button></th>':'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+p.rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 if(p.kind==='choice')content=renderChoices(p.items,id);
 if(p.kind==='configurator')content=renderConfigurator(p.configuration,id,lang);
 if(p.kind==='wizard')content=renderWizard(p.steps,id,lang);
 if(p.kind==='contact')content='<p>'+esc(w.note)+'</p><form><label>'+w.name+'<input name="name" required maxlength="100"></label><label>'+w.email+'<input name="email" type="email" required maxlength="254"></label><label>'+w.message+'<textarea name="message" required maxlength="2000"></textarea></label><button type="submit" disabled>'+w.send+'</button></form>';
 return '<section class="xs-synth-component xs-component-'+p.kind+'" data-xs-component="'+p.kind+'" aria-labelledby="'+id+'"'+(p.kind==='contact'?' data-xs-feature="contact"':'')+'><h2 id="'+id+'">'+esc(p.title)+'</h2>'+content+'</section>';
}
const blockRE=/<section class="xs-synth-component xs-component-(faq|table|contact|choice|wizard|configurator)" data-xs-component="\1" aria-labelledby="(xs-component-[1-9][0-9]?)"(?: data-xs-feature="contact")?><h2 id="\2">([^<>]+)<\/h2>[\s\S]*?<\/section>/g;
export function componentState(files,path,{definitionOnly=false}={}){
 const html=files[path];if(typeof html!=='string')return {ok:false,blocks:[],present:false};
 const count=[...html.matchAll(/\bdata-xs-component=/g)].length;if(!count)return html.includes('name="xs-choice-')||html.includes('data-xs-wizard-')||html.includes('xs-wizard.js')||html.includes('name="xs-wizard-')||html.includes('xs-configurator.js')||html.includes('data-xs-config-')||html.includes('xs-table-sort.js')||html.includes('data-xs-sort-column=')||html.includes('data-xs-sortable=')?{ok:false,blocks:[],present:true}:{ok:true,blocks:[],present:false};
 const blocks=[...html.matchAll(blockRE)],lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1];
 if(!lang||blocks.length!==count||count>6||[...html.matchAll(/\b(?:data-xs-sortable|data-xs-sort-column)=|name="xs-component-[1-9][0-9]?"/g)].length!==[...blocks.map(b=>b[0]).join('').matchAll(/\b(?:data-xs-sortable|data-xs-sort-column)=|name="xs-component-[1-9][0-9]?"/g)].length)return {ok:false,blocks:[],present:true};
 if((html.match(/name="xs-choice-[^"]*"/g)??[]).length!==(blocks.map(b=>b[0]).join('').match(/name="xs-choice-[^"]*"/g)??[]).length)return {ok:false,blocks:[],present:true};
 const wizardMarkers=source=>source.match(/\bdata-xs-wizard-[a-z-]+=|name="xs-wizard-[^"]*"/g)??[];
 if(wizardMarkers(html).length!==wizardMarkers(blocks.map(b=>b[0]).join('')).length)return {ok:false,blocks:[],present:true};
 const configMarkers=source=>source.match(/\bdata-xs-config-[a-z-]+=/g)??[];if(configMarkers(html).length!==configMarkers(blocks.map(b=>b[0]).join('')).length)return {ok:false,blocks:[],present:true};
 const out=[],ids=new Set(),titles=new Set();
 for(const [whole,kind,id,title] of blocks){
  const p={kind,title:decode(title),page:path};
  if(kind==='configurator'){p.configuration=readConfigurator(whole);if(!definitionOnly&&!files['design.css']?.includes(configuratorCss))return {ok:false,blocks:[],present:true};}
  if(kind==='wizard'){p.steps=readWizardSteps(whole);if(!definitionOnly&&!files['design.css']?.includes(wizardCss))return {ok:false,blocks:[],present:true};}
  if(kind==='choice'){p.items=readChoices(whole);if(!files['design.css']?.includes(choiceCss))return {ok:false,blocks:[],present:true};}
  if(kind==='faq'){p.exclusive=whole.includes('<details name="'+id+'">');p.items=[...whole.matchAll(/<details(?: name="xs-component-[1-9][0-9]?")?><summary>([^<>]+)<\/summary><p>([^<>]+)<\/p><\/details>/g)].map(m=>[decode(m[1]),decode(m[2])]);}
  if(kind==='table'){p.sortable=whole.includes('<table data-xs-sortable="1">');p.columns=[...whole.matchAll(p.sortable?/<th scope="col" aria-sort="none"><button type="button" data-xs-sort-column="\d">([^<>]+)<\/button><\/th>/g:/<th scope="col">([^<>]+)<\/th>/g)].map(m=>decode(m[1]));const body=/<tbody>([\s\S]*?)<\/tbody>/.exec(whole)?.[1]??'';p.rows=[...body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m=>[...m[1].matchAll(/<td>([^<>]+)<\/td>/g)].map(v=>decode(v[1])))}
  if(ids.has(id)||titles.has(fold(p.title))||!valid(p)||render(p,lang,id)!==whole||html.split('id="'+id+'"').length!==2)return {ok:false,blocks:[],present:true};
  ids.add(id);titles.add(fold(p.title));out.push({...p,id,html:whole});
 }
 const sorted=out.some(b=>b.sortable),src=posix.relative(posix.dirname(path),'xs-table-sort.js'),link='<script src="'+src+'" defer></script>';
 const linkCount=html.split(link).length-1,referenceCount=html.split('xs-table-sort.js').length-1;
 // A missing exact known link is recoverable; duplicated or noncanonical references are not.
 if(sorted&&(referenceCount!==linkCount||linkCount>1||!definitionOnly&&(files['xs-table-sort.js']!==tableSortScript||linkCount!==1))||!sorted&&referenceCount)return {ok:false,blocks:[],present:true};
 const wizard=out.some(b=>b.kind==='wizard'),wizardSrc=posix.relative(posix.dirname(path),'xs-wizard.js'),wizardLink='<script src="'+wizardSrc+'" defer></script>';
 const wizardRefs=html.split('xs-wizard.js').length-1,wizardLinks=html.split(wizardLink).length-1;
 if(wizard&&(wizardRefs!==wizardLinks||wizardLinks>1||!definitionOnly&&(wizardLinks!==1||files['xs-wizard.js']!==wizardScript))||!wizard&&wizardRefs)return {ok:false,blocks:[],present:true};
 const config=out.some(b=>b.kind==='configurator'),configSrc=posix.relative(posix.dirname(path),'xs-configurator.js'),configLink='<script src="'+configSrc+'" defer></script>';
 const configRefs=html.split('xs-configurator.js').length-1,configLinks=html.split(configLink).length-1;
 if(config&&(configRefs!==configLinks||configLinks>1||!definitionOnly&&(configLinks!==1||files['xs-configurator.js']!==configuratorScript))||!config&&configRefs)return {ok:false,blocks:[],present:true};
 if(out.some(b=>b.kind==='contact')&&disabledWebsiteFeature(html,'contact'))return {ok:false,blocks:[],present:true};
 return {ok:true,blocks:out,present:true,...(definitionOnly&&sorted?{runtimeLinked:files['xs-table-sort.js']===tableSortScript&&linkCount===1}:{} ),...(definitionOnly&&wizard?{wizardRuntimeLinked:files['xs-wizard.js']===wizardScript&&wizardLinks===1&&files['design.css']?.includes(wizardCss)===true}:{}),...(definitionOnly&&config?{configuratorRuntimeLinked:files['xs-configurator.js']===configuratorScript&&configLinks===1&&files['design.css']?.includes(configuratorCss)===true}:{})};
}
export function assertComponentsPreserved(before,after,language,{allowAdd=false,repairRuntime=false}={}){
 const previous=Object.keys(before).filter(p=>p.endsWith('.html')).map(p=>({p,...componentState(before,p,{definitionOnly:repairRuntime})})).filter(s=>s.present);
 for(const old of previous){const next=componentState(after,old.p);if(!old.ok||!next.ok||old.blocks.some(b=>!next.blocks.some(n=>n.html===b.html))||!allowAdd&&next.blocks.length!==old.blocks.length)throw clarificationError([words[language].target])}
 for(const p of Object.keys(after).filter(p=>p.endsWith('.html'))){const next=componentState(after,p);if(!next.ok||!allowAdd&&next.present&&!previous.some(s=>s.p===p))throw clarificationError([words[language].target])}
}
export function synthesizeComponents(project,plans,language='en'){
 if(!plans.length||project.status!=='draft')return project;
 const files={...project.files},operations=[];
 for(const raw of plans){
  if(!valid(raw))return clarify(language);let path;try{path=resolveAssistantPage(files,raw.page)}catch{return clarify(language,'target')}
  const p={...raw,page:path},state=componentState(files,path),html=files[path],lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1];
  if(!lang||!state.ok||state.blocks.length>=6||state.blocks.some(b=>fold(b.title)===fold(p.title))||typeof files['design.css']!=='string'||html.split('</main>').length!==2)return clarify(language,'target');
  if(p.kind==='contact'&&(hasWebsiteFeature(html,'contact')||Object.entries(files).some(([k,v])=>k.endsWith('.html')&&disabledWebsiteFeature(v,'contact'))))return clarify(language,'target');
  let n=1;while(html.includes('id="xs-component-'+n+'"')&&n<100)n++;
  if(n>=100)return clarify(language,'target');
  files[path]=html.replace('</main>',()=>render(p,lang,'xs-component-'+n)+'</main>');
  if(!files['design.css'].includes('/* XSUS native components */'))files['design.css']+=componentCss;
  if(p.kind==='choice'&&!files['design.css'].includes(choiceCss))files['design.css']+=choiceCss;
  if(p.kind==='configurator'){
   if(Object.hasOwn(files,'xs-configurator.js')&&files['xs-configurator.js']!==configuratorScript)return clarify(language,'target');
   const link='<script src="'+posix.relative(posix.dirname(path),'xs-configurator.js')+'" defer></script>';
   if(!files[path].includes(link))files[path]=files[path].replace('</body>',()=>link+'</body>');
   if(!files['design.css'].includes(configuratorCss))files['design.css']+=configuratorCss;
   files['xs-configurator.js']=configuratorScript;
  }
  if(p.kind==='table'&&p.sortable){
   if(Object.hasOwn(files,'xs-table-sort.js')&&files['xs-table-sort.js']!==tableSortScript)return clarify(language,'target');
   const link='<script src="'+posix.relative(posix.dirname(path),'xs-table-sort.js')+'" defer></script>';
   if(!files[path].includes(link))files[path]=files[path].replace('</body>',()=>link+'</body>');
   if(!files['design.css'].includes(tableSortCss))files['design.css']+=tableSortCss;
   files['xs-table-sort.js']=tableSortScript;
  }
  if(p.kind==='wizard'){
   if(Object.hasOwn(files,'xs-wizard.js')&&files['xs-wizard.js']!==wizardScript)return clarify(language,'target');
   const link='<script src="'+posix.relative(posix.dirname(path),'xs-wizard.js')+'" defer></script>';
   if(!files[path].includes(link))files[path]=files[path].replace('</body>',()=>link+'</body>');
   if(!files['design.css'].includes(wizardCss))files['design.css']+=wizardCss;
   files['xs-wizard.js']=wizardScript;
  }
  if(!componentState(files,path).ok)return clarify(language,'target');
  operations.push({kind:'add-'+p.kind+'-component',path});
 }
 const base=validateProject(files),audit=auditGeneratedWebsite(files),validation={valid:base.valid&&audit.valid,errors:[...base.errors,...audit.errors],technical:audit};
 if(!validation.valid)return {...project,status:'validation_failed',validation};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {...project,files,manifest,validation,componentOperations:operations};
}
export function prepareComponentAddition(files,prompt,language){
 const request=parseComponents(extractPreservationRequest(prompt).command,language);
 if(request.status==='clarification_required')throw clarificationError(request.questions);
 if(!request.plans.length)return null;
 if(request.basePrompt&&!/^(?:add (?:the following )?components|shto komponent[eë]t(?: e m[eë]posht[eë]m)?|ajoutez les composants(?: suivants)?)[.!:]?$/iu.test(request.basePrompt))throw clarificationError([words[language].question]);
 const next=synthesizeComponents({status:'draft',files},request.plans,language);
 if(next.status==='clarification_required')throw clarificationError(next.questions);
 if(next.status!=='draft')throw TypeError('Invalid component proposal');
 assertComponentsPreserved(files,next.files,language,{allowAdd:true});
 const last=request.plans.at(-1),path=next.componentOperations.at(-1).path;
 return {files:next.files,operations:next.componentOperations,focus:{kind:last.kind,path,name:last.title}};
}

export function replaceComponent(files,path,id,update){
 const before=componentState(files,path),old=before.blocks.find(b=>b.id===id);if(!before.ok||!old)return false;
 const lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(files[path])?.[1],p={...old,...update};
 if(!lang||!valid(p))return false;
 const replacement=render(p,lang,id);if(replacement===old.html||files[path].split(old.html).length!==2)return false;
 let html=files[path].replace(old.html,()=>replacement);const src=posix.relative(posix.dirname(path),'xs-table-sort.js'),link='<script src="'+src+'" defer></script>';
 if(p.sortable){
  if(Object.hasOwn(files,'xs-table-sort.js')&&files['xs-table-sort.js']!==tableSortScript||typeof files['design.css']!=='string')return false;
  files['xs-table-sort.js']=tableSortScript;if(!html.includes(link))html=html.replace('</body>',()=>link+'</body>');
  if(!files['design.css'].includes('/* XSUS table sorting */'))files['design.css']+=tableSortCss;
 }else if(!html.includes('data-xs-sortable="1"'))html=html.replace(link,'');
 files[path]=html;
 if(old.sortable&&!p.sortable&&!Object.entries(files).some(([p,v])=>p.endsWith('.html')&&v.includes('data-xs-sortable="1"')))delete files['xs-table-sort.js'];
 return componentState(files,path).ok;
}

// Restore only a missing reserved runtime or its exact missing reference.
// The canonical component markup (including every row and question) remains byte-identical.
export function repairTableSortRuntime(files){
 const states=Object.keys(files).filter(p=>p.endsWith('.html')).map(path=>({path,...componentState(files,path,{definitionOnly:true})}));
 if(states.some(s=>!s.ok)||Object.hasOwn(files,'xs-table-sort.js')&&files['xs-table-sort.js']!==tableSortScript)return [];
 const sorted=states.filter(s=>s.blocks.some(b=>b.sortable));if(!sorted.length)return [];
 if(sorted.some(s=>files[s.path].split('</body>').length!==2))return [];
 const changes=[];
 if(!Object.hasOwn(files,'xs-table-sort.js')){files['xs-table-sort.js']=tableSortScript;changes.push({path:'xs-table-sort.js',code:'repair-table-sort-runtime'})}
 for(const s of sorted){
  const html=files[s.path],src=posix.relative(posix.dirname(s.path),'xs-table-sort.js'),link='<script src="'+src+'" defer></script>';
  if(!html.includes(link)){files[s.path]=html.replace('</body>',()=>link+'</body>');changes.push({path:s.path,code:'repair-table-sort-runtime'})}
 }
 return changes;
}
