export {clearComponentPresentation} from './component-visual-marker.mjs';
// V7.7 visual component planner. Only trusted CSS and body marker tokens
// are added. Canonical controls, data, scripts, IDs and semantic order are
// never changed. The same saved CSS styles real public server-rendered forms.
import {createHash} from 'node:crypto';
import {componentState} from './component-synthesis.mjs';
import {collectionPageState} from './collection-source.mjs';
import {programState} from './program-source.mjs';
import {pageWebsiteFeature} from './website-operations.mjs';
import {filterSourceState} from './filter-synthesis.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export const componentStyles=Object.freeze(['editorial','cards','compact','panel','soft']);
const kindKeys=['faq','table','choice','wizard','contact','booking','program','collection','filter','catalog','events','gallery','support','content'];
const styles={
 editorial:{radius:'.15rem',pad:'1.2rem',gap:'1rem',rule:'border-width:0 0 1px;border-style:solid;border-color:var(--accent);box-shadow:none;background:var(--surface)'},
 cards:{radius:'1rem',pad:'1.15rem',gap:'.85rem',rule:'border:1px solid color-mix(in srgb,var(--accent) 45%,var(--surface));box-shadow:0 6px 18px #00000014;background:var(--surface)'},
 compact:{radius:'.35rem',pad:'.8rem',gap:'.55rem',rule:'border:1px solid color-mix(in srgb,var(--accent) 45%,var(--surface));box-shadow:none;background:var(--surface)'},
 panel:{radius:'.4rem',pad:'1.1rem',gap:'.75rem',rule:'border:1px solid var(--accent);border-inline-start:4px solid var(--accent);background:var(--surface);box-shadow:none'},
 soft:{radius:'1.4rem',pad:'1.3rem',gap:'1rem',rule:'border:1px solid color-mix(in srgb,var(--accent) 30%,var(--surface));background:color-mix(in srgb,var(--accent) 5%,var(--surface));box-shadow:none'}
};
const synonyms=new Map(Object.entries({
 editorial:'editorial',editoriale:'editorial',editorialen:'editorial',
 cards:'cards',card:'cards',karta:'cards',karte:'cards',kartat:'cards',cartes:'cards',carte:'cards',
 compact:'compact',kompakt:'compact',kompakte:'compact',compacte:'compact',
 panel:'panel',paneli:'panel',panneau:'panel',panneaux:'panel',technical:'panel',teknik:'panel',technique:'panel',
 soft:'soft',rounded:'soft',bute:'soft',rrumbullaket:'soft',arrondi:'soft',arrondie:'soft',doux:'soft',douce:'soft',
 auto:'auto',automatic:'auto',automatik:'auto',automatique:'auto',none:'none',off:'none',asnje:'none',aucun:'none',aucune:'none'
}));
const globalKey=/^(?:component (?:style|design)|stili i komponenteve|dizajni i komponenteve|style des composants|design des composants)$/;
const aliases={faq:'faq',table:'table',tabela:'table',tableau:'table',choice:'choice',zgjedhesi:'choice',selecteur:'choice',wizard:'wizard',udhezuesi:'wizard',assistant:'wizard',contact:'contact',kontakti:'contact',booking:'booking',rezervimet:'booking',reservations:'booking',program:'program',programi:'program',programme:'program',collection:'collection',koleksioni:'collection',filter:'filter',filtri:'filter',filtre:'filter',catalog:'catalog',katalogu:'catalog',catalogue:'catalog',events:'events',eventet:'events',evenements:'events',gallery:'gallery',galeria:'gallery',galerie:'gallery',support:'support',mbeshtetja:'support',soutien:'support',content:'content',permbajtja:'content',contenu:'content'};
const boundary=/^\s*(?:website (?:pages|structure|sections)|pages|sections|faqet(?: e website-it)?|struktura|seksionet|pages du site|structure du site|sections du site|faq component|komponent faq|composant faq|comparison table|tabele krahasimi|tableau comparatif|contact component|komponent kontakti|composant contact|data collection|koleksion te dhenash|collection de donnees|program|programi|programme|calculator|kalkulatori|calculateur)\s*:/im;
const messages={en:'Choose a component style: editorial, cards, compact, panel, soft, auto or none. Put the style declaration before page and component data.',sq:'Zgjidh stilin e komponentëve: editorial, karta, kompakt, panel, i butë, automatik ose asnjë. Shkruaje përpara të dhënave të faqeve dhe komponentëve.',fr:'Choisissez un style de composant : éditorial, cartes, compact, panneau, doux, automatique ou aucun. Indiquez-le avant les données des pages et composants.'};
function keyOf(label){const k=fold(label);if(globalKey.test(k))return 'global';const m=/^(?:style (?:du |de la |des )?|stili (?:i |e )?)(.+)$|^(.+) (?:style|design)$/u.exec(k);return m?aliases[m[1]??m[2]]??null:null}
export function parseComponentDesignPreference(prompt,lang='en'){
 if(typeof prompt!=='string'||!messages[lang])throw TypeError('Invalid component visual request');
 let stopped=false;const seen={},lines=[];
 for(const raw of prompt.split(/\r?\n/)){
  const line=fold(raw);if(boundary.test(line))stopped=true;
  const m=/^\s*([^:]{1,60})\s*:\s*(.*?)\s*$/u.exec(raw),key=m&&keyOf(m[1]);
  if(!key||stopped){lines.push(raw);continue}
  const value=synonyms.get(fold(m[2]).replace(/^i /,''));
  if(!value||Object.hasOwn(seen,key)&&seen[key]!==value||key!=='global'&&value==='none')return {status:'clarification_required',questions:[messages[lang]]};
  seen[key]=value;
 }
 if(seen.global==='none'&&Object.keys(seen).length>1)return {status:'clarification_required',questions:[messages[lang]]};
 return {status:'ready',prompt:Object.keys(seen).length?lines.join('\n').trim():prompt,global:seen.global??null,overrides:Object.fromEntries(Object.entries(seen).filter(([k])=>k!=='global'))};
}
const profiles={
 'fine-dining':'editorial','family-dining':'soft','quick-service':'compact','neighborhood-bistro':'cards','restaurant-general':'cards',
 museum:'editorial',heritage:'editorial',education:'panel',retail:'cards',portfolio:'editorial',professional:'panel',hospitality:'soft',appointments:'soft',
 'travel-agency':'editorial','museum-editorial':'editorial','museum-cultural':'editorial','bakery-cafe':'soft','floral-studio':'soft','cycle-workshop':'panel','automotive-workshop':'panel','architecture-craft':'editorial','cleaning-service':'compact'
};
export function resolveComponentVisualPlan(preference,{seed,positioning,sector,direction}={}){
 if(typeof seed!=='string'||!seed||preference?.global==='none')return {status:'retain',reason:preference?.global==='none'?'owner-disabled':'disabled'};
 const defaultStyle=profiles[positioning]??profiles[sector]??(direction==='lines'?'editorial':direction==='editorial'?'editorial':direction==='tiles'?'cards':componentStyles[createHash('sha256').update('xs-component:'+seed).digest()[0]%componentStyles.length]);
 const style=componentStyles.includes(preference?.global)?preference.global:defaultStyle;
 const overrides=Object.fromEntries(Object.entries(preference?.overrides??{}).filter(([k,v])=>kindKeys.includes(k)&&componentStyles.includes(v)));
 return {status:'selected',mode:componentStyles.includes(preference?.global)||Object.keys(overrides).length?'owner-preference':'semantic-profile',style,overrides};
}
const marker='/* XSUS V7 component intelligence */';
const root='body:not([class*="xs-redesign-layout-"],[class*="xs-assistant-page-"])';
const guard=':not([class*="xs-ve-"],.xs-assistant-scoped,.xs-assistant-scoped *)';
const kinds={
 faq:'section:is([data-xs-component="faq"],[data-section-kind="faq"])',
 table:'section[data-xs-component="table"]',choice:'section[data-xs-component="choice"]',wizard:'section[data-xs-component="wizard"]',
 contact:'section:is([data-xs-component="contact"],[data-xs-feature="contact"],.xsus-public-form:has(form[data-xs-workflow-form="contact"]))',booking:'section:is([data-xs-feature="booking"],.xsus-public-form:has(form[data-xs-workflow-form="booking"]))',program:'section:is([data-xs-program],[data-xs-calculator])',
 collection:'section.xs-data-collection',filter:'section[data-xs-filter]',catalog:'section:is([data-xs-feature="catalog"],.xsus-catalog)',
 events:'section:is([data-xs-feature="events"],.xs-brief-events)',gallery:'section:is([data-section-kind="gallery"],.xs-library-gallery,.xs-brief-gallery)',
 support:'section:is([data-xs-feature="support"],.xs-brief-support,.xs-brief-donations)',content:'section:is([data-section-kind="features"],[data-section-kind="cta"]):not([data-xs-component],[data-xs-feature],[data-xs-program],.xs-data-collection,[data-xs-calculator],[data-xs-filter])'
};
const isSafeId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(s);
const rule=(s,css)=>s+'{'+css+'}\n';
const baseFor=(kind,style)=>root+'.xs-ci-'+style+' main '+kinds[kind]+guard;
const vars=s=>'--xs-ci-radius:'+s.radius+';--xs-ci-pad:'+s.pad+';--xs-ci-gap:'+s.gap+';'+s.rule;
function styling(selector,kind,s){
 let out=rule(selector,vars(s)+';min-width:0;max-width:100%;overflow-wrap:anywhere;box-sizing:border-box;border-radius:var(--xs-ci-radius)');
 const target=(sel)=>selector+' '+sel+guard;
 if(kind==='faq'){
  out+=rule(target('details'),'border-radius:var(--xs-ci-radius);padding:var(--xs-ci-pad);background:var(--surface);'+s.rule+';margin:var(--xs-ci-gap) 0;min-width:0');
  out+=rule(target('summary'),'min-height:44px;box-sizing:border-box;padding:.55rem .15rem;cursor:pointer;overflow-wrap:anywhere;font-weight:650');
  out+=rule(target('details[open]'),'border-inline-start:3px solid var(--accent)');
 }
 if(kind==='table'){
  out+=rule(target('table'),'width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;border:1px solid var(--accent);border-radius:var(--xs-ci-radius);overflow-wrap:anywhere');
  out+=rule(target(':is(th,td)'),'vertical-align:top;overflow-wrap:anywhere;padding:clamp(.45rem,1.4vw,var(--xs-ci-pad));border:0;border-bottom:1px solid color-mix(in srgb,var(--accent) 45%,var(--surface))');
  out+=rule(target('th'),'background:var(--surface);color:var(--fg);border-bottom:2px solid var(--accent);font-weight:700');
  out+=rule(target('tbody tr:nth-child(even) td'),'background:color-mix(in srgb,var(--accent) 5%,var(--surface))');
  out+=rule(target('th button'),'max-width:100%;width:100%;min-height:44px;white-space:normal;overflow-wrap:anywhere;text-align:start');
 }
 if(kind==='choice'||kind==='wizard'){
  const option=kind==='choice'?'.xs-choice-option':'.xs-wizard-option';
  out+=rule(target(option),s.rule+';border-radius:var(--xs-ci-radius);padding:var(--xs-ci-pad);min-width:0;min-height:48px;color:var(--fg);overflow-wrap:anywhere');
  out+=rule(target(option+':has(input:checked)'),'border-color:var(--accent);outline:2px solid var(--accent);outline-offset:1px');
  out+=rule(target(option+':focus-within'),'outline:2px dashed var(--fg);outline-offset:3px');
  if(kind==='wizard'){
   out+=rule(target('.xs-wizard-progress'),'display:table;max-width:100%;border:1px solid var(--accent);border-radius:var(--xs-ci-radius);padding:.45rem .8rem;font-weight:650');
   out+=rule(target('.xs-wizard-controls'),'display:flex;flex-wrap:wrap;gap:var(--xs-ci-gap);margin-top:1rem');
   out+=rule(target('.xs-wizard-controls button'),'min-height:44px;max-width:100%;white-space:normal;overflow-wrap:anywhere');
   out+=rule(target('.xs-wizard-summary'),'border-inline-start:4px solid var(--accent);padding:var(--xs-ci-pad)');
  }
 }
 if(['contact','booking','collection','program','filter'].includes(kind)){
  out+=rule(target(':is(label,.xs-program-results article)'),'min-width:0;overflow-wrap:anywhere');
  out+=rule(target(':is(input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea)'),'box-sizing:border-box;min-width:0;max-width:100%;min-height:44px;padding:.65rem;border:1px solid var(--accent);border-radius:var(--xs-ci-radius);color:var(--fg);background:var(--bg);font:inherit');
  out+=rule(target(':is(button,input,textarea,select):focus-visible'),'outline:2px solid var(--accent);outline-offset:2px');
  if(kind==='program'){
   out+=rule(target(':is(.xs-program-results article,.xs-synth-result)'),s.rule+';border-radius:var(--xs-ci-radius);padding:var(--xs-ci-pad)');
   // The existing explicit program layout classes still take priority.
   if(s===styles.compact)out+=rule(target('.xs-synth-fields'),'grid-template-columns:minmax(0,1fr)');
  }
  if(kind==='collection'&&s!==styles.compact){
   const f=target('form.xsus-public-form:has(>label:nth-of-type(4))');
   out+='@media(min-width:850px){'+rule(f,'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--xs-ci-gap);align-items:start')+rule(f+' >:is(label:has(input[type=checkbox]),button,p)','grid-column:1/-1')+rule(f+' label :is(input:not([type=checkbox]),select)','width:100%')+'}\n';
  }
 }
 if(kind==='filter'&&s===styles.compact)out+=rule(target('.xs-filter-grid'),'grid-template-columns:minmax(0,1fr)');
 if(['catalog','events','gallery','support','content','filter'].includes(kind)){
  out+=rule(target(':is(.items>article,.xs-flex-cards>article,.xs-brief-cards>article,.xs-brief-cards>details,.xs-library-photo,.xsus-catalog-card,.xs-filter-card)'),s.rule+';border-radius:var(--xs-ci-radius);padding:var(--xs-ci-pad);min-width:0;overflow-wrap:anywhere');
 }
 return out;
}
function bodyMarker(html,style){
 return html.replace(/<body\b[^>]*>/i,tag=>/\bclass="/i.test(tag)?tag.replace(/\bclass="([^"]*)"/i,(_,v)=>'class="'+v+' xs-component-intelligent xs-ci-'+style+'"'):tag.replace(/>$/,' class="xs-component-intelligent xs-ci-'+style+'">'));
}
function canonicalLayout(b,style){
 if(b.kind==='faq')return b.items.length>=4&&style!=='compact'&&b.items.every(x=>x[0].length<=78&&x[1].length<=180)?{mode:'two-column',columns:2}:{mode:'one-column',columns:1};
 if(b.kind==='choice'){const columns=style==='compact'||b.items.some(x=>x[0].length>40||x[1].length>130)?1:b.items.length===3&&style==='cards'?3:Math.min(b.items.length,2);return {mode:columns===1?'stacked-options':'option-grid',columns}}
 if(b.kind==='wizard'){const dense=b.steps.some(s=>s.options.length>4||s.options.some(x=>x.length>40)),columns=style==='compact'||dense?1:2;return {mode:columns===1?'guided-stack':'guided-grid',columns}}
 if(b.kind==='contact')return {mode:style==='compact'?'single-column-form':'two-column-form',columns:style==='compact'?1:2};
 if(b.kind==='table')return {mode:b.columns.length>=4?'dense-comparison':'readable-comparison',columns:b.columns.length};
 return {mode:'styled',columns:1};
}
function geometry(b,plan,style){
 if(!isSafeId(b.id))return '';
 const selector=root+'.xs-ci-'+style+' main section[data-xs-component="'+b.kind+'"][aria-labelledby="'+b.id+'"]:not([hidden])'+guard;
 const cols=plan.columns,grid='display:grid;grid-template-columns:repeat('+cols+',minmax(0,1fr));gap:var(--xs-ci-gap);align-items:start';
 let out='';
 if(b.kind==='faq'&&cols===2)out+='@media(min-width:900px){'+rule(selector,grid)+rule(selector+' >h2','grid-column:1/-1')+rule(selector+' >details'+guard,'margin:0;min-width:0')+'}\n';
 if(b.kind==='choice'||b.kind==='wizard'){
  const opts=selector+' '+(b.kind==='choice'?'.xs-choice-options':'.xs-wizard-options')+guard;
  out+=rule(opts,'display:grid;grid-template-columns:minmax(0,1fr);gap:var(--xs-ci-gap);align-items:start');
  if(cols>1)out+='@media(min-width:768px){'+rule(opts,grid)+'}\n';
 }
 if(b.kind==='contact'&&cols===2){
  const form=selector+' form'+guard;
  out+='@media(min-width:850px){'+rule(form,grid)+rule(form+' >:is(label:has(textarea),button,p)','grid-column:1/-1')+rule(form+' label :is(input,textarea)','width:100%')+'}\n';
 }
 if(b.kind==='table'&&plan.mode==='dense-comparison')out+=rule(selector+' :is(th,td)'+guard,'padding:.45rem .35rem;font-size:clamp(.8rem,1.4vw,.95rem)');
 return out;
}
export function applyComponentIntelligence(project,plan){
 if(project?.status!=='draft'||plan?.status!=='selected'||!componentStyles.includes(plan.style)||typeof project.files?.['design.css']!=='string')return {project,components:[]};
 const files={...project.files};if(files['design.css'].includes(marker))return {project,components:[]};
 const pages=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),components=[];
 let layouts='';
 for(const path of pages){
  const original=files[path],state=componentState(files,path),collections=collectionPageState(original),programs=programState(files,path),filters=filterSourceState(files,path);
  if(!state.ok||!collections.ok||!programs.ok||!filters.ok)return {project,components:[]};
  for(const block of state.blocks){const chosen=plan.overrides?.[block.kind]??plan.style,layout=canonicalLayout(block,chosen);components.push({path,kind:block.kind,id:block.id,style:chosen,...layout});layouts+=geometry(block,layout,plan.style)}
  for(const [kind,items] of [['collection',collections.records],['program',programs.records],['filter',filters.blocks]])for(const item of items??[])components.push({path,kind,id:item.id,style:plan.overrides?.[kind]??plan.style,mode:'styled-existing',columns:null});
  const tags=[...original.matchAll(/<section\b[^>]*>/gi)].map(m=>m[0]);
  for(const kind of ['events','gallery','support','content']){const re=kind==='content'?/data-section-kind="(?:features|cta)"/:kind==='gallery'?/data-section-kind="gallery"|xs-brief-gallery|xs-library-gallery/:kind==='events'?/data-xs-feature="events"|xs-brief-events/:/data-xs-feature="support"|xs-brief-support|xs-brief-donations/;if(tags.some(t=>re.test(t)))components.push({path,kind,style:plan.overrides?.[kind]??plan.style,mode:'styled-existing',columns:null})}
  for(const kind of ['contact','booking','catalog'])if(pageWebsiteFeature(path,original,kind)&&!state.blocks.some(b=>b.kind===kind))components.push({path,kind,style:plan.overrides?.[kind]??plan.style,mode:'styled-existing',columns:null});
  if(tags.some(t=>/data-xs-calculator=/.test(t)))components.push({path,kind:'program',style:plan.overrides?.program??plan.style,mode:'styled-existing',columns:null});
  if(tags.some(t=>/data-section-kind="faq"/.test(t))&&!state.blocks.some(b=>b.kind==='faq'))components.push({path,kind:'faq',style:plan.overrides?.faq??plan.style,mode:'styled-existing',columns:null});
  files[path]=bodyMarker(original,plan.style);
 }
 if(!components.length)return {project,components:[]};
 // Only ship component CSS that corresponds to a real present source feature.
 // A generic outer fallback still covers newly added native components.
 let style='\n'+marker+'\n'+rule(root+'.xs-ci-'+plan.style+' main section.xs-synth-component'+guard,vars(styles[plan.style])+';border-radius:var(--xs-ci-radius);min-width:0;max-width:100%');
 const used=new Set(components.map(c=>c.kind));
 for(const kind of used){const chosen=plan.overrides?.[kind]??plan.style;if(!componentStyles.includes(chosen)||!kinds[kind])return {project,components:[]};style+=styling(baseFor(kind,plan.style),kind,styles[chosen])}
 files['design.css']+='\n'+style+layouts;if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>248000)return {project,components:[]};
 const base=validateProject(files),audit=auditGeneratedWebsite(files);if(!base.valid||!audit.valid)return {project,components:[]};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical:audit}},components};
}
