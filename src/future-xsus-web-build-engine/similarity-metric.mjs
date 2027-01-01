import {signatureLayoutCss} from './signature-layout.mjs';
import {premiumMediaCss} from './premium-media.mjs';
import {mediaCompositionCss} from './media-composition-css.mjs';
import {premiumHeroAffinities,premiumCardAffinities,premiumNavAffinities} from './premium-layouts.mjs';
import {extendedHeroModes} from './extended-sector-recipes.mjs';
import {sectorNavAffinities,sectorNavModes} from './sector-visual-recipes.mjs';
import {originalHeroes,originalCards,originalNavs,originalHeroGroups,originalCardGroups} from './original-visual-axes.mjs';
// V7.14: visual similarity, not a quality score. Ignore names, text, media
// identifiers, project IDs, languages and brand signatures. Structural variation
// counts far more than recoloring or changing a decorative motif.
const heroGroups=[['split-left','split-right','split'],['poster','panorama','full'],['gallery-wall','feature-strip'],['rail','compact'],...originalHeroGroups];
const cardGroups=[['lines','editorial','stack'],['tiles','grid','split'],...originalCardGroups];
export const similarityThreshold=85;
const affinity=(a,b,groups=[])=>a===b?1:groups.some(g=>g.includes(a)&&g.includes(b))?.45:0;
const priorHeroGroups=heroGroups.filter(g=>!g.some(v=>extendedHeroModes.includes(v)));
// Only test premium relations for premium operands; the hot V7 selection
// loop retains its original group membership checks.
const premium=(a,b)=>(typeof a==='string'&&a.startsWith('premium-'))||(typeof b==='string'&&b.startsWith('premium-'));
const heroAffinity=(a,b)=>affinity(a,b,premium(a,b)?premiumHeroAffinities:extendedHeroModes.includes(a)||extendedHeroModes.includes(b)?heroGroups:priorHeroGroups);
const cardAffinity=(a,b)=>affinity(a,b,premium(a,b)?premiumCardAffinities:cardGroups);
const navAffinity=(a,b)=>affinity(a,b,premium(a,b)?premiumNavAffinities:sectorNavModes.includes(a)||sectorNavModes.includes(b)?sectorNavAffinities:[]);
export function axisSimilarity(a,b){
 return Math.round(100*(.48*heroAffinity(a[0],b[0])+.12*affinity(a[1],b[1])+ .24*cardAffinity(a[2],b[2])+.13*navAffinity(a[3],b[3])+.03*affinity(a[4],b[4])));
}
// Conservative selection estimate for a restaurant whose menu has cards
// but whose home and reservations do not. It deliberately holds other
// structure, font files, colors, and density constant. This is a ranking
// heuristic only; release audit still compares real saved profiles.
export function estimateRestaurantSimilarity(a,b){
 const hero=heroAffinity(a[0],b[0]),cards=cardAffinity(a[2],b[2]),nav=navAffinity(a[3],b[3]),type=affinity(a[1],b[1]),motif=affinity(a[4],b[4]);
 const layout=.38*hero+.14*nav+.48-.03*(1-cards);
 return Math.round(100*(.68*layout+.18+.09*(.5+.5*type)+.04+.01*motif));
}
// Conservative upper bound for a sparse sector page without a card grid.
// V7.18.2 used a restaurant assumption, incorrectly rewarding card changes
// on pages that contain none. Keep the same measured metric and threshold.
export function estimateSectorSimilarity(a,b){
 const hero=heroAffinity(a[0],b[0]),nav=navAffinity(a[3],b[3]),type=affinity(a[1],b[1]),motif=affinity(a[4],b[4]);
 return Math.round(100*(.68*(.38*hero+.14*nav+.48)+.18+.09*(.5+.5*type)+.04+.01*motif));
}
const cssToken=(cls,css,prefix,allowed)=>{const values=cls.filter(c=>c.startsWith(prefix)).map(c=>c.slice(prefix.length)).filter(v=>allowed.includes(v)&&css.includes('.'+prefix+v));return values.length===1?values[0]:null};
const visible=s=>String(s??'').replace(/<!--[^]*?-->|<(script|style|template)\b[^>]*>[^]*?<\/\1>/gi,' ');
const values={hero:['poster','split-left','split-right','feature-strip','compact','panorama','gallery-wall','rail','split','full','centered','stack','minimal','inherit','none','standard',...originalHeroes],type:['serif','sans','round','rounded','mono','inherit','standard'],cards:['lines','tiles','editorial','stack','grid','split','inherit','standard','none',...originalCards],nav:['masthead','compact','centered','standard',...originalNavs],density:['spacious','compact','comfortable','standard'],motif:['orbital','arches','frames','circuit','structure','momentum','none','wheels','gauges','grain','petals','shine','blueprint','waves','standard']};
const names=['hero','type','cards','nav','density','motif'];
const bins=n=>Math.min(5,n);
const count=(html,re)=>bins((html.match(re)??[]).length);
// V19.9: measure only bounded source geometry actually attached to a page.
// Motion, asset identity, copy, colors and file paths are not new geometry.
// Exact trusted CSS is required; class names alone cannot buy diversity credit.
const signatureModes=['none','intro',...['compact','reading'].flatMap(mode=>['left','right','wide'].flatMap(side=>[5,6,7,8,9].map(span=>mode+'-'+side+'-'+span)))];
const mediaModes=['none','hero','standalone','framed','editorial','cinematic'];
function composition(main,body,css){
 const signature=[];
 if(body.includes('xs-original-composition')&&body.some(c=>c.startsWith('xs-creative-hero-premium-'))&&!body.some(c=>c.startsWith('xs-assistant-page-')||c.startsWith('xs-redesign-layout-'))&&css.includes(signatureLayoutCss)){
  for(const [tag] of main.matchAll(/<section\b[^>]*>/gi)){
   if(!/data-section-kind="hero"|\bxs-brief-hero\b/.test(tag))continue;
   const classes=/\bclass="([^"]*)"/i.exec(tag)?.[1]?.split(/\s+/)??[];
   if(classes.some(c=>/^(?:xs-flex-(?:stack|split|grid)|xs-ve-|xs-assistant-scoped)/.test(c)))continue;
   const tokens=classes.filter(c=>c.startsWith('xs-v192-'));
   if(tokens.length===1&&tokens[0]==='xs-v192-intro')signature.push('intro');
   else if(tokens.length===3){
    const mode=tokens.find(c=>/^xs-v192-(?:compact|reading)$/.test(c))?.slice('xs-v192-'.length);
    const side=tokens.find(c=>/^xs-v192-art-(?:left|right|wide)$/.test(c))?.slice('xs-v192-art-'.length);
    const span=tokens.find(c=>/^xs-v192-span-[5-9]$/.test(c))?.slice('xs-v192-span-'.length);
    const value=[mode,side,span].join('-');if(signatureModes.includes(value))signature.push(value)
   }
  }
 }
 const figures=[...main.matchAll(/<figure\b[^>]*\bclass="[^"]*\bxs-ai-stock\b[^"]*\bxs-v193-scoped\b[^"]*"[^>]*>/gi)];
 let media='none';
 if(figures.length===1&&((figures[0][0].includes('xs-v193-detail')&&css.includes(premiumMediaCss('preserve-detail',{scoped:true})))||(figures[0][0].includes('xs-v193-ambient')&&css.includes(premiumMediaCss('immersive',{scoped:true}))))){
  const modes=body.filter(c=>/^xs-v195-media-(?:framed|editorial|cinematic)$/.test(c));
  const mode=modes[0]?.slice('xs-v195-media-'.length);
  if(modes.length===1&&css.includes(mediaCompositionCss(mode)))media=mode;
  else if(/<div\b[^>]*class="[^"]*\b(?:xs-hero-art|xs-brief-art)\b[^"]*"[^>]*>[^<]*<figure\b[^>]*xs-v193-scoped/i.test(main))media='hero';
  else media='standalone';
 }
 return {signature:signature.slice(0,20),media};
}
function pageShape(html,css){
 const h=visible(html),body=/<body\b[^>]*\bclass="([^"]*)"[^>]*>/i.exec(h)?.[1]?.split(/\s+/)??[];
 const main=/<main\b[^>]*>[\s\S]*?<\/main>/i.exec(h)?.[0];if(!main)return null;
 const hero=/<section\b[^>]*(?:data-section-kind="hero"|xs-brief-hero)[^>]*>/i.test(main);
 const cards=/<article\b/i.test(main);
 const choose=(key,defaultValue='standard')=>cssToken(body,css,'xs-redesign-'+(key==='hero'?'layout':key)+'-',values[key])??cssToken(body,css,'xs-creative-'+key+'-',values[key])??cssToken(body,css,'xs-'+key+'-',values[key])??defaultValue;
 const sections=[...main.matchAll(/<section\b[^>]*>/gi)].slice(0,20).map(([tag])=>{
  const c=/\bclass="([^"]*)"/i.exec(tag)?.[1]?.split(/\s+/)??[];
  if(/data-section-kind="hero"|xs-brief-hero/.test(tag))return 'hero';
  if(c.some(x=>/^(?:xs-flex-|xs-ve-layout-)(?:split|grid|stack)$/.test(x)))return c.find(x=>/^(?:xs-flex-|xs-ve-layout-)(?:split|grid|stack)$/.test(x)).split('-').at(-1);
  return 'section';
 });
 const fonts=body.includes('xs-typography-intelligent')?['display','reading'].map(k=>{const m=new RegExp('--xs-'+k+'-font:([^;{}]+);').exec(css);const f=m?.[1].split(',')[0].replace(/["']/g,'').trim();return ['XSUS Editorial','XSUS Display','XSUS Interface','XSUS Rounded','XSUS Grotesk','XSUS Humanist','XSUS Mono','Georgia','Arial','system-ui','ui-monospace','ui-rounded','Times New Roman','sans-serif','serif','monospace'].indexOf(f)+1}):[0,0];
 return {axes:[hero?choose('hero'):'none',choose('type'),cards?choose('cards'):'none',choose('nav'),choose('density'),hero?choose('motif'):'none'],fonts,sections,composition:composition(main,body,css),counts:[count(main,/<section\b/gi),count(main,/<article\b/gi),count(main,/<figure\b/gi),count(main,/<form\b/gi),count(main,/<table\b/gi),count(main,/<details\b/gi)]};
}
export function visualProfile(files){
 const css=files?.['design.css'];if(typeof css!=='string'||typeof files?.['index.html']!=='string')return null;
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();if(paths.length>100)return null;
 const home=pageShape(files['index.html'],css);if(!home)return null;
 const inner=paths.filter(p=>p!=='index.html').map(p=>pageShape(files[p],css));if(inner.some(p=>!p))return null;
 // Only coarse palette values (RGB bins), and anonymized inner-page structure.
 // A brand name or image file never enters this profile.
 const root=/:root\s*\{([^{}]*)\}/i.exec(css)?.[1]??'';
 const palette=['bg','fg','accent','surface'].flatMap(k=>{const h=new RegExp('--'+k+'\\s*:\\s*#([0-9a-f]{6})','i').exec(root)?.[1];return h?h.match(/../g).map(x=>Math.floor(parseInt(x,16)/32)):[-1,-1,-1]});
 // Keep anonymous inner-page silhouettes too; a menu or catalog may be
 // substantially different even when the home page has no cards.
 const innerShapes=inner.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))).slice(0,30);
 return {version:2,home,inner:innerShapes,palette};
}
const ints=(arr,len,max,min=0)=>Array.isArray(arr)&&arr.length===len&&arr.every(x=>Number.isSafeInteger(x)&&x>=min&&x<=max);
const validComposition=c=>c&&Object.keys(c).length===2&&Array.isArray(c.signature)&&c.signature.length<=20&&c.signature.every(x=>signatureModes.includes(x)&&x!=='none')&&mediaModes.includes(c.media);
const validShape=(h,version)=>h&&Object.keys(h).length===(version===2?5:4)&&(version!==2||validComposition(h.composition))&&Array.isArray(h.axes)&&h.axes.length===6&&h.axes.every((v,i)=>values[names[i]].includes(v))&&ints(h.fonts,2,16)&&Array.isArray(h.sections)&&h.sections.length<=20&&h.sections.every(x=>['hero','section','split','grid','stack'].includes(x))&&ints(h.counts,6,5);
export function validVisualProfile(p){
 return [1,2].includes(p?.version)&&Object.keys(p).length===4&&validShape(p.home,p.version)&&Array.isArray(p.inner)&&p.inner.length<=30&&p.inner.every(h=>validShape(h,p.version))&&ints(p.palette,12,7,-1);
}
const mean=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:1;
const countScore=(a,b)=>mean(a.map((x,i)=>1-Math.abs(x-b[i])/5));
const seqScore=(a,b)=>{const n=Math.max(a.length,b.length);return n?Array.from({length:n},(_,i)=>a[i]===b[i]?1:0).reduce((s,x)=>s+x,0)/n:1};
const baseLayoutScore=(x,y)=>.38*heroAffinity(x.axes[0],y.axes[0])+.20*cardAffinity(x.axes[2],y.axes[2])+.14*navAffinity(x.axes[3],y.axes[3])+.08*affinity(x.axes[4],y.axes[4])+.20*seqScore(x.sections,y.sections);
const hasComposition=s=>s?.composition&&(s.composition.signature.length>0||s.composition.media!=='none');
const compositionScore=(x,y)=>{
 if(!x?.composition||!y?.composition||!(hasComposition(x)||hasComposition(y)))return null;
 const a=x.composition,b=y.composition,parts=[];
 if(a.signature.length||b.signature.length)parts.push(seqScore(a.signature,b.signature));
 if(a.media!=='none'||b.media!=='none')parts.push(Number(a.media===b.media));
 return mean(parts);
};
const layoutScore=(x,y)=>{const base=baseLayoutScore(x,y),extra=compositionScore(x,y);return extra===null?base:.75*base+.25*extra};
const typeScore=(x,y)=>.5*affinity(x.axes[1],y.axes[1])+.5*mean(x.fonts.map((f,i)=>f===y.fonts[i]?1:0));
const innerScore=(a,b,score)=>{if(!a.length&&!b.length)return 1;const n=Math.max(a.length,b.length);return Array.from({length:n},(_,i)=>a[i]&&b[i]?score(a[i],b[i]):0).reduce((s,x)=>s+x,0)/n};
export function compareVisualProfiles(a,b){
 if(!validVisualProfile(a)||!validVisualProfile(b))return null;
 const x=a.home,y=b.home;
 const layout=!a.inner.length&&!b.inner.length?layoutScore(x,y):.7*layoutScore(x,y)+.3*innerScore(a.inner,b.inner,layoutScore);
 const structure=.65*countScore(x.counts,y.counts)+.35*innerScore(a.inner,b.inner,(p,q)=>countScore(p.counts,q.counts));
 const typography=!a.inner.length&&!b.inner.length?typeScore(x,y):.7*typeScore(x,y)+.3*innerScore(a.inner,b.inner,typeScore);
 const palette=mean(a.palette.map((p,i)=>p<0||b.palette[i]<0?(p===b.palette[i]?1:0):1-Math.abs(p-b.palette[i])/7));
 const score=Math.round(100*(.68*layout+.18*structure+.09*typography+.04*palette+.01*affinity(x.axes[5],y.axes[5])));
 return {score,structural:Math.round(100*(.78*layout+.22*structure)),similar:score>=similarityThreshold};
}
export function similarityReport(profile,history,unindexed=0){
 if(!validVisualProfile(profile))return null;
 const matched=history.map(p=>compareVisualProfiles(profile,p)).filter(Boolean);
 const comparable=history.filter(p=>validVisualProfile(p)&&p.version===2&&profile.version===2);
 const extended=(hasComposition(profile.home)||profile.inner.some(hasComposition))?comparable.length:0;
 const closest=matched.reduce((best,p)=>!best||p.score>best.score?p:best,null);
 return {version:1,method:'saved-source-visual-profile',scope:'own-projects',compared:matched.length,unindexed,threshold:similarityThreshold,nearest:closest?.score??null,structural:closest?.structural??null,similar:matched.filter(x=>x.similar).length,publicAccess:false,...(extended?{compositionCompared:extended}: {})};
}
