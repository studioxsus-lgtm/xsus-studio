// Compact sector-specific visual treatment for the delegated first draft only.
// This layer preserves every approved element, link, form, image and underlying
// creative axis. It adds restrained composition even when the larger original
// composition stylesheet cannot fit the source budget.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const recipes={
 architecture:'folio',photography:'gallery',fashion:'lookbook',fitness:'dynamic',tech:'technical',auto:'technical',bike:'dynamic','bike-shop':'technical',cleaning:'airy',hospitality:'panorama',travel:'panorama',restaurant:'table',bakery:'table',homegoods:'lookbook',retail:'lookbook',florist:'gallery',museum:'gallery',portfolio:'folio',education:'airy',professional:'folio',appointments:'airy'
};
const styles={
 folio:{grid:'1.25fr 1fr 1fr',card:'border:0;border-top:1px solid var(--accent);border-radius:0;background:transparent;padding:1.6rem .5rem',first:'padding-inline-end:1.5rem',hero:'1fr 1.2fr',heroAlign:'center'},
 gallery:{grid:'1.45fr 1fr',card:'border:1px solid color-mix(in srgb,var(--accent) 32%,transparent);border-radius:0;background:var(--surface);padding:1.35rem',first:'grid-row:span 2;display:grid;align-content:center;padding:clamp(1.3rem,3vw,2.4rem)',hero:'1fr 1.3fr',heroAlign:'center'},
 lookbook:{grid:'1fr 1fr 1fr',card:'border:0;border-bottom:3px solid var(--accent);border-radius:0;background:var(--surface);padding:1.4rem',first:'background:color-mix(in srgb,var(--accent) 9%,var(--surface))',hero:'1fr 1.42fr',heroAlign:'center'},
 dynamic:{grid:'1fr 1fr',card:'border:0;border-inline-start:4px solid var(--accent);border-radius:.3rem;background:var(--surface);padding:1.45rem',first:'grid-column:1/-1;background:color-mix(in srgb,var(--accent) 12%,var(--surface));display:grid;grid-template-columns:1fr 1.3fr;gap:1.2rem;align-items:center',hero:'1fr',heroAlign:'start'},
 technical:{grid:'1fr 1fr 1fr',card:'border:1px solid color-mix(in srgb,var(--accent) 42%,transparent);border-radius:.25rem;background:transparent;padding:1.5rem',first:'border-top:5px solid var(--accent)',hero:'1.1fr 1fr',heroAlign:'center'},
 airy:{grid:'1fr 1fr 1fr',card:'border:0;border-top:2px solid color-mix(in srgb,var(--accent) 50%,transparent);background:transparent;border-radius:0;padding:1.4rem 1rem',first:'background:color-mix(in srgb,var(--accent) 6%,var(--surface))',hero:'1fr 1.4fr',heroAlign:'center'},
 panorama:{grid:'1fr 1fr',card:'border:0;background:var(--surface);padding:clamp(1rem,3vw,2.2rem);border-radius:.35rem',first:'grid-column:1/-1;border-bottom:2px solid var(--accent)',hero:'1fr',heroAlign:'start'},
 table:{grid:'1fr 1fr 1fr',card:'border:0;border-bottom:1px solid var(--accent);border-radius:0;background:transparent;padding:1.5rem',first:'border-top:1px solid var(--accent)',hero:'1fr 1fr',heroAlign:'center'}
};
export const firstDraftVisualModes=Object.freeze(Object.keys(styles));
function compactCss(mode,fallback){
 const d=styles[mode],root='body.xs-first-draft-visual-'+mode,guide=root+' main>#xs-page-guide',cards=guide+' .xs-flex-cards',card=cards+'>article';
 const base=`\n/* XSUS first draft sector composition: ${mode} */\n${guide}{max-width:1260px;margin-inline:auto;padding-inline:clamp(1rem,4vw,3rem)}${guide}>h2{max-width:24ch;line-height:1.14;margin-bottom:clamp(1rem,3vw,2rem)}${cards}{display:grid;gap:clamp(.65rem,2vw,1.35rem);align-items:stretch}${card}{min-width:0;min-height:0;box-shadow:none;${d.card}}${card}>h3{line-height:1.22;margin:0 0 .65rem;overflow-wrap:anywhere}${card}>p{margin:0;line-height:1.58}\n@media(min-width:840px){${cards}{grid-template-columns:${d.grid}}${card}:first-child{${d.first}}}\n@media(max-width:839px){${cards}{grid-template-columns:minmax(0,1fr)}${card}{grid-column:auto;grid-row:auto;display:block;padding:1rem}}`;
 // A vertical masthead with six links previously occupied over 300px.
 // Keep the asymmetry and rail divider, but arrange the links in compact rows.
 const bar=root+'.xs-original-composition.xs-creative-nav-stacked-rail:not([class*="xs-assistant-page-"]):not([class*="xs-redesign-nav-"])>header',nav=bar+' nav';
 const compactNav=`\n@media(min-width:840px){${bar}{grid-template-columns:minmax(0,1fr) minmax(0,1.8fr);gap:clamp(.65rem,2vw,1.5rem);padding:clamp(.85rem,2vw,1.6rem)}${bar}>strong{font-size:clamp(1.25rem,3vw,2.4rem);overflow-wrap:anywhere}${nav}{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.15rem .8rem;align-items:stretch}${nav} a{min-width:0;width:auto;padding:.45rem .25rem;overflow-wrap:anywhere}}`;
 if(!fallback)return base+compactNav;
 // A compact media-led fallback removes excessive decorative blank space.
 // It matches only trusted local illustration heroes, never owner artwork.
 const hero=root+' main>.xs-brief-hero:has(.xs-brief-art .xs-ai-stock)',copy=hero+' .xs-flex-hero-copy',art=hero+' .xs-brief-art',fig=art+' .xs-ai-stock';
 const panorama=d.hero==='1fr';
 return base+compactNav+`\n${hero}{display:grid;grid-template-columns:minmax(0,1fr);height:auto;min-height:0;max-width:1320px;margin-inline:auto;padding:clamp(1rem,4vw,3rem);gap:clamp(1rem,3vw,2.4rem);text-align:left;align-items:${d.heroAlign}}${copy}{grid-row:1;grid-column:1;max-width:100%;min-width:0;padding:0;display:block}${copy}>h2{font-size:clamp(2rem,4.7vw,4.8rem);line-height:1.05;max-width:20ch;margin:0 0 1rem}${copy}>p{max-width:45ch;line-height:1.6}${art}{display:block;position:relative;grid-column:1;grid-row:2;inset:auto;opacity:1;max-height:none;min-height:0;height:auto;aspect-ratio:auto;width:100%;border-radius:.35rem;overflow:hidden}${art}:after{display:none}${fig}{position:relative!important;inset:auto!important;margin:0!important;width:100%;height:auto!important;display:block!important}${fig} img{width:100%;height:auto!important;max-height:none!important;object-fit:contain!important;display:block}${fig} figcaption{position:static!important;padding:.65rem .85rem}\n@media(min-width:840px){${hero}{grid-template-columns:${d.hero}}${copy}{grid-row:${panorama?2:1};grid-column:1;align-self:center}${art}{grid-row:1;grid-column:${panorama?1:2}}${panorama?`${fig} img{aspect-ratio:2.4/1;object-fit:cover!important;max-height:34rem!important}`:''}}`;
}
export function applyFirstDraftVisual(project,sector,{originalApplied=false}={}){
 const mode=recipes[sector];if(!mode||project?.status!=='draft'||typeof project.files?.['design.css']!=='string')return {project,applied:false};
 const paths=Object.keys(project.files).filter(p=>p.endsWith('.html'));
 if(!paths.length||paths.some(path=>!project.files[path].includes('id="xs-page-guide"')||!/<body\b[^>]*\bclass="[^"]*"/i.test(project.files[path])||project.files[path].includes('xs-first-draft-visual-')))return {project,applied:false};
 const files={...project.files};
 for(const path of paths)files[path]=files[path].replace(/<body\b[^>]*\bclass="[^"]*"[^>]*>/i,tag=>tag.replace('class="','class="xs-first-draft-visual-'+mode+' '));
 files['design.css']+=compactCss(mode,!originalApplied);
 if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>248000)return {project,applied:false,reason:'source-budget'};
 const validation=validateProject(files),technical=auditGeneratedWebsite(files);if(!validation.valid||!technical.valid)return {project,applied:false,reason:'source-validation'};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical}},applied:true,mode,pages:paths.length,compactHero:!originalApplied};
}
