// V17.6: owner dashboards bind named report and API contracts, never accept
// client-defined filters, calculation code, or cross-project data sources.
import {collectionSourceState,schemaFingerprint} from './collection-source.mjs';
import {generatedApiAnalysis,apiPage} from './generated-apis.mjs';
import {singleCollectionReport} from './collection-reports.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const slug=v=>fold(v).replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const key=v=>typeof v==='string'&&/^[a-z][a-z0-9_]{0,23}$/u.test(v)&&!['constructor','prototype'].includes(v);
const title=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=80&&!/[<>|\u0000-\u001f]/u.test(v);
const cid=v=>typeof v==='string'&&/^[a-f0-9]{24}$/u.test(v);
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const grammar={
 en:{cue:/^(?:(?:private|public|owner) dashboard|dashboard\s*[":])/iu,head:/^Private dashboard\s+"([^"]+)"\s*:\s*(.+)$/iu,report:/^(metric|chart)\s+"([^"]+)"\s+from report\s+"([^"]+)"\s+in collection\s+"([^"]+)"$/iu,table:/^table\s+"([^"]+)"\s+from API\s+"([^"]+)"$/iu,kinds:{metric:'metric',chart:'chart'},question:'Declare a private dashboard with a unique quoted name and 1–6 named metrics, charts or tables. Metrics require ungrouped reports, charts grouped reports, and tables existing private APIs.'},
 sq:{cue:/^(?:panel (?:privat|publik|i pronarit)|panel\s*[":])/iu,head:/^Panel privat\s+"([^"]+)"\s*:\s*(.+)$/iu,report:/^(tregues|grafik)\s+"([^"]+)"\s+nga raporti\s+"([^"]+)"\s+në koleksionin\s+"([^"]+)"$/iu,table:/^tabelë\s+"([^"]+)"\s+nga API\s+"([^"]+)"$/iu,kinds:{tregues:'metric',grafik:'chart'},question:'Deklaro panel privat me emër unik dhe 1–6 tregues, grafikë ose tabela të emërtuara. Treguesit lidhen me raporte pa grupim, grafikët me raporte të grupuara, tabelat me API private ekzistuese.'},
 fr:{cue:/^(?:tableau de bord (?:privé|public|propriétaire)|tableau de bord\s*[":])/iu,head:/^Tableau de bord privé\s+"([^"]+)"\s*:\s*(.+)$/iu,report:/^(indicateur|graphique)\s+"([^"]+)"\s+du rapport\s+"([^"]+)"\s+dans la collection\s+"([^"]+)"$/iu,table:/^tableau\s+"([^"]+)"\s+de l'API\s+"([^"]+)"$/iu,kinds:{indicateur:'metric',graphique:'chart'},question:'Déclarez un tableau de bord privé avec un nom unique et 1–6 indicateurs, graphiques ou tableaux nommés. Les indicateurs utilisent des rapports non groupés, les graphiques des rapports groupés et les tableaux des API privées existantes.'}
};
export const dashboardClarification=l=>({status:'clarification_required',questions:[grammar[l].question],executable:false,publicationAuthorized:false});
export function parseGeneratedDashboards(prompt,l){
 const g=grammar[l],defs=[],rest=[];
 for(const raw of prompt.split(/\r?\n/u)){
  const line=raw.trim().replace(/^[-*]\s+/u,'');if(!g.cue.test(line)){rest.push(raw);continue}
  try{
   const m=g.head.exec(line);if(!m||!title(m[1])||!key(slug(m[1]))||defs.length>=2||defs.some(d=>d.key===slug(m[1])))throw Error();
   const widgets=m[2].replace(/\.$/u,'').split('|').map(s=>{
    const a=g.report.exec(s.trim()),b=g.table.exec(s.trim());if(a){if(![a[2],a[3],a[4]].every(title)||!key(slug(a[2])))throw Error();return {kind:g.kinds[fold(a[1])],key:slug(a[2]),title:a[2],report:a[3],collection:a[4]}}
    if(b&&title(b[1])&&title(b[2])&&key(slug(b[1])))return {kind:'table',key:slug(b[1]),title:b[1],api:b[2]};throw Error()
   });
   if(!widgets.length||widgets.length>6||new Set(widgets.map(w=>w.key)).size!==widgets.length)throw Error();
   defs.push({key:slug(m[1]),title:m[1],widgets});
  }catch{return dashboardClarification(l)}
 }
 return {prompt:defs.length?rest.join('\n'):prompt,defs}
}
export function normalizeGeneratedDashboards(raw){
 if(!Array.isArray(raw)||!raw.length||raw.length>2||new Set(raw.map(x=>x?.key)).size!==raw.length)throw Error('Invalid dashboard contract');
 return raw.map(d=>{
  if(!exact(d,['key','title','widgets'])||!key(d.key)||!title(d.title)||slug(d.title)!==d.key||!Array.isArray(d.widgets)||!d.widgets.length||d.widgets.length>6||new Set(d.widgets.map(w=>w?.key)).size!==d.widgets.length)throw Error('Invalid dashboard contract');
  const widgets=d.widgets.map(w=>{
   const base=['key','title','kind'];
   if(!key(w?.key)||!title(w.title)||slug(w.title)!==w.key)throw Error('Invalid dashboard contract');
   if(w.kind==='table'){if(!exact(w,[...base,'apiKey'])||!key(w.apiKey))throw Error('Invalid dashboard contract');return {key:w.key,title:w.title,kind:w.kind,apiKey:w.apiKey}}
   if(!['metric','chart'].includes(w.kind)||!exact(w,[...base,'collectionId','reportId'])||!cid(w.collectionId)||!key(w.reportId))throw Error('Invalid dashboard contract');
   return {key:w.key,title:w.title,kind:w.kind,collectionId:w.collectionId,reportId:w.reportId}
  });return {key:d.key,title:d.title,widgets}
 });
}
const matches=(w,c)=>{const r=c?.schema.reports?.find(r=>r.id===w.reportId);return !!r&&c.schema.access==='private'&&(w.kind==='metric'?r.groupBy===null:r.groupBy!==null)};
export function compileGeneratedDashboards(defs,plans,apis,l){
 if(!defs.length)return [];
 try{return normalizeGeneratedDashboards(defs.map(d=>({key:d.key,title:d.title,widgets:d.widgets.map(w=>{
  const base={key:w.key,title:w.title,kind:w.kind};
  if(w.kind==='table'){const found=apis.filter(a=>fold(a.title)===fold(w.api));if(found.length!==1)throw Error();return {...base,apiKey:found[0].key}}
  const found=plans.filter(p=>fold(p.schema.title)===fold(w.collection));if(found.length!==1||found[0].schema.access!=='private')throw Error();
  const c=found[0],r=c.schema.reports?.filter(r=>fold(r.title)===fold(w.report));if(r?.length!==1)throw Error();
  const widget={...base,collectionId:schemaFingerprint(c.schema),reportId:r[0].id};if(!matches(widget,c))throw Error();return widget
 })})))}catch{return dashboardClarification(l)}
}
export function generatedDashboardAnalysis(files,dashboards,apis=[]){
 const defs=normalizeGeneratedDashboards(dashboards),state=collectionSourceState(files),activeApis=apis.length?generatedApiAnalysis(files,apis):[];
 return defs.map(d=>({...d,active:state.ok&&d.widgets.every(w=>w.kind==='table'?activeApis.some(a=>a.key===w.apiKey&&a.active):matches(w,state.records.find(r=>r.id===w.collectionId)))}));
}
export function dashboardSnapshot(data,dashboard,apis,sourceRevision){
 const widgets=dashboard.widgets.map(w=>{
  if(w.kind==='table'){const a=apis.find(a=>a.key===w.apiKey&&a.active);if(!a)throw Error('Not found');const {active,...def}=a;return {key:w.key,api:apiPage(data,def,1,sourceRevision)}}
  const c=data.collections.find(c=>c.id===w.collectionId&&c.active);if(!matches(w,c))throw Error('Not found');
  return {key:w.key,report:singleCollectionReport(data,w.collectionId,w.reportId,sourceRevision)}
 });
 return {version:1,publicAccess:false,sourceRevision,revision:data.revision,dashboard,widgets}
}
