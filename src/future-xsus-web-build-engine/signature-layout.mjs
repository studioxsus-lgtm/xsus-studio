// V19.2: content-directed signature hero and chapter introductions.
// Only bounded classes and trusted CSS; never alter copy, links or controls.
import {premiumRecipes} from './premium-layouts.mjs';
const marker=/^xs-v192-(?:compact|reading|intro|span-[5-9]|art-left|art-right|art-wide)$/;
const attr=(tag,k)=>new RegExp('(?:^|\\s)'+k+'="([^"]*)"','i').exec(tag)?.[1];
const plain=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,'x');
const words=s=>[...plain(s).matchAll(/[\p{L}\p{N}]+/gu)].length;
const length=s=>[...plain(s)].length;
const sections=/<section\b[^>]*>[\s\S]*?<\/section>/gi;
const protectedMarkup=/(?:data-xs-(?:feature|component|program|collection|calculator|filter)|xs-flex-(?:stack|split|grid)|xs-ve-|xs-assistant-scoped|xs-v1(?:34|56|67)-|xs-depth-|<\s*(?:form|input|button|select|textarea|details|table|output|video|iframe)\b)/i;
const copyPattern=/^<div class="(?:xs-hero-copy|xs-flex-hero-copy)(?: [^"]*)?">([\s\S]*?)<\/div><div class="(?:xs-hero-art|xs-brief-art)(?: [^"]*)?"[^>]*>[\s\S]*<\/div>$/i;
function copyLoad(inner){
 const headline=/^<h2\b[^>]*>([^<>]+)<\/h2>/i.exec(inner);
 if(!headline)return null;
 let rest=inner.slice(headline[0].length),paragraphs=[];
 while(rest.startsWith('<p')){const p=/^<p(?:\s[^>]*)?>([^<>]+)<\/p>/i.exec(rest);if(!p)return null;paragraphs.push(p[1]);rest=rest.slice(p[0].length)}
 // CTA links may remain in their exact source order, but never move arbitrary controls.
 if(rest&&!/^<div class="(?:xs-hero-actions|xs-brief-actions)">(?:<a\b[^>]*>[^<>]+<\/a>){1,4}<\/div>$/i.test(rest))return null;
 return {heading:length(headline[1]),words:paragraphs.reduce((n,p)=>n+words(p),0),paragraphs:paragraphs.length,actions:!!rest};
}
export function signatureGeometry(load,mode,hasArt){
 const r=premiumRecipes[mode];if(!r||!load)return null;
 const rich=load.words>=60||load.paragraphs>=3||load.heading>=80;
 if(!hasArt)return rich?['xs-v192-intro']:null;
 // Ordinary one-paragraph editorial spread retains V19.1 geometry.
 if(!rich&&load.paragraphs!==0)return null;
 const orientation=([first,last])=>last-first>=10?'wide':first<Number(r.zones.heading.split('/')[0])?'left':'right';
 const art=orientation(r.zones.art.split(' / ')[0].split('/').map(Number));
 const span=rich?Math.min(9,Math.max(7,7+Math.floor(Math.max(0,load.words-60)/65)+Number(load.heading>=100))):load.heading>45?7:5;
 return ['xs-v192-'+(rich?'reading':'compact'),'xs-v192-span-'+span,'xs-v192-art-'+art];
}
function mark(tag,classes){
 const old=attr(tag,'class');return old===undefined?tag.replace(/>$/,' class="'+classes.join(' ')+'">'):tag.replace('class="'+old+'"','class="'+old+' '+classes.join(' ')+'"');
}
function candidates(html,mode){
 const groups=[];const main=/<main\b[^>]*>[\s\S]*?<\/main>/i.exec(html)?.[0];
 if(!main||typeof mode!=='string')return groups;
 for(const [index,m] of [...main.matchAll(sections)].entries()){
  const whole=m[0],tag=/^<section\b[^>]*>/i.exec(whole)?.[0];if(!tag||protectedMarkup.test(whole)||/\b(?:hidden|style)=/i.test(tag)||!(/data-section-kind="hero"/i.test(tag)||/\bxs-brief-hero\b/.test(tag)))continue;
  const inner=whole.slice(tag.length,-10),hero=copyPattern.exec(inner);
  const load=copyLoad(hero?hero[1]:inner),classes=signatureGeometry(load,mode,!!hero);
  if(classes)groups.push({index,classes});
 }
 return groups;
}
const root='body.xs-original-composition[class*="xs-creative-hero-premium-"]:not([class*="xs-assistant-page-"],[class*="xs-redesign-layout-"])';
const safe=':not([class*="xs-ve-"],[class*="xs-assistant-scoped"],.xs-flex-stack,.xs-flex-split,.xs-flex-grid,[hidden]):not(:has(form,input,button,select,textarea,details,table,[data-xs-feature],[data-xs-component],[data-xs-program],[data-xs-collection]))';
const copy='>:is(.xs-hero-copy,.xs-flex-hero-copy)',art='>:is(.xs-hero-art,.xs-brief-art)';
const q=root+' main>section:is([data-section-kind=hero],.xs-brief-hero)'+safe;
const compact=q+'.xs-v192-compact:not(:has('+copy+'>p))';
const hero=q+':is(.xs-v192-compact:not(:has('+copy+'>p)),.xs-v192-reading)';
const css=Array.from({length:5},(_,i)=>i+5).map(n=>'.xs-v192-span-'+n+'{--xs-v192-text:'+n+'fr;--xs-v192-visual:'+(12-n)+'fr}').join('')+hero+'{display:grid!important;grid-auto-rows:auto!important;grid-template-rows:auto!important;align-items:center!important;text-align:start!important;min-height:0!important;gap:clamp(1rem,3vw,2.4rem)!important;padding:clamp(1rem,3vw,2.6rem)!important;overflow:visible!important}'+
 hero+' '+copy+'{display:block!important;container-type:normal!important;text-align:start!important;grid-column:1!important;grid-row:auto!important;max-width:100%!important;width:100%!important;min-width:0!important;padding:0!important}'+
 hero+' '+art+'{display:block!important;grid-column:1!important;grid-row:auto!important;aspect-ratio:16/10;max-height:24rem!important;min-height:0!important;align-self:start!important;max-width:100%!important}'+
 hero+' '+copy+'>h2{max-width:26ch!important;font-size:clamp(1.75rem,4.2vw,3.8rem)!important;line-height:1.12!important;text-wrap:balance;overflow-wrap:anywhere!important;margin:0 0 .85rem!important}'+
 hero+' '+copy+'>p{max-width:65ch!important;line-height:1.7!important;margin:.6rem 0!important;overflow-wrap:anywhere}'+
 hero+' '+copy+'>:is(.xs-hero-actions,.xs-brief-actions){display:flex!important;flex-wrap:wrap!important;justify-content:flex-start!important;margin-block:1.2rem 0!important}'+
 compact+' '+art+'{max-height:17rem!important}'+
 hero+' '+art+' .xs-ai-stock:not(.xs-v193-detail):not([class*="xs-ve-"]):not(:has([class*="xs-ve-"])) img:not([class*="xs-ve-"]){display:block!important;width:100%!important;height:100%!important;max-height:none!important;object-fit:cover!important}'+
 q+'.xs-v192-intro{display:block!important;max-width:900px!important;margin-inline:auto!important;text-align:start!important;background:transparent!important;box-shadow:none!important;border:0!important;border-block-start:1px solid var(--accent)!important;padding:clamp(1rem,3vw,2.8rem)!important}'+
 q+'.xs-v192-intro>h2{font-size:clamp(1.8rem,4vw,3.4rem)!important;max-width:28ch!important;margin:0 0 1rem!important;overflow-wrap:anywhere!important;text-wrap:balance}'+
 q+'.xs-v192-intro>p{max-width:65ch!important;margin-block:.6rem!important;line-height:1.7!important;overflow-wrap:anywhere}'+
 '@media(max-width:999px){'+hero+'{grid-template-columns:minmax(0,1fr)!important}'+hero+' '+art+'{aspect-ratio:16/9!important}'+hero+' '+copy+'>h2{font-size:clamp(1.65rem,6.1vw,3.05rem)!important}}'+
 '@media(min-width:1000px){'+hero+':not(.xs-v192-art-wide){grid-template-columns:minmax(0,var(--xs-v192-text,7fr)) minmax(0,var(--xs-v192-visual,5fr))!important}'+hero+'.xs-v192-art-left{grid-template-columns:minmax(0,var(--xs-v192-visual,5fr)) minmax(0,var(--xs-v192-text,7fr))!important}'+
 hero+'.xs-v192-art-left '+copy+'{grid-column:2!important;grid-row:1!important}'+hero+'.xs-v192-art-left '+art+'{grid-column:1!important;grid-row:1!important}'+hero+'.xs-v192-art-right '+copy+'{grid-column:1!important;grid-row:1!important}'+hero+'.xs-v192-art-right '+art+'{grid-column:2!important;grid-row:1!important}'+
 hero+'.xs-v192-art-wide{grid-template-columns:minmax(0,1fr)!important}'+hero+'.xs-v192-art-wide '+art+'{grid-column:1!important;grid-row:1!important;aspect-ratio:21/9!important;max-height:26rem!important}'+hero+'.xs-v192-art-wide '+copy+'{grid-column:1!important;grid-row:2!important;max-width:78ch!important;margin-inline:auto!important}'+hero+'.xs-v192-art-wide.xs-v192-compact '+art+'{max-height:17rem!important;aspect-ratio:3/1!important}'+
 hero+':not(.xs-v192-art-wide) '+art+'{aspect-ratio:4/3!important}'+'}';
 // The closing media brace is deliberately assembled without untrusted data.
export const signatureLayoutCss='\n/* XSUS V19.2 adaptive signature composition */\n'+css+'\n/* XSUS V19.2 end */\n';
export function clearSignatureLayout(html){
 return html.replace(/\sclass="([^"]*)"/g,(tag,raw)=>{const rest=raw.split(/\s+/).filter(c=>!marker.test(c));return rest.length===raw.split(/\s+/).length?tag:rest.length?' class="'+rest.join(' ')+'"':''});
}
export function applySignatureLayout(files,mode){
 const next={...files},groups=[];
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  const rows=candidates(files[path],mode);if(!rows.length)continue;
  let index=0;
  next[path]=files[path].replace(/<main\b[^>]*>[\s\S]*?<\/main>/i,main=>main.replace(sections,whole=>{const current=index++;const row=rows.find(x=>x.index===current);return row?whole.replace(/^<section\b[^>]*>/i,tag=>mark(tag,row.classes)):whole}));
  groups.push(...rows.map(row=>({path,...row})));
 }
 if(groups.length)next['design.css']+=signatureLayoutCss;
 return {files:next,groups};
}
export function verifySignatureLayout(files,mode,groups){
 if(!Array.isArray(groups)||!groups.length||typeof files?.['design.css']!=='string'||files['design.css'].split(signatureLayoutCss).length!==2)return false;
 const clean={...files,'design.css':files['design.css'].replace(signatureLayoutCss,'')};
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
  const marks=[...files[path].matchAll(/\bclass="([^"]*)"/g)].flatMap(m=>m[1].split(/\s+/)).filter(c=>c.startsWith('xs-v192-'));
  if(marks.some(c=>!marker.test(c)))return false;
  const body=/<body\b[^>]*>/i.exec(files[path])?.[0],declared=body&&/\bxs-creative-hero-(premium-[a-z-]+)\b/.exec(body)?.[1];
  if(declared&&declared!==mode)return false;
  clean[path]=clearSignatureLayout(files[path]);
 }
 const rebuilt=applySignatureLayout(clean,mode);
 return JSON.stringify(rebuilt.groups)===JSON.stringify(groups)&&Object.keys(files).every(path=>path==='design.css'?rebuilt.files[path]===clean[path]+signatureLayoutCss:rebuilt.files[path]===files[path]);
}
