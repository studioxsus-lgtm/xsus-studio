// V15.6: content-directed visual hierarchy, scoped to informational sections.
// The only generated CSS inputs are bounded numeric classes; never user CSS.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const question={
 en:'Specify Visual rhythm: adaptive (or off), optionally Visual focus on page "Home": "Exact section heading". Choose a unique informational section, without a fixed layout or business controls.',
 sq:'Përcakto Ritmi vizual: adaptiv (ose jo), sipas dëshirës Fokusi vizual në faqen "Kreu": "Titulli i saktë i seksionit". Zgjidh një seksion informues unik, pa kompozim të fiksuar ose kontrolle biznesi.',
 fr:'Précisez Rythme visuel : adaptatif (ou désactivé), éventuellement Focus visuel sur la page "Accueil" : "Titre exact de la section". Choisissez une section informative unique, sans mise en page imposée ni contrôles métier.'
};
const issue=l=>({questions:[question[l]]});
const rhythm=/^\s*(?:Visual rhythm|Ritmi vizual|Rythme visuel)\s*:\s*(.*?)\s*$/iu;
const prefix=/^\s*(?:Visual focus on page|Fokusi vizual n[eë] faqen|Focus visuel sur la page)\b/iu;
const focus=/^\s*(?:Visual focus on page|Fokusi vizual n[eë] faqen|Focus visuel sur la page)\s+"([^"<>\u0000-\u001f]{1,120})"\s*:\s*"([^"<>\u0000-\u001f]{1,160})"\s*$/iu;
export function parseVisualRhythm(prompt,l='en'){
 if(typeof prompt!=='string'||!question[l])throw TypeError('Invalid visual rhythm');
 const rest=[],modes=[],focuses=[];
 for(const line of prompt.split(/\r?\n/)){
  const m=rhythm.exec(line);if(m){const v=fold(m[1]);const mode=/^(adaptive|adaptiv[ei]?|adaptatif|adaptative)$/.test(v)?'adaptive':/^(off|jo|none|non|desactivee?)$/.test(v)?'off':null;if(!mode)return issue(l);modes.push(mode);continue}
  if(prefix.test(line)){const f=focus.exec(line);if(!f||!f[1].trim()||!f[2].trim())return issue(l);focuses.push({page:f[1].trim(),section:f[2].trim()});continue}
  rest.push(line);
 }
 if(modes.length>1||focuses.length>12||new Set(focuses.map(f=>fold(f.page))).size!==focuses.length||modes[0]==='off'&&focuses.length)return issue(l);
 const mode=modes[0]??(focuses.length?'adaptive':'off'),explicit=modes.length>0||focuses.length>0,clean=rest.join('\n');
 if(explicit&&!clean.trim())return issue(l);
 // Site-wide fixed layout is an explicit choice, not a basis for creative overrides.
 const header=clean.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().split(/^\s*(?:#+\s*)?(?:website pages|pages|faqet(?: e website-it)?|pages du site)\s*:/im)[0];
 if(mode==='adaptive'&&/^\s*(?:layout|kompozimi|mise en page)\s*:/im.test(header))return issue(l);
 return {prompt:explicit?clean:prompt,mode,focuses};
}
const unsafe=/(?:data-xs-(?:feature|component|program|collection|calculator|filter)|xs-flex-(?:stack|split|grid)|xs-flow-|xs-ve-|xs-assistant-scoped|xs-v134-|xs-brief-(?:gallery|events|support|mission|contact|booking|reservations|catalog|products|menu|faq)|xs-depth-)/i;
const controls=/<(?:form|button|input|select|textarea|details|table|meter|output|iframe|video)\b/i;
const sectionPattern=/<section\b[^>]*>[\s\S]*?<\/section>/gi;
const attr=(tag,k)=>new RegExp('(?:^|\\s)'+k+'="([^"]*)"','i').exec(tag)?.[1];
const plain=s=>decode(s.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim());
const words=s=>[...s.matchAll(/[\p{L}\p{N}]+/gu)].length;
function eligible(whole){
 const start=whole.match(/^<section\b[^>]*>/i)?.[0],inside=start?whole.slice(start.length,-10):'';
 if(!start||!attr(start,'aria-labelledby')||unsafe.test(whole)||controls.test(whole)||/\b(?:hidden|style)=/i.test(start)||/<section\b/i.test(inside))return null;
 const h=/<h2\b[^>]*>([^<>]+)<\/h2>/i.exec(inside);if(!h||!h[1].trim())return null;
 const heading=decode(h[1]),cards=[...inside.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/gi)],hero=/<div class="(?:xs-hero-copy|xs-flex-hero-copy)(?: [^"]*)?">/i.test(inside)&&/<div class="(?:xs-hero-art|xs-brief-art)(?: [^"]*)?"/i.test(inside);
 // Feature wrappers already contain a responsive card grid. Do not disturb
 // nested images/links or any interactive markup there.
 const story=!hero&&!cards.length&&/^<h2\b[^>]*>[^<>]+<\/h2>(?:<p>[^<>]+<\/p>){1,5}$/i.test(inside);
 if(!hero&&!cards.length&&!story)return null;
 if(!hero&&/<(?:a|img|figure)\b/i.test(inside))return null;
 const type=hero?'hero':story?'story':'feature',load=words(plain(inside)),titleLength=[...heading].length;
 return {heading,type,load,titleLength,start,inside};
}
// Width follows content burden; title scale follows length and focus;
// asymmetric ratios follow actual reading load, not a lookup by business.
export function compileRhythm(row,focused=false){
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n)),rounded=n=>Math.round(n);
 const width=focused?12:clamp(rounded(7+Math.log2(1+row.load/12)+Math.min(1,row.titleLength/60)),8,12);
 const scale=clamp(rounded((focused?6:4)-Math.log2(1+row.titleLength/22)),2,6);
 const ratio=clamp(rounded(4+Math.log2(1+row.load/9)+row.titleLength/52),4,8);
 const pad=clamp(rounded((focused?5:3)+Math.min(2,row.load/100)),3,7);
 return {width,scale,ratio,pad,focused};
}
const marker=/^xs-v156-(?:rhythm|hero|story|feature|focus|w(?:8|9|10|11|12)|s[2-6]|r[4-8]|p[3-7])$/;
const makeClasses=(row,r)=>['xs-v156-rhythm','xs-v156-'+row.type,'xs-v156-w'+r.width,'xs-v156-s'+r.scale,'xs-v156-r'+r.ratio,'xs-v156-p'+r.pad,...(r.focused?['xs-v156-focus']:[])];
function addClasses(tag,classes){return /\bclass="/.test(tag)?tag.replace(/\bclass="([^"]*)"/,(_,c)=>'class="'+c+' '+classes.join(' ')+'"'):tag.replace(/>$/,' class="'+classes.join(' ')+'">')}
const safe='body:not([class*="xs-assistant-page-"],[class*="xs-redesign-layout-"],[class*="xs-redesign-cards-"]) main>section.xs-v156-rhythm.xs-v156-rhythm.xs-v156-rhythm.xs-v156-rhythm.xs-v156-rhythm.xs-v156-rhythm:not([class*="xs-ve-"],[class*="xs-assistant-scoped"],.xs-flex-stack,.xs-flex-split,.xs-flex-grid,[hidden])';
const textGuard=':not([class*="xs-ve-"],.xs-assistant-scoped)';
const hero=safe+'.xs-v156-hero',story=safe+'.xs-v156-story',feature=safe+'.xs-v156-feature',copy=hero+'>:is(.xs-hero-copy,.xs-flex-hero-copy)',art=hero+'>:is(.xs-hero-art,.xs-brief-art)';
const nums=(from,to,fn)=>Array.from({length:to-from+1},(_,i)=>fn(i+from)).join('');
export const visualRhythmCss='\n/* XSUS V15.6 content-directed rhythm */\n'+
 nums(8,12,n=>'.xs-v156-w'+n+'{--xs-v156-width:'+((n/12)*100).toFixed(3)+'%}')+
 nums(2,6,n=>'.xs-v156-s'+n+'{--xs-v156-title:'+((1.55+n*.34).toFixed(2))+'rem;--xs-v156-max:'+((2.2+n*.40).toFixed(2))+'rem}')+
 nums(4,8,n=>'.xs-v156-r'+n+'{--xs-v156-ratio:'+n+'fr;--xs-v156-other:'+(12-n)+'fr}')+
 nums(3,7,n=>'.xs-v156-p'+n+'{--xs-v156-pad:'+((.35+n*.32).toFixed(2))+'rem}')+
 safe+'{box-sizing:border-box!important;min-width:0!important;max-width:var(--xs-v156-width,100%)!important;width:100%!important;margin-inline:auto!important;padding:clamp(.85rem,3vw,var(--xs-v156-pad,1.5rem))!important;gap:clamp(.8rem,2.4vw,2rem)!important;overflow-wrap:anywhere;min-height:0!important;box-shadow:none!important}'+
 safe+'.xs-v156-focus{border:0!important;border-inline-start:5px solid var(--accent)!important;background:var(--surface)!important;color:var(--fg)!important;border-radius:.35rem!important}'+
 safe+'>h2'+textGuard+','+copy+'>h2'+textGuard+'{font-size:clamp(1.45rem,calc(var(--xs-v156-title,2.4rem) * .75 + 1.3vw),var(--xs-v156-max,3.4rem))!important;line-height:1.15!important;max-width:27ch!important;margin:0 0 .7rem!important;overflow-wrap:break-word!important;text-wrap:balance}'+
 safe+'>p'+textGuard+','+copy+'>p'+textGuard+'{max-width:65ch!important;line-height:1.65!important;margin-block:.6rem!important}'+
 feature+'>h2{border-block-end:1px solid var(--accent);padding-bottom:.65rem}'+
 hero+'{display:grid!important;grid-template-columns:minmax(0,1fr)!important;align-items:center!important;text-align:start!important}'+
 copy+'{display:block!important;grid-column:1!important;grid-row:auto!important;position:relative!important;min-width:0!important;width:100%!important;max-width:100%!important;padding:.4rem!important;text-align:start!important}'+
 art+'{grid-column:1!important;grid-row:auto!important;position:relative!important;inset:auto!important;max-width:100%;width:100%;height:auto;max-height:24rem;aspect-ratio:16/10;min-height:0!important}'+
 story+'{display:block!important;text-align:start!important}'+
 '@media(min-width:1000px){'+hero+'{grid-template-columns:minmax(0,var(--xs-v156-ratio,1fr)) minmax(0,var(--xs-v156-other,1fr))!important}'+copy+'{grid-column:1!important;grid-row:1!important}'+art+'{grid-column:2!important;grid-row:1!important}'+story+'{display:grid!important;grid-template-columns:minmax(0,var(--xs-v156-other,1fr)) minmax(0,var(--xs-v156-ratio,1fr))!important;align-items:start!important}'+story+'>h2{grid-column:1;grid-row:1;margin:0!important}'+story+'>p{grid-column:2;grid-row:auto;margin:0!important}}'+
 '@media(max-width:760px){'+safe+'{max-width:100%!important}'+hero+','+story+'{grid-template-columns:minmax(0,1fr)!important}'+copy+','+art+'{grid-column:1!important;grid-row:auto!important}'+safe+'>h2'+textGuard+','+copy+'>h2'+textGuard+'{font-size:clamp(1.45rem,calc(var(--xs-v156-title,2.25rem) * .65 + 1.6vw),var(--xs-v156-title,2.25rem))!important}}\n/* XSUS V15.6 end rhythm */\n';
function sections(html){const main=/<main\b[^>]*>[\s\S]*?<\/main>/i.exec(html)?.[0];return main?[...main.matchAll(sectionPattern)]:[]}
function plan(files,pref,pages){
 const requested=new Map();
 for(const f of pref.focuses){let path;const matches=pages?.filter(p=>fold(p.title)===fold(f.page))??[];try{path=matches.length===1?matches[0].path:resolveAssistantPage(files,f.page)}catch{return null}
  if(requested.has(path)||!Object.hasOwn(files,path))return null;requested.set(path,f.section)}
 const expected=[];
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  const html=files[path];if(/<body\b[^>]*class="[^"]*(?:xs-assistant-page-|xs-redesign-layout-|xs-redesign-cards-)/.test(html)){if(requested.has(path))return null;continue}
  const rows=sections(html).map((m,index)=>({m,index,row:eligible(m[0])})).filter(x=>x.row);
  if(!rows.length){if(requested.has(path))return null;continue}
  const target=requested.get(path),matches=target===undefined?[]:rows.filter(x=>fold(x.row.heading)===fold(target));
  if(target!==undefined&&matches.length!==1)return null;
  const featured=matches[0]??rows.reduce((best,x)=>!best||x.row.load+(x.row.type==='hero'?12:0)>best.row.load+(best.row.type==='hero'?12:0)?x:best,null);
  for(const x of rows){const values=compileRhythm(x.row,x===featured);expected.push({path,index:x.index,heading:x.row.heading,type:x.row.type,...values,classes:makeClasses(x.row,values)})}
 }
 return expected.length?expected:null;
}
export function applyVisualRhythm(project,pref,lang='en',pages){
 if(pref.mode!=='adaptive')return {project,groups:[]};
 if(project?.status!=='draft'||typeof project.files?.['design.css']!=='string'||project.files['design.css'].includes(visualRhythmCss))return issue(lang);
 const groups=plan(project.files,pref,pages);if(!groups)return issue(lang);
 const files={...project.files};
 for(const path of new Set(groups.map(x=>x.path))){
  let i=0;files[path]=files[path].replace(/<main\b[^>]*>[\s\S]*?<\/main>/i,main=>main.replace(sectionPattern,whole=>{const index=i++;const row=groups.find(g=>g.path===path&&g.index===index);return row?whole.replace(/^<section\b[^>]*>/i,tag=>addClasses(tag,row.classes)):whole}));
 }
 files['design.css']+=visualRhythmCss;
 const validation=validateProject(files),technical=auditGeneratedWebsite(files);
 if(!validation.valid||!technical.valid||Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>248000)return issue(lang);
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical}},groups};
}
// Exact source reconciliation, not merely a report that layout was applied.
export function verifyVisualRhythm(files,groups,pref,pages){
 if(!Array.isArray(groups)||!groups.length||typeof files?.['design.css']!=='string'||files['design.css'].split(visualRhythmCss).length!==2)return false;
 const seen=[],clean={...files};
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  for(const [index,m] of sections(files[path]).entries()){
   const tag=m[0].match(/^<section\b[^>]*>/i)[0],cl=(attr(tag,'class')??'').split(/\s+/).filter(c=>c.startsWith('xs-v156-'));
   if(cl.length){if(cl.some(c=>!marker.test(c)))return false;seen.push({path,index,classes:cl})}
  }
  const all=[...files[path].matchAll(/\bclass="([^"]*)"/g)].flatMap(m=>m[1].split(/\s+/).filter(c=>c.startsWith('xs-v156-')));if(all.length!==seen.filter(x=>x.path===path).reduce((n,x)=>n+x.classes.length,0))return false;
  clean[path]=files[path].replace(/\bclass="([^"]*)"/g,(tag,raw)=>'class="'+raw.split(/\s+/).filter(c=>!marker.test(c)).join(' ')+'"');
 }
 if(JSON.stringify(seen)!==JSON.stringify(groups.map(({path,index,classes})=>({path,index,classes}))))return false;
 const rebuilt=plan(clean,pref,pages);return JSON.stringify(rebuilt)===JSON.stringify(groups);
}
