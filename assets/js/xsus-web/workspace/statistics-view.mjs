// Owner-only statistics. No external trackers, visitor identifiers or synthetic values.
const words={
 'Website statistics':['Statistikat e website-it','Statistiques du site'],
 'Period (UTC)':['Periudha (UTC)','Période (UTC)'],
 'Last 7 days':['7 ditët e fundit','7 derniers jours'],
 'Last 30 days':['30 ditët e fundit','30 derniers jours'],
 'Public page views':['Hapje të faqeve publike','Consultations des pages publiques'],
 'Saved contact requests':['Mesazhe të ruajtura','Messages enregistrés'],
 'Saved reservations':['Rezervime të ruajtura','Réservations enregistrées'],
 'Saved orders':['Porosi të ruajtura','Commandes enregistrées'],
 'Most viewed pages':['Faqet më të hapura','Pages les plus consultées'],
 'Daily page views':['Hapjet sipas ditëve','Consultations quotidiennes'],
 'Page':['Faqja','Page'],
 'Views':['Hapje','Consultations'],
 'Date (UTC)':['Data (UTC)','Date (UTC)'],
 'No public page views recorded yet.':['Ende nuk janë regjistruar hapje të faqeve publike.','Aucune consultation publique enregistrée pour le moment.'],
 'No recorded page views in this period.':['Nuk ka hapje të regjistruara në këtë periudhë.','Aucune consultation enregistrée durant cette période.'],
 'Not recorded':['Pa regjistrim','Non enregistré'],
 'First recorded day (UTC)':['Dita e parë e regjistruar (UTC)','Premier jour enregistré (UTC)'],
 'Website is not currently published. Only public pages can record views.':['Website-i nuk është aktualisht i publikuar. Vetëm faqet publike regjistrojnë hapje.','Le site n’est pas actuellement publié. Seules les pages publiques enregistrent des consultations.'],
 'Counts completed public HTML requests, including repeats and bots, not unique visitors. The statistics store no IP addresses, cookies or visitor identifiers.':['Numëron kërkesat e përfunduara për faqet publike, përfshirë rifreskimet dhe robotët, jo vizitorë unikë. Statistikat nuk ruajnë adresa IP, cookies apo identifikues vizitorësh.','Compte les requêtes HTML publiques terminées, y compris les répétitions et les robots, pas les visiteurs uniques. Les statistiques ne stockent ni adresses IP, ni cookies, ni identifiants de visiteurs.'],
 'Counts only requests still saved in this period, including manual entries. Deleted records are excluded.':['Numërohen vetëm kërkesat ende të ruajtura në këtë periudhë, përfshirë ato manuale. Rekordet e fshira nuk përfshihen.','Compte uniquement les demandes encore enregistrées durant cette période, y compris les saisies manuelles. Les enregistrements supprimés sont exclus.'],
 'Some views could not be recorded. Counts may be incomplete.':['Disa hapje nuk u regjistruan. Numrat mund të jenë të paplotë.','Certaines consultations n’ont pas pu être enregistrées. Les chiffres peuvent être incomplets.'],
 'Views without page attribution (storage limit)':['Hapje pa identifikim të faqes (kufiri i ruajtjes)','Consultations sans page attribuée (limite de stockage)'],
 'Loading statistics…':['Po ngarkohen statistikat…','Chargement des statistiques…'],
 'Statistics could not be verified. Refresh data to retry.':['Statistikat nuk u verifikuan. Rifresko të dhënat për të riprovuar.','Les statistiques n’ont pas pu être vérifiées. Actualisez les données pour réessayer.']
};
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const num=n=>Number.isSafeInteger(n)&&n>=0;
const keys=['contacts','reservations','orders'];
const pathOk=p=>typeof p==='string'&&p.length<=220&&/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(p);
function periodOk(p,n,firstDay){
 if(!p||!Array.isArray(p.days)||p.days.length!==n||!num(p.views)||!num(p.unattributed)||p.unattributed>p.views||!p.requests||!keys.every(k=>num(p.requests[k]))||!Array.isArray(p.topPages)||p.topPages.length>10||new Set(p.topPages.map(x=>x.path)).size!==p.topPages.length||p.topPages.some(x=>!pathOk(x.path)||!num(x.views)||x.views===0))return false;
 if(p.days.some((d,i)=>!validDate(d.date)||(i&&Date.parse(d.date+'T00:00:00Z')-Date.parse(p.days[i-1].date+'T00:00:00Z')!==86400000)||(firstDay===null||d.date<firstDay?d.views!==null:!num(d.views))||!keys.every(k=>num(d[k]))))return false;
 return p.days.reduce((a,d)=>a+(d.views??0),0)===p.views&&keys.every(k=>p.days.reduce((a,d)=>a+d[k],0)===p.requests[k])&&p.topPages.reduce((a,x)=>a+x.views,p.unattributed)<=p.views;
}
export function checkStatistics(d,id){
 if(!d||d.projectId!==id||d.publicAccess!==false||typeof d.published!=='boolean'||typeof d.complete!=='boolean'||d.metric!=='successful-public-html-get'||!(d.firstDay===null||validDate(d.firstDay))||!periodOk(d.periods?.[7],7,d.firstDay)||!periodOk(d.periods?.[30],30,d.firstDay)||JSON.stringify(d.periods[7].days)!==JSON.stringify(d.periods[30].days.slice(-7)))throw Error('Invalid statistics');
 return d
}
export function mountWebsiteStatistics({document,container,app}){
 if(!app?.analytics?.get)return {available:false,refresh(){},reset(){},translate(){},dispose(){}};
 const t=k=>(document.documentElement.lang==='sq'?words[k]?.[0]:document.documentElement.lang==='fr'?words[k]?.[1]:k)??k;
 const make=(tag,copy)=>{const el=document.createElement(tag);if(copy){el.dataset.statsCopy=copy;el.textContent=t(copy)}return el};
 const heading=make('h3','Website statistics'),note=make('p','Counts completed public HTML requests, including repeats and bots, not unique visitors. The statistics store no IP addresses, cookies or visitor identifiers.');
 const select=make('select'),label=make('label'),period=make('span','Period (UTC)');for(const [v,k] of [[7,'Last 7 days'],[30,'Last 30 days']]){const opt=make('option',k);opt.value=String(v);select.append(opt)}label.className='studio-stats-period';label.append(period,select);
 const status=make('p');status.setAttribute('role','status');const details=make('div');details.className='studio-stats-content';container.append(heading,note,label,status,details);
 let state=null,epoch=0,busy=false,disposed=false,error=false;
 const format=n=>new Intl.NumberFormat(document.documentElement.lang||'en').format(n);
 function metric(label,value){const a=make('article');a.className='studio-ops-metric';const number=make('strong');number.textContent=value===null?t('Not recorded'):format(value);a.append(make('span',label),number);return a}
 function table(title,columns,rows){const wrap=make('div');wrap.className='studio-stats-table-wrap';const table=make('table'),caption=make('caption',title),head=make('thead'),hr=make('tr'),body=make('tbody');for(const c of columns){const th=make('th',c);th.scope='col';hr.append(th)}head.append(hr);for(const row of rows){const tr=make('tr');for(const content of row){const cell=make('td');cell.textContent=content;tr.append(cell)}body.append(tr)}table.append(caption,head,body);wrap.append(table);return wrap}
 function render(){status.textContent=busy?t('Loading statistics…'):error?t('Statistics could not be verified. Refresh data to retry.'):'';details.replaceChildren();if(!state)return;const p=state.periods[Number(select.value)];if(!p)return;
  if(!state.published)details.append(make('p','Website is not currently published. Only public pages can record views.'));
  if(!state.complete){const warn=make('p','Some views could not be recorded. Counts may be incomplete.');warn.className='studio-ops-stale';details.append(warn)}
  if(state.firstDay){const first=make('p');first.textContent=t('First recorded day (UTC)')+': '+state.firstDay;details.append(first)}else details.append(make('p','No public page views recorded yet.'));
  const grid=make('div');grid.className='studio-ops-metrics';grid.append(metric('Public page views',p.days.some(d=>d.views!==null)?p.views:null),metric('Saved contact requests',p.requests.contacts),metric('Saved reservations',p.requests.reservations),metric('Saved orders',p.requests.orders));details.append(grid,make('p','Counts only requests still saved in this period, including manual entries. Deleted records are excluded.'));
  if(p.topPages.length)details.append(table('Most viewed pages',['Page','Views'],p.topPages.map(x=>[x.path,format(x.views)])));else if(state.firstDay)details.append(make('p','No recorded page views in this period.'));
  if(p.unattributed){const other=make('p');other.textContent=t('Views without page attribution (storage limit)')+': '+format(p.unattributed);details.append(other)}
  if(p.days.some(d=>d.views!==null))details.append(table('Daily page views',['Date (UTC)','Views'],[...p.days].reverse().map(d=>[d.date,d.views===null?t('Not recorded'):format(d.views)])));
 }
 async function refresh(){const s=app.workspace.snapshot();if(disposed||busy||!s.id||!s.revision||s.busy||s.dirty)return;const key=epoch;busy=true;state=null;error=false;render();
  try{const d=checkStatistics(await app.analytics.get(s.id),s.id);if(!disposed&&key===epoch&&app.workspace.snapshot().id===s.id)state=d}catch{if(!disposed&&key===epoch)error=true}finally{if(!disposed&&key===epoch){busy=false;render()}}
 }
 select.addEventListener('change',render);
 return {available:true,refresh,reset(){epoch++;busy=false;state=null;error=false;select.value='7';render()},translate(){for(const el of container.querySelectorAll('[data-stats-copy]'))el.textContent=t(el.dataset.statsCopy);render()},dispose(){disposed=true;epoch++;details.replaceChildren()}}
}
