import {repairWebsite} from './automatic-repair.mjs';
import {applyOriginalComposition,originalCompositionCss} from './original-composition.mjs';
import {applySiteArchitecture,siteArchitectureCss} from './site-architecture.mjs';
import {markRequirementPolicy} from './requirement-policy.mjs';
import {markCreativePage,creativeCss,creativeActionRoles} from './creative-direction.mjs';
import {flexiblePresentationCss,resolveFlexiblePresentation} from './flexible-presentation.mjs';
import {renderFlexiblePage,flexibleCss} from './flexible-brief.mjs';
import {structuredHome,structuredCss,structuredFrameworkCss,structuredBriefScript} from './structured-brief.mjs';
import {optimizeWebsiteSeo} from './seo.mjs';
import {pageRole} from './content-grounding.mjs';
import {markPageRole,roleDesignCss,reviewedColumnCss,selectComposition,withComposition,withMotion,ensureSectionLayouts} from './advanced-composition.mjs';
import {professionalHome,professionalCss,professionalLayout} from './professional-design.mjs';
import {createVisualEditor} from './editor.mjs';
import {renderComponent,componentCss} from './components.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
export function generateUnifiedProject({name,pages,design={},language='en'}){
 const editor=createVisualEditor({name,pages,design,language});
 let {files,revision}=editor.export();
 for(const page of pages){
 const links=pages.map(p=>({href:posix.relative(posix.dirname(page.path),p.path),label:p.title,current:p.path===page.path}));
 const menuLabel={en:'Navigation',sq:'Navigimi',fr:'Navigation'}[language];
 const header=renderComponent('header',{brand:name,links}).replace('<nav aria-label="Main">','<details class="xs-mobile-nav" open><summary>'+menuLabel+'</summary><nav aria-label="'+menuLabel+'">').replace('</nav>','</nav></details>');
 const footer=renderComponent('footer',{text:name});
 const components=page.components??[];
 if(!Array.isArray(components)||components.length>30)throw new TypeError('Invalid components');
 const extra=components.map(c=>{if(!['metrics','chart','form','products'].includes(c.kind))throw new TypeError('Unsupported page component');return renderComponent(c.kind,c.props)}).join('');
 files[page.path]=files[page.path].replace('<body>','<body>'+header).replace('</main>',extra+'</main>').replace('</body>',footer+'</body>');
 }
 files['design.css']+=componentCss+' .xs-mobile-nav{min-width:0}.xs-mobile-nav summary{cursor:pointer;padding:.75rem;min-height:44px}.xs-mobile-nav nav a{padding:.5rem;overflow-wrap:anywhere}@media(min-width:641px){.xs-mobile-nav summary{display:none}.xs-mobile-nav:not([open])>nav{display:flex}}@media(max-width:640px){.xs-mobile-nav{width:100%}.xs-mobile-nav nav{flex-direction:column;gap:.25rem}}';
 if(design.visualProfile)files['design.css']+=' @media(max-width:640px){.xs-mobile-nav nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.15rem .5rem}.xs-mobile-nav nav a{min-height:44px;display:flex;align-items:center}}';
 if(design.palette==='studio'&&!design.visualProfile)files['design.css']+="\nbody>header{position:sticky;top:0;z-index:2;backdrop-filter:blur(16px);background:color-mix(in srgb,var(--bg) 90%,transparent);border-bottom:1px solid color-mix(in srgb,var(--accent) 25%,transparent);padding:1rem clamp(1rem,4vw,4rem);display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap}body>header nav{display:flex;gap:1rem;flex-wrap:wrap}body>header a{text-decoration:none}body>header a[aria-current=page]{text-decoration:underline;text-underline-offset:.35em}main>h1{letter-spacing:-.045em;margin-block:clamp(2rem,6vw,5rem) 1rem}main>section:first-of-type{padding:clamp(2rem,6vw,5rem);background:linear-gradient(135deg,var(--surface),color-mix(in srgb,var(--accent) 12%,var(--surface)));border:1px solid color-mix(in srgb,var(--accent) 30%,transparent)}main>section{box-shadow:0 12px 40px #0000000d}main>section p{max-width:70ch}main .item{border-color:color-mix(in srgb,var(--accent) 35%,transparent);padding:clamp(1rem,3vw,2rem)}body>footer{padding:2rem clamp(1rem,4vw,4rem);border-top:1px solid color-mix(in srgb,var(--accent) 25%,transparent)}@media(max-width:640px){body>header{position:static}body>header nav{gap:.75rem}main>section:first-of-type{padding:1.5rem}}";
 const searchLabel={en:'Search content',sq:'Kërko përmbajtjen',fr:'Rechercher du contenu'}[language];
 let searchable=false;
 for(const page of pages){if((files[page.path].match(/class="item"/g)||[]).length<2)continue;
 searchable=true;
 const script=posix.relative(posix.dirname(page.path),'xs-search.js');
 const search='<div class="xs-search"><label>'+searchLabel+' <input type="search" data-xs-search maxlength="200"></label> <output data-xs-count aria-live="polite"></output></div>';
 const leadingHero=(page.sections[0]?.kind??page.sections[0]?.type)==='hero';
 const anchor=design.visualProfile?(leadingHero?'</section>':'</h1>'):'<main>';
 files[page.path]=files[page.path].replace(anchor,anchor+search).replace('</body>','<script src="'+script+'" defer></script></body>');
 }
 if(searchable){files['xs-search.js']="document.querySelectorAll('[data-xs-search]').forEach(input=>{const main=input.closest('main');const cards=[...main.querySelectorAll('.item')];const status=main.querySelector('[data-xs-count]');function filter(){const q=input.value.trim().toLocaleLowerCase(document.documentElement.lang);let count=0;for(const card of cards){card.hidden=!card.textContent.toLocaleLowerCase(document.documentElement.lang).includes(q);if(!card.hidden)count++}status.textContent=String(count)+' / '+cards.length}input.addEventListener('input',filter);filter()});";files['design.css']+=' .xs-search{padding:1rem;display:flex;flex-wrap:wrap;gap:1rem;align-items:center}.xs-search input{max-width:100%;padding:.75rem;font:inherit;color:var(--fg);background:var(--surface);border:1px solid var(--accent);border-radius:.5rem}.item[hidden]{display:none!important}';}
 if(design.visualProfile){files['index.html']=professionalHome(files['index.html'],pages,design.visualProfile,{actionRoles:creativeActionRoles(design.creativeDirection)});files['design.css']+=professionalCss+professionalLayout(design.visualProfile);}
 if(design.visualProfile||design.advancedStyle){
  for(const page of pages)files[page.path]=markPageRole(files[page.path],pageRole(page));
  files['design.css']=ensureSectionLayouts(withMotion(withComposition(files['design.css']+roleDesignCss+reviewedColumnCss(design.layout),selectComposition(design)),design.motion===true));
 }else if(design.motion===true)files['design.css']=withMotion(files['design.css'],true);
 if(design.flexibleBrief){const presentation=design.flexPresentation??resolveFlexiblePresentation('',design,design.flexibleBrief);for(const page of design.flexibleBrief.pages)files[page.path]=renderFlexiblePage({name,language,model:design.flexibleBrief,path:page.path,presentation,creativeDirection:design.creativeDirection});files['design.css']+=structuredFrameworkCss({theme:design.flexibleBrief.theme,motion:presentation.motion},{useRootTheme:!!design.colorTheme})+flexibleCss+flexiblePresentationCss(presentation);delete files['xs-search.js'];files['xs-brief.js']=structuredBriefScript}
 else if(design.structuredBrief){files['index.html']=structuredHome({name,language,brief:design.structuredBrief,pages});files['design.css']+=structuredCss(design.structuredBrief,{useRootTheme:!!design.colorTheme});files['xs-brief.js']=structuredBriefScript}
 if(design.creativeDirection){for(const page of pages)files[page.path]=markCreativePage(files[page.path],page.path,pages,design.creativeDirection);files['design.css']+=creativeCss(design.creativeDirection)}
 if(design.originalComposition){for(const page of pages)files[page.path]=applyOriginalComposition(files[page.path],page.path,design.originalComposition);files['design.css']+=originalCompositionCss;}
 if(design.siteArchitecture){const paths=pages.map(p=>p.path);for(const page of pages)files[page.path]=applySiteArchitecture(files[page.path],page.path,design.siteArchitecture,paths);files['design.css']+=siteArchitectureCss;}
 if(Array.isArray(design.requirementPolicy))files=markRequirementPolicy(files,design.requirementPolicy);
 files=optimizeWebsiteSeo(files,{name});
 let baseValidation=validateProject(files);
 let audit=baseValidation.valid?auditGeneratedWebsite(files):null;
 // A failed generated draft gets one bounded repair pass before rejection.
 // No change is made when the original has unresolved problems.
 if(!baseValidation.valid||audit?.valid!==true){const repaired=repairWebsite(files,{language});if(repaired.status==='ready'){files=repaired.files;baseValidation=validateProject(files);audit=auditGeneratedWebsite(files)}}
 const validation={valid:baseValidation.valid&&audit?.valid===true,errors:[...baseValidation.errors,...(audit?.errors??[])],...(audit?{technical:audit}: {})};
 if(!validation.valid)return {status:'validation_failed',validation,reviewRequired:true,publicationAuthorized:false};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {status:'draft',files,manifest,revision,validation,reviewRequired:true,executable:false,publicationAuthorized:false};
}
