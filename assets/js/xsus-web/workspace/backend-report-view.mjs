// Verify the owner-only result against the saved contract and current
// authenticated rows before displaying any server aggregate.
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=s=>typeof s==='string'&&/^[a-z][a-z0-9_]{0,23}$/.test(s)&&!['constructor','prototype'].includes(s);
const slug=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const operations=['count','sum','average','minimum','maximum'],statuses=['pending','approved','rejected','cancelled','all'];
export function validReportDefinitions(schema){
 if(schema.reports===undefined)return true;
 const defs=schema.reports;
 return schema.access==='private'&&Array.isArray(defs)&&defs.length>0&&defs.length<=3&&new Set(defs.map(r=>r?.id)).size===defs.length&&defs.every(r=>exact(r,['id','title','operation','field','status','groupBy'])&&id(r.id)&&typeof r.title==='string'&&r.title===r.title.trim()&&r.title.length>0&&r.title.length<=80&&!/[<>\u0000-\u001f]/u.test(r.title)&&slug(r.title)===r.id&&operations.includes(r.operation)&&statuses.includes(r.status)&&(r.operation==='count'?r.field===null:schema.fields.some(f=>f.key===r.field&&f.required&&['integer','decimal','computed','lookup'].includes(f.type)))&&(r.groupBy===null||schema.fields.some(f=>f.key===r.groupBy&&f.required&&['choice','reference'].includes(f.type))));
}
function relationGroups(data,c,r){
 const field=c.schema.fields.find(f=>f.key===r.groupBy);
 if(field?.type!=='reference')return null;
 const parent=data.collections.find(x=>x.id===field.target&&x.active),display=parent?.schema.fields.find(f=>f.key===field.display);
 if(!parent||!display?.required||!['text','email'].includes(display.type)||!parent.schema.unique.includes(field.display)||!Array.isArray(parent.records)||parent.records.length>parent.schema.limit)throw Error('Invalid collection report');
 const groups=parent.records.filter(x=>x.status==='approved'),labels=new Map(groups.map(x=>[x.id,x.values[field.display]]));
 if(labels.size!==groups.length||groups.some(x=>typeof labels.get(x.id)!=='string')||c.records.some(x=>!labels.has(x.values[r.groupBy])))throw Error('Invalid collection report');
 return labels;
}
function expectedRows(data,c,r){
 const relation=relationGroups(data,c,r);
 const groups=r.groupBy===null?[null]:relation?[...relation.keys()]:c.schema.fields.find(f=>f.key===r.groupBy).options;
 return groups.map(group=>{
  const records=c.records.filter(x=>(r.status==='all'||x.status===r.status)&&(group===null||x.values[r.groupBy]===group)),count=records.length;
  if(r.operation==='count')return {group,count,value:count};
  const numbers=records.map(x=>x.values[r.field]);if(numbers.some(x=>typeof x!=='number'||!Number.isFinite(x)||Math.abs(x)>1e12))throw Error('Invalid collection report');
  const sum=numbers.reduce((a,b)=>a+b,0),n=r.operation==='sum'?sum:count===0?null:r.operation==='average'?sum/count:r.operation==='minimum'?Math.min(...numbers):Math.max(...numbers);
  return {group,count,value:n===null?null:Number(n.toPrecision(12))};
 });
}
const matches=(actual,expected)=>Array.isArray(actual)&&actual.length===expected.length&&actual.every((r,i)=>exact(r,['group','count','value'])&&r.group===expected[i].group&&r.count===expected[i].count&&r.value===expected[i].value);
export function checkedBackendReports(data,c){
 if(!validReportDefinitions(c.schema))throw Error('Invalid collection report');
 if(!c.active||!c.schema.reports?.length){if(c.reports!==undefined)throw Error('Invalid collection report');return true}
 if(data.backendReportVersion!==1||!Array.isArray(c.reports)||c.reports.length!==c.schema.reports.length)throw Error('Invalid collection report');
 for(const [i,def] of c.schema.reports.entries()){
  const r=c.reports[i];if(!exact(r,['id','rows'])||r.id!==def.id||!matches(r.rows,expectedRows(data,c,def)))throw Error('Invalid collection report');
 }
 return true;
}
export function checkedReportResponse(result,sourceRevision,data,c,r){
 if(!exact(result,['version','publicAccess','sourceRevision','revision','collectionId','report','rows'])||result.version!==1||result.publicAccess!==false||result.sourceRevision!==sourceRevision||result.revision!==data.revision||result.collectionId!==c.id||!exact(result.report,['id','title','operation','field','status','groupBy'])||JSON.stringify(result.report)!==JSON.stringify(r)||!matches(result.rows,expectedRows(data,c,r)))throw Error('Invalid collection report');
 return result;
}
const names={count:'Count',sum:'Sum',average:'Average',minimum:'Minimum',maximum:'Maximum',pending:'Pending',approved:'Approved',rejected:'Rejected',cancelled:'Cancelled',all:'All statuses'};
export function renderBackendReports({document,data,c,t,button,onRun}){
 if(!c.active||!c.reports?.length)return null;
 const make=(tag,copy)=>{const el=document.createElement(tag);if(copy!==undefined)el.textContent=copy;return el};
 const panel=make('div');panel.className='studio-ops-record studio-backend-reports';
 panel.append(make('h4',t('Server reports')));
 const label=k=>c.schema.fields.find(f=>f.key===k)?.label??k;
 for(const def of c.schema.reports){
  const card=make('article');card.className='studio-ops-record';card.dataset.reportId=def.id;
  card.append(make('strong',def.title),make('p',t(names[def.operation])+(def.field?' · '+label(def.field):'')+' · '+t(names[def.status])+(def.groupBy?' · '+t('Grouped by')+' '+label(def.groupBy):'')));
  const result=c.reports.find(r=>r.id===def.id),relation=relationGroups(data,c,def);
  for(const row of result.rows){const p=make('p',(relation?relation.get(row.group):row.group??t('Result'))+': '+(row.value===null?t('Not available'):String(row.value))+' · '+t('Records')+': '+row.count);p.dataset.reportGroup=row.group??'';card.append(p)}
  if(onRun)card.append(button('Run server report',()=>onRun(c.id,def.id)));
  panel.append(card);
 }
 return panel;
}
