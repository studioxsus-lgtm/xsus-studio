import {isScopedVisualEditRequest,parseScopedVisualEdit,prepareScopedVisualEdit} from './scoped-visual-edit.mjs';
import {posix} from 'node:path';
import {redesignCss} from './creative-redesign-css.mjs';
import {resolveCreativeConcept} from './creative-concept.mjs';
import {includePremiumAxes} from './premium-redesign-css.mjs';
import {inspectPublicationSource} from './publication.mjs';
import {normalizeNaturalCommand,extractPreservationRequest} from './natural-edit-request.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {assertComponentsPreserved} from './component-synthesis.mjs';
import {assertCalculatorsPreserved} from './calculation-edits.mjs';
import {assertFiltersPreserved} from './filter-synthesis.mjs';
import {readSeo} from './seo.mjs';
import {createSourceEditor} from './source-editor.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const verb=String.raw`(?:redesign|transform|redizajno|ridizajno|ridizenjo|transformo|redessinez|redessiner|transformez|reconcevez)`;
const trigger=new RegExp('^'+verb+'(?:\\s|$)','iu');
const ref=String.raw`(?:"[^"\n]+"|“[^”\n]+”|«[^»\n]+»|[\p{L}\p{N}_./ -]{1,120}?)`;
const target=new RegExp(String.raw`^${verb}\s+(?:(?<global>the (?:whole |entire )?(?:website|site)|(?:all|every) pages|(?:t[eë] gjith[eë] )?(?:website-in|website|faqen e internetit)|t[eë] gjitha faqet|(?:tout )?le site(?: entier)?|toutes les pages)|(?<relative>only this page|this page|vet[eë]m k[eë]t[eë] faqe|k[eë]t[eë] faqe|uniquement cette page|cette page)|(?:only (?:the )?page|(?:the )?page|vet[eë]m faqen|faqen|uniquement la page|la page)\s+(?<page>${ref}))\s+(?:with|as|in|me|n[eë]|avec|en)\s+(?<directions>.+?)[.!?]?$`,'iu');
const profile={
 cinematic:{layout:'poster',type:'serif',cards:'editorial',nav:'centered',density:'spacious'},
 editorial:{layout:'gallery',type:'serif',cards:'editorial',nav:'centered',density:'spacious'},
 minimal:{layout:'compact',type:'sans',cards:'lines',nav:'compact',density:'compact'},
 technical:{layout:'rail',type:'mono',cards:'tiles',nav:'compact',density:'comfortable'},
 modern:{layout:'panorama',type:'sans',cards:'tiles',nav:'compact',density:'comfortable'},
 warm:{layout:'split-left',type:'rounded',cards:'tiles',nav:'centered',density:'comfortable'},
 luxury:{layout:'gallery',type:'serif',cards:'lines',nav:'centered',density:'spacious'}
};
const vocabulary={
 profile:{
 cinematic:['cinematic','cinematic style','dizajn kinematografik','stil kinematografik','kinematografik','cinématographique','style cinématographique'],
 editorial:['editorial','editorial style','stil editorial','dizajn editorial','revistor','style éditorial','éditorial'],
 minimal:['minimalist','minimal','minimalist style','stil minimalist','dizajn minimalist','minimaliste','style minimaliste'],
 technical:['technical','technical style','stil teknik','dizajn teknik','style technique','technique'],
 modern:['modern','modern style','stil modern','dizajn modern','moderne','style moderne'],
 warm:['warm','warm style','stil i ngrohtë','stil të ngrohtë','dizajn i ngrohtë','style chaleureux','chaleureux'],
 luxury:['luxury','elegant','premium','luxury style','elegant style','stil elegant','stil luksoz','dizajn luksoz','dizajn elegant','style luxueux','style élégant','luxueux','élégant']
 },
 layout:{
 panorama:['panoramic layout','panorama','kompozim panoramik','paraqitje panoramike','mise en page panoramique','composition panoramique'],
 poster:['poster layout','cinematic hero','hero kinematografik','kompozim poster','composition affiche','hero cinématographique'],
 gallery:['gallery layout','gallery wall','kompozim galerie','kompozim galeri','mise en page galerie','composition galerie'],
 'split-left':['image left','image on the left','foto majtas','imazh majtas','imazhi majtas','image à gauche'],
 'split-right':['image right','image on the right','foto djathtas','imazh djathtas','imazhi djathtas','image à droite'],
 rail:['side panel','rail layout','panel anësor','kompozim me panel anësor','panneau latéral'],
 compact:['compact layout','compact hero','kompozim kompakt','hero kompakt','mise en page compacte']
 },
 type:{
 serif:['serif typography','serif headings','serif font','tipografi serif','font serif','tituj serif','typographie serif','titres serif'],
 sans:['sans serif typography','sans-serif typography','sans serif headings','sans serif font','tipografi sans serif','tipografi sans-serif','font sans serif','typographie sans serif'],
 rounded:['rounded typography','rounded headings','tipografi e rrumbullakët','tipografi të rrumbullakët','typographie arrondie'],
 mono:['monospace typography','monospace headings','tipografi monospace','font monospace','typographie monospace']
 },
 density:{
 spacious:['spacious spacing','more space','generous spacing','hapësira të bollshme','më shumë hapësirë','hapësirë e bollshme','espacement généreux','plus d’espace'],
 compact:['compact spacing','less space','hapësira kompakte','më pak hapësirë','espacement compact'],
 comfortable:['comfortable spacing','balanced spacing','hapësira të balancuara','espacement équilibré']
 },
 nav:{
 centered:['centered navigation','central navigation','navigim në qendër','navigacion në qendër','menu në qendër','navigation centrée','menu centré'],
 compact:['compact navigation','navigim kompakt','menu kompakte','navigation compacte']
 },
 cards:{
 editorial:['editorial cards','kartela editoriale','karta editoriale','cartes éditoriales'],
 tiles:['card grid','grid cards','kartela në rrjetë','karta në rrjetë','grille de cartes'],
 lines:['list cards','line cards','kartela si listë','karta si listë','cartes en liste']
 },
 theme:{
 dark:['dark theme','dark palette','dark background','temë e errët','paletë e errët','sfond i errët','thème sombre','palette sombre','fond sombre'],
 light:['light theme','light palette','light background','temë e çelët','paletë e çelët','sfond i çelët','thème clair','palette claire','fond clair'],
 keep:['keep colors','keep the colors','preserve colors','ruaj ngjyrat','ruaj ngjyrat aktuale','pa ndryshuar ngjyrat','conservez les couleurs','garder les couleurs']
 },
 motion:{
 on:['light animations','subtle animations','animacione të lehta','animacione të buta','animations légères','animations douces'],
 off:['no animations','without animations','pa animacione','hiq animacionet','sans animations']
 }
};
const tokens=new Map(Object.entries(vocabulary).flatMap(([axis,values])=>Object.entries(values).flatMap(([value,expressions])=>expressions.map(s=>[fold(s),{axis,value}]))));
const question={
 en:'Specify the whole website or one exact page and the design direction, e.g. Redesign only page "Home" with cinematic style, panoramic layout, serif typography and centered navigation. Existing content and functions stay intact.',
 sq:'Përcakto website-in e plotë ose një faqe të saktë dhe drejtimin, p.sh. Redizajno vetëm faqen "Kreu" me stil kinematografik, kompozim panoramik, tipografi serif dhe navigim në qendër. Përmbajtja dhe funksionet ruhen.',
 fr:'Précisez le site entier ou une page exacte et le style, par exemple Redessinez uniquement la page "Accueil" avec style cinématographique, composition panoramique, typographie serif et navigation centrée. Le contenu et les fonctions restent intacts.'
};
const fail=lang=>{throw clarificationError([question[lang]??question.en])};
// Narrow conversational shorthand is recognized only for an exact supported
// mood pair, so existing single-style aliases keep their previous meaning.
function naturalPremiumCommand(prompt){
 const command=normalizeNaturalCommand(prompt);
 const m=/^(?:make (the (?:whole |entire )?(?:website|site)|this page)|b[eë]je (website-in|website|faqen e internetit|k[eë]t[eë] faqe)|rendez (le site(?: entier)?|cette page))\s+(?:more |m[eë] |plus )?(.+?)\s*[.!]?$/iu.exec(command);
 if(!m||!resolveCreativeConcept(m[4]))return null;
 return m[1]?'Redesign '+m[1]+' with '+m[4]:m[2]?'Redizajno '+m[2]+' me '+m[4]:'Redessinez '+m[3]+' avec '+m[4];
}
export function isCreativeRedesignRequest(prompt){return typeof prompt==='string'&&(isScopedVisualEditRequest(prompt)||trigger.test(normalizeNaturalCommand(prompt))||!!naturalPremiumCommand(prompt))}
export function parseCreativeRedesign(prompt,language='en'){
 if(isScopedVisualEditRequest(prompt))return parseScopedVisualEdit(prompt,language);
 if(!isCreativeRedesignRequest(prompt))return null;
 const request=extractPreservationRequest(prompt);
 const command=(naturalPremiumCommand(request.command)??normalizeNaturalCommand(request.command)).replace(/(?:[,;.]\s*|\s+)(?:while preserving (?:the )?content and (?:functions|functionality)|duke ruajtur (?:p[eë]rmbajtjen dhe funksionet|funksionet dhe t[eë] dh[eë]nat)|pa ndryshuar p[eë]rmbajtjen dhe funksionet|sans modifier le contenu et les fonctions)[.!]?$/iu,'').trim();
 const m=target.exec(command);if(!m)fail(language);
 const {global,relative,page,directions}=m.groups;
 if(global&&request.preserve&&/(?:other pages|faqet e tjera|les autres pages)/iu.test(prompt.slice(request.command.length)))fail(language);
 const raw=directions.replace(/[.!?]$/u,'').split(/\s*(?:,\s*(?:(?:and|dhe|et)\s+)?|(?:\s+)(?:and|dhe|et)\s+)\s*/iu);
 if(!raw.length||raw.length>9||raw.some(x=>!x.trim()))fail(language);
 // A supported pair is a composed premium direction, not two competing
 // legacy presets. Other clauses must be exact, independent visual axes.
 const mood=x=>fold(x).replace(/^(?:style|stil|dizajn)\s+/,'').replace(/\s+(?:style|design)$/,'');
 const concept=raw.length>=2?resolveCreativeConcept(mood(raw[0])+' and '+mood(raw[1])):null;
 let preset=null;const explicit={};
 for(const clause of (concept?raw.slice(2):raw)){const item=tokens.get(fold(clause));if(!item)fail(language);
  if(item.axis==='profile'){if(concept)fail(language);if(preset&&preset!==item.value)fail(language);preset=item.value;continue}
  if(Object.hasOwn(explicit,item.axis)&&explicit[item.axis]!==item.value)fail(language);
  explicit[item.axis]=item.value;
 }
 const axes={...(concept?{layout:concept.hero,type:concept.type==='round'?'rounded':concept.type,cards:concept.cards,nav:concept.nav}:preset?profile[preset]:{}),...explicit};
 if(axes.theme==='keep')delete axes.theme;
 if(!Object.keys(axes).length)fail(language);
 return {scope:global?'global':relative?'relative':'page',explicitLayout:explicit.layout??null,page:page?.replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c),axes};
}
const marker='/* XSUS Creative Editor v1';
const withoutBodyClass=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
const linkedDesign=(html,path)=>[...html.matchAll(/<link\b[^>]*>/gi)].some(([tag])=>{
 const href=/\bhref="([^"]+)"/i.exec(tag)?.[1];return href&&/\brel="stylesheet"/i.test(tag)&&posix.normalize(posix.join(posix.dirname(path),href))==='design.css'
});
export function prepareCreativeRedesign(original,prompt,language='en',{focus}={}){
 if(isScopedVisualEditRequest(prompt))return prepareScopedVisualEdit(original,prompt,language,{focus});
 const request=parseCreativeRedesign(prompt,language);if(!request)return null;
 if(!validateProject(original).valid||typeof original['design.css']!=='string')fail(language);
 let paths;try{paths=request.scope==='global'?Object.keys(original).filter(p=>p.endsWith('.html')).sort():[request.scope==='relative'?validateAssistantFocus(original,focus).path:resolveAssistantPage(original,request.page)]}catch{fail(language)}
 if(!paths.length||paths.some(p=>!linkedDesign(original[p],p)))fail(language);
 if(['panorama','split-left','split-right','gallery','rail'].includes(request.explicitLayout)&&!paths.some(p=>/class="[^"]*\b(?:xs-hero-art|xs-brief-art)\b[^"]*"/.test(original[p])))throw clarificationError([{en:'The selected page has no hero artwork to rearrange. Choose a page with a hero image or a typography, spacing or color change.',sq:'Faqja e zgjedhur nuk ka grafikë ose foto hero për ta zhvendosur. Zgjidh një faqe me hero, ose ndrysho tipografinë, hapësirën apo ngjyrat.',fr:'La page sélectionnée ne comporte pas de visuel hero à déplacer. Choisissez une page avec un visuel ou modifiez la typographie, les espacements ou les couleurs.'}[language]??question.en]);
 const files={...original};
 if(files['design.css'].includes(marker)&&!files['design.css'].includes(redesignCss))fail(language);
 if(!files['design.css'].includes(redesignCss))files['design.css']+=redesignCss;
 try{files['design.css']=includePremiumAxes(files['design.css'],request.axes)}catch{fail(language)}
 let changed=false;
 for(const p of paths){
  const html=files[p],open=[...html.matchAll(/<body\b[^>]*>/gi)];if(open.length!==1)fail(language);
  const old=open[0][0],raw=/\bclass="([^"]*)"/i.exec(old);
  if(!raw&&/\bclass\s*=/i.test(old))fail(language);
  const classes=(raw?.[1]??'').split(/\s+/).filter(Boolean);
  if(classes.some(c=>c.startsWith('xs-ve-')))fail(language);
  const next=classes.filter(c=>c!=='xs-redesign'&&!Object.keys(request.axes).some(k=>c.startsWith('xs-redesign-'+k+'-')));
  next.push('xs-redesign',...Object.entries(request.axes).map(([k,v])=>'xs-redesign-'+k+'-'+v));
  // Stable ordering makes repeat edits idempotent.
  const sorted=[...next.filter(c=>!c.startsWith('xs-redesign')), ...next.filter(c=>c.startsWith('xs-redesign')).sort()];
  const updated=raw?old.replace(/\bclass="[^"]*"/i,'class="'+sorted.join(' ')+'"'):old.replace(/>$/,' class="'+sorted.join(' ')+'">');
  files[p]=html.replace(old,()=>updated);if(files[p]!==html)changed=true;
 }
 if(!changed)throw TypeError('No changes');
 if(!Object.keys(original).every(p=>p==='design.css'?files[p].startsWith(original[p]):paths.includes(p)?withoutBodyClass(files[p])===withoutBodyClass(original[p]):files[p]===original[p]))throw TypeError('Creative redesign changed content');
 // Keep the existing source/HTTP limits; do not produce a candidate that
 // cannot be saved or previewed. No source is discarded to make room.
 if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>258000)throw clarificationError([{en:'The project is too large for this redesign under the existing source limit. Reduce the visual assets or choose a simpler style; no content has been removed.',sq:'Projekti është tepër i madh për këtë ridizajnim brenda kufirit ekzistues. Zvogëlo materialet vizuale ose zgjidh stil më të thjeshtë; asnjë përmbajtje nuk u hoq.',fr:'Le projet est trop volumineux pour cette refonte dans la limite actuelle. Réduisez les ressources visuelles ou choisissez un style plus simple ; aucun contenu n’a été supprimé.'}[language]??question.en]);
 const checked=createSourceEditor(files).snapshot().files;
 if(!validateProject(checked).valid||!auditGeneratedWebsite(checked).valid||paths.some(p=>!inspectPublicationSource(checked,p).ok))fail(language);
 assertComponentsPreserved(original,checked,language);assertCalculatorsPreserved(original,checked,language);assertFiltersPreserved(original,checked,language);
 const path=request.scope==='global'?'design.css':paths[0];
 return {files:checked,operations:[{kind:'creative-redesign',path}],...(request.scope==='global'?{}:{focus:validateAssistantFocus(checked,{kind:'page',path,name:readSeo(checked[path]).heading})})};
}
