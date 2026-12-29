// V7.13: saved design preferences are derived from the exact versioned source,
// not from an unverified model response, prompt transcript or browser cache.
import {posix} from 'node:path';
import {trustedTypefaceStylesheet,typefaceIds,typefaceInfo} from './typeface-catalog.mjs';
import {brandIdentityMarker,brandStyles,compileBrandIdentityCss} from './brand-identity.mjs';
import {contrastRatio} from './brand.mjs';
import {redesignCss} from './creative-redesign-css.mjs';
import {premiumAxisToken} from './premium-redesign-css.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {readSeo} from './seo.mjs';
import {clarificationError} from './requirements-intent.mjs';
const colors=['bg','fg','accent','surface'];
const hex=/^#[0-9a-f]{6}$/i;
const attr=(tag,k)=>new RegExp('(?:^|\\s)'+k+'="([^"]*)"','i').exec(tag)?.[1];
const visible=s=>String(s??'').replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
const bodyOpen=s=>{const m=[...visible(s).matchAll(/<body\b[^>]*>/gi)];return m.length===1?m[0][0]:null};
const bodyClasses=s=>{const open=bodyOpen(s);return (attr(open??'','class')??'').split(/\s+/).filter(Boolean)};
const pathsOf=files=>Object.keys(files??{}).filter(p=>/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(p)&&typeof files[p]==='string').sort((a,b)=>a==='index.html'?-1:b==='index.html'?1:a.localeCompare(b));
const axis=/^xs-(?:redesign-(?:layout|type|cards|nav|density|theme|motion)-[a-z-]+|assistant-page-(?:minimal|elegant|editorial|showcase|balanced)|motion-(?:minimal|subtle|cinematic|lively|none)|creative-(?:hero|type|cards|nav|motif|identity)-[a-z-]+|direction-[a-z-]+|hero-[a-z-]+|type-[a-z-]+|density-[a-z-]+|ci-(?:editorial|cards|compact|panel|soft)|typography-intelligent|component-intelligent|redesign|creative)$/;
const legacyRestoreAxis=/^xs-(?:redesign-(?:layout-(?:panorama|poster|gallery|split-left|split-right|rail|compact)|type-(?:serif|sans|rounded|mono)|cards-(?:editorial|tiles|lines)|nav-(?:centered|compact)|density-(?:spacious|compact|comfortable)|theme-(?:dark|light)|motion-(?:on|off))|assistant-page-(?:minimal|elegant|editorial|showcase|balanced)|motion-(?:minimal|subtle|cinematic|lively|none))$/;
const restoreAxis={test:token=>legacyRestoreAxis.test(token)||!!premiumAxisToken(token)};
const keysOf=token=>token.match(/^xs-redesign-([a-z]+)-/)?.[1]??token.match(/^xs-(assistant-page|motion)-/)?.[1];
function rootPalette(css){
 if(typeof css!=='string')return null;
 // Canonical root declarations only; a scoped theme is recorded separately.
 const roots=[...css.matchAll(/:root\s*\{([^{}]*)\}/gi)].filter(m=>colors.some(k=>new RegExp('--'+k+'\\s*:','i').test(m[1])));
 if(roots.length!==1)return null;
 const root=roots[0],palette={};
 for(const k of colors){
  const m=[...root[1].matchAll(new RegExp('(?:^|;)\\s*--'+k+'\\s*:\\s*(#[0-9a-f]{6})(?=\\s*(?:;|$))','gi'))];if(m.length!==1||!hex.test(m[0][1]))return null;palette[k]=m[0][1].toUpperCase()
 }
 if(['bg','surface'].some(bg=>['fg','accent'].some(fg=>contrastRatio(palette[fg],palette[bg])<4.5)))return null;
 return {root:root[0],palette};
}
const knownFonts=new Set([...typefaceIds.map(id=>typefaceInfo(id).family),'Arial','Georgia','Times New Roman','system-ui','ui-monospace','ui-rounded','sans-serif','serif','monospace']);
function fontName(css,key){
 const found=[...String(css??'').matchAll(new RegExp('--xs-'+key+'-font:([^;{}]+);','g'))];if(found.length!==1)return null;
 const value=found[0][1].split(',')[0].trim().replace(/^["']|["']$/g,'');return knownFonts.has(value)?value:null
}
function linksFont(html,path){
 return [...visible(html).matchAll(/<link\b[^>]*>/gi)].some(([tag])=>attr(tag,'rel')==='stylesheet'&&posix.normalize(posix.join(posix.dirname(path),attr(tag,'href')??''))==='xsus-typefaces.css');
}
function sourceBrand(css){
 if(typeof css!=='string'||!css.includes(brandIdentityMarker))return null;
 const m=/\/\* signature ([a-f0-9]{16}); ([a-z]+) \*\//.exec(css);if(!m||!brandStyles.includes(m[2]))return null;
 const bytes=Buffer.from(m[1],'hex'),plan={status:'selected',signature:m[1],style:m[2],variant:{angle:15+bytes.readUInt16BE(1)%150,offset:24+bytes[3]%27,width:12+bytes[4]%13,shift:30+bytes[5]%40}};
 return css.includes(compileBrandIdentityCss(plan))?{style:plan.style,signature:plan.signature}:null
}
const designTokens=html=>[...new Set(bodyClasses(html).filter(c=>c.length<=80&&axis.test(c)))].sort().slice(0,40);
const manualCount=html=>[...visible(html).matchAll(/\bclass="([^"]*)"/g)].reduce((n,m)=>n+m[1].split(/\s+/).filter(c=>/^xs-ve-[a-z0-9-]+$/.test(c)).length,0);
const commonOf=rows=>rows.length?rows[0].preferences.filter(c=>rows.every(p=>p.preferences.includes(c))):[];
export function analyzeDesignMemory(files){
 const paths=pathsOf(files),css=files?.['design.css'],trusted=!!trustedTypefaceStylesheet(files?.['xsus-typefaces.css']),root=rootPalette(css);
 const pages=paths.slice(0,100).map(path=>{
  const html=files[path],markup=visible(html),classes=designTokens(html);
  return {path,preferences:classes,manualOverrides:Math.min(10000,manualCount(html)),fontsLinked:trusted&&linksFont(html,path),ownerLogo:/<img\b[^>]*\bclass="[^"]*\bxs-site-logo\b/i.test(markup),illustration:/<figure\b[^>]*\bxs-ai-stock\b/i.test(markup),depth:/\bclass="xs-depth-scene xs-depth-(sculpture|showcase|architecture|layers)\b/.exec(markup)?.[1]??null};
 });
 const typography=typeof css==='string'&&css.includes('/* XSUS V7 typography intelligence */')?{heading:fontName(css,'display'),body:fontName(css,'reading'),bundled:trusted,linkedPages:pages.filter(p=>p.fontsLinked).length}:null;
 const common=paths.length<=100?commonOf(pages):[];
 const requiresBundle=typography&&[typography.heading,typography.body].some(n=>n?.startsWith('XSUS '));
 const complete=paths.length>0&&paths.length<=100&&!!root&&(!typography||!!typography.heading&&!!typography.body)&&pages.every(p=>!p.preferences.includes('xs-typography-intelligent')||!requiresBundle||p.fontsLinked);
 return {version:1,source:'saved-source',pageCount:paths.length,complete,palette:root?.palette??null,typography,brand:sourceBrand(css),common,pages};
}
// A new content page inherits only project-wide visual overrides. Page-scoped
// redesigns, local visual editing classes and route-specific home markers
// must not bleed onto a different page. Keep exact trusted font links.
export function inheritDesignForPage(files,home){
 const memory=analyzeDesignMemory(files),shared=new Set(memory.common);
 const classes=bodyClasses(home).filter(c=>{
  if(!/^[a-zA-Z0-9_-]+$/.test(c)||['xs-flex-with-hero','xs-professional-home'].includes(c)||/^xs-(?:ve-|vrepair-|(?:creative-)?page-)/.test(c))return false;
  return !axis.test(c)||shared.has(c)
 });
 const linked=!!trustedTypefaceStylesheet(files['xsus-typefaces.css'])&&pathsOf(files).some(path=>linksFont(files[path],path));
 if(!linked&&[memory.typography?.heading,memory.typography?.body].some(n=>n?.startsWith('XSUS '))){const i=classes.indexOf('xs-typography-intelligent');if(i>=0)classes.splice(i,1)}
 if(classes.includes('xs-redesign')&&!classes.some(c=>c.startsWith('xs-redesign-')))classes.splice(classes.indexOf('xs-redesign'),1);
 return {classes:[...new Set(classes)],fontLink:linked?'<link rel="stylesheet" href="xsus-typefaces.css">':'',designMemory:memory};
}
const words={
 en:'Specify an earlier saved version of this project: Restore the colors from version 1, or Restore the design of page "Visits" from version 1. Only verified visual preferences are restored.',
 sq:'Përcakto një version të mëparshëm të këtij projekti: Rikthe ngjyrat nga versioni 1, ose Rikthe dizajnin e faqes "Vizitat" nga versioni 1. Rikthehen vetëm preferencat vizuale të verifikuara.',
 fr:'Précisez une version antérieure de ce projet : Restaurez les couleurs de la version 1, ou Restaurez le design de la page "Visites" de la version 1. Seules les préférences visuelles vérifiées sont restaurées.'
};
const reject=language=>{throw clarificationError([words[language]??words.en])};
export function parseDesignMemoryRequest(prompt,language='en'){
 if(typeof prompt!=='string'||prompt.length>12000)return null;
 const s=prompt.trim();let m;
 const palette=/^(?:(?:restore|bring back)\s+(?:the )?(?:saved )?(?:colors|colours|palette)\s+from\s+version|(?:rikthe|rivendos)\s+(?:ngjyrat|palet[eë]n)\s+(?:nga|sipas)\s+versioni(?:t)?|(?:restaurez|restaurer|rétablissez)\s+(?:les couleurs|la palette)\s+(?:de|depuis)\s+la version)\s+([1-9][0-9]{0,14})[.!?]?$/iu;
 if((m=palette.exec(s)))return {kind:'palette',revision:Number(m[1])};
 const page=/^(?:(?:restore|bring back)\s+(?:the )?(?:saved )?(?:design|visual preferences)\s+(?:of|on)\s+(?:the )?page|(?:rikthe|rivendos)\s+(?:dizajnin|preferencat vizuale)\s+(?:e |t[eë] )?faqe(?:s|n)|(?:restaurez|restaurer|rétablissez)\s+(?:le design|les préférences visuelles)\s+de la page)\s+("[^"\n]+"|“[^”\n]+”|«[^»\n]+»|[\p{L}\p{N}_./ -]{1,120}?)\s+(?:from version|nga versioni(?:t)?|(?:de|depuis) la version)\s+([1-9][0-9]{0,14})[.!?]?$/iu;
 if((m=page.exec(s)))return {kind:'page',target:m[1].replace(/^["“«]|["”»]$/gu,'').trim(),revision:Number(m[2])};
 if(/^(?:restore|bring back|rikthe|rivendos|restaurez|restaurer|rétablissez)\s+(?:(?:the|saved|le|la|les)\s+)*(?:design|dizajn\w*|palette|palet\w*|colors|colours|ngjyrat|couleurs|visual preferences|preferencat vizuale|préférences visuelles)\b/iu.test(s)&&/\bversion\w*\b/iu.test(s))reject(language);
 return null;
}
function changeClasses(html,newClasses){
 const found=[...html.matchAll(/<body\b[^>]*>/gi)];if(found.length!==1)throw Error('Unsupported body');
 const tag=found[0][0],raw=attr(tag,'class');if(raw===undefined&&/\bclass\s*=/i.test(tag))throw Error('Unsupported body');
 const value=[...new Set(newClasses)].join(' '),next=raw!==undefined?(value?tag.replace(/\bclass="[^"]*"/i,'class="'+value+'"'):tag.replace(/\s+class="[^"]*"/i,'')):tag.replace(/<body\b/i,'<body'+(value?' class="'+value+'"':''));
 return html.slice(0,found[0].index)+next+html.slice(found[0].index+tag.length);
}
function restoredClasses(current,previous,axisFilter){
 const old=bodyClasses(previous).filter(c=>restoreAxis.test(c)&&axisFilter(c)),now=bodyClasses(current);
 if(old.some(c=>old.filter(x=>keysOf(x)===keysOf(c)).length!==1))throw Error('Ambiguous design');
 if(JSON.stringify(old.slice().sort())===JSON.stringify(now.filter(c=>restoreAxis.test(c)&&axisFilter(c)).sort()))return current;
 let next=now.filter(c=>!(restoreAxis.test(c)&&axisFilter(c))&&c!=='xs-redesign');
 next.push(...old);
 if(next.some(c=>c.startsWith('xs-redesign-')))next.push('xs-redesign');
 return changeClasses(current,next);
}
const withoutBodyClass=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\s*class="[^"]*"/i,''));
export function prepareHistoricalDesign({request,current,previous,language='en',revision}){
 if(!request||!Number.isSafeInteger(request.revision)||request.revision<1||request.revision>=revision)reject(language);
 const files={...current},css=current['design.css'];if(typeof css!=='string')reject(language);
 try{
  let path='design.css',focus;
  if(request.kind==='palette'){
   const now=rootPalette(css),old=rootPalette(previous['design.css']);if(!now||!old)reject(language);
   let root=now.root;for(const k of colors)root=root.replace(new RegExp('(--'+k+'\\s*:\\s*)#[0-9a-f]{6}','i'),(_,p)=>p+old.palette[k]);
   files['design.css']=css.replace(now.root,()=>root);
   const historicalPaths=pathsOf(previous),priorCommon=commonOf(historicalPaths.map(path=>({preferences:designTokens(previous[path])})));
   const theme=c=>c.startsWith('xs-redesign-theme-');
   for(const p of pathsOf(current)){
    const oldPage=previous[p],tokens=oldPage?bodyClasses(oldPage):priorCommon;
    if(tokens.some(theme)&&!css.includes(redesignCss))reject(language);
    // New pages inherit only a previously shared theme, never home-only style.
    const reference=oldPage??'<body class="'+tokens.filter(theme).join(' ')+'"></body>';
    if(tokens.some(theme)||bodyClasses(current[p]).some(theme))files[p]=restoredClasses(current[p],reference,theme);
   }
  }else if(request.kind==='page'){
   path=resolveAssistantPage(current,request.target);if(!Object.hasOwn(previous,path))reject(language);
   const prior=bodyClasses(previous[path]).filter(c=>restoreAxis.test(c));
   if(prior.some(c=>{const p=premiumAxisToken(c);return p&&(!css.includes(p.block)||p.foundation&&!css.includes(p.foundation))}))reject(language);
   if(prior.some(c=>c.startsWith('xs-redesign-'))&&!css.includes(redesignCss)||prior.some(c=>c.startsWith('xs-assistant-page-'))&&!css.includes('/* XSUS assistant page design */')||prior.some(c=>c.startsWith('xs-motion-'))&&!css.includes('/* XSUS V7 animation intelligence */'))reject(language);
   files[path]=restoredClasses(current[path],previous[path],()=>true);focus=validateAssistantFocus(files,{kind:'page',path,name:readSeo(files[path]).heading});
  }else reject(language);
  if(!Object.keys(current).some(p=>current[p]!==files[p]))reject(language);
  if(!Object.keys(current).every(p=>p==='design.css'?request.kind==='palette'||files[p]===current[p]:p.endsWith('.html')?withoutBodyClass(files[p])===withoutBodyClass(current[p]):files[p]===current[p]))reject(language);
  if(!validateProject(files).valid||!auditGeneratedWebsite(files).valid||pathsOf(files).some(p=>!inspectPublicationSource(files,p).ok))reject(language);
  return {files,operations:[{kind:request.kind==='palette'?'palette':'page-style',path}],...(focus?{focus}:{}),restoredFrom:request.revision,designRestore:{version:1,kind:request.kind,revision:request.revision},baseRevision:revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
 }catch(e){if(e?.code==='Clarification required')throw e;reject(language)}
}
