import {filterPaginationSharedChange} from './filter-preview-runtime.mjs?v=158';
import {calculationRuntimeUpgrade} from './calculation-preview-runtime.mjs?v=80';
import {tableSortScript} from './table-sort-preview-runtime.mjs?v=62';
// Verify the backend's grouped operations against exact candidate paths.
// The full operation replay happens independently on the server.
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sorted=a=>[...a].sort();
const pages=f=>sorted(Object.keys(f).filter(p=>p.endsWith('.html')));
const validPath=p=>typeof p==='string'&&p.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(p);
const allowed=new Set(['page-style','add-section','add-paragraph','section-text','section-layout','link-button','button-label','headline','text','title','legacy-title','card-text','card-style','section-style','card-title','calculation-formula','calculation-rule','calculation-input-label','calculation-add-input','calculation-remove-input','calculation-result-label','filter-add-entry','filter-remove-entry','filter-edit-title','filter-edit-category','filter-edit-description','filter-rename-category','filter-pagination','filter-reorder-entry','component-faq-mode','component-table-sort','component-table-add-row','component-table-remove-row','component-table-cell','component-faq-add','component-faq-answer','component-faq-remove','component-choice-add','component-choice-detail','component-choice-remove','component-wizard-option-add','component-wizard-option-remove','component-wizard-option-rename','component-wizard-step-add','component-wizard-step-remove','component-wizard-step-rename','component-wizard-step-move','component-configurator-base','component-configurator-price','component-configurator-add','component-configurator-remove','component-configurator-rename','component-configurator-limits']);
export function checkedCoordinatedEdit(raw,before,after,operations){
 if(raw===undefined)return null;const invalid=()=>{throw Error('Invalid coordinated edit proposal')};
 if(!raw||raw.version!==1||!Array.isArray(raw.groups)||!raw.groups.length||raw.groups.length>8||!Array.isArray(operations)||!operations.length||operations.length>8||!same(pages(before),pages(after)))invalid();
 const all=[];
 for(const [i,g] of raw.groups.entries()){
  if(!g||Object.keys(g).length!==2||g.step!==i+1||!Array.isArray(g.operations)||!g.operations.length||g.operations.length>8||g.operations.some(o=>!o||Object.keys(o).length!==2||!allowed.has(o.kind)||!validPath(o.path)||!Object.hasOwn(before,o.path))||new Set(g.operations.map(o=>o.path)).size!==g.operations.length)invalid();
  all.push(...g.operations);
 }
 if(!same(all,operations))invalid();
 const changed=sorted([...new Set([...Object.keys(before),...Object.keys(after)])].filter(p=>before[p]!==after[p]));
 const direct=changed.filter(p=>p.endsWith('.html')),preserved=pages(before).filter(p=>!direct.includes(p)),shared=changed.filter(p=>!p.endsWith('.html'));
 if(!direct.length||!same(raw.changedPages,direct)||!same(raw.preservedPages,preserved)||!same(raw.sharedPaths,shared)||!same(sorted(new Set(all.map(o=>o.path))),direct))invalid();
 for(const path of shared){
  if(all.some(o=>o.kind==='filter-pagination')&&filterPaginationSharedChange(before,after,path))continue;
  if(path==='design.css'&&all.some(o=>['page-style','component-table-sort','section-layout','section-style','card-style'].includes(o.kind))&&typeof before[path]==='string'&&after[path]?.startsWith(before[path]))continue;
  if(path==='xs-calculation.js'&&all.some(o=>o.kind==='calculation-rule')&&calculationRuntimeUpgrade(before[path],after[path]))continue;
  if(path==='xs-table-sort.js'&&all.some(o=>o.kind==='component-table-sort')&&(!Object.hasOwn(before,path)&&after[path]===tableSortScript||before[path]===tableSortScript&&!Object.hasOwn(after,path)))continue;
  invalid();
 }
 return {version:1,groups:raw.groups.map(g=>({step:g.step,operations:g.operations.map(({kind,path})=>({kind,path}))})),changedPages:direct,preservedPages:preserved,sharedPaths:shared};
}
export function coordinatedEditLines(report,t,operationLabels){
 if(!report)return [];
 return [t('Coordinated changes before approval')+': '+report.groups.length+' '+t('Requested steps'),
 ...report.groups.map(g=>t('Step')+' '+g.step+': '+g.operations.map(o=>t(operationLabels[o.kind]??'Proposed change')+' ('+o.path+')').join(' · ')),
 t('Changed pages')+': '+report.changedPages.join(', '),
 t('Page source preserved')+': '+(report.preservedPages.join(', ')||t('None')),
 t('Shared files changed')+': '+(report.sharedPaths.join(', ')||t('None')),
 t('All changes are accepted or rejected together.'),''];
}
