// V7.4: sector-aware color harmony, explicit-owner constraints, and contrast
// checked tonal synthesis. Pure presentation; no business data or capabilities.
import {createHash} from 'node:crypto';
import {contrastRatio} from './brand.mjs';
const HEX=/^#[0-9a-f]{6}$/i;
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const boundary=/^\s*(?:website structure|website sections|sections|pages|website pages|seksionet|struktura(?: e website-it)?|faqet(?: e website-it)?|structure du site|sections du site|pages du site|heading|headline|text|title|item|card|button|titulli|teksti|artikull|karte|buton|titre|texte|element|carte|bouton)\s*:/im;
const scopeOf=prompt=>fold(prompt).split(boundary)[0].slice(0,2000).replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,' ').replace(/^\s*(?:project name|emri i projektit|nom du projet)\s*:.*$/gmu,' ');
const themes={
 'fine-dining':{hues:[24,38,343,152],modes:['dark','dark','light'],sat:[34,64]},
 'family-dining':{hues:[17,32,48,105,154],modes:['light','light','dark'],sat:[46,72]},
 'quick-service':{hues:[8,23,42,207,166],modes:['light','dark'],sat:[58,84]},
 'neighborhood-bistro':{hues:[15,36,95,148,182],modes:['light','dark'],sat:[30,57]},
 'restaurant-general':{hues:[12,29,44,100,152,183],modes:['dark','light'],sat:[36,70]},
 'bakery-cafe':{hues:[19,35,48,95,333],modes:['light','light','dark'],sat:[32,60]},
 'fashion-editorial':{hues:[17,42,278,328,150],modes:['light','dark'],sat:[25,61]},
 'technology-retail':{hues:[192,214,238,270],modes:['dark','light'],sat:[50,78]},
 'technology-product':{hues:[181,204,229,262],modes:['dark','light'],sat:[47,76]},
 'architecture-craft':{hues:[24,41,95,172],modes:['light','dark'],sat:[20,52]},
 construction:{hues:[30,44,204,215],modes:['light','dark'],sat:[38,67]},
 wellness:{hues:[94,133,161,182,302],modes:['light','light','dark'],sat:[22,50]},
 fitness:{hues:[12,45,139,194,249],modes:['dark','light'],sat:[55,80]},
 'community-culture':{hues:[11,35,46,169,282],modes:['dark','light'],sat:[35,65]},
 'child-learning':{hues:[34,52,119,166,212],modes:['light'],sat:[44,72]},
 'legal-advisory':{hues:[35,48,151,216,250],modes:['light','dark'],sat:[23,53]},
 'health-practice':{hues:[145,168,186,208],modes:['light'],sat:[31,58]},
 'coastal-stay':{hues:[156,176,190,211,37],modes:['light','dark'],sat:[32,59]},
 'business-stay':{hues:[31,178,204,223],modes:['light','dark'],sat:[25,57]},
 'travel-agency':{hues:[178,190,204,217],modes:['light'],sat:[38,67]},
 'cycle-workshop':{hues:[16,48,143,201],modes:['light','dark'],sat:[45,73]},
 'automotive-workshop':{hues:[9,36,187,218],modes:['dark','light'],sat:[45,75]},
 'floral-studio':{hues:[91,128,156,306,330],modes:['light','dark'],sat:[28,60]},
 'cleaning-service':{hues:[149,175,192,211],modes:['light'],sat:[36,68]},
 'repair-service':{hues:[24,38,172,196,218],modes:['light','dark'],sat:[38,67]},
 'photo-portfolio':{hues:[24,45,170,213,284],modes:['dark','light'],sat:[23,53]},
 museum:{hues:[18,36,46,150,201],modes:['light','dark'],sat:[26,57]},
 restaurant:{hues:[12,29,44,100,152,183],modes:['dark','light'],sat:[36,70]},
 retail:{hues:[16,38,157,205,269,326],modes:['light','dark'],sat:[39,72]},
 portfolio:{hues:[24,45,170,213,284],modes:['dark','light'],sat:[23,53]},
 professional:{hues:[148,173,196,217],modes:['light'],sat:[33,64]},
 education:{hues:[42,115,148,191,218],modes:['light'],sat:[40,66]},
 hospitality:{hues:[36,153,175,197,215],modes:['light','dark'],sat:[28,58]},
 appointments:{hues:[23,141,174,306,334],modes:['light','dark'],sat:[29,57]},
 generic:{hues:[34,151,195,222,278,328],modes:['light','dark'],sat:[32,64]}
};
export const colorProfiles=Object.freeze(Object.keys(themes).filter(k=>k!=='generic'));
const hueNames={
 red:{hue:6,re:/\b(?:red|kuq\w*|rouge\w*)\b/u},
 orange:{hue:25,re:/\b(?:orange|portokall\w*|orangee?)\b/u},
 gold:{hue:43,re:/\b(?:gold\w*|metallic gold|arte|ari|dor\w*)\b/u},
 yellow:{hue:52,re:/\b(?:yellow|verdh\w*|jaune\w*)\b/u},
 green:{hue:143,re:/\b(?:green|gjelb\w*|jeshil\w*|vert\w*)\b/u},
 teal:{hue:177,re:/\b(?:teal|turquoise|turkez|turkuaz)\b/u},
 blue:{hue:215,re:/\b(?:blue|blu|kalter\w*|bleu\w*)\b/u},
 purple:{hue:278,re:/\b(?:purple|violet\w*|vjollce|lejla)\b/u},
 pink:{hue:332,re:/\b(?:pink|roze|rose)\b/u},
 terracotta:{hue:17,re:/\b(?:terracotta|terracota|terrakote|rust)\b/u},
 beige:{hue:36,re:/\b(?:beige|cream|krem|sable|sand)\b/u}
};
const dark=/\b(?:dark|black|erret|zez\w*|sombre|noir\w*)\b/u;
const light=/\b(?:light|white|bardh\w*|cel\w*|clair\w*|blanc\w*)\b/u;
const negative=/\b(?:not|no|without|avoid|never|mos|jo|pa|nuk|sans|pas de|eviter)\s+(?:[\w'-]+\s+){0,3}(?:red|orange|gold|yellow|green|teal|blue|purple|pink|terracotta|dark|black|light|white|blu|kalter\w*|gjelb\w*|jeshil\w*|kuq\w*|bleu\w*|vert\w*|rouge\w*|noir\w*|blanc\w*|erret|zez\w*|bardh\w*)\b/u;
const paletteField=/^\s*(?:colors?|colours?|palette|ngjyrat?|couleurs?|theme|tema|theme de couleurs|paleta)\s*:\s*(.*)$/imu;
const roleFields={
 bg:/^\s*(?:background (?:color|colour)|background|ngjyra e sfondit|sfondi|couleur de fond|fond)\s*:\s*(#[a-f0-9]{6})\s*$/imu,
 fg:/^\s*(?:text (?:color|colour)|foreground|ngjyra e tekstit|couleur du texte)\s*:\s*(#[a-f0-9]{6})\s*$/imu,
 accent:/^\s*(?:accent (?:color|colour)|accent|brand (?:color|colour)|primary (?:color|colour)|ngjyra kryesore|ngjyra e markes|ngjyra e theksit|couleur de marque|couleur principale|couleur d.accent)\s*:\s*(#[a-f0-9]{6})\s*$/imu
};
const explicitPhrase=/\b(?:colors?|colours?|palette|theme|ngjyr\w*|palet\w*|tema|couleurs?|theme de couleurs|fond)\b/u;
const namedIntent=/\b(?:use|with|want|prefer|choose|make|me|dua|perdor\w*|zgjidh|avec|utilis\w*|souhait\w*|choisir)\b/u;
// Natural three-role palettes in design prose. Only recognized color terms in
// a design declaration are accepted; explicit hex values still take precedence.
// Named metallic accents use a darker, readable tone, not an exact hex claim.
const naturalBackgrounds={
 'ivory':'#F9F6ED','cream':'#FAF4E7','warm white':'#FBF8F2','white':'#FFFFFF',
 'fildish':'#F9F6ED','krem':'#FAF4E7','e bardhe':'#FFFFFF',
 'ivoire':'#F9F6ED','creme':'#FAF4E7','blanc chaud':'#FBF8F2','blanc':'#FFFFFF'
};
const naturalInk={
 'deep forest green':'#203C30','forest green':'#244735','dark green':'#244735','charcoal':'#2C3034',
 'deep navy':'#172B46','navy':'#172B46','dark brown':'#453025',
 'jeshile pylli e erret':'#203C30','jeshile e erret':'#244735','gri qymyri':'#2C3034',
 'vert foret profond':'#203C30','vert foret':'#244735','vert fonce':'#244735','anthracite':'#2C3034',
 'bleu marine':'#172B46'
};
const naturalAccent={
 'champagne gold':'#80601F','gold':'#80601F','bronze':'#80522B','copper':'#884D32',
 'ari shampanje':'#80601F','ari':'#80601F','bronz':'#80522B','baker':'#884D32',
 'or champagne':'#80601F','dore':'#80601F','or':'#80601F','bronze':'#80522B','cuivre':'#884D32'
};
function naturalDesignPalette(scope){
 const field=/^[ \t]*(?:design|design style|style|dizajni|stili i dizajnit|style de design|direction artistique)[ \t]*:[ \t]*([^\r\n]+)$/im.exec(scope)?.[1];
 if(!field||/#|\b(?:no|not|without|avoid|mos|pa|sans|pas de|eviter)\b/u.test(field))return null;
 const parts=field.split(/[,;]\s*/u).map(x=>x.trim().replace(/[.!]$/u,''));
 let bg,fg,accent;
 for(let i=0;i<parts.length;i++){
  const part=parts[i],background=part.match(/^(.*?)\s+(?:backgrounds?|sfond|fonde?s?)$/u)??part.match(/^(?:backgrounds?|sfond|fonde?s?)\s+(.*?)$/u);
  const emphasis=part.match(/^(.*?)\s+(?:accents?|thekse?|theksime?)$/u)??part.match(/^(?:accents?|thekse?|theksime?)\s+(.*?)$/u);
  const text=part.replace(/\s+(?:text|typography|tekst|tipografi|texte|typographie)$/u,'');
  if(background&&Object.hasOwn(naturalBackgrounds,background[1]))bg=naturalBackgrounds[background[1]];
  else if(emphasis&&Object.hasOwn(naturalAccent,emphasis[1]))accent=naturalAccent[emphasis[1]];
  else if(bg&&Object.hasOwn(naturalInk,text))fg=naturalInk[text];
 }
 return bg&&fg&&accent?{status:'exact',colors:{bg,fg,accent},natural:true}:null;
}
function analyze(prompt){
 const scope=scopeOf(prompt),role={};
 // Compact page lists may precede global design fields. Only standalone
 // role declarations qualify; never search within detailed section copy.
 const raw=fold(prompt),lines=raw.split(/\r?\n/),start=lines.findIndex(l=>boundary.test(l));
 const simplePageList=start>=0&&/^\s*(?:website pages|pages|faqet(?: e website-it)?|pages du site)\s*:\s*[^:\n]+$/u.test(lines[start])&&/[,;]/u.test(lines[start]);
 const trailing=simplePageList?lines.slice(start+1).join('\n'):'';
 const detailed=trailing&&/^\s*(?:[-*]|\d+[.)]|(?:page|faqja|section|seksioni|rubrique|heading|title|text|titulli|teksti|description|titre|texte)\s*:)/imu.test(trailing);
 for(const [k,re] of Object.entries(roleFields)){
  const matches=[...scope.matchAll(new RegExp(re.source,'gimu')),...(trailing&&!detailed?[...trailing.matchAll(new RegExp(re.source,'gimu'))]:[])].map(m=>m[1].toUpperCase());
  if(new Set(matches).size>1)return {status:'clarification_required',reason:'ambiguous'};
  if(matches.length)role[k]=matches[0];
 }
 const field=paletteField.exec(scope),hasRole=Object.keys(role).length>0;
 // An explicit color declaration may contain a multiline three-color list.
 // Bound to adjacent color-bearing lines; do not read supplied website copy.
 let fieldText=field?.[1]??'';
 if(field){const trailing=scope.slice(field.index+field[0].length).split(/\r?\n/).slice(1,7);for(const line of trailing){if(!/#[a-f0-9]{6}\b/i.test(line)||/^\s*(?:[-*]\s*)?[^#\n]{70,}/.test(line))break;fieldText+=' '+line}}
 const inline=!field&&!hasRole&&explicitPhrase.test(scope)&&namedIntent.test(scope)?scope.split(/[.!?\n]/).find(s=>explicitPhrase.test(s)&&namedIntent.test(s))??'':'';
 const evidence=(fieldText||inline||'').replace(/\b(?:light|subtle) animations?\b/gu,'');
 const modeHint=dark.test(evidence)&&!light.test(evidence)?'dark':light.test(evidence)&&!dark.test(evidence)?'light':null;
 const codes=[...evidence.matchAll(/#[a-f0-9]{6}\b/giu)].map(m=>m[0].toUpperCase());
 if(negative.test(evidence)||explicitPhrase.test(scope)&&negative.test(scope))return {status:'clarification_required',reason:'ambiguous'};
 if(/#[a-z0-9]+/iu.test(evidence)&&[...evidence.matchAll(/#[a-z0-9]+/giu)].some(m=>!HEX.test(m[0])))return {status:'clarification_required',reason:'invalid'};
 if(codes.length&&hasRole)return {status:'clarification_required',reason:'ambiguous'};
 if(codes.length===3)return {status:'exact',colors:{bg:codes[0],fg:codes[1],accent:codes[2]}};
 if(codes.length===1)return {status:'partial',colors:{accent:codes[0]},mode:modeHint,hue:null};
 if(codes.length>1)return {status:'clarification_required',reason:'ambiguous'};
 if(hasRole)return {status:Object.keys(role).length===3?'exact':'partial',colors:role,mode:null,hue:null};
 if(!field&&!inline){const natural=naturalDesignPalette(scope);if(natural)return natural}
 const named=Object.entries(hueNames).filter(([,v])=>v.re.test(evidence));const isDark=dark.test(evidence),isLight=light.test(evidence);
 if(isDark&&isLight||named.length>1)return {status:'clarification_required',reason:'ambiguous'};
 if(named.length||isDark||isLight)return {status:'partial',colors:{},mode:isDark?'dark':isLight?'light':null,hue:named[0]?.[1].hue??null};
 // Unrecognized explicit color conditions are not replaced with random colors.
 if(field&&/^(?:\s*)(?:colors?|colours?|palette|ngjyrat?|couleurs?|paleta)\s*:/iu.test(field[0]))return {status:'clarification_required',reason:'invalid'};
 if(field||inline)return {status:'retain',reason:'unrecognized'};
 return {status:'automatic'};
}
const keys=['bg','fg','accent','surface'];
export function validColorTheme(t){return !!t&&Object.keys(t).length===4&&keys.every(k=>typeof t[k]==='string'&&HEX.test(t[k]))&&['bg','surface'].every(b=>['fg','accent'].every(f=>contrastRatio(t[f],t[b])>=4.5))}
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function hsl(h,s,l){
 h=((h%360)+360)%360;s=clamp(s,0,100)/100;l=clamp(l,0,100)/100;
 const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
 const v=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
 return '#'+v.map(k=>Math.round((k+m)*255).toString(16).padStart(2,'0')).join('').toUpperCase();
}
function mix(a,b,x){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-x)+parseInt(b.slice(i,i+2),16)*x).toString(16).padStart(2,'0')).join('').toUpperCase()}
function bestOn(bg){return contrastRatio('#000000',bg)>=contrastRatio('#FFFFFF',bg)?'#000000':'#FFFFFF'}
function compatible(t){return validColorTheme(t)&&['bg','surface'].every(k=>['fg','accent'].every(f=>contrastRatio(t[f],mix(t[k],t.accent,.15))>=4.5))}
function data(seed){return createHash('sha256').update(String(seed)).digest()}
function inferred(id,profile,seed,preferredHue,preferredMode){
 const theme=Object.hasOwn(themes,id??'')?themes[id]:Object.hasOwn(themes,profile??'')?themes[profile]:themes.generic,b=data(seed);
 let hue=preferredHue??theme.hues[b[0]%theme.hues.length];
 hue+=preferredHue==null?b[1]%19-9:b[1]%9-4;
 const mode=preferredMode??theme.modes[b[2]%theme.modes.length],isDark=mode==='dark';
 const sat=theme.sat[0]+b[3]%(theme.sat[1]-theme.sat[0]+1);
 // Neutral colors reflect the main hue without competing with content.
 const neutral=hue+(b[4]%13-6);
 const bg=hsl(neutral,isDark?15+b[5]%10:18+b[5]%16,isDark?5+b[6]%4:96+b[6]%3);
 const surface=hsl(neutral,isDark?16+b[7]%10:12+b[7]%16,isDark?10+b[8]%4:92+b[8]%4);
 const fg=hsl(neutral,20+b[9]%13,isDark?94+b[10]%5:10+b[10]%5);
 let level=isDark?76+b[11]%9:26+b[11]%9;
 for(let i=0;i<80;i++,level+=isDark?1:-1){
  const accent=hsl(hue,sat,level),candidate={bg,fg,accent,surface};
  if(compatible(candidate))return candidate;
 }
 const safe={bg,fg,accent:bestOn(bg),surface};return validColorTheme(safe)?safe:null;
}
export function resolveColorIntelligence(prompt,{positioning,profile,seed,explicitTheme=null}={}){
 if(typeof prompt!=='string'||typeof seed!=='string'||!seed)return {status:'retain',reason:'disabled'};
 const request=explicitTheme?{status:'exact',colors:explicitTheme}:analyze(prompt);
 if(request.status==='clarification_required'||request.status==='retain')return request;
 if(request.status==='automatic'){
  // Art-direction profiles do not currently cover every trade. A bounded
  // color-only service signal expands coverage without changing site roles.
  const scope=scopeOf(prompt);
  const repair=/\b(?:repair shop|repair service|repair atelier|atelier de reparation|service de reparation|servis riparim\w*|punishte riparim\w*|sherbim\w* riparim\w*)\b/u;
  if(!Object.hasOwn(themes,positioning??'')&&!Object.hasOwn(themes,profile??'')&&repair.test(scope)&&! /\b(?:not|no|without|mos|jo|pa|sans|pas de)\s+(?:\w+\s+){0,3}(?:repair|reparation|riparim\w*)\b/u.test(scope))profile='repair-service';
  if(!Object.hasOwn(themes,positioning??'')&&!Object.hasOwn(themes,profile??''))return {status:'retain',reason:'unclassified'};
  const palette=inferred(positioning,profile,seed,null,null);
  return palette?{status:'generated',mode:'sector-harmony',palette}:{status:'retain',reason:'no-compatible-palette'};
 }
 const chosen=request.colors??{};
 if(request.status==='exact'){
  const {bg,fg,accent}=chosen;
  if(![bg,fg,accent].every(c=>HEX.test(c)))return {status:'clarification_required',reason:'invalid'};
  let surface=mix(bg,fg,.055);let palette={bg,fg,accent,surface};if(!validColorTheme(palette))palette={bg,fg,accent,surface:bg};
  return validColorTheme(palette)?{status:'generated',mode:request.natural?'named-owner-color-harmony':'exact-owner-colors',palette}:{status:'clarification_required',reason:'contrast'};
 }
 let mode=request.mode;
 if(chosen.bg)mode=bestOn(chosen.bg)==='#FFFFFF'?'dark':'light';
 else if(chosen.accent&&!mode)mode=bestOn(chosen.accent)==='#000000'?'dark':'light';
 else if(chosen.fg&&!mode)mode=bestOn(chosen.fg)==='#000000'?'dark':'light';
 let palette=inferred(positioning,profile,seed,request.hue,mode);
 if(!palette)return {status:'clarification_required',reason:'contrast'};
 palette={...palette,...chosen};
 if(chosen.bg&&!chosen.fg)palette.fg=bestOn(palette.bg);
 if(chosen.bg&&!chosen.accent&&contrastRatio(palette.accent,palette.bg)<4.5)palette.accent=bestOn(palette.bg);
 if(!validColorTheme(palette)){palette.surface=palette.bg;}
 if(!validColorTheme(palette)&&!chosen.bg){
  palette.bg=mode==='dark'?'#050505':'#FFFFFF';palette.surface=palette.bg;
  if(!chosen.fg)palette.fg=bestOn(palette.bg);
 }
 if(!validColorTheme(palette)&&!chosen.accent)palette.accent=bestOn(palette.bg);
 return validColorTheme(palette)?{status:'generated',mode:chosen.accent||chosen.bg||chosen.fg?'owner-color-harmony':'named-color-harmony',palette}:{status:'clarification_required',reason:'contrast'};
}
