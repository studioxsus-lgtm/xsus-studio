// V15.4: generated, owner-only read models. Report definitions are part of
// the canonical schema; callers cannot supply SQL, expressions or filter code.
const own=(o,k)=>Object.hasOwn(o,k);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k));
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const key=/^[a-z][a-z0-9_]{0,23}$/u;
const title=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=80&&!/[<>\u0000-\u001f]/u.test(s);
const operation=['count','sum','average','minimum','maximum'];
const statuses=['pending','approved','rejected','cancelled','all'];
export function validCollectionReports(schema){
 if(!own(schema,'reports'))return true;
 const r=schema.reports;
 if(schema.access!=='private'||!Array.isArray(r)||r.length<1||r.length>3||new Set(r.map(x=>x?.id)).size!==r.length||new Set(r.map(x=>fold(x?.title))).size!==r.length)return false;
 return r.every(x=>exact(x,['id','title','operation','field','status','groupBy'])&&typeof x.id==='string'&&key.test(x.id)&&!['constructor','prototype'].includes(x.id)&&title(x.title)&&x.id===fold(x.title).replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'')&&operation.includes(x.operation)&&statuses.includes(x.status)&&
  (x.operation==='count'?x.field===null:schema.fields.some(f=>f.key===x.field&&f.required&&['integer','decimal','computed','lookup'].includes(f.type)))&&
  (x.groupBy===null||schema.fields.some(f=>f.key===x.groupBy&&f.required&&['choice','reference'].includes(f.type))));
}
// Reference grouping is an owner-only join on immutable record IDs. Include
// every approved parent, even when it has zero matching child rows. Never
// accept a caller-supplied target, display label, filter, or join expression.
function reportGroups(schema,report,records,collections){
 if(report.groupBy===null)return [null];
 const field=schema.fields.find(f=>f.key===report.groupBy);
 if(field.type==='choice')return field.options;
 const target=collections?.find(c=>c.id===field.target&&c.active);
 const display=target?.schema.fields.find(f=>f.key===field.display);
 if(!target||!display?.required||!['text','email'].includes(display.type)||!target.schema.unique.includes(field.display)||!Array.isArray(target.records)||target.records.length>target.schema.limit)throw Error('Invalid collection report relation');
 const groups=target.records.filter(r=>r.status==='approved').map(r=>r.id);
 const ids=new Set(groups);
 if(ids.size!==groups.length||records.some(r=>!ids.has(r.values[report.groupBy])))throw Error('Invalid collection report relation');
 return groups;
}
export function collectionReportRows(schema,report,records,collections){
 if(!validCollectionReports(schema)||!schema.reports?.some(r=>JSON.stringify(r)===JSON.stringify(report))||!Array.isArray(records)||records.length>schema.limit)throw Error('Invalid collection report');
 const matching=records.filter(r=>report.status==='all'||r.status===report.status);
 const groups=reportGroups(schema,report,records,collections);
 const rounded=n=>{if(!Number.isFinite(n)||Math.abs(n)>250e12)throw Error('Invalid collection report');return Number(n.toPrecision(12))};
 return groups.map(group=>{
  const rows=group===null?matching:matching.filter(r=>r.values[report.groupBy]===group),count=rows.length;
  if(report.operation==='count')return {group,count,value:count};
  const values=rows.map(r=>r.values[report.field]);if(values.some(n=>typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e12))throw Error('Invalid collection report');
  const sum=values.reduce((a,b)=>a+b,0);
  const value=report.operation==='sum'?rounded(sum):!count?null:report.operation==='average'?rounded(sum/count):report.operation==='minimum'?rounded(Math.min(...values)):rounded(Math.max(...values));
  return {group,count,value};
 });
}
export function ownerCollectionReports(data){
 if(!Array.isArray(data.collections))return data;
 if(!data.collections.some(c=>c.active&&c.schema.reports?.length))return data;
 return {...data,backendReportVersion:1,collections:data.collections.map(c=>c.active&&c.schema.reports?.length?{...c,reports:c.schema.reports.map(r=>({id:r.id,rows:collectionReportRows(c.schema,r,c.records,data.collections)}))}:c)};
}
export function singleCollectionReport(data,collectionId,reportId,sourceRevision){
 const c=data.collections.find(x=>x.id===collectionId&&x.active&&x.schema.access==='private');
 const report=c?.schema.reports?.find(r=>r.id===reportId);if(!report)throw Error('Not found');
 return {version:1,publicAccess:false,sourceRevision,revision:data.revision,collectionId,report,rows:collectionReportRows(c.schema,report,c.records,data.collections)};
}
