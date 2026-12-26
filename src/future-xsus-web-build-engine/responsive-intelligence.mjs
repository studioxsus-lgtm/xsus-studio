// V7.10: bounded content-aware reflow, independent of language and brand.
// Only CSS is added. No data, route, canonical component or JS is rewritten.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';

export const responsiveMarker='/* XSUS V7 responsive intelligence */';
// Adapt to the actual DOM, including components added after generation.
// At an intermediate viewport the same number of columns may be unusable
// in a narrow section; intrinsic grids use the available container width.
export const responsiveCss=String.raw`
${responsiveMarker}
@media(max-width:900px),(pointer:coarse){
 body>header nav a,body>footer nav a,.xs-flex-section-nav a{min-width:44px!important;min-height:44px!important;max-width:100%;display:inline-flex!important;align-items:center;overflow-wrap:anywhere;white-space:normal}
 main :is(button,summary,select,textarea,input:not([type=hidden],[type=radio],[type=checkbox]),.xs-hero-link,.xs-brief-button,.xs-brief-image-button){min-height:44px;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;white-space:normal}
 main :is(input:not([type=hidden],[type=radio],[type=checkbox]),select,textarea){font-size:max(16px,1em)}
}
@media(max-width:900px){
 body>header,body>header nav,body>header details,body>footer nav{min-width:0;max-width:100%;flex-wrap:wrap}
 body>header strong{min-width:0;overflow-wrap:anywhere}
 main :is(.xs-choice-options,.xs-wizard-options,.xs-filter-grid,.xs-library-grid,.xsus-catalog-grid):not([class*="xs-ve-"],.xs-assistant-scoped,.xs-assistant-scoped *){grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr))!important;min-width:0}
 main :is(.xs-choice-options,.xs-wizard-options,.xs-filter-grid,.xs-library-grid,.xsus-catalog-grid)>*{min-width:0;max-width:100%;overflow-wrap:anywhere}
 main :is(.xs-wizard-controls,.xs-brief-actions,.xs-hero-actions){flex-wrap:wrap;min-width:0}
}
@media(max-width:480px){
 body>header,body>footer,main{min-width:0;max-width:100%;box-sizing:border-box}
 body main>section:not([class*="xs-ve-"],.xs-assistant-scoped,.xs-assistant-scoped *){min-width:0;max-width:100%;overflow-wrap:anywhere}
 body main .xs-depth-scene .xs-depth-world{scale:.68}
 main .xs-component-table :is(th,td){font-size:max(.875rem,14px);padding:.35rem}
}
@media(max-width:760px){
 /* Keep native table semantics and all columns; scroll only dense table
    sections, never the entire document or an unrelated component. */
 main section[data-xs-component="table"]:has(thead th:nth-child(4)){overflow-x:auto;overscroll-behavior-inline:contain;max-width:100%;min-width:0}
 main section[data-xs-component="table"]:has(thead th:nth-child(4)) table{min-width:28rem;max-width:none;table-layout:auto}
 main section[data-xs-component="table"]:has(thead th:nth-child(5)) table{min-width:35rem}
 main section[data-xs-component="table"]:has(thead th:nth-child(4)) :is(th,td){font-size:1rem;overflow-wrap:anywhere}
}
@media(max-width:540px){
 main section[data-xs-component="table"]:has(thead th:nth-child(4))::before{content:"Scroll sideways to see all columns";display:block;font:inherit;font-size:.875rem;max-width:100%;margin-bottom:.55rem;color:var(--fg)}
 html:lang(sq) main section[data-xs-component="table"]:has(thead th:nth-child(4))::before{content:"Rrëshqit anash për të parë të gjitha kolonat"}
 html:lang(fr) main section[data-xs-component="table"]:has(thead th:nth-child(4))::before{content:"Faites défiler horizontalement pour voir toutes les colonnes"}
}
@media(max-height:500px) and (orientation:landscape){
 body main>section:is([data-section-kind="hero"],.xs-brief-hero):not([class*="xs-ve-"],.xs-assistant-scoped,.xs-assistant-scoped *){min-height:0}
}
`;

export function inspectResponsivePlan(files){
 const pages=Object.entries(files??{}).filter(([p,h])=>p.endsWith('.html')&&typeof h==='string').map(([path,html])=>{
  const types=[...new Set([...html.matchAll(/data-xs-component="(faq|table|choice|wizard|contact)"/g)].map(m=>m[1]))].sort();
  const nav=html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/i)?.[0]??'';
  const columns=Math.max(0,...[...html.matchAll(/<thead\b[^>]*>[\s\S]*?<\/thead>/gi)].map(m=>[...m[0].matchAll(/<th\b/gi)].length));
  return {path,navigationLinks:[...nav.matchAll(/<a\b/gi)].length,components:types,tableColumns:columns,strategies:['touch-targets','intrinsic-reflow','landscape-hero',...(columns>=4?['dense-table-scroll']:[])]};
 });
 return {pages};
}
export function applyResponsiveIntelligence(project){
 const files=project?.files,plan=inspectResponsivePlan(files);
 if(project?.status!=='draft'||!plan.pages.length||typeof files?.['design.css']!=='string'||files['design.css'].includes(responsiveMarker))return {project,applied:false,plan};
 const next={...files,'design.css':files['design.css']+'\n'+responsiveCss};
 if(next['design.css'].length>250000||Buffer.byteLength(JSON.stringify({files:next,expectedRevision:0}))>248000)return {project,applied:false,plan};
 const valid=validateProject(next),technical=auditGeneratedWebsite(next);
 if(!valid.valid||!technical.valid||plan.pages.some(({path})=>!inspectPublicationSource(next,path).ok))return {project,applied:false,plan};
 const manifest=Object.keys(next).sort().map(path=>({path,bytes:Buffer.byteLength(next[path]),sha256:createHash('sha256').update(next[path]).digest('hex')}));
 return {project:{...project,files:next,manifest,validation:{valid:true,errors:[],technical}},applied:true,plan};
}
