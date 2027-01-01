import {mediaCompositionCss} from './media-composition-css.mjs';
export {mediaCompositionCss} from './media-composition-css.mjs';
// V19.5: resolution-aware, per-page editorial composition for trusted,
// generated illustrations. No owner media, scripts, or business markup changed.
import {createHash} from 'node:crypto';
import {premiumMediaPresentation} from './premium-media.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const types=new Map(Object.entries({
 'framed':'framed','frame':'framed','kornize':'framed','i kornizuar':'framed','encadre':'framed','cadre':'framed',
 'editorial':'editorial','editoriale':'editorial','editoriale magazine':'editorial','revistore':'editorial',
 'cinematic':'cinematic','kinematografik':'cinematic','kinematografike':'cinematic','cinematique':'cinematic','cinematographique':'cinematic'
}));
const prefix=/^\s*(?:media layout on page|image layout on page|kompozimi i imazhit n[eë] faqen|paraqitja e imazhit n[eë] faqen|composition de l.image sur la page|mise en page de l.image sur la page)\b/iu;
const directive=/^\s*(?:media layout on page|image layout on page|kompozimi i imazhit n[eë] faqen|paraqitja e imazhit n[eë] faqen|composition de l.image sur la page|mise en page de l.image sur la page)\s+"([^"<>\u0000-\u001f]{1,120})"\s*:\s*([^<>\u0000-\u001f]{1,80})\s*$/iu;
export function parseMediaCompositionLine(line){
 if(!prefix.test(line))return null;
 const m=directive.exec(line),mode=m&&types.get(fold(m[2]));
 return m&&m[1].trim()&&mode?{page:m[1].trim(),mode}:{invalid:true};
}
export function mediaCompositionMode(request,plan,placement){
 if(request.layout)return request.layout;
 // Avoid upscaling small detail illustrations on a desktop. Existing
 // original-resolution and hero compositions keep their established layout.
 return plan.variant==='compact'&&placement==='editorial'?(plan.presentation==='preserve-detail'?'editorial':'framed'):null;
}
export function applyMediaComposition(project,path,mode){
 if(!mode)return project;
 const css=mediaCompositionCss(mode),before=project?.files?.[path],style=project?.files?.['design.css'];
 if(!css||typeof before!=='string'||typeof style!=='string'||!/<figure\b[^>]*\bxs-v193-scoped\b/.test(before)||/\bxs-v195-media-/.test(before))return null;
 const html=before.replace(/<body\b[^>]*\bclass="[^"]*"[^>]*>/i,m=>m.replace('class="','class="xs-v195-media-'+mode+' '));
 if(html===before)return null;
 const files={...project.files,[path]:html,'design.css':style+(style.includes(css)?'':css)};
 if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>240000)return null;
 const valid=validateProject(files),technical=auditGeneratedWebsite(files);
 if(!valid.valid||!technical.valid||!inspectPublicationSource(files,path).ok)return null;
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {...project,files,manifest,validation:{valid:true,errors:[],technical}};
}
export function verifyMediaComposition(files,bound,report){
 const expected=new Map(),styles=new Set();
 for(const [i,r] of bound.entries()){
  const m=report[i];if(!r.id){if(m.composition)return false;continue}
  const mode=mediaCompositionMode(r,{variant:m.variant,presentation:premiumMediaPresentation(m.id)},m.placement);
  if((m.composition??null)!==mode)return false;
  if(mode){if(m.placement!=='editorial')return false;expected.set(r.path,mode);styles.add(mode)}
 }
 for(const path of Object.keys(files??{}).filter(x=>x.endsWith('.html'))){
  const body=/<body\b[^>]*\bclass="([^"]*)"[^>]*>/i.exec(files[path])?.[1]??'';
  const marks=body.split(/\s+/).filter(x=>x.startsWith('xs-v195-media-'));
  if(expected.has(path)?marks.length!==1||marks[0]!=='xs-v195-media-'+expected.get(path):marks.length!==0)return false;
 }
 for(const mode of ['framed','editorial','cinematic']){
  const count=files['design.css']?.split(mediaCompositionCss(mode)).length-1;
  if(count!==(styles.has(mode)?1:0))return false;
 }
 return true;
}
