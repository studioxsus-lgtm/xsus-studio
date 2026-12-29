// V12.6 — individually scoped trusted presentation primitives. The V1
// editor stylesheet remains byte-identical for historical saved versions.
// Use the V12.2 recipe geometry, but explicitly override the V1 layout's
// broad rules only for the selected premium axis. No visitor runtime.
import {premiumRecipes,premiumCardModes,premiumNavModes} from './premium-layouts.mjs';
const body=(axis,mode)=>'body.xs-redesign.xs-redesign-'+axis+'-'+mode;
const safe=':not([class*="xs-ve-"],.xs-assistant-scoped,.xs-flex-stack,.xs-flex-split,.xs-flex-grid,[hidden])';
const hero='main>section:is([data-section-kind="hero"],.xs-brief-hero)'+safe;
const copy='>:is(.xs-hero-copy,.xs-flex-hero-copy)',art='>:is(.xs-hero-art,.xs-brief-art)';
const full=hero+':has('+copy+'):has('+art+')';
const cards='main>section[data-section-kind="features"]'+safe+':not([data-xs-feature],[data-xs-component],[data-xs-program],[data-xs-collection])>:is(.items,.xs-flex-cards):not([class*="xs-ve-"]):has(>article)';
const marker=(axis,mode)=>'/* XSUS V12.6 premium editor '+axis+' '+mode+' */';
// Shared layout rules are stored once; subsequent conversational changes
// add only a compact set of variables for the purchased/supplied recipe.
const p='body.xs-redesign[class*="xs-redesign-layout-premium-"]';
const simple=':has('+copy+'>h2:first-child):has('+copy+'>p):has('+copy+'>:is(.xs-hero-actions,.xs-brief-actions)):not(:has('+copy+'>h2~h2,'+copy+'>p~p,'+copy+'>:is(.xs-hero-actions,.xs-brief-actions)~:is(.xs-hero-actions,.xs-brief-actions),'+copy+'>:not(h2,p,.xs-hero-actions,.xs-brief-actions)))';
const plain=hero+':not(:has('+copy+')):not(:has(form,button,input,select,textarea,details,table,[data-xs-collection],[data-xs-program],[data-xs-component]))';
// Native CSS nesting keeps the on-demand stylesheet within the existing
// source upload budget. The legacy one-column layout remains a fallback.
const commonLayout=`
/* XSUS V12.6 premium layout foundation */
${p} ${full}{
 display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto!important;grid-auto-rows:auto!important;align-items:center!important;text-align:var(--pe-align)!important;max-width:var(--pe-max)!important;width:100%;margin-inline:auto!important;padding:var(--pe-pad)!important;background:var(--pe-surface)!important;border-radius:var(--pe-radius)!important;
 & ${copy}{display:block!important;grid-column:1!important;grid-row:auto!important;min-width:0;max-width:none!important;margin:0!important;padding:0!important;align-self:center;
  &>h2{font-size:clamp(1.7rem,5vw,4rem)!important;line-height:1.15!important;max-width:23ch!important;overflow-wrap:break-word!important}
 }
 & ${art}{display:block!important;grid-column:1!important;grid-row:auto!important;position:relative!important;inset:auto!important;min-width:0;min-height:0!important;width:100%!important;height:auto!important;max-height:34rem!important;aspect-ratio:var(--pe-ratio)!important;pointer-events:auto!important;
  &:has(.xs-ai-stock){display:grid!important;grid-template-rows:minmax(0,1fr)!important}
  & .xs-ai-stock{position:relative!important;inset:auto!important;margin:0!important;width:100%!important;height:auto!important;display:grid!important;grid-template-rows:minmax(0,1fr) auto!important;max-height:none!important;
   & img{position:relative!important;height:100%!important;max-height:none!important;min-height:0!important;object-fit:contain!important}
   & figcaption{position:relative!important;inset:auto!important;max-width:100%;overflow-wrap:anywhere;z-index:3}
  }
  & .xs-v12-view-image{pointer-events:auto!important}
 }
 @media(min-width:761px){grid-template-columns:var(--pe-cols)!important;
  & ${copy}{grid-column:var(--pe-copy-col)!important;grid-row:var(--pe-copy-row)!important}
  & ${art}{grid-column:var(--pe-art-col)!important;grid-row:var(--pe-art-row)!important}
 }
 @media(max-width:760px){max-width:100%!important;min-height:0!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto!important;padding:clamp(.8rem,3vw,1.4rem)!important;gap:1rem!important;
  & ${copy},& ${art}{grid-column:1!important;grid-row:auto!important}
  & ${art}{aspect-ratio:auto!important;max-height:none!important;& .xs-ai-stock img{height:auto!important;max-height:310px!important}}
 }
 @media(min-width:1000px){
  &${simple}{grid-template-columns:repeat(12,minmax(0,1fr))!important;grid-template-rows:repeat(var(--pe-rows),auto)!important;align-items:start!important;
   & ${copy}{display:contents!important;
    &>h2{font-size:var(--pe-size)!important;margin:0!important;min-width:0!important;max-width:23ch!important;grid-column:var(--pe-h-col)!important;grid-row:var(--pe-h-row)!important}
    &>p{min-width:0!important;max-width:50ch!important;margin:0!important;grid-column:var(--pe-p-col)!important;grid-row:var(--pe-p-row)!important}
    &>:is(.xs-hero-actions,.xs-brief-actions){min-width:0!important;margin:0!important;grid-column:var(--pe-l-col)!important;grid-row:var(--pe-l-row)!important}
   }
   & ${art}{aspect-ratio:var(--pe-z-ratio)!important;align-self:center;grid-column:var(--pe-z-col)!important;grid-row:var(--pe-z-row)!important}
  }
 }
}
${p} ${plain}{max-width:var(--pe-max)!important;padding:var(--pe-pad)!important;background:var(--pe-surface)!important;border-radius:var(--pe-radius)!important;&>h2{font-size:clamp(1.65rem,3.8vw,3.4rem)!important;line-height:1.2!important}}
`;
function layoutCss(mode){
 const r=premiumRecipes[mode],b=body('layout',mode),z=r.zones;
 const [start,end]=z.heading.split(' / ')[0].split('/').map(Number),span=end-start,sz=span<=5?'clamp(1.65rem,3vw,3rem)':span<=8?'clamp(1.85rem,3.6vw,3.7rem)':'clamp(2rem,4vw,4.5rem)';
 const rows=Math.max(...[z.heading,z.body,z.actions,z.art].map(v=>Number(v.split(' / ')[1].split('/')[1])))-1;
 const cells=Object.entries({copy:r.copy,art:r.art,h:z.heading,p:z.body,l:z.actions,z:z.art}).map(([k,v])=>{const [col,row]=v.split(' / ');return '--pe-'+k+'-col:'+col+';--pe-'+k+'-row:'+row}).join(';');
 return b+'{--pe-align:'+(r.align==='center'?'center':'left')+';--pe-max:'+r.max+';--pe-pad:'+r.pad+';--pe-surface:'+r.surface+';--pe-radius:'+r.radius+';--pe-ratio:'+r.ratio+';--pe-cols:'+r.columns+';--pe-size:'+sz+';--pe-rows:'+rows+';--pe-z-ratio:'+z.ratio+';'+cells+'}'+b+' '+hero+'{'+r.extra+'}\n';
}
function cardsCss(mode){
 const q=body('cards',mode)+' '+cards,a=q+'>article:not([class*="xs-ve-"],.xs-assistant-scoped)';
 const common=q+'{display:grid!important;align-items:stretch;min-width:0!important;gap:clamp(.75rem,2vw,1.4rem)!important}'+a+'{min-width:0!important;box-sizing:border-box;overflow-wrap:anywhere;padding:clamp(.85rem,2.4vw,1.5rem)!important;box-shadow:none!important;border-radius:.2rem!important;grid-column:auto!important}';
 const map={
 'premium-plates':q+'{grid-template-columns:minmax(0,1fr)!important;gap:0!important}'+a+'{display:grid!important;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr)!important;border:0!important;border-bottom:1px solid var(--accent)!important;background:transparent!important}',
 'premium-mosaic':q+'{grid-template-columns:repeat(6,minmax(0,1fr))!important}'+a+'{grid-column:span 3!important;border:1px solid var(--accent)!important;background:var(--surface)!important}'+a+':first-child{grid-column:1/-1!important;border-inline-start:5px solid var(--accent)!important}',
 'premium-index':q+'{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:0!important}'+a+'{border:0!important;border-inline-end:1px solid var(--accent)!important;border-block-end:1px solid var(--accent)!important;background:transparent!important}'+a+'>h3{border-block-end:3px double var(--accent);padding-block-end:.5rem}',
 'premium-gallery':q+'{grid-template-columns:repeat(8,minmax(0,1fr))!important}'+a+'{grid-column:span 4!important;border:0!important;border-block-start:1px solid var(--accent)!important;background:transparent!important}'+a+':nth-child(3n+1){grid-column:1/-1!important}'
 };
 return common+map[mode]+'@media(max-width:760px){'+q+'{grid-template-columns:minmax(0,1fr)!important}'+a+','+a+':first-child,'+a+':nth-child(3n+1){display:block!important;grid-column:1/-1!important}}\n';
}
function navCss(mode){
 const q=body('nav',mode)+'>header',n=q+' nav';
 const common=q+'{display:flex!important;flex-wrap:wrap!important;gap:.65rem 1rem!important;align-items:center!important;min-width:0!important;padding:clamp(.8rem,2vw,1.5rem)!important;border-block-end:1px solid var(--accent)!important}'+q+'>details{min-width:0;max-width:100%}'+q+'>details:not([open])>nav{display:none!important}'+n+'{max-width:100%;flex-wrap:wrap!important;gap:.3rem .7rem!important}'+n+' a{display:inline-flex!important;align-items:center;min-height:44px;overflow-wrap:anywhere}';
 const map={
 'premium-masthead':q+'{flex-direction:column!important;justify-content:center!important;text-align:center;border-block-end:4px double var(--accent)!important}'+n+'{justify-content:center!important}',
 'premium-rail':q+'{justify-content:space-between!important}'+q+'>strong{border-inline-start:4px solid var(--accent);padding-inline-start:.6rem}'+n+'{justify-content:flex-end!important}',
 'premium-grid':q+'{justify-content:space-between!important}'+n+'{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:center!important}',
 'premium-pill':q+'{justify-content:space-between!important}'+n+' a{border:1px solid var(--accent);border-radius:999px;padding:.3rem .75rem}'
 };
 return common+map[mode]+'@media(max-width:760px){'+q+'{display:flex!important;flex-direction:column!important;align-items:stretch!important}'+n+'{display:flex;justify-content:center!important}}\n';
}
export function premiumAxisCss(axis,mode){
 const render=axis==='layout'&&Object.hasOwn(premiumRecipes,mode)?layoutCss:axis==='cards'&&premiumCardModes.includes(mode)?cardsCss:axis==='nav'&&premiumNavModes.includes(mode)?navCss:null;
 return render?'\n'+marker(axis,mode)+'\n'+render(mode):null;
}
export function includePremiumAxes(css,axes){
 for(const [axis,mode] of Object.entries(axes)){
  const block=premiumAxisCss(axis,mode);if(!block)continue;
  if(axis==='layout'){if(css.includes('/* XSUS V12.6 premium layout foundation */')&&!css.includes(commonLayout))throw TypeError('Invalid premium foundation');if(!css.includes(commonLayout))css+=commonLayout;}
  if(css.includes(marker(axis,mode))&&!css.includes(block))throw TypeError('Invalid premium editor CSS');
  if(!css.includes(block))css+=block;
 }
 return css;
}
export function premiumAxisToken(token){
 const m=/^xs-redesign-(layout|cards|nav)-(premium-[a-z-]+)$/.exec(token);
 if(!m)return null;const block=premiumAxisCss(m[1],m[2]);return block?{axis:m[1],mode:m[2],block,foundation:m[1]==='layout'?commonLayout:null}:null;
}
