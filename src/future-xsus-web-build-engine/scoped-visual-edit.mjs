import {isVisualBatchRequest,visualBatchScopes} from './visual-batch-request.mjs';
// V19.8/V20.3: conversational changes to trusted saved illustration, layout
// and motion on one page, or an explicitly scoped atomic multi-page batch.
// No arbitrary images, owner media or business state changes.
// Uses the existing creative-redesign proposal and receipt.
import {posix} from 'node:path';
import {parseScopedAnimation,adaptivePageMotion,scopedAnimationCss} from './scoped-animation.mjs';
import {animationIntelligenceCss} from './animation-intelligence.mjs';
import {parseMediaCompositionLine,mediaCompositionCss} from './media-composition.mjs';
import {explicitMediaSubject,compatibleMediaSubject,premiumMediaCss} from './premium-media.mjs';
import {stockImageIds,stockImagePlan,stockImageFigure} from './image-intelligence.mjs';
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {normalizeNaturalCommand,extractPreservationRequest} from './natural-edit-request.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {readSeo} from './seo.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
import {createSourceEditor} from './source-editor.mjs';
import {assertComponentsPreserved} from './component-synthesis.mjs';
import {assertCalculatorsPreserved} from './calculation-edits.mjs';
import {assertFiltersPreserved} from './filter-synthesis.mjs';

const motion='(?:motion|animations?|animacionet?|l[eë]vizj(?:a|en)|les animations?)';
const media="(?:media layout|image layout|kompozimi?n? (?:i|e) imazhit|paraqitj(?:a|en) e imazhit|(?:la )?composition de l.image|mise en page de l.image)";
const image="(?:image|illustration|imazh(?:i|in)?|ilustrim(?:i|in)?|l.image|l.illustration)";
const axis='(?<axis>'+motion+'|'+media+'|'+image+')';
const verb='(?:(?:change|set|modify|ndrysho|vendos|modifiko|modifie[rz]?|changez|reglez|réglez)\\s+(?:(?:the|les?|la)\\s+)?)?';
const page='(?:on (?:the )?page|in (?:the )?page|n[eë] faqen|sur la page|dans la page)';
const relative='(?:on this page|in this page|n[eë] k[eë]t[eë] faqe|sur cette page|dans cette page)';
const ref='(?:"(?<plain>[^"<>\\u0000-\\u001f]{1,120})"|“(?<curly>[^”<>\\u0000-\\u001f]{1,120})”|«(?<french>[^»<>\\u0000-\\u001f]{1,120})»)';
const prefix=new RegExp('^'+verb+'(?:'+motion+'|'+media+'|'+image+')\\s+(?:'+page+'|'+relative+')\\b','iu');
const command=new RegExp('^'+verb+axis+'\\s+(?:'+page+'\\s+'+ref+'|(?<relative>'+relative+'))\\s*(?::|\\s+(?:to|n[eë]|en|à))\\s*(?<value>[^<>\\u0000-\\u001f]{1,80})[.!?]?\\s*$','iu');
const question={
 en:'Specify one saved page and the visual change, e.g. Change motion on page "Home" to cinematic, or Media layout on page "Menu": framed. Up to three different visual lines may target the same page. To replace a verified built-in illustration: Change image on page "Menu" to plated dish. Only compatible catalog subjects are supported; detail images require a non-cinematic layout. No owner photo is changed.',
 sq:'Përcakto një faqe të ruajtur dhe ndryshimin, p.sh. Ndrysho animacionet në faqen "Kreu" në kinematografik ose Kompozimi i imazhit në faqen "Menuja": kornizë. Deri në tre udhëzime të ndryshme mund të synojnë të njëjtën faqe. Për ilustrimin ekzistues: Ndrysho imazhin në faqen "Menuja" në pjatë me perime. Vetëm ilustrime të përshtatshme nga katalogu; detajet kërkojnë kompozim jo kinematografik. Fotot e pronarit nuk ndryshohen.',
 fr:'Précisez une page enregistrée et le changement, p. ex. Modifiez les animations sur la page "Accueil" en cinématique ou Composition de l’image sur la page "Menu" : encadré. Trois lignes différentes au maximum peuvent viser la même page. Pour remplacer une illustration intégrée vérifiée : Changez l’image sur la page "Menu" en plat de légumes. Seuls les sujets compatibles du catalogue sont acceptés ; les détails exigent une composition non cinématique. Aucune photo du propriétaire n’est modifiée.'
};
const fail=language=>{throw clarificationError([question[language]??question.en])};
const linesOf=prompt=>extractPreservationRequest(prompt).command.split(/\r?\n/).map(x=>normalizeNaturalCommand(x.trim())).filter(Boolean);
export function isScopedVisualEditRequest(prompt){
 return typeof prompt==='string'&&(isVisualBatchRequest(prompt)||linesOf(prompt).some(line=>prefix.test(line)));
}
export function parseScopedVisualEdit(prompt,language='en'){
 if(!isScopedVisualEditRequest(prompt))return null;
 if(isVisualBatchRequest(prompt))return {batch:true};
 const lines=linesOf(prompt);if(!lines.length||lines.length>3)fail(language);
 const operations=[];
 for(const raw of lines){
  const m=command.exec(raw.replace(/[.!?]$/u,''));if(!m)fail(language);
  const target=m.groups.plain??m.groups.curly??m.groups.french??null;
  const isMotion=new RegExp('^'+motion+'$','iu').test(m.groups.axis);
  const isImage=new RegExp('^'+image+'$','iu').test(m.groups.axis);
  const kind=isMotion?'motion':isImage?'image':'media';
  const value=m.groups.value.trim();
  let selected;
  if(isMotion){
   const pref=parseScopedAnimation('Website.\nMotion on page "Temporary": '+value,language);
   selected=pref.requests?.[0]?.style;
  }else if(isImage){
   const pref=explicitMediaSubject('Images: '+value);
   selected=pref.status==='selected'?pref.id:null;
  }else{
   const pref=parseMediaCompositionLine('Media layout on page "Temporary": '+value);
   selected=pref?.mode;
  }
  if(!selected||operations.some(x=>x.axis===kind))fail(language);
  operations.push({axis:kind,target,relative:!!m.groups.relative,value:selected});
 }
 return {operations};
}
const bodyTag=/<body\b[^>]*>/gi;
const classesTag=/\bclass="([^"]*)"/i;
const scopedMotion=/^xs-motion-(?:minimal|subtle|cinematic|lively|none)$/;
const scopedMedia=/^xs-v195-media-(?:framed|editorial|cinematic)$/;
const stripBody=html=>html.replace(bodyTag,t=>t.replace(/\sclass="[^"]*"/i,''));
function linkedDesign(html,path){
 return [...html.matchAll(/<link\b[^>]*>/gi)].some(([tag])=>{
  const href=/\bhref="([^"]+)"/i.exec(tag)?.[1];
  return href&&/\brel="stylesheet"/i.test(tag)&&posix.normalize(posix.join(posix.dirname(path),href))==='design.css';
 });
}
function appendExact(style,block,marker,language){
 if(style.includes(marker)&&style.split(block).length!==2)fail(language);
 return style.includes(block)?style:style+'\n'+block;
}
function trustedEditorialFigure(html,language){
 const scoped=[...html.matchAll(/<figure\b[^>]*class="[^"]*\bxs-v193-scoped\b[^"]*"[^>]*>[\s\S]*?<\/figure>/gi)];
 if(scoped.length!==1)return null;
 const hero=/<section\b[^>]*(?:data-section-kind="hero"|class="[^"]*\bxs-brief-hero\b[^"]*")[^>]*>[\s\S]*?<\/section>/i.exec(html);
 const intro=hero??/<main\b[^>]*>\s*<h1\b[^>]*>[^<>]+<\/h1>/i.exec(html);
 if(!intro||intro.index+intro[0].length!==scoped[0].index)return null;
 // Match the exact trusted localized stock bytes, dimensions and disclosure.
 // The request may be written in a different language from the source.
 for(const id of stockImageIds)for(const variant of ['original','compact'])for(const lang of ['en','sq','fr']){
  const plan=stockImagePlan(id,lang,variant);
  if(stockImageFigure(plan,{scoped:true})===scoped[0][0])return {plan,lang,figure:scoped[0][0]};
 }
 return null;
}
const batchHelp={
 en:'Use Visual changes on multiple pages: followed by explicit visual lines for 2–4 saved pages (at most eight lines). Each axis may appear once per page; use exact page names and compatible illustrations. No changes were saved.',
 sq:'Përdor Ndryshime vizuale në disa faqe: dhe rreshta të qartë për 2–4 faqe të ruajtura (maksimumi tetë rreshta). Çdo lloj ndryshimi vetëm një herë për faqe; përdor emrat e saktë dhe ilustrime të përshtatshme. Nuk u ruajt asnjë ndryshim.',
 fr:'Utilisez Modifications visuelles sur plusieurs pages : puis des lignes explicites pour 2–4 pages enregistrées (huit lignes maximum). Chaque axe une fois par page; utilisez les noms exacts et des illustrations compatibles. Aucune modification enregistrée.'
};
function prepareVisualBatch(original,prompt,language){
 try{
  const scopes=visualBatchScopes(original,prompt);
  let files=original;const operations=[];
  for(const scope of scopes){
   const canonical=['image','media','motion'].filter(axis=>scope.axes.includes(axis)).map(axis=>scope.lines[scope.axes.indexOf(axis)]);
   const next=prepareScopedVisualEdit(files,canonical.join('\n'),language);
   if(!next||next.operations.length!==1||next.operations[0].path!==scope.path||next.files[scope.path]===files[scope.path])throw Error('Unchanged or unbound page');
   files=next.files;operations.push(next.operations[0]);
  }
  const touched=new Set(scopes.map(s=>s.path));
  if(!Object.keys(original).every(p=>p==='design.css'?files[p].startsWith(original[p]):touched.has(p)?files[p]!==original[p]:files[p]===original[p]))throw Error('Unexpected edits');
  assertComponentsPreserved(original,files,language);assertCalculatorsPreserved(original,files,language);assertFiltersPreserved(original,files,language);
  // A multi-page edit has no single focus. Do not retain an accidental target.
  return {files,operations};
 }catch{throw clarificationError([batchHelp[language]??batchHelp.en])}
}
export function prepareScopedVisualEdit(original,prompt,language='en',{focus}={}){
 const request=parseScopedVisualEdit(prompt,language);if(!request)return null;
 if(request.batch)return prepareVisualBatch(original,prompt,language);
 if(!validateProject(original).valid||typeof original['design.css']!=='string')fail(language);
 let paths;
 try{paths=request.operations.map(op=>{
  if(op.relative){const current=validateAssistantFocus(original,focus);if(current.kind!=='page')fail(language);return current.path}
  return resolveAssistantPage(original,op.target);
 })}catch{fail(language)}
 const path=paths[0];if(!paths.every(x=>x===path)||!linkedDesign(original[path],path))fail(language);
 const html=original[path],open=[...html.matchAll(bodyTag)];
 if(open.length!==1)fail(language);
 const before=open[0][0],raw=classesTag.exec(before);if(!raw||/\bxs-ve-/.test(raw[1]))fail(language);
 let tokens=raw[1].split(/\s+/).filter(Boolean),style=original['design.css'];
 const imageOp=request.operations.find(op=>op.axis==='image'),mediaOp=request.operations.find(op=>op.axis==='media');
 const trusted=imageOp||mediaOp?trustedEditorialFigure(html,language):null;
 if((imageOp||mediaOp)&&!trusted)fail(language);
 const oldMode=tokens.find(x=>scopedMedia.test(x))?.slice('xs-v195-media-'.length);
 if(trusted&&(tokens.filter(x=>x.startsWith('xs-v195-media-')).some(x=>!scopedMedia.test(x))||tokens.filter(x=>scopedMedia.test(x)).length>1))fail(language);
 let replacement=null;
 if(imageOp){
  const old=trusted.plan;
  if(!compatibleMediaSubject(old.id,imageOp.value)||!style.includes(premiumMediaCss(old.presentation,{scoped:true})))fail(language);
  replacement=stockImagePlan(imageOp.value,trusted.lang,old.variant??'original');
  if(!replacement||(mediaOp?.value??oldMode)==='cinematic'&&replacement.presentation!=='immersive')fail(language);
  // Preserve the saved resolution tier; no unrelated asset may be resized.
  const next=premiumMediaCss(replacement.presentation,{scoped:true});
  style=appendExact(style,next,'/* XSUS V12.3 media presentation: '+replacement.presentation+' scoped */',language);
 }
 for(const op of request.operations){
  if(op.axis==='image')continue;
  if(op.axis==='media'){
   const plan=replacement??trusted.plan;if(!plan||op.value==='cinematic'&&plan.presentation!=='immersive')fail(language);
   if(tokens.filter(x=>x.startsWith('xs-v195-media-')).some(x=>!scopedMedia.test(x))||tokens.filter(x=>scopedMedia.test(x)).length>1)fail(language);
   if(!tokens.includes('xs-v195-media-'+op.value)){
    tokens=tokens.filter(x=>!scopedMedia.test(x));tokens.push('xs-v195-media-'+op.value);
   }
   style=appendExact(style,mediaCompositionCss(op.value),'/* XSUS V19.5 '+op.value+' */',language);
  }else{
   // Require the existing accessibility foundation; legacy arbitrary imported
   // source is not assumed to implement the XSUS motion contract.
   if(style.split(animationIntelligenceCss).length!==2||tokens.filter(x=>scopedMotion.test(x)).length!==1)fail(language);
   const target=op.value==='auto'?adaptivePageMotion(html,path):op.value;
   const already=tokens.includes('xs-v196-motion')&&tokens.includes('xs-motion-'+target)&&!tokens.some(x=>/^xs-redesign-motion-(?:on|off)$/.test(x));
   if(!already){
    tokens=tokens.filter(x=>x!=='xs-v196-motion'&&!scopedMotion.test(x)&&!/^xs-redesign-motion-(?:on|off)$/.test(x));tokens.push('xs-v196-motion','xs-motion-'+target);
   }
   style=appendExact(style,scopedAnimationCss,'/* XSUS V19.6 page motion */',language);
  }
 }
 const updated=before.replace(raw[0],'class="'+tokens.join(' ')+'"');
 const changedBody=html.slice(0,open[0].index)+updated+html.slice(open[0].index+before.length);
 let changedHtml=changedBody;
 let newFigure=null;
 if(replacement){
  newFigure=stockImageFigure(replacement,{scoped:true});
  if(!newFigure||changedBody.split(trusted.figure).length!==2)fail(language);
  changedHtml=changedBody.replace(trusted.figure,()=>newFigure);
 }
 const files={...original,[path]:changedHtml,'design.css':style};
 if(files[path]===html&&style===original['design.css'])throw TypeError('No changes');
 if(!Object.keys(original).every(p=>p==='design.css'?files[p].startsWith(original[p]):p===path?stripBody(newFigure?files[p].replace(newFigure,()=>trusted.figure):files[p])===stripBody(original[p]):files[p]===original[p]))throw TypeError('Scoped visual edit changed content');
 if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>258000)fail(language);
 const checked=createSourceEditor(files).snapshot().files;
 if(!validateProject(checked).valid||!auditGeneratedWebsite(checked).valid||!inspectPublicationSource(checked,path).ok)fail(language);
 assertComponentsPreserved(original,checked,language);assertCalculatorsPreserved(original,checked,language);assertFiltersPreserved(original,checked,language);
 return {files:checked,operations:[{kind:'creative-redesign',path}],focus:validateAssistantFocus(checked,{kind:'page',path,name:readSeo(checked[path]).heading})};
}
