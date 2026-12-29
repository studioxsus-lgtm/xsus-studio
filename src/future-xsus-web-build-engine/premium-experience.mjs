// V12.5: opt-in, source-native navigation through real reviewed content.
// No invented sections, data, destinations or business actions.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const words={
 en:['Explore this page','Back to page contents','Choose guided, immersive or none for the interactive experience.','Interactive navigation or media could not be safely added. Provide at least two distinct section headings or an embedded image.'],
 sq:['Eksploro këtë faqe','Kthehu te përmbajtja e faqes','Zgjidh përvojën e udhëzuar, immersive ose asnjë.','Ndërveprimi nuk mund të shtohej në mënyrë të sigurt. Jep të paktën dy tituj të ndryshëm seksionesh ose një imazh.'],
 fr:['Explorer cette page','Retour au sommaire','Choisissez une expérience guidée, immersive ou aucune.','Impossible d’ajouter une interaction en toute sécurité. Indiquez au moins deux titres de sections distincts ou une image intégrée.']
};
const labels=/^(?:interactive experience|experience mode|pervoja interaktive|menyra e pervojes|experience interactive|mode d.experience)$/;
const modes=new Map(Object.entries({guided:'guided','e udhezuar':'guided',udhezuar:'guided',guidee:'guided',guide:'guided',immersive:'immersive',immersiv:'immersive',none:'none',off:'none',asnje:'none',aucune:'none',aucun:'none'}));
const boundary=/^\s*(?:website (?:pages|structure|sections)|sections|pages|faqet|struktura|seksionet|pages du site|structure du site|sections du site|data collection|koleksion te dhenash|collection de donnees|program|programi|programme|faq component|komponent faq|composant faq|calculator|kalkulatori|calculateur)\s*:/im;
// Recognize narrow standalone natural requests without sending them to
// business/route inference as if they were a new requested feature page.
const naturalModes=new Map(Object.entries({
 'add interactive page navigation':'guided','add interactive page navigation and image zoom':'immersive',
 'shto navigim interaktiv ne faqe':'guided','shto navigim interaktiv ne faqe dhe zmadhim imazhesh':'immersive',
 'ajoutez une navigation interactive dans la page':'guided','ajoutez une navigation interactive dans la page et un zoom des images':'immersive'
}));
const negative=/\b(?:without|no|disable|pa|mos shto|hiq|sans|pas d['’])\s+(?:interactive (?:experience|navigation)|pervoj[ea] interaktive|experience interactive)\b/u;
export function parseExperience(prompt,language='en'){
 if(typeof prompt!=='string'||!words[language])throw TypeError('Invalid experience request');
 let selected=null,stopped=false,off=false;const lines=[];
 for(const raw of prompt.split(/\r?\n/)){
  const line=fold(raw);if(boundary.test(line))stopped=true;
  const m=/^\s*([^:]{1,60})\s*:\s*(.*?)\s*$/u.exec(raw);
  if(!stopped&&m&&labels.test(fold(m[1]))){
   const mode=modes.get(fold(m[2]));
   if(!mode||selected&&selected!==mode)return {status:'clarification_required',questions:[words[language][2]]};
   selected=mode;continue;
  }
  const natural=!stopped&&naturalModes.get(line.replace(/[.!]$/,''));
  if(natural){if(selected&&selected!==natural)return {status:'clarification_required',questions:[words[language][2]]};selected=natural;continue}
  if(!stopped&&negative.test(line.replace(/"[^"]*"|“[^”]*”|«[^»]*»/g,'')))off=true;
  lines.push(raw);
 }
 if(off&&selected&&selected!=='none')return {status:'clarification_required',questions:[words[language][2]]};
 return {status:'ready',prompt:selected?lines.join('\n').trim():prompt,mode:off?'none':selected};
}
const marker='xs-v12-guided-contents',immersive='xs-v12-immersive';
const css=String.raw`
/* XSUS V12.5 interactive experience */
main>.xs-v12-guided-contents{box-sizing:border-box;max-width:100%;margin:1rem 0;padding:.6rem 1rem;border:1px solid var(--accent,#777);border-radius:.7rem;background:var(--surface,#eee);color:var(--fg,#111)}
main>.xs-v12-guided-contents summary{cursor:pointer;min-height:44px;display:list-item;padding:.65rem 0;font-weight:650;line-height:1.4}
main>.xs-v12-guided-contents ul{display:flex;flex-wrap:wrap;gap:.45rem 1.15rem;list-style:disc;margin:0;padding:0 0 .45rem 1.25rem}
main>.xs-v12-guided-contents li{min-width:0;max-width:100%;overflow-wrap:anywhere}
main>.xs-v12-guided-contents a,main>.xs-v12-back a{display:inline-flex;align-items:center;min-height:44px;max-width:100%;color:inherit;text-decoration:underline;text-underline-offset:.2em;overflow-wrap:anywhere}
main>.xs-v12-back{margin-block:1rem}
main:has(>.xs-v12-guided-contents) :is(h2,h3)[id]{scroll-margin-block-start:5rem}
main:has(>.xs-v12-guided-contents) :is(h2,h3):target{outline:2px solid currentColor;outline-offset:4px}
@media(prefers-reduced-motion:no-preference){html:has(body:not(.xs-motion-none) .xs-v12-guided-contents){scroll-behavior:smooth}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto!important}}
@media(max-width:640px){main>.xs-v12-guided-contents ul{display:grid;grid-template-columns:1fr}}
`;
const safeHeading=/^(?:[^<>&]|&(?:amp|lt|gt|quot|#39);){1,160}$/u;
// Only top-level section headings with simple text. Do not edit any protected
// component, collection, form, existing heading ID or nested custom markup.
function headings(html){
 const main=/<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html);if(!main)return [];
 const tokens=main[1].matchAll(/<\/?([a-z][a-z0-9-]*)(?:\s[^<>]*)?>/gi);
 const stack=[],out=[];let current=null;
 const voids=new Set(['img','input','br','hr','link','meta']);
 for(const m of tokens){
  const tag=m[1].toLowerCase(),closing=m[0][1]==='/';
  if(closing){if(stack.pop()?.tag!==tag)return [];continue}
  if(!voids.has(tag)){
   if(stack.length===0)current=tag==='section'&&!/\bdata-xs-|\b(?:xs-collection|xs-program|xs-component|xsus-public-form)\b/i.test(m[0])?{seen:false}:null;
   if(current&&!current.seen&&stack.length>0&&stack[0].tag==='section'&&['h2','h3'].includes(tag)&&!stack.some(x=>['article','details','nav','form','header','footer','figure','script','ul','ol','table'].includes(x.tag))){
    current.seen=true;
    const tail=main[1].slice(m.index+m[0].length),value=new RegExp('^([^<]+)</'+tag+'>','i').exec(tail)?.[1]?.trim();
    const existing=/\bid="([a-zA-Z0-9_-]+)"/.exec(m[0])?.[1];
    if(value&&safeHeading.test(value)&&(!/\bid\s*=/.test(m[0])||existing))out.push({existing,index:main.index+main[0].indexOf('>')+1+m.index,tag:m[0],value});
   }
   stack.push({tag});
  }
 }
 return stack.length?[]:out;
}
function enrich(html,mode,language){
 if(html.includes(marker)||html.includes(immersive))return {html,unchanged:true};
 const all=headings(html),existingIds=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]),ids=new Set(existingIds),unique=all.filter((x,i)=>all.findIndex(y=>y.value===x.value)===i&&(!x.existing||existingIds.filter(id=>id===x.existing).length===1));
 let guided=false,media=false;
 if(unique.length>=2&&unique.length<=12&&!ids.has('xs-v12-page-contents')){
  let i=0;const items=unique.map(h=>{if(h.existing)return {...h,id:h.existing};let id;do{id='xs-v12-section-'+(++i)}while(ids.has(id));ids.add(id);return {...h,id}});
  for(const h of [...items].reverse())if(!h.existing)html=html.slice(0,h.index)+h.tag.slice(0,-1)+' id="'+h.id+'">'+html.slice(h.index+h.tag.length);
  const links=items.map(h=>'<li><a href="#'+h.id+'">'+h.value+'</a></li>').join('');
  const contents='<details class="'+marker+'" id="xs-v12-page-contents"><summary>'+words[language][0]+'</summary><ul>'+links+'</ul></details>';
  // Keep the hero first, and avoid moving the page's actual content.
  guided=/<main\b[^>]*>\s*<h1>[^<]+<\/h1>/i.test(html);
  // Insert after the existing h1; use a replacement callback to preserve text.
  if(guided){html=html.replace(/(<main\b[^>]*>\s*<h1>[^<]+<\/h1>)/i,m=>m+contents).replace('</main>',()=>'<p class="xs-v12-back"><a href="#xs-v12-page-contents">'+words[language][1]+'</a></p></main>')}
  else return {html:null};
 }
 if(mode==='immersive'&&/<figure\b[^>]*class="[^"]*\bxs-ai-stock\b[^"]*"[^>]*>\s*<img\b[^>]*src="data:image\/jpeg;base64,[^"]+"/i.test(html)){
  html=html.replace(/<body\b[^>]*>/i,tag=>{media=true;return /\bclass="/.test(tag)?tag.replace(/\bclass="/,'class="'+immersive+' '):tag.replace('<body','<body class="'+immersive+'"')});
 }
 return {html,guided,media};
}
export function applyPremiumExperience(project,preference,language){
 if(project?.status!=='draft'||!['guided','immersive'].includes(preference?.mode)||typeof project.files?.['design.css']!=='string')return {project,applied:false,pages:[],mediaPages:[]};
 const files={...project.files},pages=[],mediaPages=[];
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
  const r=enrich(files[path],preference.mode,language);if(!r.html)continue;
  if(r.guided)pages.push(path);if(r.media)mediaPages.push(path);if(r.guided||r.media)files[path]=r.html;
 }
 if(!pages.length&&!mediaPages.length)return {project,applied:false,pages,mediaPages,questions:[words[language][3]]};
 if(pages.length&&!files['design.css'].includes('/* XSUS V12.5 interactive experience */'))files['design.css']+='\n'+css;
 const base=validateProject(files),audit=auditGeneratedWebsite(files);
 if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>248000||!base.valid||!audit.valid||[...new Set([...pages,...mediaPages])].some(p=>!inspectPublicationSource(files,p).ok))return {project,applied:false,pages:[],mediaPages:[],questions:[words[language][3]]};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical:audit}},applied:true,pages,mediaPages};
}
