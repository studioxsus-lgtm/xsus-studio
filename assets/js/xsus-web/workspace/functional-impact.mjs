import {filterPaginationStyleRestored} from './filter-preview-runtime.mjs?v=159';
// Treat the server report as structured data, not executable markup. Verify
// bounded names, actual source references, change counts and runtime paths.
const limit=80;
const kinds=['program','collection','calculator','faq','table','filter','contact','choice','wizard','configurator'];
const aspects=new Set(['program-results','program-dependencies','program-layout','program-transfer','title','fields','formula','condition','visibility-link','result-label','definition','faq-content','faq-mode','table-columns','table-rows','table-sorting','filter-entries','filter-pagination','form-definition','choice-options','wizard-steps','runtime-connection','added','removed']);
const runtime={program:'xs-program.js',calculator:'xs-calculation.js',table:'xs-table-sort.js',filter:'xs-filter.js',wizard:'xs-wizard.js',configurator:'xs-configurator.js'};
const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
const pathOk=p=>typeof p==='string'&&p.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(p);
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(s);
const nameOk=s=>typeof s==='string'&&s.trim().length>0&&s.length<=200&&!/[<>\u0000-\u001f]/u.test(s);
const predicate=c=>!!c&&Object.keys(c).length===3&&typeof c.field==='string'&&/^[a-z][a-z0-9_]{0,23}$/.test(c.field)&&['>=','>','<=','<','==','!='].includes(c.compare)&&typeof c.threshold==='number'&&Number.isFinite(c.threshold)&&Math.abs(c.threshold)<=1e9;
const cond=c=>predicate(c)||!!c&&Object.keys(c).length===2&&['all','any'].includes(c.mode)&&Array.isArray(c.conditions)&&c.conditions.length===2&&c.conditions.every(predicate)&&!['field','compare','threshold'].every(k=>c.conditions[0][k]===c.conditions[1][k]);
const adjustment=a=>!!a&&Object.keys(a).length===3&&['discount','surcharge'].includes(a.kind)&&['percent','amount'].includes(a.unit)&&typeof a.amount==='number'&&Number.isFinite(a.amount)&&a.amount>0&&a.amount<=1e9&&!(a.kind==='discount'&&a.unit==='percent'&&a.amount>100);
const copyAdjustment=a=>({kind:a.kind,unit:a.unit,amount:a.amount});
const copyPredicate=c=>({field:c.field,compare:c.compare,threshold:c.threshold});
const copyCondition=c=>c.conditions?{mode:c.mode,conditions:c.conditions.map(copyPredicate)}:copyPredicate(c);
const unique=(a,f)=>new Set(a.map(f)).size===a.length;
const key=r=>JSON.stringify([r.path,r.kind,r.id]);
export function checkedFunctionalImpact(raw,before,after){
 if(raw===undefined)return null;const invalid=()=>{throw Error('Invalid functional impact report')};
 const countKeys=['beforeCount','afterCount','unchangedDefinitionCount','changedCount','relationshipCount','runtimeEffectCount','capabilityChangeCount','reviewPageCount','beforeIssueCount','afterIssueCount','newIssueCount'];
 if(!raw||raw.version!==1||raw.method!=='static-functional'||countKeys.some(k=>!integer(raw[k]))||raw.newIssueCount!==0||raw.afterIssueCount>raw.beforeIssueCount||typeof raw.complete!=='boolean'||typeof raw.truncated!=='boolean')invalid();
 const counts=[['changes','changedCount'],['relationships','relationshipCount'],['runtimeEffects','runtimeEffectCount'],['capabilityChanges','capabilityChangeCount'],['reviewPages','reviewPageCount']];
 if(counts.some(([k,n])=>!Array.isArray(raw[k])||raw[k].length!==Math.min(limit,raw[n]))||raw.truncated!==counts.some(([,n])=>raw[n]>limit)||raw.complete!==(raw.beforeIssueCount===0&&raw.afterIssueCount===0&&!raw.truncated))invalid();
 const pageIn=(files,p)=>pathOk(p)&&Object.hasOwn(files,p);
 const refIn=(r,files)=>r&&pageIn(files,r.path)&&kinds.includes(r.kind)&&idOk(r.id)&&nameOk(r.title)&&typeof files[r.path]==='string'&&files[r.path].includes('id="'+r.id+'"');
 const refEither=r=>refIn(r,before)||refIn(r,after);
 const copied=r=>({path:r.path,kind:r.kind,id:r.id,title:r.title});
 for(const c of raw.changes){
  if(!refEither(c)||!['added','removed','updated'].includes(c.change)||!Array.isArray(c.aspects)||!c.aspects.length||c.aspects.length>aspects.size||!unique(c.aspects,x=>x)||c.aspects.some(a=>!aspects.has(a)))invalid();
  if(c.change==='added'&&(!refIn(c,after)||c.aspects.length!==1||c.aspects[0]!=='added')||c.change==='removed'&&(!refIn(c,before)||c.aspects.length!==1||c.aspects[0]!=='removed')||c.change==='updated'&&(!refIn(c,before)||!refIn(c,after)||c.aspects.some(a=>a==='added'||a==='removed')))invalid();
  if(before[c.path]===after[c.path]&&!(c.aspects.includes('runtime-connection')&&runtime[c.kind]&&(before[runtime[c.kind]]!==after[runtime[c.kind]]||c.kind==='program'&&Object.keys(after).some(p=>before[p]!==after[p])||c.kind==='filter'&&filterPaginationStyleRestored(before,after)&&/data-xs-filter-page-size="(?:[1-9]|1[0-2])"/.test(after[c.path].slice(after[c.path].indexOf('id="'+c.id+'"'),after[c.path].indexOf('</section>',after[c.path].indexOf('id="'+c.id+'"')))))))invalid();
  const pc=c.paginationChange,validSize=n=>n===null||Number.isInteger(n)&&n>=1&&n<=12;
  const sourceSize=(files,r)=>{const html=files[r.path],i=html.indexOf('id="'+r.id+'"'),end=html.indexOf('</section>',i);if(i<0||end<0)return undefined;const v=/data-xs-filter-page-size="([0-9]+)"/.exec(html.slice(i,end));return v?Number(v[1]):null};
  if((pc!==undefined)!==(c.kind==='filter'&&c.aspects.includes('filter-pagination'))||pc!==undefined&&(!pc||Object.keys(pc).length!==2||!validSize(pc.before)||!validSize(pc.after)||pc.before===pc.after||sourceSize(before,c)!==pc.before||sourceSize(after,c)!==pc.after))invalid();
  const cc=c.conditionChange;
  const ac=c.adjustmentChange;if(ac!==undefined&&(c.kind!=='calculator'||!c.aspects.includes('formula')||!ac||Object.keys(ac).length!==2||ac.before!==null&&!adjustment(ac.before)||ac.after!==null&&!adjustment(ac.after)||JSON.stringify(ac.before)===JSON.stringify(ac.after)))invalid();
  if((cc!==undefined)!==(c.kind==='calculator'&&c.aspects.includes('condition'))||cc!==undefined&&(!cc||Object.keys(cc).length!==2||cc.before!==null&&!cond(cc.before)||cc.after!==null&&!cond(cc.after)||JSON.stringify(cc.before)===JSON.stringify(cc.after)))invalid();
 }
 if(!unique(raw.changes,key))invalid();
 for(const r of raw.relationships){
  if(!r||!refEither(r.controller)||!refEither(r.target)||r.controller.kind!=='calculator'||!['faq','table'].includes(r.target.kind)||r.controller.path!==r.target.path||!['attached','detached','condition-changed','target-definition-changed'].includes(r.effect)||!cond(r.condition))invalid();
  const files=r.effect==='detached'?before:after;
  if(!refIn(r.controller,files)||!refIn(r.target,files)||(r.effect==='condition-changed')!==Object.hasOwn(r,'previousCondition')||r.previousCondition!==undefined&&(!cond(r.previousCondition)||JSON.stringify(r.previousCondition)===JSON.stringify(r.condition)))invalid();
 }
 if(!unique(raw.relationships,r=>JSON.stringify([key(r.controller),key(r.target),r.effect])))invalid();
 for(const r of raw.runtimeEffects)if(!refIn(r,before)||!refIn(r,after)||runtime[r.kind]!==r.runtime||before[r.runtime]===after[r.runtime])invalid();
 if(!unique(raw.runtimeEffects,key))invalid();
 for(const r of raw.capabilityChanges)if(!r||!['contact','booking','catalog'].includes(r.feature)||!['added','removed'].includes(r.change)||!pageIn(r.change==='added'?after:before,r.path)||before[r.path]===after[r.path])invalid();
 if(!unique(raw.capabilityChanges,r=>JSON.stringify([r.path,r.feature])))invalid();
 const review=new Set([...raw.changes.map(r=>r.path),...raw.relationships.flatMap(r=>[r.controller.path,r.target.path]),...raw.runtimeEffects.map(r=>r.path),...raw.capabilityChanges.map(r=>r.path)]);
 if(!unique(raw.reviewPages,x=>x)||raw.reviewPages.some(p=>!pageIn(before,p)&&!pageIn(after,p))||!raw.truncated&&(review.size!==raw.reviewPages.length||raw.reviewPages.some(p=>!review.has(p))))invalid();
 if(!raw.truncated){const count=kind=>raw.changes.filter(r=>r.change===kind).length;if(raw.beforeCount!==raw.unchangedDefinitionCount+count('removed')+count('updated')||raw.afterCount!==raw.unchangedDefinitionCount+count('added')+count('updated'))invalid()}
 return {version:1,method:'static-functional',complete:raw.complete,truncated:raw.truncated,...Object.fromEntries(countKeys.map(k=>[k,raw[k]])),changes:raw.changes.map(c=>({...copied(c),change:c.change,aspects:[...c.aspects],...(c.paginationChange?{paginationChange:{before:c.paginationChange.before,after:c.paginationChange.after}}:{}),...(c.conditionChange?{conditionChange:{before:c.conditionChange.before?copyCondition(c.conditionChange.before):null,after:c.conditionChange.after?copyCondition(c.conditionChange.after):null}}:{}),...(c.adjustmentChange?{adjustmentChange:{before:c.adjustmentChange.before?copyAdjustment(c.adjustmentChange.before):null,after:c.adjustmentChange.after?copyAdjustment(c.adjustmentChange.after):null}}:{})})),relationships:raw.relationships.map(r=>({controller:copied(r.controller),target:copied(r.target),effect:r.effect,condition:copyCondition(r.condition),...(r.previousCondition?{previousCondition:copyCondition(r.previousCondition)}:{})})),runtimeEffects:raw.runtimeEffects.map(r=>({...copied(r),runtime:r.runtime})),capabilityChanges:raw.capabilityChanges.map(({path,feature,change})=>({path,feature,change})),reviewPages:[...raw.reviewPages]};
}
const names={program:'Interactive program',collection:'Data collection',calculator:'Calculator',faq:'FAQ',table:'Table',filter:'Filter list',contact:'Contact form',choice:'Option selector',wizard:'Step-by-step guide',configurator:'Package configurator',booking:'Reservations',catalog:'Catalog'};
const changes={'program-results':'Program results','program-dependencies':'Program dependencies','program-layout':'Program layout','program-transfer':'Cross-page transfer',title:'Title',fields:'Inputs',formula:'Formula',condition:'Condition','visibility-link':'Visibility link','result-label':'Result label',definition:'Definition','faq-content':'FAQ content','faq-mode':'FAQ behavior','table-columns':'Table columns','table-rows':'Table rows','table-sorting':'Table sorting','filter-entries':'Filter entries','filter-pagination':'Items per page','form-definition':'Form definition','choice-options':'Selector options','wizard-steps':'Guide steps','runtime-connection':'Runtime connection',added:'Added',removed:'Removed'};
const relation={attached:'Visibility link added',detached:'Visibility link removed','condition-changed':'Linked condition changed','target-definition-changed':'Controlled component changed'};
const conditionText=c=>c?(c.conditions?c.conditions.map(x=>conditionText(x)).join(c.mode==='all'?' AND ':' OR '):c.field+' '+c.compare+' '+c.threshold):null;
export function functionalImpactLines(report,t){
 if(!report)return [];
 const render=r=>t(names[r.kind])+': '+r.title+' ('+r.path+')',condition=c=>conditionText(c)??t('No condition'),business=a=>a?t(a.kind==='discount'?'Discount':'Surcharge')+' '+a.amount+(a.unit==='percent'?'%':' ('+t('Fixed amount')+')'):t('No adjustment');
 return [
  t('Functional impact before approval')+': '+report.changedCount+' '+t('Changed definitions')+' · '+report.relationshipCount+' '+t('Linked effects')+' · '+report.runtimeEffectCount+' '+t('Shared runtime effects'),
  ...report.changes.flatMap(c=>[render(c)+' — '+c.aspects.map(a=>t(changes[a])).join(', '),...(c.paginationChange?[t('Items per page')+': '+(c.paginationChange.before??t('All entries'))+' → '+(c.paginationChange.after??t('All entries'))]:[]),...(c.conditionChange?[t('Condition')+': '+condition(c.conditionChange.before)+' → '+condition(c.conditionChange.after)]:[]),...(c.adjustmentChange?[t('Business adjustment')+': '+business(c.adjustmentChange.before)+' → '+business(c.adjustmentChange.after)]:[])]),
  ...report.relationships.map(r=>t(relation[r.effect])+': '+r.controller.title+' → '+r.target.title+' ('+r.target.path+') · '+(r.previousCondition?condition(r.previousCondition)+' → ':'')+condition(r.condition)),
  ...report.runtimeEffects.map(r=>t('Uses changed runtime')+': '+render(r)+' · '+r.runtime),
  ...report.capabilityChanges.map(r=>t('Source capability')+': '+t(names[r.feature])+' · '+t(changes[r.change])+' ('+r.path+')'),
  t('Known definitions unchanged')+': '+report.unchangedDefinitionCount,
  t('Affected functional pages')+': '+(report.reviewPages.join(', ')||t('None')),
  ...(report.complete?[]:[t('Functional analysis is incomplete; review remaining source.')]),
  t('Static analysis of known generated functions only. Runtime testing is separate.')
 ];
}
