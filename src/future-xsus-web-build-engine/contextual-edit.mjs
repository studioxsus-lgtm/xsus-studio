import {clearRedesignAxes} from './creative-redesign-css.mjs';
import {parseNaturalRule,resolveNaturalRule} from './natural-rule-intent.mjs';
import {parseFunctionalComponentEdit,prepareFunctionalComponentEdits,functionalComponentKinds} from './functional-component-edits.mjs';
import {assertComponentsPreserved} from './component-synthesis.mjs';
import {parseNaturalCalculation,resolveNaturalCalculation} from './natural-calculation-intent.mjs';
import {parseFilterEdit,applyFilterEdit,filterEditKinds} from './filter-edits.mjs';
import {assertFiltersPreserved} from './filter-synthesis.mjs';
import {splitEditInstructions,clarifyCompoundStep} from './compound-edit-intent.mjs';
import {extractPreservationRequest,normalizeNaturalCommand,parseNaturalPageRequest,assertPreservationRequest} from './natural-edit-request.mjs';
import {parseCalculationEdit,applyCalculationEdit,calculationEditKinds,assertCalculatorsPreserved} from './calculation-edits.mjs';
import {parseAdvancedConversation,applyAdvancedConversation,advancedConversationKinds} from './advanced-conversation.mjs';
import {readSeo} from './seo.mjs';
import {parseStructuralEdit,addStructuralPage,movePageNavigation,editButton,stylePage,syncSectionNavigation} from './structural-edit.mjs';
import {createDesignSystem} from './design.mjs';
import {contrastRatio} from './brand.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {createSourceEditor} from './source-editor.mjs';
import {parseContextualFollowup,bindFollowup} from './edit-conversation-context.mjs';
import {parseAssistantEdit,resolveAssistantPage,resolveAssistantSectionPage,validateAssistantFocus,applyAssistantEdit} from './assistant-edits.mjs';

const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const unsupported=()=>{throw TypeError('Unsupported contextual edit')};
const targetError=()=>{throw TypeError('Invalid contextual target')};
const plain=(value,limit=200)=>{const s=value.trim().replace(/^(?:"([^"]+)"|“([^”]+)”)$/u,(_,a,b)=>a??b);if(!s||s.length>limit||/[\u0000-\u001f]/u.test(s))unsupported();return s};
const htmlPath='[a-zA-Z0-9_-]+(?:/[a-zA-Z0-9_-]+)*\\.html';
const titlePattern=/<title>[^<]*<\/title>/gi;
function replaceOne(source,pattern,fn){const matches=[...source.matchAll(pattern)];if(matches.length!==1)targetError();return source.replace(pattern,fn)}
export function isExplicitReplacement(prompt){
 return /^(?:new website|create (?:a )?new website|replace (?:the )?entire website|rebuild (?:the )?entire website|krijo (?:nje )?website te ri|rikrijo (?:te )?gjithe (?:website|web|faqen)|zevendeso (?:te )?gjithe (?:website|web|faqen)|nouveau site|creer un nouveau site|remplacer (?:tout le|l ensemble du) site)(?:$|[\s:,.])/u.test(fold(prompt.trim()));
}
const paletteNames=new Map([
 ['blue','ocean'],['blu','ocean'],['kalter','ocean'],['kaltër','ocean'],['bleu','ocean'],['ocean','ocean'],
 ['green','forest'],['gjelber','forest'],['vert','forest'],['forest','forest'],
 ['dark','studio'],['black','studio'],['erret','studio'],['zeze','studio'],['noir','studio'],['sombre','studio'],['studio','studio'],
 ['cream','sand'],['beige','sand'],['krem','sand'],['sable','sand'],['sand','sand'],
 ['terracotta','bistro'],['terrakote','bistro'],['bistro','bistro'],
 ['teal','coast'],['turquoise','coast'],['turkuaz','coast'],['coast','coast'],
 ['pink','rose'],['roze','rose'],['rose','rose'],
 ['purple','market'],['violet','market'],['vjollce','market'],['lejla','market'],['market','market']
]);
function targetPath(raw){return /^(?:home|homepage|home page|index|kryefaqja|kryefaqes|ballina|ballines|accueil|page d.accueil)$/u.test(fold(raw))?'index.html':raw}
function parse(command,language){
 command=normalizeNaturalCommand(command.replace(/^(?:then|now|pastaj|tani|puis|maintenant)\s*[:,]?\s+/iu,''));
 const component=parseFunctionalComponentEdit(command);if(component)return component;
 const filter=parseFilterEdit(command);if(filter)return filter;
 const naturalPage=parseNaturalPageRequest(command,language);if(naturalPage)return naturalPage;
 const calculation=parseCalculationEdit(command)??parseNaturalRule(command)??parseNaturalCalculation(command);if(calculation)return calculation;
 const advanced=parseAdvancedConversation(command)??parseContextualFollowup(command)??parseStructuralEdit(command)??parseAssistantEdit(command);if(advanced)return advanced;
 const targeted=new RegExp('^(?:edit|modify|ndrysho|modifiko|modifier|modifie)\\s+('+htmlPath+')\\s*:\\s*(title|titulli|titre|heading|titulli kryesor|en-tête|texte|text|teksti)\\s*:\\s*(.+)$','isu').exec(command);
 if(targeted){const [,path,key,value]=targeted;const k=fold(key);return {kind:/^(title|titulli|titre)$/.test(k)?'legacy-title':/^(heading|titulli kryesor|en-tete)$/.test(k)?'headline':'text',path,value:plain(value,k==='text'||k==='teksti'||k==='texte'?2000:200)}}
 const colors=/^(?:change|set|ndrysho|vendos|modifie(?:r|z)?|changez)\s+(?:the\s+|les?\s+|la\s+)?(?:website\s+)?(?:colou?rs?|palette|theme|ngjyrat?|tem[ëa]|couleurs?|thème)\s+(?:to|n[ëe]|en|à)\s+(.+)$/iu.exec(command);
 if(colors){const palette=paletteNames.get(fold(colors[1].trim().replace(/[.!]$/u,'')));if(!palette)unsupported();return {kind:'palette',palette}}
 const accent=/^(?:change|set|ndrysho|vendos|modifie(?:r|z)?)\s+(?:the\s+|la\s+)?(?:accent colou?r|accent|ngjyr[ëa]n? e theksit|couleur d.accent)\s+(?:to|n[ëe]|en|à)\s+(#[0-9a-f]{6})$/iu.exec(command);
 if(accent)return {kind:'accent',color:accent[1].toLowerCase()};
 if(/^(?:add|shto|ajoute(?:r|z)?)\s+(?:a |an |nj[ëe] |une )?(?:(?:page|faqe|page de)\s+)?(?:gallery(?: page)?|galeri(?:e|n[ëe])?|galerie)(?:\s+page)?[.!]?$/iu.test(command))return {kind:'gallery'};
 const add=/^(?:add|shto|ajoute(?:r|z)?)\s+(?:a |nj[ëe] |une )?(?:page|faqen?|page)\s+["“]([^"”]+)["”]\s*:\s*(.+)$/isu.exec(command);
 if(add)return {kind:'add-page',title:plain(add[1],80),body:plain(add[2],2000)};
 const natural=new RegExp('^(?:change|set|ndrysho|vendos|modifie(?:r|z)?|changez)\\s+(?:the\\s+|le\\s+|la\\s+)?(title|heading|text|titullin(?: kryesor)?|tekstin|titre|texte)\\s+(?:(?:of|on|e|de)\\s+(?:(?:the page|faqes|la page)\\s+)?('+htmlPath+'|home(?:page| page)?|kryefaqes|kryefaqja|ballines|ballinës|accueil|page d.accueil)\\s+)?(?:to|n[ëe]|en|à)\\s+(.+)$','isu').exec(command);
 if(natural){const key=fold(natural[1]);return {kind:/text|tekst/.test(key)?'text':/heading|kryesor/.test(key)?'headline':'title',path:targetPath(natural[2]??'index.html'),value:plain(natural[3],/text|tekst/.test(key)?2000:200)}}
 unsupported();
}
const colorsFrom=css=>Object.fromEntries([...css.matchAll(/--(bg|fg|accent|surface):(#[0-9a-f]{6})/gi)].map(m=>[m[1],m[2].toLowerCase()]));
function paletteEdit(files,op){
 const path='design.css';if(!Object.hasOwn(files,path))targetError();
 let css=files[path];const original=colorsFrom(css);if(Object.keys(original).length!==4)targetError();
 const colors=op.kind==='palette'?colorsFrom(createDesignSystem({palette:op.palette}).css):{...original,accent:op.color};
 for(const bg of ['bg','surface'])for(const fg of ['fg','accent'])if(contrastRatio(colors[fg],colors[bg])<4.5)throw TypeError('Color contrast too low');
 for(const [key,value] of Object.entries(colors))css=replaceOne(css,new RegExp('--'+key+':#[0-9a-f]{6}','gi'),()=> '--'+key+':'+value);
 files[path]=css;
 if(op.kind==='palette')for(const p of Object.keys(files).filter(p=>p.endsWith('.html')))files[p]=clearRedesignAxes(files[p],['theme']);
}
function textEdit(files,op){
 if(!Object.hasOwn(files,op.path))targetError();
 let html=files[op.path],v=escape(op.value);
 if(op.kind==='legacy-title'||op.kind==='title'){
  html=replaceOne(html,titlePattern,()=>'<title>'+v+'</title>');
  if(op.kind==='title')html=replaceOne(html,/<h1>[^<]*<\/h1>/gi,()=>'<h1>'+v+'</h1>');
 }else {
  // Edit only the first simple text node in the first generated main section.
  const main=/<main>[\s\S]*?<\/main>/i.exec(html);if(!main)targetError();
  const pattern=op.kind==='headline'?/<h2\b[^>]*>[^<]*<\/h2>/i:/<p>[^<]*<\/p>/i;
  if(op.pageFocus){const sections=[...main[0].matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)];const first=sections[0]?.[0];if(!first)targetError();const safe=first.replace(/<(article|form|details|nav|figure|script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length));const paragraphs=[...safe.matchAll(/<p\b([^<>]*)>[^<>]*<\/p>/gi)];if(paragraphs.length!==1)targetError();const m=paragraphs[0],edited=first.slice(0,m.index)+'<p'+m[1]+'>'+v+'</p>'+first.slice(m.index+m[0].length);files[op.path]=html.replace(main[0],()=>main[0].replace(first,()=>edited));return;}
  if(!pattern.test(main[0]))targetError();
  const updated=main[0].replace(pattern,m=>m.replace(/>[^<]*<\/(h2|p)>$/i,(_,tag)=> '>'+v+'</'+tag+'>'));
  html=html.replace(main[0],()=>updated);
 }
 files[op.path]=html;
}
function parseWithPageContext(command,focus,language){
 // Interpret a relative page only when the structured operation recognizes
 // it as its page target. Quoted user content and replacement text stay intact.
 const placeholder='__xsus_current_page__.html';
 const patterns=/"[^"]*"|“[^”]*”|«[^»]*»|(?:on|in) this page|n[eë] k[eë]t[eë] faqe|sur cette page|dans cette page/giu;
 const mapped=command.replace(patterns,m=>/^["“«]/u.test(m)?m:/^(?:on|in) /iu.test(m)?'on page "'+placeholder+'"':/^n/iu.test(m)?'në faqen "'+placeholder+'"':'sur la page "'+placeholder+'"');
 if(mapped!==command){
  let candidate;try{candidate=parse(mapped,language)}catch{}
  if(candidate?.target===placeholder){if(!focus)throw TypeError('Contextual reference needs a target');return {...candidate,target:focus.path}}
 }
 return parse(command,language);
}
export function isCalculationRuleRequest(prompt,language){
 try{return splitEditInstructions(extractPreservationRequest(prompt).command,language).commands.some(c=>{const command=normalizeNaturalCommand(c.replace(/^(?:then|now|pastaj|tani|puis|maintenant)\s*[:,]?\s+/iu,''));return (parseCalculationEdit(command)??parseNaturalRule(command))?.kind==='calculation-rule'})}catch{return false}
}
export function editWebsiteContextually(prompt,original,language,{focus:initialFocus}={}){
 if(!['en','sq','fr'].includes(language))throw TypeError('Invalid language');
 const request=extractPreservationRequest(prompt);
 const {commands,structured}=splitEditInstructions(request.command,language);
 if(request.ambiguousCopy&&/:/u.test(commands.at(-1))&&parseCalculationEdit(normalizeNaturalCommand(commands.at(-1)))?.kind!=='calculation-rule')assertPreservationRequest(original,original,[],language);
 const files=structuredClone(original);
 const siteLanguage=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(files['index.html'])?.[1]?.toLowerCase()??language;
 const parsed=commands.map((c,i)=>{try{return parseWithPageContext(c,{path:'__xsus_current_page__.html'},language)}catch(e){if(structured&&e instanceof TypeError&&e.message==='Unsupported contextual edit')clarifyCompoundStep(language,i);throw e}});
 const legacy=parsed.every(c=>c.kind==='legacy-title');
 const hasFilter=parsed.some(c=>filterEditKinds.includes(c.kind));
 const hasComponent=parsed.some(c=>functionalComponentKinds.includes(c.kind));
 const mixedAllowed=new Set([...filterEditKinds,...calculationEditKinds,...functionalComponentKinds,'headline','text','title','legacy-title','card-text','section-text','page-style']);
 if(hasFilter||hasComponent||parsed.some(c=>c.kind==='calculation-rule'))for(const [i,op] of parsed.entries())if(!mixedAllowed.has(op.kind))clarifyCompoundStep(language,i);
 if(!legacy&&!validateProject(original).valid)throw TypeError('Invalid source for contextual edit');
 let focus=initialFocus===undefined||initialFocus===null?null:validateAssistantFocus(files,initialFocus);
 const applied=[];
 for(const [index,command] of commands.entries()){
 try{
 const stepBefore=request.preserve?{...files}:null;
 let op=parseWithPageContext(command,focus,language);
  const previous={...files};
  if(functionalComponentKinds.includes(op.kind)){
   // Replay a single canonical edit against this transaction's evolving files.
   // The component editor changes only its own block and exact reserved sorter.
   const edit=prepareFunctionalComponentEdits(previous,command,language,{focus});
   if(!edit||edit.operations.length!==1)clarifyCompoundStep(language,index);
   assertCalculatorsPreserved(previous,edit.files,siteLanguage);
   assertFiltersPreserved(previous,edit.files,siteLanguage);
   for(const path of Object.keys(files))if(!Object.hasOwn(edit.files,path))delete files[path];
   Object.assign(files,edit.files);
   applied.push(edit.operations[0]);focus=edit.focus;continue;
  }
  if(filterEditKinds.includes(op.kind)){const edit=applyFilterEdit(files,op,language,focus);assertCalculatorsPreserved(previous,files,siteLanguage);if(hasComponent)assertComponentsPreserved(previous,files,siteLanguage);const appliedOp={kind:op.kind,path:edit.path};if(stepBefore)assertPreservationRequest(stepBefore,files,[appliedOp],siteLanguage);applied.push(appliedOp);focus=edit.focus;continue}
  if(calculationEditKinds.includes(op.kind)){const edit=applyCalculationEdit(files,resolveNaturalRule(files,resolveNaturalCalculation(files,op,language,focus),language,focus),siteLanguage,focus);assertFiltersPreserved(previous,files,siteLanguage);if(hasComponent)assertComponentsPreserved(previous,files,siteLanguage);const appliedOp={kind:op.kind,path:edit.path};if(stepBefore)assertPreservationRequest(stepBefore,files,[appliedOp],siteLanguage);applied.push(appliedOp);focus=validateAssistantFocus(files,edit.focus);continue}
  if(advancedConversationKinds.includes(op.kind)){const edit=applyAdvancedConversation(files,op,siteLanguage,focus);assertCalculatorsPreserved(previous,files,siteLanguage);assertFiltersPreserved(previous,files,siteLanguage);if(hasComponent)assertComponentsPreserved(previous,files,siteLanguage);const appliedOp={kind:op.kind,...(edit.path?{path:edit.path}:{})};if(stepBefore)assertPreservationRequest(stepBefore,files,[appliedOp],siteLanguage);applied.push(appliedOp);focus=edit.focus?validateAssistantFocus(files,edit.focus):null;continue}
  if(op.requiresFocus)op=bindFollowup(op,focus);
  if(op.preferFocus&&['filter','faq','table','contact','choice','wizard','configurator'].includes(focus?.kind))throw TypeError('Contextual reference needs a target');
  if(op.preferFocus)op=focus?{...op,kind:focus.kind==='page'?'page-style':focus.kind==='card'?'card-style':'section-style',target:focus.path,...(focus.kind==='page'?{}:{section:focus.name})}:{kind:'style',style:'composition-'+op.style};
  if(op.target){op.path=resolveAssistantPage(files,op.target)}
  else if(op.section){op.path=resolveAssistantSectionPage(files,op)}
  if(op.kind==='style')op.path='design.css';
  if(['card-text','card-title','card-style','add-card','section-text','section-style','add-section','rename-page','rename-section','move-section','section-layout','style'].includes(op.kind)){const before=files[op.path];applyAssistantEdit(files,op);if(['add-section','rename-section','move-section'].includes(op.kind))syncSectionNavigation(files,op.path,before)}
  else if(op.kind==='palette'||op.kind==='accent')paletteEdit(files,op);
  else if(op.kind==='gallery'||op.kind==='add-page')op.path=addStructuralPage(files,op,siteLanguage);
  else if(op.kind==='move-page')movePageNavigation(files,op);
  else if(op.kind==='link-button'||op.kind==='button-label')editButton(files,op);
  else if(op.kind==='page-style')stylePage(files,op);
  else textEdit(files,op);
  assertCalculatorsPreserved(previous,files,siteLanguage);
  assertFiltersPreserved(previous,files,siteLanguage);
  if(hasComponent)assertComponentsPreserved(previous,files,siteLanguage);
  if(stepBefore)assertPreservationRequest(stepBefore,files,[op],siteLanguage);
  applied.push(op);
  // Only an exact, uniquely resolved target becomes the next turn's context.
  // An unrelated global/page action clears it rather than guessing what "it" means.
  const next=['add-page','gallery','rename-page','move-page','page-style'].includes(op.kind)||op.pageFocus?{kind:'page',path:op.path,name:readSeo(files[op.path]).heading}
   :op.kind==='add-card'?{kind:'card',path:op.path,name:op.title}
   :op.kind==='card-title'?{kind:'card',path:op.path,name:op.value}
   :['card-text','card-style'].includes(op.kind)?{kind:'card',path:op.path,name:op.section}
   :op.kind==='add-section'?{kind:'section',path:op.path,name:op.title}
   :op.kind==='rename-section'?{kind:'section',path:op.path,name:op.value}
   :['section-text','section-layout','move-section','section-style'].includes(op.kind)?{kind:'section',path:op.path,name:op.section}:null;
  focus=next?validateAssistantFocus(files,next):null;
 }catch(e){if(structured&&e instanceof TypeError&&['Unsupported contextual edit','Invalid contextual target','Contextual reference needs a target','Page already exists','Color contrast too low'].includes(e.message))clarifyCompoundStep(language,index);throw e}
 }
 const candidate=createSourceEditor(files).snapshot().files;
 if(!legacy&&!validateProject(candidate).valid)throw TypeError('Invalid contextual result');
 if(applied.some(c=>[...filterEditKinds,...advancedConversationKinds,...calculationEditKinds,...functionalComponentKinds,'move-section','rename-section','add-card','card-title','section-style','card-style','add-page','gallery','move-page','link-button','button-label','page-style','rename-page','add-section'].includes(c.kind))&&!auditGeneratedWebsite(candidate).valid)throw TypeError('Invalid contextual result');
 if(Object.keys(candidate).length===Object.keys(original).length&&Object.keys(candidate).every(p=>candidate[p]===original[p]))throw TypeError('No changes');
 return {files:candidate,operations:applied.map(({kind,path})=>({kind,...(path?{path}:{})})),...(focus?{focus}:{})};
}
