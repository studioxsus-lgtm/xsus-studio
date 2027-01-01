// V19.3: page-specific, evidence-bound local illustrative media.
// Never fetch external URLs or use unreviewed content; respect owner photos.
import {explicitMediaSubject,premiumMediaCss} from './premium-media.mjs';
import {resolveImageIntelligence,applyImageIntelligence,stockImagePlan,stockImageFigure} from './image-intelligence.mjs';
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const prefix=/^\s*(?:image on page|illustration on page|imazh(?:i)? n[eë] faqen|ilustrim(?:i)? n[eë] faqen|image sur la page|illustration sur la page)\b/iu;
const directive=/^\s*(?:image on page|illustration on page|imazh(?:i)? n[eë] faqen|ilustrim(?:i)? n[eë] faqen|image sur la page|illustration sur la page)\s+"([^"<>\u0000-\u001f]{1,120})"\s*:\s*([^<>\u0000-\u001f]{1,120})\s*$/iu;
const none=/^(?:none|no|off|asnje|jo|aucune?|non)$/;
const messages={
 en:'Specify a unique existing page and a compatible illustration, for example Image on page "Menu": pizza. Use none to exclude generated imagery on a named page. Do not mix site-wide image requests or owner-only photographs with scoped illustrations; simplify if the image budget is exceeded.',
 sq:'Përcakto një faqe ekzistuese unike dhe ilustrim të përshtatshëm, p.sh. Imazh në faqen "Menuja": picë. Përdor asnjë për të përjashtuar imazhet e gjeneruara në një faqe. Mos përziej udhëzime të përgjithshme ose foto vetëm të pronarit; thjeshto projektin nëse tejkalohet hapësira.',
 fr:'Précisez une page existante unique et une illustration compatible, par exemple Image sur la page "Menu" : pizza. Utilisez aucune pour exclure les illustrations générées de la page. Ne mélangez pas les demandes globales ou les photos du propriétaire ; simplifiez si la taille maximale est dépassée.'
};
export const scopedMediaQuestion=language=>({status:'clarification_required',questions:[messages[language]??messages.en],executable:false,publicationAuthorized:false});
export function parseScopedMedia(prompt,language='en'){
 if(typeof prompt!=='string')throw TypeError('Invalid media request');
 const remaining=[],requests=[];
 for(const line of prompt.split(/\r?\n/)){
  if(!prefix.test(line)){remaining.push(line);continue}
  const m=directive.exec(line);if(!m||!m[1].trim()||!m[2].trim())return scopedMediaQuestion(language);
  const subject=m[2].trim().replace(/[.!]$/,'').trim(),media=explicitMediaSubject('Images: '+subject),id=none.test(fold(subject))?null:media.status==='selected'?media.id:undefined;
  if(id===undefined)return scopedMediaQuestion(language);requests.push({page:m[1].trim(),subject,id});
 }
 if(!requests.length)return {prompt,requests};
 const clean=remaining.join('\n');
 if(requests.length>3||new Set(requests.map(r=>fold(r.page))).size!==requests.length||!clean.trim()||explicitMediaSubject(clean).status!=='automatic')return scopedMediaQuestion(language);
 return {prompt:clean,requests};
}
function bind(pref,pages,language){
 if(!Array.isArray(pages))return null;
 const out=[];
 for(const r of pref.requests){
  const found=pages.filter(p=>fold(p.title)===fold(r.page)||fold(p.path)===fold(r.page));
  if(found.length!==1||out.some(p=>p.path===found[0].path)||typeof found[0].path!=='string'||!found[0].path.endsWith('.html'))return null;
  out.push({...r,path:found[0].path});
 }
 return out;
}
export function applyScopedMedia(project,pref,pages,language,options={}){
 if(!pref.requests.length)return {project,report:[]};
 const bound=bind(pref,pages,language);if(!bound)return scopedMediaQuestion(language);
 let result=project;const report=[];
 for(const r of bound){
  if(!r.id){report.push({path:r.path,id:null,placement:null});continue}
  const plan=resolveImageIntelligence(pref.prompt+'\nImages: '+r.subject,{...options,seed:options.seed||'explicit-media',language,premiumComposition:true});
  if(plan.status!=='selected'||plan.id!==r.id)return scopedMediaQuestion(language);
  const applied=applyImageIntelligence(result,plan,{path:r.path,scoped:true});
  if(!applied.placement)return scopedMediaQuestion(language);
  result=applied.project;report.push({path:r.path,id:r.id,placement:applied.placement,sha256:plan.sha256});
 }
 if(!verifyScopedMedia(result.files,pref,pages,language,report))return scopedMediaQuestion(language);
 return {project:result,report};
}
export function verifyScopedMedia(files,pref,pages,language,report){
 const bound=bind(pref,pages,language);if(!bound||!Array.isArray(report)||bound.length!==report.length)return false;
 const seen=new Set();
 for(const path of Object.keys(files??{}).filter(x=>x.endsWith('.html'))){
  const count=[...files[path].matchAll(/<figure\b[^>]*class="[^"]*\bxs-v193-scoped\b[^"]*"[^>]*>/gi)].length;
  if(count!==0){if(count!==1)return false;seen.add(path)}
 }
 for(const [i,r] of bound.entries()){
  const m=report[i];if(!Object.hasOwn(files,r.path)||m?.path!==r.path||m.id!==r.id)return false;
  if(!r.id){if(seen.has(r.path)||m.placement!==null||/<figure\b[^>]*class="[^"]*\bxs-ai-stock\b/i.test(files[r.path]))return false;continue}
  const plan=stockImagePlan(r.id,language),figure=stockImageFigure(plan,{scoped:true});
  if(!plan||!figure||m.sha256!==plan.sha256||!['hero','editorial'].includes(m.placement)||!seen.delete(r.path)||!files[r.path].includes(figure)||!files['design.css']?.includes(premiumMediaCss(plan.presentation,{scoped:true})))return false;
  const hero=/<section\b[^>]*(?:data-section-kind="hero"|class="[^"]*\bxs-brief-hero\b[^"]*")[^>]*>[\s\S]*?<\/section>/i.exec(files[r.path]);
  const intro=hero??/<main\b[^>]*>\s*<h1\b[^>]*>[^<>]+<\/h1>/i.exec(files[r.path]);
  if(m.placement==='hero'?(!hero||!hero[0].includes(figure)):(!intro||files[r.path].slice(intro.index+intro[0].length,intro.index+intro[0].length+figure.length)!==figure))return false;
 }
 return seen.size===0;
}
