import {applySignatureLayout,verifySignatureLayout} from './signature-layout.mjs';
// Original page composition is a trusted CSS grammar, not generated executable
// code. It affects new, eligible sector generations only. Source content,
// links, forms, data attributes and owner editing contracts remain unchanged.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {originalHeroes,originalCards,originalNavs,legacyOriginalCards,familyVisualVocabulary} from './original-visual-axes.mjs';
import {premiumRecipes,premiumHeroZones} from './premium-layouts.mjs';
import {sectorRecipes,zoneFlows} from './sector-visual-recipes.mjs';
export const originalCompositionEnabled=p=>!!p&&originalHeroes.includes(p.hero)&&originalCards.includes(p.cards)&&originalNavs.includes(p.nav);
const root='body.xs-original-composition:not([class*="xs-assistant-page-"])';
const safe=':not([class*="xs-ve-"],[class*="xs-assistant-scoped"],.xs-flex-stack,.xs-flex-split,.xs-flex-grid,[hidden])';
const hero='main>section:is([data-section-kind="hero"],.xs-brief-hero)'+safe;
const home=hero+':has(>:is(.xs-hero-copy,.xs-flex-hero-copy)):has(>:is(.xs-hero-art,.xs-brief-art))';
const c='>:is(.xs-hero-copy,.xs-flex-hero-copy)',a='>:is(.xs-hero-art,.xs-brief-art)';
const h=(mode)=>root+'.xs-creative-hero-'+mode+':not([class*="xs-redesign-layout-"]) '+home;
const cardGrid=':is(.items,.xs-flex-cards):not([class*="xs-ve-"])';
const menu='main>section[data-section-kind="features"]'+safe+':not([data-xs-feature],[data-xs-component],[data-xs-program],[data-xs-collection]):has(>'+cardGrid+'>article)';
const cards=mode=>root+'.xs-creative-cards-'+mode+':not([class*="xs-redesign-cards-"]) '+menu+' >'+cardGrid;
const nav=mode=>root+'.xs-creative-nav-'+mode+':not([class*="xs-redesign-nav-"])';
const inner=root+' '+hero+':not(:has(>:is(.xs-hero-copy,.xs-flex-hero-copy))):not(:has(form,button,input,select,textarea,details,table,[data-xs-collection],[data-xs-component],[data-xs-program]))';
// Every recipe has different grid placement, silhouette, alignment or page
// width. A captioned image remains in normal flow; no overlapping text,
// no visual reordering of keyboard controls, and no fabricated content.
const recipes={...sectorRecipes,...premiumRecipes,
 folio:{columns:'minmax(0,1.3fr) minmax(0,.7fr)',copy:'2/3 / 1/2',art:'1/2 / 1/2',ratio:'4/5',max:'1200px',pad:'clamp(1.25rem,3vw,2.4rem)',align:'start',surface:'transparent',radius:'0',extra:'border-inline-start:5px solid var(--accent)'},
 broadside:{columns:'minmax(0,1fr)',copy:'1/2 / 2/3',art:'1/2 / 1/2',ratio:'16/7',max:'1440px',pad:'clamp(.65rem,2vw,1.25rem)',align:'start',surface:'var(--surface)',radius:'0',extra:'border-bottom:5px solid var(--accent)'},
 'menu-banner':{columns:'minmax(0,1fr)',copy:'1/2 / 1/2',art:'1/2 / 2/3',ratio:'4/1',max:'1320px',pad:'clamp(1rem,3vw,2.5rem)',align:'start',surface:'var(--surface)',radius:'.4rem',extra:'border-top:5px solid var(--accent)'},
 window:{columns:'minmax(0,1fr)',copy:'1/2 / 1/2',art:'1/2 / 2/3',ratio:'1/1',max:'690px',pad:'clamp(1.2rem,4vw,2.4rem)',align:'center',surface:'transparent',radius:'0',extra:'border-block:1px solid var(--accent)'},
 stagger:{columns:'repeat(12,minmax(0,1fr))',copy:'6/13 / 2/3',art:'1/10 / 1/2',ratio:'16/9',max:'1240px',pad:'clamp(.8rem,2vw,1.5rem)',align:'start',surface:'transparent',radius:'0',extra:'border:0'},
 'split-feature':{columns:'minmax(0,.72fr) minmax(0,1.28fr)',copy:'1/2 / 1/2',art:'2/3 / 1/2',ratio:'4/5',max:'1380px',pad:'clamp(1rem,3vw,2.6rem)',align:'start',surface:'var(--surface)',radius:'1.2rem',extra:'border:1px solid var(--accent)'},
 frame:{columns:'minmax(0,.75fr) minmax(0,1.25fr)',copy:'2/3 / 1/2',art:'1/2 / 1/2',ratio:'1/1',max:'1120px',pad:'clamp(1.6rem,4vw,3rem)',align:'center',surface:'var(--surface)',radius:'.45rem',extra:'outline:1px solid var(--accent);outline-offset:-8px'},
 essay:{columns:'repeat(12,minmax(0,1fr))',copy:'1/8 / 1/2',art:'4/13 / 2/3',ratio:'5/3',max:'1320px',pad:'clamp(.8rem,3vw,2rem)',align:'start',surface:'transparent',radius:'0',extra:'border-top:1px solid var(--accent)'},
 gallery:{columns:'repeat(12,minmax(0,1fr))',copy:'2/12 / 2/3',art:'1/13 / 1/2',ratio:'5/2',max:'1200px',pad:'clamp(.6rem,1.5vw,1.2rem)',align:'center',surface:'transparent',radius:'0',extra:'border:0'},
 ribbon:{columns:'repeat(12,minmax(0,1fr))',copy:'4/10 / 1/2',art:'1/13 / 2/3',ratio:'7/3',max:'1360px',pad:'clamp(.8rem,2vw,1.5rem)',align:'center',surface:'var(--surface)',radius:'0',extra:'border-block:3px solid var(--accent)'},
 'type-led':{columns:'repeat(12,minmax(0,1fr))',copy:'1/10 / 1/2',art:'6/13 / 2/3',ratio:'5/3',max:'1180px',pad:'clamp(1rem,3vw,2rem)',align:'start',surface:'transparent',radius:'0',extra:'border-block:1px solid var(--accent)'},
 panel:{columns:'minmax(0,1fr) minmax(0,1fr)',copy:'1/2 / 1/2',art:'2/3 / 1/2',ratio:'1/1',max:'1020px',pad:'0',align:'center',surface:'var(--surface)',radius:'1.6rem',extra:'border:1px solid var(--accent)'},
 'wide-deck':{columns:'repeat(12,minmax(0,1fr))',copy:'1/7 / 2/3',art:'1/13 / 1/2',ratio:'3/1',max:'1440px',pad:'0',align:'start',surface:'var(--surface)',radius:'0',extra:'border-bottom:5px solid var(--accent)'},
 'inset-left':{columns:'repeat(12,minmax(0,1fr))',copy:'6/13 / 1/2',art:'1/5 / 1/2',ratio:'4/5',max:'1220px',pad:'clamp(1rem,3vw,2rem)',align:'start',surface:'transparent',radius:'0',extra:'border-block:1px solid var(--accent)'},
 'inset-right':{columns:'repeat(12,minmax(0,1fr))',copy:'1/8 / 1/2',art:'9/13 / 1/2',ratio:'4/5',max:'1220px',pad:'clamp(1rem,3vw,2rem)',align:'start',surface:'transparent',radius:'0',extra:'border-block:1px solid var(--accent)'},
 'picture-rail':{columns:'minmax(0,1.65fr) minmax(0,.8fr)',copy:'2/3 / 1/2',art:'1/2 / 1/2',ratio:'5/3',max:'1300px',pad:'clamp(.65rem,2vw,1.5rem)',align:'start',surface:'var(--surface)',radius:'.4rem',extra:'border:0'},
 'reverse-story':{columns:'repeat(12,minmax(0,1fr))',copy:'1/9 / 2/3',art:'4/13 / 1/2',ratio:'16/9',max:'1240px',pad:'clamp(.8rem,2vw,1.5rem)',align:'start',surface:'transparent',radius:'0',extra:'border:0'},
 'corner-stage':{columns:'repeat(12,minmax(0,1fr))',copy:'5/13 / 1/2',art:'1/9 / 2/3',ratio:'5/3',max:'1280px',pad:'clamp(.8rem,2vw,1.75rem)',align:'start',surface:'transparent',radius:'0',extra:'border-top:1px solid var(--accent)'},
 'dining-card':{columns:'minmax(0,1fr)',copy:'1/2 / 2/3',art:'1/2 / 1/2',ratio:'5/4',max:'730px',pad:'clamp(1rem,3vw,2rem)',align:'center',surface:'var(--surface)',radius:'1.2rem',extra:'border:1px solid var(--accent)'},
 'open-spread':{columns:'repeat(12,minmax(0,1fr))',copy:'1/9 / 1/2',art:'2/12 / 2/3',ratio:'2/1',max:'1320px',pad:'clamp(.8rem,2vw,1.5rem)',align:'start',surface:'var(--surface)',radius:'0',extra:'border-top:3px solid var(--accent)'}
};
function geometry(mode,r){
 const selector=h(mode),[copyCol,copyRow]=r.copy.split(' / '),[artCol,artRow]=r.art.split(' / ');
 return `${selector}{display:grid;grid-template-columns:${r.columns};grid-auto-rows:auto;align-items:center;justify-items:stretch;text-align:${r.align==='center'?'center':'left'};gap:clamp(.8rem,2.5vw,2rem);padding:${r.pad};max-width:${r.max};width:100%;margin-inline:auto;min-height:0;background:${r.surface};border:0;border-radius:${r.radius};${r.extra}}
${selector} ${c}{display:block;position:relative;container-type:inline-size;grid-column:${copyCol};grid-row:${copyRow};justify-self:stretch;align-self:center;max-width:none;min-width:0;padding:${mode==='panel'?'clamp(1.4rem,4vw,3.8rem)':'clamp(.4rem,1vw,.9rem)'};text-align:inherit}
${selector} ${c} h2{font-size:clamp(1.8rem,4.5vw,4.5rem);font-size:${mode==='type-led'?'clamp(1.65rem,8.5cqi,5.5rem)':'clamp(1.65rem,8.5cqi,4.5rem)'}!important;line-height:1.12;word-break:normal;overflow-wrap:break-word;max-width:${r.align==='center'?'18ch':'20ch'};margin:0 ${r.align==='center'?'auto':'0'} 1rem}
${selector} ${c} p{max-width:60ch;margin-inline:${r.align==='center'?'auto':'0'}}
${selector} ${c} :is(.xs-hero-actions,.xs-brief-actions){justify-content:${r.align==='center'?'center':'flex-start'}}
${selector} ${a}{display:block;position:relative;inset:auto;grid-column:${artCol};grid-row:${artRow};min-height:0;max-height:clamp(14rem,38vw,28rem);width:100%;height:auto;aspect-ratio:${r.ratio};align-self:center;border-radius:${mode==='window'?'48% 48% .4rem .4rem':mode==='panel'?'0':' .35rem'};opacity:1;z-index:0}
${selector} ${a}:after{display:none}
${selector} ${a} .xs-ai-stock{height:100%;inset:0;position:absolute;border-radius:inherit}
${selector} ${a} .xs-ai-stock img{height:100%;max-height:none;object-fit:cover}
${selector} ${a} .xs-ai-stock figcaption{position:absolute;inset:auto 0 0;z-index:3}
`;
}
const base=String.raw`
/* XSUS V7.18.1 original composition grammar */
${root} main{max-width:1320px;width:100%;min-width:0;margin-inline:auto;box-sizing:border-box}
${root} main>h1{font-size:clamp(1.3rem,2.4vw,2.05rem);line-height:1.25;letter-spacing:-.01em;margin:1.25rem 0 .85rem}
${root} ${home}{box-sizing:border-box;overflow:visible}
${root} ${home} ${a}:has(.xs-ai-stock){overflow:hidden}
${root} ${home} ${a}:not(:has(img)){background:var(--surface);border:1px solid var(--accent)}
${inner}{background:transparent;box-shadow:none;border:0;border-bottom:1px solid var(--accent);border-radius:0;padding:clamp(1.2rem,3vw,2.5rem);min-height:0;text-align:left}
${inner} h2{font-size:clamp(1.9rem,3.9vw,3.5rem);line-height:1.2;max-width:24ch}
${root} .xs-hero-actions,.xs-original-composition .xs-brief-actions{gap:.65rem}
${root} ${home} .xs-hero-link,.xs-original-composition .xs-brief-button{min-height:46px;line-height:1.4}
${root} ${home} .xs-ai-stock figcaption{background:#0b0b0f;color:#fff;line-height:1.45;font-size:.875rem}
`;
function menuCss(mode){
 const q=cards(mode),article=q+'>article';
 const common=`${q}{display:grid;align-items:stretch;gap:clamp(.75rem,2vw,1.5rem);min-width:0}${article}{min-width:0;box-sizing:border-box;margin:0;padding:clamp(.9rem,2vw,1.6rem);overflow-wrap:anywhere;box-shadow:none;color:var(--fg)}${article} h3{margin:0 0 .6rem;font-size:clamp(1.2rem,2.1vw,1.8rem);line-height:1.25}`;
 const specific={
 'premium-plates':`${q}{grid-template-columns:1fr;gap:0}${article}{display:grid;grid-template-columns:minmax(0,.72fr) minmax(0,1.28fr);align-items:baseline;border:0;border-bottom:1px solid var(--accent);border-radius:0;background:transparent;padding-block:clamp(1rem,3vw,2rem)}${article} h3{margin:0}`,
 'premium-mosaic':`${q}{grid-template-columns:repeat(6,minmax(0,1fr))}${article}{grid-column:span 3;border:1px solid var(--accent);border-radius:.5rem;background:var(--surface)}${article}:first-child{grid-column:1/-1;min-height:8rem;border-inline-start:5px solid var(--accent);display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr);align-items:center}`,
 'premium-index':`${q}{grid-template-columns:repeat(3,minmax(0,1fr));gap:0;border-top:1px solid var(--accent)}${article}{display:flex;flex-direction:column;border:0;border-inline-end:1px solid var(--accent);border-bottom:1px solid var(--accent);border-radius:0;background:transparent}${article} h3{border-block-end:3px double var(--accent);padding-bottom:.6rem}`,
 'premium-gallery':`${q}{grid-template-columns:repeat(8,minmax(0,1fr))}${article}{grid-column:span 4;background:var(--surface);border:0;border-block-start:1px solid var(--accent);border-radius:0;min-height:9rem;display:flex;flex-direction:column;justify-content:center}${article}:first-child{grid-column:span 5}${article}:nth-child(2){grid-column:span 3}`,
 ledger:`${q}{grid-template-columns:1fr;gap:0}${article}{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);border:0;border-bottom:1px solid var(--accent);border-radius:0;background:transparent}`,
 showcase:`${q}{grid-template-columns:repeat(2,minmax(0,1fr))}${article}{border:1px solid var(--accent);background:var(--surface);border-radius:1.25rem;min-height:10rem;display:flex;flex-direction:column;justify-content:center;text-align:center}`,
 columns:`${q}{grid-template-columns:repeat(2,minmax(0,1fr));gap:0}${article}{border:0;border-inline-end:1px solid var(--accent);border-bottom:1px solid var(--accent);border-radius:0;background:transparent;text-align:left}`,
 feature:`${q}{grid-template-columns:minmax(0,1.65fr) minmax(0,.85fr);align-items:stretch}${article}{border:1px solid var(--accent);border-radius:0;background:var(--surface)}${article}:first-child{border-top:5px solid var(--accent);padding-block:clamp(1.5rem,4vw,3rem)}${article}:first-child h3{font-size:clamp(1.6rem,3vw,2.5rem)}`,
 'menu-list':`${q}{grid-template-columns:1fr;max-width:760px;margin-inline:auto;gap:.65rem}${article}{display:flex;align-items:baseline;justify-content:space-between;gap:1rem;background:var(--surface);border:1px solid var(--accent);border-radius:3rem;padding:.9rem 1.5rem}`
 };
 return common+specific[mode]+(mode.startsWith('premium-')?`@media(max-width:760px){${q}{grid-template-columns:1fr}${article},${article}:first-child,${article}:nth-child(2){grid-column:1/-1;display:block;min-height:0}}`:'');
}
function navCss(mode){
 const n=nav(mode),bar=n+'>header',all=`${bar}{display:flex;flex-wrap:wrap;gap:1rem;align-items:center;padding:clamp(.8rem,2vw,1.5rem);min-width:0;background:var(--bg);color:var(--fg);border-bottom:1px solid var(--accent)}${bar}>strong{max-width:100%;font-size:clamp(1.2rem,2vw,1.9rem);overflow-wrap:anywhere}${bar} nav{min-width:0;display:flex;flex-wrap:wrap;gap:.65rem;align-items:center}${bar} nav a{min-height:44px;line-height:1.4;overflow-wrap:anywhere}
${bar}>details{min-width:0;max-width:100%;margin:0;box-sizing:border-box}
${bar}>details>summary{min-height:44px;cursor:pointer;padding:.55rem .65rem;overflow-wrap:anywhere}
${bar}>details:not([open])>nav{display:none}
${bar}>details[open]>nav{min-width:0;max-width:100%;box-sizing:border-box}`;
 if(mode==='premium-masthead')return all+`${bar}{flex-direction:column;align-items:center;text-align:center;padding:clamp(1rem,3vw,2.2rem) 1rem .75rem;gap:.45rem;border-bottom:4px double var(--accent)}${bar}>strong{font-size:clamp(1.65rem,3.6vw,2.9rem)}${bar} nav{padding:.35rem 0;justify-content:center;gap:clamp(.6rem,2vw,1.5rem)}${bar} nav a{text-decoration:none;border-bottom:1px solid transparent}${bar} nav a[aria-current=page]{border-color:var(--accent)}`;
 if(mode==='premium-rail')return all+`@media(min-width:761px){${bar}{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr);padding:clamp(1.15rem,4vw,3rem);gap:2rem}${bar}>strong{font-size:clamp(1.5rem,3.5vw,2.85rem);justify-self:start}${bar} nav{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,7rem),1fr));border-inline-start:1px solid var(--accent);padding-inline-start:1rem}${bar} nav a{justify-content:flex-start;border-block-end:1px solid var(--accent)}}`;
 if(mode==='premium-grid')return all+`@media(min-width:761px){${bar}{display:grid;grid-template-columns:minmax(0,.72fr) minmax(0,1.28fr);gap:1.5rem;border-bottom:3px double var(--accent)}${bar} nav{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,7rem),1fr));gap:.3rem}${bar} nav a{background:var(--surface);border:1px solid var(--accent);justify-content:center;border-radius:0;padding:.4rem}}`;
 if(mode==='premium-pill')return all+`${bar}{justify-content:space-between;padding-inline:clamp(1rem,5vw,4rem)}${bar} nav{justify-content:flex-end;gap:.3rem}${bar} nav a{padding:.35rem .85rem;border:1px solid transparent;border-radius:2rem}${bar} nav a[aria-current=page]{border-color:var(--accent);background:var(--surface)}@media(min-width:761px){${bar}{flex-direction:row;align-items:center;text-align:left}${bar}>strong{justify-self:start}}`;
 if(mode==='bar-band')return all+`${bar}{flex-direction:column;align-items:stretch;gap:.4rem;padding-inline:0;text-align:center}${bar}>strong{padding-inline:1rem}${bar} nav{width:100%;box-sizing:border-box;justify-content:center;padding:.5rem 1rem;border-block:1px solid var(--accent);background:var(--surface)}`;
 if(mode==='split-grid')return all+`@media(min-width:761px){${bar}{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;padding:clamp(1rem,3vw,2.4rem);border-bottom:3px solid var(--accent)}${bar}>strong{font-size:clamp(1.7rem,3.8vw,3rem);justify-self:start}${bar} nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem 1rem;align-items:stretch}${bar} nav a{justify-content:center;border:1px solid var(--accent);border-radius:.25rem;padding:.4rem .8rem}}`;
 if(mode==='stacked-rail')return all+`@media(min-width:761px){${bar}{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,.65fr);align-items:center;gap:2rem;padding:clamp(1rem,3vw,2.5rem);border-bottom:1px solid var(--accent)}${bar}>strong{font-size:clamp(1.9rem,4vw,3.4rem);justify-self:start}${bar} nav{display:flex;flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:0;border-inline-start:1px solid var(--accent);padding-inline-start:clamp(1rem,2vw,2rem)}${bar} nav a{display:flex;width:100%;padding:.4rem 0;border-bottom:1px solid var(--accent)}}`;
 if(mode==='section-index')return all+`@media(min-width:761px){${bar}{display:grid;grid-template-columns:1fr;gap:.8rem;text-align:left;padding-block:1.75rem .4rem}${bar}>strong{font-size:clamp(1.7rem,3vw,2.7rem)}${bar} nav{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr));gap:.35rem;width:100%;padding-block:.6rem;border-top:1px solid var(--accent)}${bar} nav a{justify-content:center;box-sizing:border-box;border:1px solid var(--accent);border-radius:0;background:var(--surface);padding:.5rem .85rem}}`;
 if(mode==='discovery-rail')return all+`@media(min-width:761px){${bar}{display:grid;grid-template-columns:minmax(0,.72fr) minmax(0,1.28fr);align-items:start;gap:clamp(1rem,3vw,3rem);padding:clamp(1rem,3vw,2.35rem)}${bar}>strong{font-size:clamp(1.6rem,3.8vw,3rem)}${bar} nav{display:grid;grid-template-columns:1fr 1fr;gap:.4rem 1rem;align-items:stretch;border-inline-start:4px double var(--accent);padding-inline-start:1rem}${bar} nav a{justify-content:flex-start;border-bottom:1px solid var(--accent);padding:.5rem .7rem;box-sizing:border-box}}`;
 if(mode==='brand-rail')return all+`${bar}{flex-direction:row;justify-content:space-between;align-items:center;gap:1.25rem;padding-inline:clamp(1rem,5vw,4rem)}${bar}>strong{border-inline-start:5px solid var(--accent);padding-inline-start:1rem}${bar} nav{justify-content:flex-end}`;
 const left=mode==='side-left';
 return all+`@media(min-width:1000px){${n}{display:grid;grid-template-columns:${left?'minmax(11rem,15rem) minmax(0,1fr)':'minmax(0,1fr) minmax(11rem,15rem)'};grid-template-rows:auto auto;align-items:start;min-height:100vh}${bar}{grid-column:${left?1:2};grid-row:1/3;flex-direction:column;align-items:stretch;justify-content:flex-start;padding:clamp(1rem,2vw,1.7rem);min-height:100%;border:0;border-inline-${left?'end':'start'}:1px solid var(--accent);box-sizing:border-box}${bar} nav{display:flex;flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:.55rem}${bar} nav a{display:flex;width:100%;box-sizing:border-box;min-width:0;border-bottom:1px solid var(--accent)}${n}>main{grid-column:${left?2:1};grid-row:1;padding-inline:clamp(1rem,3vw,3rem)}${n}>footer{grid-column:${left?2:1};grid-row:2;min-width:0}}`;
}
// The same composition rhythm carries into menu and reservation intros.
const introShape={
 folio:'split',broadside:'center', 'menu-banner':'band',window:'narrow',stagger:'offset','split-feature':'split',frame:'narrow',essay:'offset',gallery:'center',ribbon:'band','type-led':'wide',panel:'panel','wide-deck':'wide','inset-left':'split','inset-right':'split','picture-rail':'panel','reverse-story':'offset','corner-stage':'offset','dining-card':'narrow','open-spread':'band'
};
function innerCss(mode){
 const q=root+'.xs-creative-hero-'+mode+':not([class*="xs-redesign-layout-"]) '+hero+':not(:has(>:is(.xs-hero-copy,.xs-flex-hero-copy))):not(:has(form,button,input,select,textarea,details,table,[data-xs-collection],[data-xs-component],[data-xs-program]))';
 const layout=premiumRecipes[mode]?.inner??sectorRecipes[mode]?.inner??introShape[mode];let extra='';
 if(layout==='split')extra=`@media(min-width:850px){${q}{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);align-items:end;gap:2rem}${q}>h2{grid-column:1;grid-row:1;margin:0}${q}>p{grid-column:2;grid-row:auto;margin:0}}`;
 if(layout==='center')extra=`${q}{text-align:center;max-width:1080px;margin-inline:auto;border-bottom:2px solid var(--accent)}${q}>:is(h2,p){margin-inline:auto}`;
 if(layout==='band')extra=`${q}{background:var(--surface);border-inline-start:5px solid var(--accent);border-bottom:0;padding:clamp(1.1rem,3vw,2.4rem)}`;
 if(layout==='narrow')extra=`${q}{max-width:680px;margin-inline:auto;text-align:center;border-block:1px solid var(--accent)}${q}>:is(h2,p){margin-inline:auto}`;
 if(layout==='offset')extra=`@media(min-width:850px){${q}{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));row-gap:1rem}${q}>h2{grid-column:1/9;margin:0}${q}>p{grid-column:5/13;margin:0}}`;
 if(layout==='wide')extra=`${q}{max-width:none;padding-inline:0;border-bottom:4px solid var(--accent)}${q}>h2{font-size:clamp(2rem,5vw,4.25rem)}`;
 if(layout==='panel')extra=`${q}{max-width:990px;margin-inline:auto;background:var(--surface);border:1px solid var(--accent);border-radius:1.2rem;padding:clamp(1.5rem,4vw,3rem)}`;
 if(layout==='index')extra=`${q}{max-width:1180px;margin-inline:auto;border-block:1px solid var(--accent);padding:clamp(1.2rem,3vw,2.8rem)}@media(min-width:850px){${q}{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr);gap:clamp(1rem,3vw,2.6rem);align-items:start}${q}>h2{grid-column:1/3;max-width:none;margin:0}${q}>p{grid-column:2;margin:0}}`;
 if(layout==='hall')extra=`${q}{max-width:1100px;margin-inline:auto;border-inline-start:5px solid var(--accent);border-bottom:0;background:var(--surface)}@media(min-width:850px){${q}{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:1.2rem}${q}>h2{grid-column:1/9;grid-row:auto;margin:0}${q}>p{grid-column:4/13;margin:0}}`;
 return extra;
}
const mobile=mode=>`@media(max-width:760px){${h(mode)}{grid-template-columns:minmax(0,1fr);padding:clamp(.8rem,3.5vw,1.4rem);gap:1rem;max-width:100%}${h(mode)} ${c}{grid-column:1;grid-row:${['broadside','gallery','wide-deck','reverse-story','dining-card'].includes(mode)?2:1};padding:.5rem;min-width:0}${h(mode)} ${a}{grid-column:1;grid-row:${['broadside','gallery','wide-deck','reverse-story','dining-card'].includes(mode)?1:2};aspect-ratio:${['window','frame'].includes(mode)?'1/1':['menu-banner','ribbon'].includes(mode)?'5/2':'16/10'};max-width:100%;min-height:0}${h(mode)} ${c} h2{font-size:clamp(1.65rem,8.5cqi,2.9rem)!important;max-width:20ch}${root} header{flex-direction:column;align-items:stretch;text-align:center}${root} header nav{justify-content:center}${root}:not([class*="xs-redesign-cards-"]) ${menu} >${cardGrid}{grid-template-columns:minmax(0,1fr)}${root}:not([class*="xs-redesign-cards-"]) ${menu} >${cardGrid}>article{display:block;border-inline-end:0;text-align:left;min-height:0;padding:1rem}${root}:not([class*="xs-redesign-cards-"]) ${menu} >${cardGrid}>article h3{margin-bottom:.55rem}}`;
// On a wide viewport break the trusted copy container into real independent
// content zones. No markup changes, generated links keep their normal order,
// and small screens use the safe V7.18.2 single-column flow.
function sectorFlow(mode){
 const flow=sectorRecipes[mode]?.flow;if(!flow)return '';
 const q=h(mode),copy=q+' '+c,art=q+' '+a;
 const heading=copy+'>h2',body=copy+'>p',actions=copy+'>:is(.xs-hero-actions,.xs-brief-actions)';
 const common=`${copy}{display:contents}${heading}{grid-column:1/13;grid-row:1;margin:0;max-width:22ch;font-size:clamp(2rem,4.2vw,4.3rem);line-height:1.14;align-self:start}${body}{min-width:0;margin:0;max-width:46ch;line-height:1.65;align-self:center}${actions}{min-width:0;margin:0;align-self:start;justify-content:flex-start}`;
 const zone=zoneFlows[flow];
 if(zone){
  const area=(selector,s)=>{const [col,row]=s.split(' / ');return `${selector}{grid-column:${col};grid-row:${row}}`};
  const cells=area(heading,zone.heading)+area(art,zone.art)+area(body,zone.body)+area(actions,zone.actions)+`${art}{max-height:34rem;aspect-ratio:${zone.ratio};align-self:center}${heading}{align-self:center}`;
  const [start,end]=zone.heading.split(' / ')[0].split('/').map(Number),span=end-start;
  const titleSize=span<=4?'clamp(1.65rem,2.4vw,2.65rem)':span<=6?'clamp(1.75rem,3.2vw,3.4rem)':'clamp(2rem,4.2vw,4.3rem)';
  return `@media(min-width:1000px){${common}${cells}${heading}{font-size:${titleSize}!important;word-break:normal;overflow-wrap:break-word}}`;
 }
 const cells=flow==='index'?`${art}{grid-column:1/8;grid-row:2/4;max-height:34rem;aspect-ratio:4/3}${body}{grid-column:8/13;grid-row:2}${actions}{grid-column:8/13;grid-row:3}${q}:not(:has(${c}>p,${c}>:is(.xs-hero-actions,.xs-brief-actions))) ${heading.replace(q+' ','')}{grid-column:5/13;text-align:right;justify-self:end}`:
 `${heading}{grid-column:1/9;grid-row:1}${art}{grid-column:3/13;grid-row:2;max-height:32rem;aspect-ratio:2/1}${body}{grid-column:1/8;grid-row:3}${actions}{grid-column:8/13;grid-row:3;align-self:center}`;
 return `@media(min-width:1000px){${common}${cells}}`;
}
export function originalCompositionCss(p){
 if(!originalCompositionEnabled(p))return '';
 return base+geometry(p.hero,recipes[p.hero])+innerCss(p.hero)+menuCss(p.cards)+navCss(p.nav)+mobile(p.hero)+sectorFlow(p.hero)+premiumHeroZones(p.hero,h(p.hero),c,a);
}
const editorial={
 en:['A table to share','Gather around the table','Explore the menu','Take a seat','Make time for a meal','Discover the table','A moment around the table','Make it a dining occasion','From menu to table','Meet at the table','Good company starts here','Plan your next meal','Make room for dinner','A meal worth sharing','Plan your visit','Start with the menu','Gather for a meal','Discover dining','Take time together','Discover the menu'],
 sq:['Një tryezë për të gjithë','Mblidhuni rreth tryezës','Zbulo menunë','Zër një vend','Gjej kohë për një vakt','Zbulo tryezën','Një çast rreth tryezës','Një rast për të ngrënë së bashku','Nga menuja te tryeza','Takohemi në tryezë','Shoqëria e mirë nis këtu','Planifiko vaktin tjetër','Bëj vend për darkën','Një vakt për ta ndarë','Planifiko vizitën','Fillo nga menuja','Mblidhuni për një vakt','Zbulo kuzhinën','Kaloni kohë së bashku','Zbulo menunë'],
 fr:['Une table à partager','Autour de la table','Découvrez la carte','Prenez place','Prenez le temps de manger','Découvrez notre table','Un moment à table','Une occasion de se retrouver','De la carte à la table','À table ensemble','Le plaisir de se retrouver','Préparez votre prochain repas','Place au dîner','Un repas à partager','Préparez votre visite','Commencez par la carte','Retrouvez-vous à table','Découvrez la cuisine','Prenez le temps ensemble','Découvrez la carte']
};
// Localized editorial phrasing for actual recognized sectors. No unverified
// opening hours, products, availability, ratings, discounts or other facts.
const sectorCopy={
 museum:{en:['Explore the collection','Discover the museum','Plan your museum visit','A space for discovery','Step into culture','Discover the exhibitions'],sq:['Zbulo koleksionin','Zbulo muzeun','Planifiko vizitën në muze','Një hapësirë për zbulim','Afrohu me kulturën','Zbulo ekspozitat'],fr:['Explorez la collection','Découvrez le musée','Préparez votre visite','Un espace de découverte','Entrez dans la culture','Découvrez les expositions']},
 retail:{en:['Explore the selection','Discover the collection','Find what suits you','Browse the catalogue','Explore the shop','Discover your options'],sq:['Zbulo përzgjedhjen','Zbulo koleksionin','Gjej atë që të përshtatet','Shfleto katalogun','Zbulo dyqanin','Njihu me mundësitë'],fr:['Explorez la sélection','Découvrez la collection','Trouvez ce qui vous convient','Parcourez le catalogue','Découvrez la boutique','Explorez vos options']},
 bakery:{en:['Discover the bakery','A moment around bread','Explore the selection','From the bakery counter','Find your next treat','Discover the bakery menu'],sq:['Zbulo furrën','Një çast rreth bukës','Zbulo përzgjedhjen','Nga banaku i furrës','Zgjidh atë që të pëlqen','Zbulo menunë e furrës'],fr:['Découvrez la boulangerie','Un moment autour du pain','Découvrez la sélection','Au comptoir de la boulangerie','Choisissez votre gourmandise','Explorez la carte']},
 hospitality:{en:['Discover your stay','Plan your next visit','Explore the accommodation','Find your place to stay','Make time to travel','Explore the rooms'],sq:['Zbulo qëndrimin','Planifiko vizitën tjetër','Njihu me akomodimin','Gjej vendin për të qëndruar','Gjej kohë për udhëtim','Zbulo dhomat'],fr:['Découvrez votre séjour','Préparez votre visite','Explorez les hébergements','Trouvez où séjourner','Prenez le temps de voyager','Découvrez les chambres']},
 portfolio:{en:['Explore the work','A closer look','Discover the projects','A creative perspective','See the work','Explore the portfolio'],sq:['Zbulo punën','Një vështrim më afër','Zbulo projektet','Një këndvështrim krijues','Shiko punimet','Shfleto portofolin'],fr:['Découvrez les réalisations','Regardez de plus près','Explorez les projets','Une perspective créative','Voir les réalisations','Parcourez le portfolio']},
 education:{en:['Explore learning','Discover the opportunities','A space to learn','Plan your next step','Explore the school','Learn more'],sq:['Zbulo të mësuarit','Zbulo mundësitë','Një hapësirë për të mësuar','Planifiko hapin tjetër','Njihu me shkollën','Mëso më shumë'],fr:['Explorez les apprentissages','Découvrez les possibilités','Un espace pour apprendre','Préparez votre prochaine étape','Découvrez l’établissement','En savoir plus']},
 service:{en:['Discover the services','Explore your options','Start a conversation','Plan your next step','Find the right service','Learn more'],sq:['Zbulo shërbimet','Njihu me mundësitë','Fillo një bisedë','Planifiko hapin tjetër','Gjej shërbimin e duhur','Mëso më shumë'],fr:['Découvrez les services','Explorez vos options','Entamons la conversation','Préparez votre prochaine étape','Trouvez le service adapté','En savoir plus']}
};
function copyProfile(id){
 if(['fine-dining','family-dining','quick-service','neighborhood-bistro','restaurant-general'].includes(id))return editorial;
 if(id==='museum-general'||id==='community-culture')return sectorCopy.museum;
 if(id==='bakery-cafe')return sectorCopy.bakery;
 if(['retail-general','fashion-editorial','technology-retail','floral-studio'].includes(id))return sectorCopy.retail;
 if(['hospitality-general','coastal-stay','business-stay'].includes(id))return sectorCopy.hospitality;
 if(['portfolio-general','photo-portfolio','architecture-craft'].includes(id))return sectorCopy.portfolio;
 if(['education-general','child-learning'].includes(id))return sectorCopy.education;
 return sectorCopy.service;
}
const genericHeading={en:/^(?:Welcome|Home)$/i,sq:/^(?:Mirë se vini|Mirëseardhje|Kreu|Ballina)$/i,fr:/^(?:Bienvenue|Accueil)$/i};
function groundedHero(html,p,language,prompt){
 const text=copyProfile(p.id)[language],check=genericHeading[language];if(!text||!check||typeof prompt!=='string')return html;
 const scope=prompt.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 if(/\b(?:headline|hero title|hero heading|titulli i kreut|titulli kryesor|titre principal|titre du hero|no text|pa tekst|sans texte|exact text|tekst i sakte|texte exact)\b/u.test(scope))return html;
 return html.replace(/(<div class="(?:xs-hero-copy|xs-flex-hero-copy)">[\s\S]*?<h2\b[^>]*>)([^<>]+)(<\/h2>)/, (all,start,current,end)=>{
  if(!check.test(current.trim())||scope.includes(current.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()))return all;
  const i=originalHeroes.indexOf(p.hero);return start+text[i%text.length]+end;
 });
}
export function applyOriginalVisualComposition(project,p,{language='en',prompt='',reserveBytes=0,adaptSignature=true}={}){
 if(!originalCompositionEnabled(p)||project?.status!=='draft')return {project,applied:false};
 let files={...project.files};const css=originalCompositionCss(p);
 if(!css||typeof files['design.css']!=='string')throw Error('Missing composition stylesheet');
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
  const before=files[path];files[path]=before.replace(/<body\b[^>]*\bclass="([^"]*)"[^>]*>/i,(tag,classes)=>tag.replace('class="'+classes+'"','class="'+classes+' xs-original-composition"'));
  if(files[path]===before)throw Error('Missing composition marker');
  if(path==='index.html')files[path]=groundedHero(files[path],p,language,prompt);
 }
 files['design.css']+='\n'+css;
 let signatureGroups=[];
 if(adaptSignature&&p.concept?.startsWith('signature-')){
  const candidate=applySignatureLayout(files,p.hero);
  if(candidate.groups.length&&candidate.files['design.css'].length+reserveBytes<=250000&&Buffer.byteLength(JSON.stringify({files:candidate.files,expectedRevision:0}))+reserveBytes<=248000){
   if(!verifySignatureLayout(candidate.files,p.hero,candidate.groups))throw Error('Signature composition verification failed');
   files=candidate.files;signatureGroups=candidate.groups;
  }
 }
 if(Object.values(files).some(s=>s.length>250000)||files['design.css'].length+reserveBytes>250000||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))+reserveBytes>248000){
  // Functional source always has priority over decorative layout. Reject
  // the unrealized axes explicitly and keep the compact professional base.
  const fallback={...project.files};
  for(const path of Object.keys(fallback).filter(x=>x.endsWith('.html')))fallback[path]=fallback[path].replace(/<body\b[^>]*>/i,tag=>tag.replace('xs-creative-hero-'+p.hero,'xs-creative-hero-inherit').replace('xs-creative-cards-'+p.cards,'xs-creative-cards-inherit').replace('xs-creative-nav-'+p.nav,'xs-creative-nav-inherit'));
  const check=validateProject(fallback),technical=auditGeneratedWebsite(fallback);if(!check.valid||!technical.valid)throw Error('Composition fallback failed source validation');
  const manifest=Object.keys(fallback).sort().map(path=>({path,bytes:Buffer.byteLength(fallback[path]),sha256:createHash('sha256').update(fallback[path]).digest('hex')}));
  return {project:{...project,files:fallback,manifest,validation:{valid:true,errors:[],technical}},applied:false,reason:'source-budget',fallbackAxes:{hero:'inherit',cards:'inherit',nav:'inherit'}};
 }
 const v=validateProject(files),audit=auditGeneratedWebsite(files);if(!v.valid||!audit.valid)throw Error('Original composition failed source validation');
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical:audit}},applied:true,signatureGroups};
}

// The production registry asks for alternatives only after a real saved-source
// profile exceeds the unchanged similarity threshold. This changes presentation
// axes alone in a freshly compiled, not-yet-stored draft. No core is called
// again, no content/form/logic/record is changed, and explicit axes are excluded.
export function projectOriginalAlternatives(identity,profile){
 if(!identity||!profile||!originalCompositionEnabled({hero:identity.axes[0],cards:identity.axes[2],nav:identity.axes[3]}))return [];
 const old=identity.axes,rows=[];
 const {heroes,navs}=familyVisualVocabulary(identity.family),hasCards=[profile.home,...profile.inner].some(s=>s.axes[2]!=='none'),cardsPool=hasCards?legacyOriginalCards:[old[2]];
 for(const hero of heroes)for(const nav of navs)for(const cards of cardsPool){
  const axes=[hero,old[1],cards,nav,old[4]];if(axes.every((v,i)=>v===old[i]))continue;
  const transform=s=>({...s,axes:[s.axes[0]==='none'?'none':hero,s.axes[1],s.axes[2]==='none'?'none':cards,nav,s.axes[4],s.axes[5]]});
  const candidate={...profile,home:transform(profile.home),inner:profile.inner.map(transform).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))};
  rows.push({axes,profile:candidate});
 }
 return rows;
}
export function recomposeOriginalVisualDraft(project,oldAxes,newAxes){
 if(project?.status!=='draft'||!Array.isArray(oldAxes)||!Array.isArray(newAxes)||oldAxes[1]!==newAxes[1]||oldAxes[4]!==newAxes[4])return null;
 const shape=a=>({hero:a[0],type:a[1],cards:a[2],nav:a[3],motif:a[4]}),old=shape(oldAxes),next=shape(newAxes);
 if(!originalCompositionEnabled(old)||!originalCompositionEnabled(next))return null;
 const files={...project.files},previous=originalCompositionCss(old);
 if(typeof files['design.css']!=='string'||!files['design.css'].endsWith(previous))return null;
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
  const html=files[path];let changed=false;files[path]=html.replace(/<body\b[^>]*\bclass="([^"]*)"[^>]*>/i,(tag,classes)=>{
   const tokens=classes.split(/\s+/);if(!tokens.includes('xs-original-composition')||!['hero','cards','nav'].every(k=>tokens.includes('xs-creative-'+k+'-'+old[k])))return tag;
   changed=true;return tag.replace('class="'+classes+'"','class="'+tokens.map(t=>{for(const k of ['hero','cards','nav'])if(t==='xs-creative-'+k+'-'+old[k])return 'xs-creative-'+k+'-'+next[k];return t}).join(' ')+' xs-original-refined"');
  });if(!changed)return null;
 }
 files['design.css']=files['design.css'].slice(0,-previous.length)+originalCompositionCss(next);
 if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>248000)return null;
 const validation=validateProject(files),technical=auditGeneratedWebsite(files);if(!validation.valid||!technical.valid)return null;
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {...project,files,manifest,validation:{valid:true,errors:[],technical}};
}
