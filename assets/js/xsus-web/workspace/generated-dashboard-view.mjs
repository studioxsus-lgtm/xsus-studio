import {checkedGeneratedApis,checkedApiResponse} from './generated-api-view.mjs?v=160';
import {checkedReportResponse} from './backend-report-view.mjs?v=156';
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const key=v=>typeof v==='string'&&/^[a-z][a-z0-9_]{0,23}$/u.test(v)&&!['constructor','prototype'].includes(v);
const cid=v=>typeof v==='string'&&/^[a-f0-9]{24}$/u.test(v);
const slug=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const title=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=80&&!/[<>|\u0000-\u001f]/u.test(v);
const named=v=>key(v.key)&&title(v.title)&&slug(v.title)===v.key;
export function checkedGeneratedDashboards(data){
 checkedGeneratedApis(data);
 const defs=data.generatedDashboards;if(defs===undefined)return true;
 if(!Array.isArray(defs)||!defs.length||defs.length>2||new Set(defs.map(d=>d?.key)).size!==defs.length)throw Error('Invalid dashboard response');
 for(const d of defs){
  if(!exact(d,['key','title','widgets','active'])||!named(d)||typeof d.active!=='boolean'||!Array.isArray(d.widgets)||!d.widgets.length||d.widgets.length>6||new Set(d.widgets.map(w=>w?.key)).size!==d.widgets.length)throw Error('Invalid dashboard response');
  const matches=d.widgets.map(w=>{
   if(!w||!named(w))throw Error('Invalid dashboard response');
   if(w.kind==='table'){if(!exact(w,['key','title','kind','apiKey'])||!key(w.apiKey))throw Error('Invalid dashboard response');return !!data.generatedApis?.some(a=>a.key===w.apiKey&&a.active)}
   if(!['metric','chart'].includes(w.kind)||!exact(w,['key','title','kind','collectionId','reportId'])||!cid(w.collectionId)||!key(w.reportId))throw Error('Invalid dashboard response');
   const c=data.collections.find(x=>x.id===w.collectionId&&x.active&&x.schema.access==='private'),r=c?.schema.reports?.find(r=>r.id===w.reportId);
   return !!r&&(w.kind==='metric'?r.groupBy===null:r.groupBy!==null);
  });
  if(matches.every(Boolean)!==d.active)throw Error('Invalid dashboard response');
 }
 return true
}
export function checkedDashboardResponse(result,data,dashboard){
 checkedGeneratedDashboards(data);
 const {active,...def}=dashboard;
 if(!active||!data.generatedDashboards?.some(d=>JSON.stringify(d)===JSON.stringify(dashboard))||!exact(result,['version','publicAccess','sourceRevision','revision','dashboard','widgets'])||result.version!==1||result.publicAccess!==false||result.sourceRevision!==data.sourceRevision||result.revision!==data.revision||JSON.stringify(result.dashboard)!==JSON.stringify(def)||!Array.isArray(result.widgets)||result.widgets.length!==dashboard.widgets.length)throw Error('Invalid dashboard response');
 for(const [i,w] of dashboard.widgets.entries()){
  const v=result.widgets[i];
  if(w.kind==='table'){
   if(!exact(v,['key','api'])||v.key!==w.key)throw Error('Invalid dashboard response');
   checkedApiResponse(v.api,data,data.generatedApis.find(a=>a.key===w.apiKey),1)
  }else{
   if(!exact(v,['key','report'])||v.key!==w.key)throw Error('Invalid dashboard response');
   const c=data.collections.find(x=>x.id===w.collectionId&&x.active),r=c.schema.reports.find(r=>r.id===w.reportId);
   checkedReportResponse(v.report,data.sourceRevision,data,c,r)
  }
 }
 return result
}
const kinds={metric:'Metric',chart:'Chart',table:'Table'};
const operations={count:'Count',sum:'Sum',average:'Average',minimum:'Minimum',maximum:'Maximum',pending:'Pending',approved:'Approved',rejected:'Rejected',cancelled:'Cancelled',all:'All statuses'};
export function renderGeneratedDashboards({document,data,t,button,onRun,results}){
 if(!data.generatedDashboards?.length)return null;
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy!==undefined)e.textContent=copy;return e};
 const panel=make('section');panel.className='studio-ops-region studio-generated-dashboards';
 panel.append(make('h3',t('Generated dashboards')),make('p',t('Owner only · Verified data from the saved project')));
 for(const d of data.generatedDashboards){
  const card=make('article');card.className='studio-ops-record studio-dashboard';card.dataset.dashboardKey=d.key;
  card.append(make('h4',d.title));
  if(!d.active){card.append(make('p',t('Dashboard unavailable: restore the original data sources.')));panel.append(card);continue}
  if(onRun)card.append(button('Refresh dashboard',()=>onRun(d.key)));
  const result=results.get(d.key);
  if(result)card.append(make('p',t('Dashboard verified')+' · '+t('Data revision')+' '+result.revision));
  else card.append(make('p',t('Refresh to load verified server results.')));
  const grid=make('div');grid.className='studio-dashboard-grid';
  for(const [i,w] of d.widgets.entries()){
   const box=make('section');box.className='studio-dashboard-widget';box.dataset.widgetKey=w.key;box.dataset.widgetKind=w.kind;
   box.append(make('p',t(kinds[w.kind])),make('h5',w.title));
   const v=result?.widgets[i];
   if(w.kind==='table'){
    const a=data.generatedApis.find(x=>x.key===w.apiKey),c=data.collections.find(c=>c.id===a.collectionId);box.append(make('p',a.title+' · '+c.schema.title));
    if(v){const caption=t('Records')+': '+v.api.total+' · '+t('Showing first')+' '+v.api.rows.length;
     box.append(make('p',caption));
     if(!v.api.rows.length)box.append(make('p',t('No matching records')));
     else{const wrap=make('div');wrap.className='studio-dashboard-table';const table=make('table'),head=make('thead'),row=make('tr'),body=make('tbody');table.append(make('caption',w.title));for(const field of a.fields){const th=make('th',c.schema.fields.find(f=>f.key===field)?.label??field);th.scope='col';row.append(th)}head.append(row);table.append(head,body);for(const data of v.api.rows){const tr=make('tr');for(const field of a.fields)tr.append(make('td',String(data[field])));body.append(tr)}wrap.append(table);box.append(wrap)}
    }
   }else{
    const c=data.collections.find(x=>x.id===w.collectionId),r=c.schema.reports.find(x=>x.id===w.reportId),label=k=>c.schema.fields.find(f=>f.key===k)?.label??k;
    box.append(make('p',c.schema.title+' · '+r.title+' · '+t(operations[r.operation])+(r.field?' · '+label(r.field):'')+' · '+t(operations[r.status])));
    if(v&&w.kind==='metric'){const row=v.report.rows[0],value=make('strong',row.value===null?t('Not available'):String(row.value));value.className='studio-dashboard-value';box.append(value,make('p',t('Records')+': '+row.count))}
    if(v&&w.kind==='chart'){
     const f=c.schema.fields.find(f=>f.key===r.groupBy),target=f.type==='reference'?data.collections.find(c=>c.id===f.target):null;
     const max=Math.max(1,...v.report.rows.map(row=>Math.abs(row.value??0))),negative=v.report.rows.some(r=>r.value<0);
     if(negative)box.append(make('p',t('Bar length shows absolute magnitude; signs shown in text.')));
     if(!v.report.rows.length)box.append(make('p',t('No matching records')));
     for(const row of v.report.rows){const label=target?String(target.records.find(r=>r.id===row.group)?.values[f.display]??''):row.group,entry=make('div');entry.className='studio-dashboard-bar';const text=label+': '+(row.value===null?t('Not available'):String(row.value))+' · '+t('Records')+': '+row.count;entry.append(make('p',text));if(row.value!==null){const bar=make('meter');bar.min=0;bar.max=max;bar.value=Math.abs(row.value);bar.setAttribute('aria-label',text);entry.append(bar)}box.append(entry)}
    }
   }
   grid.append(box)
  }
  card.append(grid);panel.append(card)
 }
 return panel
}
