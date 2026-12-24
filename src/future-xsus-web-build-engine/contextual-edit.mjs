import {posix} from 'node:path';
import {createDesignSystem} from './design.mjs';
import {contrastRatio} from './brand.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {createSourceEditor} from './source-editor.mjs';
import {parseContextualFollowup,bindFollowup} from './edit-conversation-context.mjs';
import {parseAssistantEdit,resolveAssistantPage,resolveAssistantSectionPage,validateAssistantFocus,applyAssistantEdit} from './assistant-edits.mjs';

const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const unsupported=()=>{throw TypeError('Unsupported contextual edit')};
const targetError=()=>{throw TypeError('Invalid contextual target')};
const plain=(value,limit=200)=>{const s=value.trim().replace(/^(?:"([^"]+)"|“([^”]+)”)$/u,(_,a,b)=>a??b);if(!s||s.length>limit||/[\u0000-\u001f]/u.test(s))unsupported();return s};
const htmlPath='[a-zA-Z0-9_-]+(?:/[a-zA-Z0-9_-]+)*\\.html';
const titlePattern=/<title>[^<]*<\/title>/gi;
function replaceOne(source,pattern,fn){const matches=[...source.matchAll(pattern)];if(matches.length!==1)targetError();return source.replace(pattern,fn)}
export function isExplicitReplacement(prompt){
 return /^(?:new website|create (?:a )?new website|replace (?:the )?entire website|rebuild (?:the )?entire website|krijo (?:nje )?website te ri|rikrijo (?:te )?gjithe (?:website|web|faqen)|zevendeso (?:te )?gjithe (?:website|web|faqen)|nouveau site|creer un nouveau site|remplacer (?:tout le|l ensemble du) site)(?:$|[\s:,.])/u.test(fold(prompt.trim()));
}
function splitCommands(prompt){
 // A conjunction inside quoted user copy is not an edit separator.
 const parts=[];let start=0,quote=null;
 for(let i=0;i<prompt.length;i++){
  const c=prompt[i];if(quote){if(c===quote)quote=null;continue}if(c==='"'||c==='“'||c==='«'){quote=c==='"'?'"':c==='“'?'”':'»';continue}
  const join=/^(?:\s*;\s*|\n+|\s+(?:(?:and|dhe|et)\s+(?:(?:then|pastaj|puis)\s+)?|(?:then|pastaj|puis)\s+)(?=(?:add|shto|ajoute(?:r|z)?|change|ndrysho|modifie(?:r|z)?|edit|modifier|rename|riem[ëe]rto|renomme(?:r|z)?|aktivizo|çaktivizo|caktivizo|enable|disable|active(?:r|z)?|désactive(?:r|z)?|set|vendos|move|place|leviz|lëviz|zhvendos|déplace(?:r|z)?|deplace(?:r|z)?|zhvendose|levize|lëvize|riemertoje|riemërtoje|make|bëje|beje|rendez|mettez|mettez-la|hiq|turn off|delete|remove|fshi(?:j|ji)?|supprime(?:r|z)?)\b))/iu.exec(prompt.slice(i));
  if(join){parts.push(prompt.slice(start,i).trim());start=i+join[0].length;i=start-1}
 }
 if(quote)unsupported();parts.push(prompt.slice(start).trim());
 if(parts.some(p=>!p)||parts.length>8)unsupported();
 return parts;
}
const paletteNames=new Map([
 ['blue','ocean'],['blu','ocean'],['kalter','ocean'],['kaltër','ocean'],['bleu','ocean'],['ocean','ocean'],
 ['green','forest'],['gjelber','forest'],['vert','forest'],['forest','forest'],
 ['dark','studio'],['black','studio'],['erret','studio'],['zeze','studio'],['noir','studio'],['sombre','studio'],['studio','studio'],
 ['cream','sand'],['beige','sand'],['krem','sand'],['sable','sand'],['sand','sand'],
 ['terracotta','bistro'],['terrakote','bistro'],['bistro','bistro'],
 ['teal','coast'],['turquoise','coast'],['turkuaz','coast'],['coast','coast'],
 ['pink','rose'],['roze','rose'],['rose','rose'],
 ['purple','market'],['violet','market'],['vjollce','market'],['lejla','market'],['market','market']
]);
function targetPath(raw){return /^(?:home|homepage|home page|index|kryefaqja|kryefaqes|ballina|ballines|accueil|page d.accueil)$/u.test(fold(raw))?'index.html':raw}
function parse(command){
 command=command.replace(/^(?:then|now|pastaj|tani|puis|maintenant)\s*[:,]?\s+/iu,'');
 const advanced=parseContextualFollowup(command)??parseAssistantEdit(command);if(advanced)return advanced;
 const targeted=new RegExp('^(?:edit|modify|ndrysho|modifiko|modifier|modifie)\\s+('+htmlPath+')\\s*:\\s*(title|titulli|titre|heading|titulli kryesor|en-tête|texte|text|teksti)\\s*:\\s*(.+)$','isu').exec(command);
 if(targeted){const [,path,key,value]=targeted;const k=fold(key);return {kind:/^(title|titulli|titre)$/.test(k)?'legacy-title':/^(heading|titulli kryesor|en-tete)$/.test(k)?'headline':'text',path,value:plain(value,k==='text'||k==='teksti'||k==='texte'?2000:200)}}
 const colors=/^(?:change|set|ndrysho|vendos|modifie(?:r|z)?|changez)\s+(?:the\s+|les?\s+|la\s+)?(?:website\s+)?(?:colou?rs?|palette|theme|ngjyrat?|tem[ëa]|couleurs?|thème)\s+(?:to|n[ëe]|en|à)\s+(.+)$/iu.exec(command);
 if(colors){const palette=paletteNames.get(fold(colors[1].trim().replace(/[.!]$/u,'')));if(!palette)unsupported();return {kind:'palette',palette}}
 const accent=/^(?:change|set|ndrysho|vendos|modifie(?:r|z)?)\s+(?:the\s+|la\s+)?(?:accent colou?r|accent|ngjyr[ëa]n? e theksit|couleur d.accent)\s+(?:to|n[ëe]|en|à)\s+(#[0-9a-f]{6})$/iu.exec(command);
 if(accent)return {kind:'accent',color:accent[1].toLowerCase()};
 if(/^(?:add|shto|ajoute(?:r|z)?)\s+(?:a |an |nj[ëe] |une )?(?:(?:page|faqe|page de)\s+)?(?:gallery(?: page)?|galeri(?:e|n[ëe])?|galerie)(?:\s+page)?[.!]?$/iu.test(command))return {kind:'gallery'};
 const add=/^(?:add|shto|ajoute(?:r|z)?)\s+(?:a |nj[ëe] |une )?(?:page|faqen?|page)\s+["“]([^"”]+)["”]\s*:\s*(.+)$/isu.exec(command);
 if(add)return {kind:'add-page',title:plain(add[1],80),body:plain(add[2],2000)};
 const natural=new RegExp('^(?:change|set|ndrysho|vendos|modifie(?:r|z)?|changez)\\s+(?:the\\s+|le\\s+|la\\s+)?(title|heading|text|titullin(?: kryesor)?|tekstin|titre|texte)\\s+(?:(?:of|on|e|de)\\s+(?:(?:the page|faqes|la page)\\s+)?('+htmlPath+'|home(?:page| page)?|kryefaqes|kryefaqja|ballines|ballinës|accueil|page d.accueil)\\s+)?(?:to|n[ëe]|en|à)\\s+(.+)$','isu').exec(command);
 if(natural){const key=fold(natural[1]);return {kind:/text|tekst/.test(key)?'text':/heading|kryesor/.test(key)?'headline':'title',path:targetPath(natural[2]??'index.html'),value:plain(natural[3],/text|tekst/.test(key)?2000:200)}}
 unsupported();
}
const colorsFrom=css=>Object.fromEntries([...css.matchAll(/--(bg|fg|accent|surface):(#[0-9a-f]{6})/gi)].map(m=>[m[1],m[2].toLowerCase()]));
function paletteEdit(files,op){
 const path='design.css';if(!Object.hasOwn(files,path))targetError();
 let css=files[path];const original=colorsFrom(css);if(Object.keys(original).length!==4)targetError();
 const colors=op.kind==='palette'?colorsFrom(createDesignSystem({palette:op.palette}).css):{...original,accent:op.color};
 for(const bg of ['bg','surface'])for(const fg of ['fg','accent'])if(contrastRatio(colors[fg],colors[bg])<4.5)throw TypeError('Color contrast too low');
 for(const [key,value] of Object.entries(colors))css=replaceOne(css,new RegExp('--'+key+':#[0-9a-f]{6}','gi'),()=> '--'+key+':'+value);
 files[path]=css;
}
function textEdit(files,op){
 if(!Object.hasOwn(files,op.path))targetError();
 let html=files[op.path],v=escape(op.value);
 if(op.kind==='legacy-title'||op.kind==='title'){
  html=replaceOne(html,titlePattern,()=>'<title>'+v+'</title>');
  if(op.kind==='title')html=replaceOne(html,/<h1>[^<]*<\/h1>/gi,()=>'<h1>'+v+'</h1>');
 }else {
  // Edit only the first simple text node in the first generated main section.
  const main=/<main>[\s\S]*?<\/main>/i.exec(html);if(!main)targetError();
  const pattern=op.kind==='headline'?/<h2\b[^>]*>[^<]*<\/h2>/i:/<p>[^<]*<\/p>/i;
  if(!pattern.test(main[0]))targetError();
  const updated=main[0].replace(pattern,m=>m.replace(/>[^<]*<\/(h2|p)>$/i,(_,tag)=> '>'+v+'</'+tag+'>'));
  html=html.replace(main[0],()=>updated);
 }
 files[op.path]=html;
}
const galleryCopy={
 en:['Gallery','Photographs and descriptions will be added by the website owner. Only approved images will be published here.'],
 sq:['Galeria','Fotografitë dhe përshkrimet do të shtohen nga pronari. Këtu do të publikohen vetëm imazhe të miratuara.'],
 fr:['Galerie','Les photographies et leurs descriptions seront ajoutées par le propriétaire. Seules les images approuvées seront publiées ici.']
};
function addPage(files,op,language){
 const [title,body]=op.kind==='gallery'?galleryCopy[language]:[op.title,op.body];
 const slug=op.kind==='gallery'?'gallery':fold(title).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70);
 if(!slug||slug==='index')targetError();
 const path=slug+'.html';
 if(Object.keys(files).some(p=>p.toLowerCase()===path)||op.kind==='gallery'&&Object.keys(files).some(p=>/(?:^|\/)(?:gallery|galeria|galeri|galerie)\.html$/i.test(p)))throw TypeError('Page already exists');
 if(!Object.hasOwn(files,'design.css'))targetError();
 const pages=Object.keys(files).filter(p=>p.endsWith('.html'));if(pages.length>=100)unsupported();
 const originalHome=files['index.html'];let newHeader;
 for(const p of pages){
  const href=posix.relative(posix.dirname(p),path);
  files[p]=replaceOne(files[p],/<header\b[^>]*>[\s\S]*?<\/header>/gi,header=>{
   const changed=replaceOne(header,/<nav\b[^>]*>[\s\S]*?<\/nav>/gi,nav=>nav.replace(/<\/nav>$/i,()=>'<a href="'+href+'">'+escape(title)+'</a></nav>'));
   if(p==='index.html')newHeader=changed.replace(/\s+aria-current="page"/g,'').replace('<a href="'+path+'">','<a href="'+path+'" aria-current="page">');
   return changed;
  });
 }
 if(!newHeader)targetError();
 const footer=[...originalHome.matchAll(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi)];if(footer.length>1)targetError();
 // Reuse the reviewed site shell, without copying scripts, fake forms or images.
 files[path]='<!doctype html><html lang="'+language+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+escape(title)+'</title><link rel="stylesheet" href="design.css"></head><body>'+newHeader+'<main><h1>'+escape(title)+'</h1><section aria-labelledby="section-0" data-section-kind="hero"><h2 id="section-0">'+escape(title)+'</h2><p>'+escape(body)+'</p></section></main>'+(footer[0]?.[0]??'')+'</body></html>';
}
export function editWebsiteContextually(prompt,original,language,{focus:initialFocus}={}){
 if(!['en','sq','fr'].includes(language))throw TypeError('Invalid language');
 const commands=splitCommands(prompt).map(parse);
 const files=structuredClone(original);
 const siteLanguage=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(files['index.html'])?.[1]?.toLowerCase()??language;
 const legacy=commands.every(c=>c.kind==='legacy-title');
 if(!legacy&&!validateProject(original).valid)throw TypeError('Invalid source for contextual edit');
 let focus=initialFocus===undefined||initialFocus===null?null:validateAssistantFocus(files,initialFocus);
 const applied=[];
 for(let op of commands){
  if(op.requiresFocus)op=bindFollowup(op,focus);
  if(op.preferFocus)op=focus?{...op,kind:focus.kind==='card'?'card-style':'section-style',target:focus.path,section:focus.name}:{kind:'style',style:'composition-'+op.style};
  if(op.target){op.path=resolveAssistantPage(files,op.target)}
  else if(op.section){op.path=resolveAssistantSectionPage(files,op)}
  if(op.kind==='style')op.path='design.css';
  if(['card-text','card-title','card-style','add-card','section-text','section-style','add-section','rename-page','rename-section','move-section','section-layout','style'].includes(op.kind))applyAssistantEdit(files,op);
  else if(op.kind==='palette'||op.kind==='accent')paletteEdit(files,op);
  else if(op.kind==='gallery'||op.kind==='add-page')addPage(files,op,siteLanguage);
  else textEdit(files,op);
  applied.push(op);
  // Only an exact, uniquely resolved target becomes the next turn's context.
  // An unrelated global/page action clears it rather than guessing what "it" means.
  const next=op.kind==='add-card'?{kind:'card',path:op.path,name:op.title}
   :op.kind==='card-title'?{kind:'card',path:op.path,name:op.value}
   :['card-text','card-style'].includes(op.kind)?{kind:'card',path:op.path,name:op.section}
   :op.kind==='add-section'?{kind:'section',path:op.path,name:op.title}
   :op.kind==='rename-section'?{kind:'section',path:op.path,name:op.value}
   :['section-text','section-layout','move-section','section-style'].includes(op.kind)?{kind:'section',path:op.path,name:op.section}:null;
  focus=next?validateAssistantFocus(files,next):null;
 }
 const candidate=createSourceEditor(files).snapshot().files;
 if(!legacy&&!validateProject(candidate).valid)throw TypeError('Invalid contextual result');
 if(applied.some(c=>['move-section','rename-section','add-card','card-title','section-style','card-style'].includes(c.kind))&&!auditGeneratedWebsite(candidate).valid)throw TypeError('Invalid contextual result');
 if(Object.keys(candidate).every(p=>candidate[p]===original[p]))throw TypeError('No changes');
 return {files:candidate,operations:applied.map(({kind,path})=>({kind,...(path?{path}:{})})),...(focus?{focus}:{})};
}
