import {validColorTheme} from './color-intelligence.mjs';
import {adaptivePresentation,visualProfiles} from './adaptive-design.mjs';
import {compositionNames} from './advanced-composition.mjs';
const palettes={ocean:['#eff6ff','#172554','#1d4ed8','#ffffff'],forest:['#f0fdf4','#14532d','#166534','#ffffff'],studio:['#18181b','#fafafa','#c4b5fd','#27272a'],sand:['#fffbeb','#451a03','#92400e','#ffffff'],bistro:['#1c1513','#fff4e6','#f0bc86','#30221d'],market:['#f5f2fb','#222039','#5842a4','#ffffff'],coast:['#f8f5ed','#173b3b','#176268','#ffffff'],rose:['#fdf4f5','#462438','#9b365b','#ffffff'],espresso:['#20130e','#fff3e5','#f7c88e','#302018'],harvest:['#fff8e9','#3a2412','#81451b','#ffffff'],atelier:['#f9f6f0','#231f1c','#79502b','#ffffff'],midnight:['#0c1525','#eef6ff','#70dce3','#13253a'],steel:['#edf1f4','#202c36','#355a72','#ffffff'],garden:['#f3f6ed','#1b3123','#32663f','#ffffff']};
const layouts=['grid','split','stack'];
const kinds=['hero','features','metrics','faq','cta'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function text(v){if(typeof v!=='string'||!v.trim()||v.length>2000)throw new TypeError('Invalid text');return esc(v)}
// The inline three-color contract is ordered: background, text, accent.
const hex=/^#[a-f0-9]{6}$/i;
const luminance=h=>h.slice(1).match(/.{2}/g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
export function validInlineTheme(t){return !!t&&['bg','fg','accent'].every(k=>typeof t[k]==='string'&&hex.test(t[k]))&&ratio(t.bg,t.fg)>=4.5&&ratio(t.bg,t.accent)>=4.5}
export function parseInlineTheme(prompt){
 // Mask visitor copy and avoid structured multi-line palettes (handled separately).
 const text=prompt.split('\n')[0].replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu,' ');
 const m=text.match(/\b(?:colors?|colours?|ngjyrat|couleurs?|palette)\s*:?\s*(#[a-f0-9]{6})\s*,\s*(#[a-f0-9]{6})\s*(?:,\s*(?:(?:and|dhe|et)\s+)?|(?:and|dhe|et)\s+)(#[a-f0-9]{6})(?![a-f0-9]|\s*,)/iu);
 return m?{bg:m[1].toUpperCase(),fg:m[2].toUpperCase(),accent:m[3].toUpperCase()}:null;
}
export function createDesignSystem({palette='ocean',layout='grid',density='comfortable',motion=false,visualProfile,advancedStyle,inlineTheme,colorTheme}={}){
 if(!Object.hasOwn(palettes,palette)||!layouts.includes(layout)||!['compact','comfortable','spacious'].includes(density)||typeof motion!=='boolean')throw new TypeError('Invalid design');
 if(visualProfile!==undefined&&!visualProfiles.includes(visualProfile))throw new TypeError('Invalid visual profile');
 if(advancedStyle!==undefined&&!compositionNames.includes(advancedStyle))throw new TypeError('Invalid design style');
 if(inlineTheme!==undefined&&!validInlineTheme(inlineTheme))throw new TypeError('Invalid inline theme');
 if(colorTheme!==undefined&&!validColorTheme(colorTheme))throw new TypeError('Invalid color theme');
 const [bg,fg,accent,surface]=colorTheme?[colorTheme.bg,colorTheme.fg,colorTheme.accent,colorTheme.surface]:inlineTheme?[inlineTheme.bg,inlineTheme.fg,inlineTheme.accent,inlineTheme.bg]:palettes[palette],space={compact:'1rem',comfortable:'1.5rem',spacious:'2.5rem'}[density];
 return {palette,layout,density,motion,...(visualProfile===undefined?{}:{visualProfile}),...(advancedStyle===undefined?{}:{advancedStyle}),css:':root{--bg:'+bg+';--fg:'+fg+';--accent:'+accent+';--surface:'+surface+';--space:'+space+'}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:1rem/1.6 system-ui,sans-serif}main{max-width:1200px;margin:auto;padding:var(--space)}section{padding:var(--space);margin-block:var(--space);background:var(--surface);border-radius:1rem}h1{font-size:clamp(2rem,5vw,4rem);line-height:1.15}h2{font-size:clamp(1.4rem,3vw,2rem)}a{color:var(--accent)}:focus-visible{outline:3px solid var(--accent);outline-offset:4px}.items{display:grid;gap:var(--space);grid-template-columns:'+({grid:'repeat(auto-fit,minmax(min(100%,16rem),1fr))',split:'repeat(2,minmax(0,1fr))',stack:'1fr'}[layout])+'}.item{padding:1rem;border:1px solid var(--accent);border-radius:.75rem;overflow-wrap:anywhere}@media(max-width:640px){.items{grid-template-columns:1fr}}'+(motion?'@media(prefers-reduced-motion:no-preference){.item{transition:transform .2s}.item:hover{transform:translateY(-3px)}}':'')+(visualProfile===undefined?'':adaptivePresentation(visualProfile))};
}
export function composePage({title,language='en',sections,design={}}){
 if(!['en','sq','fr'].includes(language)||!Array.isArray(sections)||!sections.length||sections.length>40)throw new TypeError('Invalid page');
 const heading=text(title),system=createDesignSystem(design);
 const html=sections.map((s,i)=>{
 if(!s||typeof s!=='object'||(s.kind!==undefined&&s.type!==undefined&&s.kind!==s.type)||(s.body!==undefined&&s.text!==undefined&&s.body!==s.text))throw new TypeError('Invalid section');
 s={...s,kind:s.kind??s.type,body:s.body??s.text};
 if(!kinds.includes(s.kind))throw new TypeError('Invalid section');
 const label=text(s.title),body=s.body===undefined?'':'<p>'+text(s.body)+'</p>';
 const items=s.items??[];if(!Array.isArray(items)||items.length>30)throw new TypeError('Invalid items');
 const content=items.map(item=>s.kind==='faq'?'<details><summary>'+text(item.title)+'</summary><p>'+text(item.body)+'</p></details>':'<article class="item"><h3>'+text(item.title)+'</h3><p>'+text(item.body)+'</p></article>').join('');
 return '<section aria-labelledby="section-'+i+'"'+(system.visualProfile||system.advancedStyle?' data-section-kind="'+s.kind+'"':'')+'><h2 id="section-'+i+'">'+label+'</h2>'+body+(content?'<div class="items">'+content+'</div>':'')+'</section>';
 }).join('');
 return {html:'<!doctype html><html lang="'+language+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+heading+'</title><link rel="stylesheet" href="design.css"></head><body><main><h1>'+heading+'</h1>'+html+'</main></body></html>',css:system.css,design:system,reviewRequired:true};
}
