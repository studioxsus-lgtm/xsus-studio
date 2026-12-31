import {posix} from 'node:path';
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite,balancedCss} from './quality-audit.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const text=(s,n)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=n&&!/[<>\u0000-\u001f]/u.test(s);
const validPath=s=>/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(s);
const head=/^\s*(?:Filter list|Lista me filtra|Liste filtrable)\s*:\s*(.*?)\s*$/iu;
const entry=/^\s*(?:Entry|Artikull|Entrée|Entree)\s*:\s*(.*?)\s*$/iu;
const pageSize=/^\s*(?:Page size|Artikuj p[eë]r faqe|Articles par page)\s*:\s*(.*?)\s*$/iu;
const page=/^\s*(?:Filter list page|Faqja e list[eë]s|Page de la liste)\s*:\s*(.*?)\s*$/iu;
const words={
 en:{question:'Specify Filter list: name, at least two Entry: title | category | description lines in at least two categories, optionally Page size: 2 and Filter list page: index.html.',invalidPage:'Choose an existing HTML page for the filter list and a unique title.',query:'Search entries',category:'Category',all:'All categories',note:'Filters only the listed information on this device. No data is sent.'},
 sq:{question:'Përcakto Lista me filtra: emri, të paktën dy rreshta Artikull: titulli | kategoria | përshkrimi, në dy kategori. Opsionale: Artikuj për faqe: 2 dhe Faqja e listës: index.html.',invalidPage:'Zgjidh një faqe HTML ekzistuese dhe një titull unik për listën me filtra.',query:'Kërko artikuj',category:'Kategoria',all:'Të gjitha kategoritë',note:'Filtron vetëm informacionin e listuar në këtë pajisje. Nuk dërgohen të dhëna.'},
 fr:{question:'Indiquez Liste filtrable : nom, au moins deux lignes Entrée : titre | catégorie | description dans deux catégories. Facultatif : Articles par page : 2 et Page de la liste : index.html.',invalidPage:'Choisissez une page HTML existante et un titre unique pour la liste filtrable.',query:'Rechercher des entrées',category:'Catégorie',all:'Toutes les catégories',note:'Filtre uniquement les informations affichées sur cet appareil. Aucune donnée envoyée.'}
};
const clarify=(language,key='question')=>({status:'clarification_required',questions:[words[language][key]]});
const navWords={en:{prev:'Previous page',next:'Next page',reset:'Reset filters',label:'Result pages'},sq:{prev:'Faqja e mëparshme',next:'Faqja tjetër',reset:'Pastro filtrat',label:'Faqet e rezultateve'},fr:{prev:'Page précédente',next:'Page suivante',reset:'Réinitialiser les filtres',label:'Pages de résultats'}};
const categories=rows=>[...new Set(rows.map(r=>r.category))];
function validPlan(p,{namedPage=false}={}){
 if(!p||!text(p.title,100)||!(namedPage?text(p.path,200):validPath(p.path))||!Array.isArray(p.rows)||p.rows.length<2||p.rows.length>40||p.rows.some(r=>!text(r.title,120)||!text(r.category,80)||!text(r.body,500)))return false;
 if(p.pageSize!==undefined&&(!Number.isInteger(p.pageSize)||p.pageSize<1||p.pageSize>12))return false;
 const cats=categories(p.rows);return cats.length>=2&&cats.length<=12&&new Set(cats.map(fold)).size===cats.length&&new Set(p.rows.map(r=>fold(r.title))).size===p.rows.length;
}
export function parseFilterLists(prompt,language='en'){
 if(typeof prompt!=='string'||prompt.length>12000||!Object.hasOwn(words,language))throw TypeError('Invalid filter request');
 const lines=prompt.split(/\r?\n/),plans=[],remaining=[];
 for(let i=0;i<lines.length;i++){
  const m=head.exec(lines[i]);if(!m){remaining.push(lines[i]);continue}
  const p={title:m[1],path:'index.html',rows:[]};let next=i+1;
  for(;next<lines.length;next++){
   const r=entry.exec(lines[next]);if(!r)break;
   const cols=r[1].split('|').map(v=>v.trim());if(cols.length!==3)return clarify(language);
   p.rows.push({title:cols[0],category:cols[1],body:cols[2]});
  }
  const size=pageSize.exec(lines[next]??'');if(size){if(!/^(?:[1-9]|1[0-2])$/.test(size[1]))return clarify(language);p.pageSize=Number(size[1]);next++}
  const route=page.exec(lines[next]??'');if(route){p.path=route[1].trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c);next++}
  if(!validPlan(p,{namedPage:true})||plans.length>=4)return clarify(language);
  // No silently discarded malformed rows or unsupported specifications.
  if(next<lines.length&&lines[next].trim()&&!head.test(lines[next])&&!/^(?:Calculator|Kalkulatori?|Calculateur)\s*:/iu.test(lines[next]))return clarify(language);
  plans.push(p);i=next-1;
 }
 if(plans.length&&remaining.some(line=>entry.test(line)||page.test(line)||pageSize.test(line)))return clarify(language);
 const basePrompt=remaining.join('\n').trim();
 const request=/\b(?:add|create|include|shto|krijo|përfshi|ajoutez|créez|incluez)\s+(?:(?:a|an|nj[eë]|une|un)\s+)?(?:filter(?:able)? list|list[eë]n? me filtra|liste filtrable)\b/iu;
 const excluded=/\b(?:no|without|do not add|mos shto|pa|sans|pas de)\s+(?:(?:a|nj[eë]|une)\s+)?(?:filter(?:able)? list|list[eë]n? me filtra|liste filtrable)\b/iu;
 if(plans.length&&excluded.test(basePrompt)||!plans.length&&request.test(basePrompt)&&!excluded.test(basePrompt))return clarify(language);
 return {status:'ready',plans,basePrompt};
}
// The compiler emits a fixed DOM-only function. No dynamic JS, HTML injection,
// requests, storage, hidden data, live inventory or payment handling.
export const filterScript=`(()=>{const norm=s=>String(s).normalize('NFD').replace(/\\p{M}/gu,'').toLowerCase().trim();for(const box of document.querySelectorAll('[data-xs-filter="1"]')){const q=box.querySelector('[data-xs-filter-query]'),category=box.querySelector('[data-xs-filter-category]'),out=box.querySelector('[data-xs-filter-count]'),rows=[...box.querySelectorAll('[data-xs-filter-key]')];if(!q||!category||!out)continue;function update(){const term=norm(q.value),key=category.value;let count=0;for(const row of rows){const visible=(key==='all'||row.getAttribute('data-xs-filter-key')===key)&&norm(row.textContent).includes(term);row.hidden=!visible;if(visible)count++}out.textContent=count+' / '+rows.length}q.addEventListener('input',update);category.addEventListener('change',update);update()}})();`;
// V16.6 appends only a fixed, bounded DOM controller. Legacy source bytes remain unchanged.
const paginationRuntime=`(()=>{const norm=s=>String(s).normalize('NFD').replace(/\\p{M}/gu,'').toLowerCase().trim();for(const box of document.querySelectorAll('[data-xs-filter="1"]')){const nav=box.querySelector('[data-xs-filter-page-size]');if(!nav)continue;const size=Number(nav.getAttribute('data-xs-filter-page-size')),q=box.querySelector('[data-xs-filter-query]'),category=box.querySelector('[data-xs-filter-category]'),out=box.querySelector('[data-xs-filter-count]'),status=nav.querySelector('[data-xs-filter-page-status]'),prev=nav.querySelector('[data-xs-filter-page-action="previous"]'),next=nav.querySelector('[data-xs-filter-page-action="next"]'),reset=nav.querySelector('[data-xs-filter-page-action="reset"]'),rows=[...box.querySelectorAll('[data-xs-filter-key]')];if(!Number.isInteger(size)||size<1||size>12||!q||!category||!out||!status||!prev||!next||!reset)continue;let page=0;function update(){const term=norm(q.value),key=category.value,matched=rows.filter(row=>(key==='all'||row.getAttribute('data-xs-filter-key')===key)&&norm(row.textContent).includes(term)),pages=Math.ceil(matched.length/size);page=Math.max(0,Math.min(page,pages-1));const visible=new Set(matched.slice(page*size,(page+1)*size));for(const row of rows)row.hidden=!visible.has(row);out.textContent=matched.length+' / '+rows.length;status.textContent=(pages?page+1:0)+' / '+pages;prev.disabled=page===0;next.disabled=page+1>=pages}function restart(){page=0;update()}q.addEventListener('input',restart);category.addEventListener('change',restart);prev.addEventListener('click',()=>{page--;update()});next.addEventListener('click',()=>{page++;update()});reset.addEventListener('click',()=>{q.value='';category.value='all';restart();q.focus()});update()}})();`;
export const filterScriptV2=filterScript+paginationRuntime;
export const expectedFilterScript=files=>Object.entries(files).some(([path,html])=>path.endsWith('.html')&&typeof html==='string'&&html.includes('<div class="xs-filter-pagination" data-xs-filter-page-size="'))?filterScriptV2:filterScript;
export const filterPaginationCss='\n/* XSUS paginated list */ .xs-filter-pagination{display:flex;flex-wrap:wrap;align-items:center;gap:.65rem;margin-block:1rem}.xs-filter-pagination button{min-height:44px;max-width:100%;padding:.55rem .85rem;font:inherit;color:var(--fg);background:var(--surface);border:1px solid var(--accent);border-radius:.5rem;cursor:pointer;overflow-wrap:anywhere}.xs-filter-pagination button:disabled{opacity:.55;cursor:default}.xs-filter-pagination output{font-weight:bold;min-width:3rem;text-align:center}';
// Exact reserved transition only. A changed custom script or arbitrary CSS append is never an authorized pagination edit.
export function filterPaginationSharedChange(before,after,path){
 if(path==='xs-filter.js')return typeof before[path]==='string'&&before[path]===expectedFilterScript(before)&&after[path]===expectedFilterScript(after)&&before[path]!==after[path]&&[filterScript,filterScriptV2].includes(before[path])&&[filterScript,filterScriptV2].includes(after[path]);
 return path==='design.css'&&typeof before[path]==='string'&&!before[path].includes(filterPaginationCss)&&after[path]===before[path]+filterPaginationCss&&expectedFilterScript(after)===filterScriptV2;
}
// Audit the reserved stylesheet independently of the executable. A complete
// absent block is recoverable; partial or conflicting rules are not.
export function filterPaginationStyleState(files){
 const required=expectedFilterScript(files)===filterScriptV2;
 if(!required)return {required:false,ok:true,missing:false};
 const css=files['design.css'];
 if(typeof css!=='string'||!balancedCss(css))return {required:true,ok:false,missing:false};
 const parts=css.split(filterPaginationCss);
 const reserved=/xs-filter-pagination|XSUS paginated list/i;
 const ok=parts.length===2;
 const missing=parts.length===1&&!reserved.test(css);
 return {required,ok,missing};
}
function pagination(p,language){if(p.pageSize===undefined)return '';const w=navWords[language];return '<div class="xs-filter-pagination" data-xs-filter-page-size="'+p.pageSize+'" aria-label="'+esc(w.label)+'"><button type="button" data-xs-filter-page-action="previous" disabled>'+esc(w.prev)+'</button><output data-xs-filter-page-status="1" aria-live="polite">1 / '+Math.ceil(p.rows.length/p.pageSize)+'</output><button type="button" data-xs-filter-page-action="next"'+(p.rows.length<=p.pageSize?' disabled':'')+'>'+esc(w.next)+'</button><button type="button" data-xs-filter-page-action="reset">'+esc(w.reset)+'</button></div>'}
export const filterCss='\n/* XSUS filter list */ .xs-synth-filter{min-width:0;max-width:100%;overflow-wrap:anywhere}.xs-filter-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem;margin-block:1rem}.xs-filter-controls label{display:grid;gap:.45rem;min-width:0}.xs-filter-controls :is(input,select){width:100%;max-width:100%;min-height:44px;padding:.7rem;font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--accent);border-radius:.5rem}.xs-filter-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:1rem;margin-block:1rem}.xs-filter-card{border:1px solid var(--accent);border-radius:.5rem;padding:1rem;min-width:0}.xs-filter-card[hidden]{display:none!important}.xs-filter-tag{color:var(--accent);font-weight:bold}.xs-filter-count{font-weight:bold}@media(max-width:640px){.xs-filter-controls,.xs-filter-grid{grid-template-columns:1fr}}';
function render(p,language,id){
 const w=words[language],cats=categories(p.rows);
 const options='<option value="all">'+esc(w.all)+'</option>'+cats.map((c,i)=>'<option value="c'+(i+1)+'">'+esc(c)+'</option>').join('');
 const rows=p.rows.map(r=>'<article class="xs-filter-card" data-xs-filter-key="c'+(cats.indexOf(r.category)+1)+'"><h3>'+esc(r.title)+'</h3><span class="xs-filter-tag">'+esc(r.category)+'</span><p>'+esc(r.body)+'</p></article>').join('');
 return '<section class="xs-synth-filter" data-xs-filter="1" aria-labelledby="'+id+'"><h2 id="'+id+'">'+esc(p.title)+'</h2><div class="xs-filter-controls"><label>'+esc(w.query)+'<input type="search" data-xs-filter-query="1" maxlength="160"></label><label>'+esc(w.category)+'<select data-xs-filter-category="1">'+options+'</select></label></div><output class="xs-filter-count" data-xs-filter-count="1" aria-live="polite">'+p.rows.length+' / '+p.rows.length+'</output><div class="xs-filter-grid">'+rows+'</div>'+pagination(p,language)+'<p>'+esc(w.note)+'</p></section>';
}
const blockRE=/<section class="xs-synth-filter" data-xs-filter="1" aria-labelledby="(xs-filter-[1-9][0-9]?)"><h2 id="\1">([^<>]+)<\/h2>[\s\S]*?<\/section>/g;
const reserved=/\bdata-xs-filter(?:-query|-category|-count|-key|-page-size|-page-action|-page-status)?=/g;
export function filterSourceState(files,path,{definitionOnly=false}={}){
 const html=files[path];if(typeof html!=='string')return {ok:false,blocks:[],present:false};
 const markerCount=[...html.matchAll(reserved)].length,blocks=[...html.matchAll(blockRE)];
 const src=posix.relative(posix.dirname(path),'xs-filter.js'),script='<script src="'+src+'" defer></script>';
 const present=markerCount>0||html.includes('xs-filter.js');
 if(!present)return {ok:true,blocks:[],present:false};
 const runtimeLinked=files['xs-filter.js']===expectedFilterScript(files)&&html.split(script).length===2&&html.split('xs-filter.js').length===2&&(!html.includes('<div class="xs-filter-pagination" data-xs-filter-page-size="')||filterPaginationStyleState(files).ok);
 if(html.split('xs-filter.js').length!==html.split(script).length||html.split(script).length>2||!blocks.length||blocks.length>4||!definitionOnly&&!runtimeLinked||[...blocks.map(b=>b[0]).join('').matchAll(reserved)].length!==markerCount)return {ok:false,blocks:[],present:true};
 const lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1];if(!lang)return {ok:false,blocks:[],present:true};
 const result=[],ids=new Set(),titles=new Set();
 for(const b of blocks){
  const [whole,id,title]=b,rows=[...whole.matchAll(/<article class="xs-filter-card" data-xs-filter-key="c[1-9][0-9]?"><h3>([^<>]+)<\/h3><span class="xs-filter-tag">([^<>]+)<\/span><p>([^<>]+)<\/p><\/article>/g)].map(m=>({title:decode(m[1]),category:decode(m[2]),body:decode(m[3])}));
  const size=/data-xs-filter-page-size="([0-9]+)"/.exec(whole);const p={title:decode(title),path,rows,...(size?{pageSize:Number(size[1])}:{})};if(p.pageSize!==undefined&&!definitionOnly&&!filterPaginationStyleState(files).ok)return {ok:false,blocks:[],present:true};
  if(ids.has(id)||titles.has(fold(p.title))||!validPlan(p)||render(p,lang,id)!==whole)return {ok:false,blocks:[],present:true};
  if((html.match(new RegExp('\\bid="'+id+'"','g'))??[]).length!==1)return {ok:false,blocks:[],present:true};
  ids.add(id);titles.add(fold(p.title));result.push({id,title:p.title,html:whole,rows:p.rows.length,...(p.pageSize!==undefined?{pageSize:p.pageSize}:{}),entries:p.rows.map(r=>({...r,key:'c'+(categories(p.rows).indexOf(r.category)+1)}))});
 }
 return {ok:true,blocks:result,present:true,runtimeLinked};
}
// Replace the exact canonical definition only, keeping the ID and all
// other bytes (including scripts, CSS and other lists) unchanged.
export function replaceFilterEntries(files,path,id,rows){
 const state=filterSourceState(files,path),block=state.blocks.find(b=>b.id===id);
 const html=files[path],lang=typeof html==='string'?/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1]:null;
 if(!state.ok||!block||!lang||!validPlan({title:block.title,path,rows,pageSize:block.pageSize}))return null;
 const replacement=render({title:block.title,path,rows,pageSize:block.pageSize},lang,id);
 if(replacement===block.html||html.split(block.html).length!==2)return null;
 const revised=html.replace(block.html,()=>replacement);
 return filterSourceState({...files,[path]:revised},path).ok?revised:null;
}
// Set or remove pagination for one exact canonical list. Keep all entries,
 // IDs, paths and other source bytes intact. Shared runtime may only transition
 // between reviewed V1/V2; old lists continue to work under the V2 superset.
export function setFilterPageSize(files,path,id,size){
 const before=filterSourceState(files,path),block=before.blocks.find(b=>b.id===id);
 const lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(files[path])?.[1];
 if(!before.ok||!block||!lang||size!==null&&(!Number.isInteger(size)||size<1||size>12)||size===null&&block.pageSize===undefined||size===block.pageSize)return null;
 const rows=block.entries.map(({title,category,body})=>({title,category,body}));
 const replacement=render({title:block.title,path,rows,...(size===null?{}:{pageSize:size})},lang,id);
 if(files[path].split(block.html).length!==2||replacement===block.html)return null;
 const next={...files,[path]:files[path].replace(block.html,()=>replacement)};
 next['xs-filter.js']=expectedFilterScript(next);
 if(size!==null&&!next['design.css']?.includes(filterPaginationCss)){if(typeof next['design.css']!=='string')return null;next['design.css']+=filterPaginationCss}
 for(const p of Object.keys(next).filter(p=>p.endsWith('.html'))){
  const old=filterSourceState(files,p),state=filterSourceState(next,p);if(!old.ok||!state.ok||old.blocks.length!==state.blocks.length||old.blocks.some(b=>!(p===path&&b.id===id)&&!state.blocks.some(x=>x.html===b.html)))return null;
 }
 if(Object.keys(next).some(p=>p!==path&&files[p]!==next[p]&&!filterPaginationSharedChange(files,next,p)))return null;
 if(Object.values(next).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files:next,expectedRevision:0}))>248000)return null;
 return next;
}
export function filterAnalysis(files){return Object.keys(files).filter(p=>p.endsWith('.html')).flatMap(path=>{const state=filterSourceState(files,path);return state.ok?state.blocks.map(({id,title,rows,pageSize})=>({path,id,title,rows,...(pageSize!==undefined?{pageSize}:{}),connected:true})):state.present?[{path,connected:false}]:[]})}
export function assertFiltersPreserved(before,after,language,{allowAdd=false,repairRuntime=false}={}){
 const previous=Object.keys(before).filter(p=>p.endsWith('.html')).map(path=>({path,...filterSourceState(before,path,{definitionOnly:repairRuntime})})).filter(s=>s.present);
 for(const old of previous){const next=filterSourceState(after,old.path);if(!old.ok||!next.ok||old.blocks.some(b=>!next.blocks.some(n=>n.html===b.html))||!allowAdd&&next.blocks.length!==old.blocks.length)throw clarificationError([words[language].invalidPage])}
 for(const path of Object.keys(after).filter(p=>p.endsWith('.html'))){const next=filterSourceState(after,path);if(!next.ok||!allowAdd&&next.present&&!previous.some(p=>p.path===path))throw clarificationError([words[language].invalidPage])}
}
export function synthesizeFilterSource(project,plans,language='en'){
 if(!plans.length||project.status!=='draft')return project;
 const files={...project.files};
 let resolved;try{resolved=plans.map(p=>({...p,path:resolveAssistantPage(files,p.path)}))}catch{return clarify(language,'invalidPage')}
 if(resolved.some(p=>!validPlan(p)||!Object.hasOwn(files,p.path)))return clarify(language,'invalidPage');
 for(const p of resolved){
  const before=filterSourceState(files,p.path);if(!before.ok||before.blocks.length>=4||before.blocks.some(b=>fold(b.title)===fold(p.title))||typeof files['design.css']!=='string')return clarify(language,'invalidPage');
  const html=files[p.path];let n=1;while(html.includes('id="xs-filter-'+n+'"')&&n<100)n++;
  if(n>=100||!html.includes('</main>')||!html.includes('</body>'))return clarify(language,'invalidPage');
  const snippet=render(p,language,'xs-filter-'+n),src=posix.relative(posix.dirname(p.path),'xs-filter.js');
  files[p.path]=html.replace('</main>',()=>snippet+'</main>');if(!before.present)files[p.path]=files[p.path].replace('</body>',()=>'<script src="'+src+'" defer></script></body>');
  if(Object.hasOwn(files,'xs-filter.js')&&![filterScript,filterScriptV2].includes(files['xs-filter.js']))return clarify(language,'invalidPage');
  files['xs-filter.js']=expectedFilterScript(files);
  if(p.pageSize!==undefined&&!files['design.css'].includes(filterPaginationCss))files['design.css']+=filterPaginationCss;
  if(!files['design.css'].includes('/* XSUS filter list */'))files['design.css']+=filterCss;
  if(!filterSourceState(files,p.path).ok)return clarify(language,'invalidPage');
 }
 const base=validateProject(files),audit=auditGeneratedWebsite(files),validation={valid:base.valid&&audit.valid,errors:[...base.errors,...audit.errors],technical:audit};
 if(!validation.valid)return {...project,status:'validation_failed',validation};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {...project,files,manifest,validation,filterOperations:resolved.map(p=>({kind:'add-filter-list',path:p.path}))};
}

// Restore only exact reviewed bytes. Stage all changes before committing to
// the supplied snapshot, so an ambiguous link or partially edited style cannot
// cause a partial repair. Never alter article content or owner-authored code.
export function repairFilterRuntime(files,{history}={}){
 const states=Object.keys(files).filter(p=>p.endsWith('.html')).map(path=>({path,...filterSourceState(files,path,{definitionOnly:true})})).filter(s=>s.present);
 if(!states.length||states.some(s=>!s.ok))return [];
 const runtime=expectedFilterScript(files),style=filterPaginationStyleState(files);
 if(Object.hasOwn(files,'xs-filter.js')&&files['xs-filter.js']!==runtime||!style.ok&&!style.missing)return [];
 const next={...files},changes=[];
 if(!Object.hasOwn(next,'xs-filter.js')){next['xs-filter.js']=runtime;changes.push({path:'xs-filter.js',code:'repair-filter-runtime'})}
 for(const s of states){
  const html=next[s.path],src=posix.relative(posix.dirname(s.path),'xs-filter.js'),script='<script src="'+src+'" defer></script>';
  if(html.split(script).length===2)continue;
  if(html.includes('xs-filter.js')||html.split('</body>').length!==2)return [];
  next[s.path]=html.replace('</body>',()=>script+'</body>');changes.push({path:s.path,code:'repair-filter-runtime'});
 }
 if(style.missing){
  const css=next['design.css'],previous=history?.files?.['design.css'];
  // If history proves that only the exact engine layer was removed, restore
  // its original position. Otherwise append the known block to current CSS.
  next['design.css']=Number.isSafeInteger(history?.revision)&&history.revision>=1&&typeof previous==='string'&&filterPaginationStyleState(history.files).ok&&previous.replace(filterPaginationCss,'')===css?previous:css+filterPaginationCss;
  changes.push({path:'design.css',code:'repair-filter-runtime'});
 }
 if(states.some(s=>!filterSourceState(next,s.path).ok)||Object.values(next).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files:next,expectedRevision:0}))>248000)return [];
 Object.assign(files,next);
 return changes;
}
