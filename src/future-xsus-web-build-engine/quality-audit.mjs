import {filterScriptV2} from './filter-synthesis.mjs';
import {configuratorScript} from './configurator-component.mjs';
import {advancedBasketScript} from './advanced-basket.mjs';
import {collectionPageState} from './collection-source.mjs';
import {programState,programScript,programScriptV2,programScriptV3} from './program-source.mjs';
import {wizardScript} from './wizard-component.mjs';
import {tableSortScript} from './table-sort-runtime.mjs';
// Bounded static checks of generated HTML/CSS/JS. No user script is ever executed.
// Browser geometry is a separate measurement, not inferred from a viewport tag.
import {Script} from 'node:vm';
import {posix} from 'node:path';
import {readSeo} from './seo.mjs';
const voidTags=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const attrPattern=/\s+([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+)))?/g;
const attrs=s=>Object.fromEntries([...s.matchAll(attrPattern)].map(m=>[m[1].toLowerCase(),m[2]??m[3]??m[4]??'']));
const has=(o,k)=>Object.hasOwn(o,k);
const resolve=(path,ref)=>posix.normalize(posix.join(posix.dirname(path),ref));
export function balancedCss(css){
 const stack=[];let quote=null,comment=false;
 for(let i=0;i<css.length;i++){const c=css[i],n=css[i+1];
  if(comment){if(c==='*'&&n==='/'){comment=false;i++}continue}
  if(quote){if(c==='\\'){i++;continue}if(c===quote)quote=null;continue}
  if(c==='/'&&n==='*'){comment=true;i++;continue}
  if(c==='\\'){i++;continue}
  if(c==='"'||c==="'"){quote=c;continue}
  if('{(['.includes(c))stack.push(c);
  if('})]'.includes(c)&&stack.pop()!==({'}':'{',']':'[',')':'('})[c])return false;
 }
 return !quote&&!comment&&!stack.length;
}
const jsValid=source=>{try{new Script(source,{filename:'generated.js'});return true}catch{return false}};
function inspect(html){
 const markup=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style)\b([^>]*)>[\s\S]*?<\/\1\s*>/gi,(_,tag,a)=>'<'+tag+a+'></'+tag+'>');
 const nodes=[],stack=[];
 for(const m of markup.matchAll(/<(\/?)([a-z][\w-]*)([^<>]*)>/gi)){
  const tag=m[2].toLowerCase();if(m[1]){const i=stack.map(x=>x.tag).lastIndexOf(tag);if(i>=0)stack.length=i;continue}
  const node={tag,a:attrs(m[3]),insideForm:stack.some(x=>x.tag==='form'),insideOrder:stack.some(x=>x.tag==='form'&&has(x.a,'data-order')),insideLabel:stack.some(x=>x.tag==='label')};nodes.push(node);if(!voidTags.has(tag))stack.push(node);
 }
 return nodes;
}
export function auditWebsitePage(files,path,{rendered=false,sitePrefix=''}={}){
 const html=files[path],nodes=inspect(html),ids=new Set(),labels=new Set(),issues=new Set(),warnings=new Set();
 const result={links:0,controls:0,disabledControls:0,stylesheets:0,scripts:0,viewport:readSeo(html).viewport,responsiveCss:false,issues:[],warnings:[]};
 for(const {a,tag} of nodes){if(has(a,'id')){if(!a.id||ids.has(a.id))issues.add('duplicate_id');ids.add(a.id)}if(tag==='label'&&a.for)labels.add(a.for)}
 const css=[];const scripts=[],fragmentTargets=new Map();
 const hasFragment=(target,fragment)=>{if(!fragmentTargets.has(target))fragmentTargets.set(target,new Set(inspect(files[target]).map(n=>n.a.id).filter(Boolean)));return fragmentTargets.get(target).has(fragment)};
 for(const {tag,a,insideForm,insideOrder,insideLabel} of nodes){
  if(tag==='a'){
   result.links++;const href=a.href;
   if(!href||href==='#'){issues.add('inactive_link');continue}
   if(href.startsWith('#')){if(!ids.has(href.slice(1)))issues.add('missing_fragment')}
   else if(rendered&&sitePrefix&&href.startsWith(sitePrefix)){const [target,fragment]=href.slice(sitePrefix.length).split('#');if(!has(files,target))issues.add('missing_link');else if(fragment&&!hasFragment(target,fragment))issues.add('missing_fragment')}
   else if(!rendered){const [target,fragment]=href.split('#');const dest=resolve(path,target);if(!has(files,dest))issues.add('missing_link');else if(fragment&&!hasFragment(dest,fragment))issues.add('missing_fragment')}
   else issues.add('unsupported_link');
  }
  if(tag==='link'&&a.rel==='stylesheet'){const target=resolve(path,a.href??'');if(typeof files[target]!=='string')issues.add('missing_stylesheet');else css.push(files[target])}
  if(tag==='script'&&a.src){const target=resolve(path,a.src);if(typeof files[target]!=='string')issues.add('missing_script');else scripts.push(files[target])}
  if(tag==='button'||tag==='input'&&['submit','button','reset'].includes(a.type)){
   result.controls++;if(has(a,'disabled'))result.disabledControls++;
   else if(!(rendered&&insideOrder&&tag==='button'&&a.type==='button'&&(has(a,'data-basket-clear')||['-1','1'].includes(a['data-basket-step']))&&html.includes('<script>'+advancedBasketScript+'</script>'))&&(!insideForm||!['submit','reset'].includes(a.type??'submit'))&&!(tag==='button'&&a.type==='button'&&/^[0-4]$/.test(a['data-xs-sort-column']??'')&&html.includes('data-xs-sortable="1"')&&(rendered?html.includes(tableSortScript):files['xs-table-sort.js']===tableSortScript))&&!(tag==='button'&&a.type==='button'&&['previous','next','reset'].includes(a['data-xs-wizard-nav'])&&html.includes('data-xs-component="wizard"')&&(rendered?html.includes(wizardScript):files['xs-wizard.js']===wizardScript))&&!(tag==='button'&&a.type==='button'&&['previous','next','reset'].includes(a['data-xs-filter-page-action'])&&html.includes('data-xs-filter-page-size=')&&(rendered?html.includes(filterScriptV2):files['xs-filter.js']===filterScriptV2))&&!(tag==='button'&&a.type==='button'&&a['data-xs-config-reset']==='1'&&html.includes('data-xs-component="configurator"')&&(rendered?html.includes(configuratorScript):files['xs-configurator.js']===configuratorScript)))issues.add('unwired_control');
  }
  if(['input','textarea','select'].includes(tag)&&!['hidden','submit','button','reset'].includes(a.type)){
   if(!insideLabel&&!labels.has(a.id)&&!a['aria-label']&&!a['aria-labelledby'])warnings.add('unlabelled_field');
  }
 }
 for(const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))css.push(m[1]);
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!attrs(m[1]).src)scripts.push(m[2]);
 if(!rendered&&!collectionPageState(html).ok)issues.add('invalid_collection_source');
 if(rendered?html.includes('data-xs-program=')&&!html.includes(programScript)&&!html.includes(programScriptV2)&&!html.includes(programScriptV3):!programState(files,path).ok)issues.add('invalid_program_source');
 result.stylesheets=css.length;result.scripts=scripts.length;
 for(const s of css)if(!balancedCss(s))issues.add('invalid_css_structure');
 for(const s of scripts)if(!jsValid(s))issues.add('invalid_script_syntax');
 result.responsiveCss=css.some(s=>/@media\s*\([^)]*(?:max-width|min-width)\s*:/i.test(s));
 if(!result.viewport)warnings.add('viewport_not_verified');
 if(!result.responsiveCss)warnings.add('responsive_rules_missing');
 if(result.disabledControls)warnings.add('disabled_controls');
 result.issues=[...issues];result.warnings=[...warnings];return result;
}
export function auditGeneratedWebsite(files){
 const pages=Object.keys(files).filter(p=>p.endsWith('.html')).map(path=>({path,...auditWebsitePage(files,path)}));
 const errors=pages.flatMap(p=>p.issues.map(code=>({path:p.path,code})));
 return {valid:pages.length>0&&errors.length===0,errors,pages,method:'static'};
}
