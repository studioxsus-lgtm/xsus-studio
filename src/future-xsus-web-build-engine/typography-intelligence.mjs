// V7 phase 5: real, licensed Latin font pairings and a bounded responsive
// type scale. Keep text, semantic headings, routes and business behavior intact.
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import {typefaceStylesheet,typefaceInfo} from './typeface-catalog.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const boundary=/^\s*(?:website structure|website sections|sections|pages|website pages|seksionet|struktura(?: e website-it)?|faqet(?: e website-it)?|structure du site|sections du site|pages du site|heading|headline|text|title|item|card|button|titulli|teksti|artikull|karte|buton|titre|texte|element|carte|bouton)\s*:/im;
const scopeOf=p=>fold(p).split(boundary)[0].slice(0,1800).replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,' ').replace(/^\s*(?:project name|emri i projektit|nom du projet)\s*:.*$/gmu,' ');
const heads={
 serif:['editorial-400','display-400','editorial-700','display-700'],
 sans:['interface-700','grotesk-700','humanist-700'],
 round:['rounded-700','rounded-400'],
 mono:['mono-400']
};
const bodyFaces={
 serif:['editorial-400','display-400'],
 sans:['interface-400','humanist-400','grotesk-400'],
 round:['rounded-400','humanist-400'],
 mono:['mono-400']
};
const profiles={
 'fine-dining':['serif','editorial'],'family-dining':['round','warm'],'quick-service':['sans','bold'],'neighborhood-bistro':['serif','editorial'],'restaurant-general':['round','warm'],
 'bakery-cafe':['serif','warm'],'fashion-editorial':['serif','editorial'],'technology-retail':['sans','bold'],'technology-product':['sans','technical'],'architecture-craft':['serif','editorial'],construction:['sans','technical'],wellness:['serif','reading'],fitness:['sans','bold'],'community-culture':['serif','editorial'],'child-learning':['round','reading'],'legal-advisory':['serif','reading'],'health-practice':['round','reading'],'coastal-stay':['serif','editorial'],'business-stay':['sans','balanced'],'cycle-workshop':['sans','technical'],'automotive-workshop':['mono','technical'],'floral-studio':['serif','editorial'],'cleaning-service':['round','balanced'],'photo-portfolio':['serif','editorial'],museum:['serif','reading'],restaurant:['round','warm'],retail:['sans','bold'],portfolio:['serif','editorial'],professional:['sans','reading'],education:['round','reading'],hospitality:['serif','warm'],appointments:['round','reading']
};
export const typographyProfiles=Object.freeze(Object.keys(profiles));
const scales={
 editorial:{hero:[2.3,5.1],h2:[1.65,2.7],body:[16,18],measure:68,leading:1.72,tracking:'-.035em'},
 warm:{hero:[2.15,4.2],h2:[1.5,2.4],body:[16,18],measure:64,leading:1.65,tracking:'-.02em'},
 bold:{hero:[2.3,4.8],h2:[1.55,2.45],body:[16,17],measure:66,leading:1.6,tracking:'-.032em'},
 technical:{hero:[2,4.1],h2:[1.5,2.3],body:[16,17],measure:72,leading:1.6,tracking:'-.025em'},
 reading:{hero:[2,4],h2:[1.5,2.25],body:[17,18],measure:66,leading:1.75,tracking:'-.018em'},
 balanced:{hero:[2,4.3],h2:[1.5,2.4],body:[16,18],measure:68,leading:1.65,tracking:'-.025em'}
};
const roleFields={
 heading:/^\s*(?:heading font|title font|font for headings|fonti i titujve|tipografia e titujve|police des titres|police de titre)\s*:\s*([^\n]+)$/imu,
 body:/^\s*(?:body font|paragraph font|text font|fonti i tekstit|tipografia e tekstit|police du texte|police du corps)\s*:\s*([^\n]+)$/imu,
 generic:/^\s*(?:typography|font|font family|tipografia|fonti|police|typographie)\s*:\s*([^\n]+)$/imu
};
const fontNames={
 lora:'editorial', 'xsus editorial':'editorial','playfair display':'display','xsus display':'display',inter:'interface','xsus interface':'interface',nunito:'rounded','xsus rounded':'rounded','space grotesk':'grotesk','xsus grotesk':'grotesk','dm sans':'humanist','xsus humanist':'humanist','dm mono':'mono','xsus mono':'mono'
};
const local={
 georgia:{family:'Georgia,"Times New Roman",serif',weight:400,type:'serif'},
 'times new roman':{family:'"Times New Roman",Times,serif',weight:400,type:'serif'},
 arial:{family:'Arial,Helvetica,sans-serif',weight:700,type:'sans'},
 helvetica:{family:'Helvetica,Arial,sans-serif',weight:700,type:'sans'},
 'system-ui':{family:'system-ui,sans-serif',weight:700,type:'sans'},
 'system font':{family:'system-ui,sans-serif',weight:700,type:'sans'},
 verdana:{family:'Verdana,Geneva,sans-serif',weight:700,type:'sans'},
 'courier new':{family:'"Courier New",monospace',weight:400,type:'mono'}
};
const requests={serif:'serif','serif headings':'serif','avec empattements':'serif','me serife':'serif','sans-serif':'sans','sans serif':'sans','sans empattements':'sans','pa serife':'sans',sans:'sans',rounded:'round',round:'round','i rrumbullakosur':'round','arrondi':'round',monospace:'mono',monoespace:'mono',mono:'mono'};
const bundledFallback={editorial:'Georgia,serif',display:'Georgia,serif',interface:'system-ui,sans-serif',rounded:'ui-rounded,system-ui,sans-serif',grotesk:'system-ui,sans-serif',humanist:'system-ui,sans-serif',mono:'ui-monospace,monospace'};
const typeOf=id=>['editorial','display'].includes(id)?'serif':id==='rounded'?'round':id==='mono'?'mono':'sans';
function requestFont(raw){
 if(!raw)return null;const normalized=raw.trim().replace(/[.!]$/u,'');
 if(Object.hasOwn(requests,normalized))return {type:requests[normalized]};
 if(Object.hasOwn(fontNames,normalized))return {face:fontNames[normalized],type:typeOf(fontNames[normalized])};
 if(Object.hasOwn(local,normalized))return {local:normalized,type:local[normalized].type};
 return {unsupported:true};
}
function requestedFonts(prompt){
 const scope=scopeOf(prompt),declarationScope=fold(prompt).split(boundary)[0].slice(0,1800),fields={};for(const [k,re] of Object.entries(roleFields)){const m=re.exec(declarationScope);if(m)fields[k]=requestFont(m[1].trim().replace(/^["“«]([^"”»]+)["”»]$/u,'$1'))}
 // Explicit natural font preferences. Do not select from a brand name or quoted copy.
 if(!fields.heading&&!fields.generic){
  const m=/\b(?:use|prefer|want|perdor\w*|dua|utilisez|je veux)\s+(?:the\s+|font\s+|fontin\s+|la police\s+)?(georgia|arial|times new roman|lora|playfair display|nunito|inter|dm sans|space grotesk|dm mono|serif|sans[- ]serif|monospace)\b/u.exec(scope);
  if(m)fields.generic=requestFont(m[1])
 }
 const contradiction=fields.heading&&fields.generic&&(fields.heading.type!==fields.generic.type||fields.generic.face&&fields.heading.face!==fields.generic.face||fields.generic.local&&fields.heading.local!==fields.generic.local);
 const negative=/\b(?:not|no|without|avoid|mos|jo|pa|sans|pas de|eviter)\s+(?:\w+\s+){0,3}(?:serif|monospace|mono|georgia|arial|lora|playfair|nunito|inter)\b/u.test(scope.replace(/\bsans[- ]serif\b/gu,'sansserif'));
 return {heading:fields.heading??fields.generic??null,body:fields.body??null,invalid:contradiction||negative||Object.values(fields).some(x=>x?.unsupported)};
}
function faceChoice(id){const f=typefaceInfo(id);if(!f)throw Error('Unlisted font');const family=id.replace(/-\d+$/,'');return {id,family:'"'+f.family+'",'+bundledFallback[family],weight:f.weight,type:typeOf(family)}}
function selected(request,role,type,pick){
 if(request?.local){const f=local[request.local];return {...f,weight:role==='body'?400:f.weight,id:null}}
 if(request?.face){const id=request.face+'-'+(role==='body'||request.face==='mono'?400:700);return faceChoice(id)}
 const choices=(role==='heading'?heads:bodyFaces)[request?.type??type];return faceChoice(choices[pick%choices.length]);
}
export function resolveTypographyIntelligence(prompt,{positioning,profile,creativeType,seed}={}){
 if(typeof seed!=='string'||!seed)return {status:'retain',reason:'disabled'};
 const req=requestedFonts(prompt);if(req.invalid)return {status:'clarification_required',reason:'unsupported-or-conflicting-font'};
 const rule=Object.hasOwn(profiles,positioning??'')?profiles[positioning]:Object.hasOwn(profiles,profile??'')?profiles[profile]:['sans','balanced'];
 const axis=Object.hasOwn(heads,creativeType)?creativeType:rule[0];
 const bytes=createHash('sha256').update('type-v1:'+seed).digest();
 // Retain V7.2's structural type axis, then select a real compatible font.
 const heading=selected(req.heading,'heading',axis,bytes[0]);
 const bodyType=req.body?.type??(rule[1]==='warm'?'round':'sans');
 let body=selected(req.body,'body',bodyType,bytes[1]);
 if(!req.body&&heading.id&&body.id&&heading.id.replace(/-\d+$/,'')===body.id.replace(/-\d+$/,'')){const alternatives=bodyFaces.sans.filter(id=>id.replace(/-\d+$/,'')!==heading.id.replace(/-\d+$/,''));body=faceChoice(alternatives[bytes[2]%alternatives.length])}
 const scale=rule[1],ids=[...new Set([heading.id,body.id].filter(Boolean))].sort();
 return {status:'generated',mode:req.heading||req.body?'owner-font-choice':'sector-pairing',profile:scale,heading,body,ids};
}
const marker='/* XSUS V7 typography intelligence */';
const headTargets=':is(main h1,main h2,main h3,main h4,header>strong):not([class*="xs-ve-"]):not(.xs-assistant-scoped,.xs-assistant-scoped *)';
const root='body.xs-typography-intelligent:not([class*="xs-redesign-type-"],[class*="xs-assistant-page-"])';
const protectedText=':not([class*="xs-ve-"]):not(.xs-assistant-scoped,.xs-assistant-scoped *)';
const h2=root+' main h2'+protectedText,h3=root+' main :is(h3,h4)'+protectedText;
const hero=root+':not([class*="xs-redesign-layout-"]) main :is(.xs-hero-copy,.xs-flex-hero-copy,.xs-brief-hero) h2'+protectedText;
function style(p){
 const s=scales[p.profile];if(!s||!p.heading?.family||!p.body?.family)throw TypeError('Invalid typography plan');
 return '\n'+marker+'\n'+root+'{--xs-reading-font:'+p.body.family+';--xs-display-font:'+p.heading.family+';--xs-display-weight:'+p.heading.weight+';--xs-readable-leading:'+s.leading+';font-family:var(--xs-reading-font);font-size:clamp('+s.body[0]+'px,calc(.94rem + .35vw),'+s.body[1]+'px);line-height:var(--xs-readable-leading)}\n'+
 root+' '+headTargets+'{font-family:var(--xs-display-font)!important;font-weight:var(--xs-display-weight)!important;letter-spacing:'+s.tracking+';overflow-wrap:anywhere;line-height:1.12}\n'+
 h2+'{font-size:clamp('+s.h2[0]+'rem,3.8vw,'+s.h2[1]+'rem)!important;line-height:1.18}\n'+
 h3+'{font-size:clamp(1.12rem,2vw,1.48rem)!important;line-height:1.28}\n'+
 hero+'{font-size:clamp('+s.hero[0]+'rem,5.8vw,'+s.hero[1]+'rem)!important;line-height:1.08;overflow-wrap:anywhere;text-wrap:balance}\n'+
 root+' main p'+protectedText+'{font-family:var(--xs-reading-font);font-size:clamp('+s.body[0]+'px,calc(.94rem + .35vw),'+s.body[1]+'px);line-height:var(--xs-readable-leading);max-width:'+s.measure+'ch;overflow-wrap:anywhere}\n'+
 root+' :is(input,textarea,select,button,a.xs-hero-link,a.xs-brief-button,nav a,label)'+protectedText+'{font-family:var(--xs-reading-font);line-height:1.4}\n'+
 '@media(max-width:640px){'+hero+'{font-size:clamp(2rem,8vw,2.6rem)!important;line-height:1.12}'+h2+'{font-size:clamp(1.45rem,6vw,1.9rem)!important}'+root+' :is(input,textarea,select)'+protectedText+'{font-size:16px}}\n';
}
export function clearTypographyPresentation(html){
 return html.replace(/<body\b[^>]*>/i,tag=>tag.replace(/\s+class="([^"]*)"/i,(_,v)=>{const rest=v.split(/\s+/).filter(c=>c!=='xs-typography-intelligent');return rest.length?' class="'+rest.join(' ')+'"':''}));
}
export function applyTypographyIntelligence(project,plan){
 if(project?.status!=='draft'||plan?.status!=='generated'||!project.files?.['design.css'])return project;
 const files={...project.files};
 if(files['xsus-typefaces.css']||files['design.css'].includes(marker))return project;
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
  const href=posix.relative(posix.dirname(path),'xsus-typefaces.css');
  files[path]=files[path].replace(/<body(?: class="([^"]*)")?([^>]*)>/i,(_,old,rest)=>'<body class="'+[old,'xs-typography-intelligent'].filter(Boolean).join(' ')+'"'+rest+'>');
  if(plan.ids.length)files[path]=files[path].replace('</head>',()=>'<link rel="stylesheet" href="'+href+'"></head>');
 }
 if(plan.ids.length)files['xsus-typefaces.css']=typefaceStylesheet(plan.ids);
 files['design.css']+=style(plan);
 if(files['design.css'].length>250000||files['xsus-typefaces.css']?.length>180000)return project;
 const base=validateProject(files),audit=auditGeneratedWebsite(files);if(!base.valid||!audit.valid)return project;
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {...project,files,manifest,validation:{valid:true,errors:[],technical:audit}};
}
