// Owner-only statistics. No external trackers, visitor identifiers or synthetic values.
const words={
 'Website statistics':['Statistikat e website-it','Statistiques du site'],
 'Advanced analytics':['Analiza të avancuara','Analyses avancées'],
 'Recorded analytics since V10.9: anonymous aggregates only. Older views are not retroactively assigned to hours or sources. A missing day is not evidence of zero traffic.':['Analizat nga V10.9: vetëm numërime anonime. Hapjet e mëparshme nuk ndahen prapa në orë apo burime. Një ditë pa matje nuk provon trafik zero.','Analyses depuis V10.9 : uniquement des agrégats anonymes. Les vues antérieures ne sont pas affectées rétroactivement aux heures ou sources. Un jour sans mesure ne prouve pas un trafic nul.'],
 'New accepted public submissions are counted once at server acceptance; retries, invalid requests and manual dashboard entries are excluded. Deleting a business record does not erase historical activity.':['Kërkesat e reja publike të pranuara numërohen një herë në server; riprovimet, kërkesat e pavlefshme dhe regjistrimet manuale përjashtohen. Fshirja e një rekordi nuk fshin aktivitetin historik.','Les nouvelles demandes publiques acceptées sont comptées une fois sur le serveur ; les répétitions, demandes invalides et saisies manuelles sont exclues. Supprimer une donnée métier n’efface pas l’activité historique.'],
 'Advanced analytics not available. Basic statistics are unchanged.':['Analizat e avancuara nuk disponohen. Statistikat bazë mbeten të pandryshuara.','Analyses avancées indisponibles. Les statistiques de base restent inchangées.'],
 'First advanced observation day (UTC)':['Dita e parë e matjeve të avancuara (UTC)','Premier jour d’observation avancée (UTC)'],
 'Days with recorded activity':['Ditë me aktivitet të regjistruar','Jours avec activité enregistrée'],
 'Measured page loads':['Hapje të matura','Consultations mesurées'],
 'Accepted public submissions':['Kërkesa publike të pranuara','Demandes publiques acceptées'],
 'Accepted contacts':['Kontakte të pranuara','Contacts acceptés'],'Accepted reservations':['Rezervime të pranuara','Réservations acceptées'],'Accepted orders':['Porosi të pranuara','Commandes acceptées'],'Accepted collection requests':['Kërkesa të koleksioneve të pranuara','Demandes de collections acceptées'],
 'Accepted submissions per 100 measured page loads':['Kërkesa të pranuara për 100 hapje të matura','Demandes acceptées pour 100 consultations mesurées'],
 'This is a ratio of recorded requests, not a unique-visitor conversion rate.':['Ky është raport i kërkesave të regjistruara, jo normë konvertimi e vizitorëve unikë.','Ce ratio porte sur les requêtes enregistrées, pas sur le taux de conversion des visiteurs uniques.'],
 'Peak observed hour (UTC)':['Ora me më shumë hapje (UTC)','Heure de pointe observée (UTC)'],
 'Traffic route':['Rruga e trafikut','Route du trafic'],'Platform link':['Linku i platformës','Lien de la plateforme'],'Connected domain':['Domen i lidhur','Domaine connecté'],
 'Hourly measured page loads (UTC)':['Hapjet e matura sipas orëve (UTC)','Consultations mesurées par heure (UTC)'],'Hour (UTC)':['Ora (UTC)','Heure (UTC)'],
 'Daily measured activity':['Aktiviteti ditor i matur','Activité quotidienne mesurée'],'Accepted requests':['Kërkesa të pranuara','Demandes acceptées'],
 'Seven-day comparison':['Krahasimi i 7 ditëve','Comparaison sur 7 jours'],'Current 7 days':['7 ditët aktuale','7 jours actuels'],'Previous 7 days':['7 ditët paraprake','7 jours précédents'],'Recorded change':['Ndryshimi i regjistruar','Variation enregistrée'],
 'The current UTC day may be partial; the change concerns recorded activity only.':['Dita e sotme UTC mund të jetë e pjesshme; ndryshimi i përket vetëm aktivitetit të regjistruar.','Le jour UTC actuel peut être partiel ; la variation concerne uniquement l’activité enregistrée.'],
 'Not enough recorded days for a percentage comparison. The current UTC day may be partial.':['Nuk ka mjaft ditë të regjistruara për krahasim në përqindje. Dita e sotme UTC mund të jetë e pjesshme.','Pas assez de jours enregistrés pour une comparaison en pourcentage. Le jour UTC actuel peut être partiel.'],
 'A recording failure is known; advanced figures may be incomplete.':['Është regjistruar një dështim i matjes; shifrat e avancuara mund të jenë të paplota.','Un échec d’enregistrement est connu ; les chiffres avancés peuvent être incomplets.'],
 'No advanced observations in this period.':['Nuk ka matje të avancuara në këtë periudhë.','Aucune observation avancée durant cette période.'],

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
const insightActions=['contacts','reservations','orders','collections'],insightSources=['platform','connectedDomain'];
const exactCounts=(v,names)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===names.length&&names.every(k=>num(v[k]));
function insightPeriod(p,n,firstDay){
 if(!p||!num(p.views)||!exactCounts(p.sources,insightSources)||!exactCounts(p.actions,insightActions)||!num(p.acceptedActions)||!(p.actionsPer100Views===null||typeof p.actionsPer100Views==='number'&&Number.isFinite(p.actionsPer100Views)&&p.actionsPer100Views>=0)||!Array.isArray(p.hourly)||p.hourly.length!==24||!p.hourly.every(num)||!(p.peakHour===null||num(p.peakHour)&&p.peakHour<24)||!num(p.observedDays)||p.observedDays>n||!Array.isArray(p.daily)||p.daily.length!==n)return false;
 if(p.daily.some((d,i)=>!d||!validDate(d.date)||i>0&&Date.parse(d.date+'T00:00:00Z')-Date.parse(p.daily[i-1].date+'T00:00:00Z')!==86400000||((d.views===null)!==(d.acceptedActions===null))||d.views!==null&&(!num(d.views)||!num(d.acceptedActions)||firstDay===null||d.date<firstDay||d.views+d.acceptedActions===0)))return false;
 const sum=v=>v.reduce((n,x)=>n+x,0),peak=p.views?Math.max(...p.hourly):0;
 return sum(Object.values(p.sources))===p.views&&sum(Object.values(p.actions))===p.acceptedActions&&sum(p.hourly)===p.views&&sum(p.daily.map(x=>x.views??0))===p.views&&sum(p.daily.map(x=>x.acceptedActions??0))===p.acceptedActions&&p.observedDays===p.daily.filter(x=>x.views!==null).length&&p.peakHour===(peak?p.hourly.indexOf(peak):null)&&p.actionsPer100Views===(p.views?Math.round(p.acceptedActions/p.views*1000)/10:null)
}
export function checkAdvancedStatistics(value){
 if(!value||value.version!==1||typeof value.available!=='boolean')throw Error('Invalid advanced statistics');
 if(!value.available){if(value.reason!=='storage_unavailable')throw Error('Invalid advanced statistics');return value}
 const a=value.periods?.[7],b=value.periods?.[30],c=value.comparison;
 if(value.metric!=='aggregate-completed-public-html-and-new-accepted-submissions'||value.timeZone!=='UTC'||!(value.firstDay===null||validDate(value.firstDay))||typeof value.knownRecordingFailure!=='boolean'||value.retentionDays!==30||!insightPeriod(a,7,value.firstDay)||!insightPeriod(b,30,value.firstDay)||JSON.stringify(a.daily)!==JSON.stringify(b.daily.slice(-7))||a.hourly.some((x,i)=>x>b.hourly[i])||insightSources.some(k=>a.sources[k]>b.sources[k])||insightActions.some(k=>a.actions[k]>b.actions[k])||!c||c.currentViews!==a.views||c.currentObservedDays!==a.observedDays||!num(c.previousViews)||!num(c.previousObservedDays)||c.previousObservedDays>7)throw Error('Invalid advanced statistics');
 const previous=b.daily.slice(-14,-7);if(c.previousViews!==previous.reduce((n,d)=>n+(d.views??0),0)||c.previousObservedDays!==previous.filter(d=>d.views!==null).length)throw Error('Invalid advanced comparison');
 const expected=a.observedDays===7&&c.previousObservedDays===7&&c.previousViews>0&&!value.knownRecordingFailure?Math.round((a.views-c.previousViews)/c.previousViews*1000)/10:null;
 if(c.changePercent!==expected)throw Error('Invalid advanced comparison');return value
}
export function checkStatistics(d,id){
 if(!d||d.projectId!==id||d.publicAccess!==false||typeof d.published!=='boolean'||typeof d.complete!=='boolean'||d.metric!=='successful-public-html-get'||!(d.firstDay===null||validDate(d.firstDay))||!periodOk(d.periods?.[7],7,d.firstDay)||!periodOk(d.periods?.[30],30,d.firstDay)||JSON.stringify(d.periods[7].days)!==JSON.stringify(d.periods[30].days.slice(-7)))throw Error('Invalid statistics');
 if(d.advanced!==undefined)checkAdvancedStatistics(d.advanced);return d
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
 function advancedRender(value,period){
  if(value===undefined)return;const section=make('section');section.className='studio-stats-advanced';section.append(make('h3','Advanced analytics'),make('p','Recorded analytics since V10.9: anonymous aggregates only. Older views are not retroactively assigned to hours or sources. A missing day is not evidence of zero traffic.'));
  if(!value.available){section.append(make('p','Advanced analytics not available. Basic statistics are unchanged.'));details.append(section);return}
  const p=value.periods[period],c=value.comparison,display=n=>p.observedDays?format(n):t('Not recorded'),line=(k,v)=>{const a=make('p');a.textContent=t(k)+': '+v;section.append(a)};
  if(value.knownRecordingFailure){const warn=make('p','A recording failure is known; advanced figures may be incomplete.');warn.className='studio-ops-stale';section.append(warn)}
  if(value.firstDay)line('First advanced observation day (UTC)',value.firstDay);
  if(!p.observedDays)section.append(make('p','No advanced observations in this period.'));
  line('Days with recorded activity',p.observedDays+'/'+period);
  const grid=make('div');grid.className='studio-ops-metrics';
  grid.append(metric('Measured page loads',p.observedDays?p.views:null),metric('Accepted public submissions',p.observedDays?p.acceptedActions:null),metric('Accepted contacts',p.observedDays?p.actions.contacts:null),metric('Accepted reservations',p.observedDays?p.actions.reservations:null),metric('Accepted orders',p.observedDays?p.actions.orders:null),metric('Accepted collection requests',p.observedDays?p.actions.collections:null));section.append(grid,make('p','New accepted public submissions are counted once at server acceptance; retries, invalid requests and manual dashboard entries are excluded. Deleting a business record does not erase historical activity.'));
  line('Accepted submissions per 100 measured page loads',p.actionsPer100Views===null?t('Not recorded'):format(p.actionsPer100Views));
  section.append(make('p','This is a ratio of recorded requests, not a unique-visitor conversion rate.'));
  line('Peak observed hour (UTC)',p.peakHour===null?t('Not recorded'):String(p.peakHour).padStart(2,'0')+':00–'+String(p.peakHour).padStart(2,'0')+':59');
  section.append(table('Traffic route',['Traffic route','Views'],[[t('Platform link'),display(p.sources.platform)],[t('Connected domain'),display(p.sources.connectedDomain)]]));
  if(p.views){const chart=make('div');chart.className='studio-insights-chart';chart.setAttribute('role','img');chart.setAttribute('aria-label',t('Hourly measured page loads (UTC)'));const max=Math.max(...p.hourly);for(const [i,x] of p.hourly.entries()){const bar=make('span');bar.style.height=(x/max*100)+'%';bar.title=String(i).padStart(2,'0')+':00 UTC · '+format(x);bar.setAttribute('aria-hidden','true');chart.append(bar)}section.append(chart);const hours=make('details');hours.append(make('summary','Hourly measured page loads (UTC)'),table('Hourly measured page loads (UTC)',['Hour (UTC)','Views'],p.hourly.map((x,i)=>[String(i).padStart(2,'0')+':00',format(x)])));section.append(hours)}
  if(p.observedDays){const days=make('details');days.append(make('summary','Daily measured activity'),table('Daily measured activity',['Date (UTC)','Views','Accepted requests'],[...p.daily].reverse().map(d=>[d.date,d.views===null?t('Not recorded'):format(d.views),d.acceptedActions===null?t('Not recorded'):format(d.acceptedActions)])));section.append(days)}
  section.append(make('h4','Seven-day comparison'));line('Current 7 days',c.currentObservedDays?format(c.currentViews):t('Not recorded'));line('Previous 7 days',c.previousObservedDays?format(c.previousViews):t('Not recorded'));
  if(c.changePercent===null)section.append(make('p','Not enough recorded days for a percentage comparison. The current UTC day may be partial.'));else{line('Recorded change',(c.changePercent>0?'+':'')+format(c.changePercent)+'%');section.append(make('p','The current UTC day may be partial; the change concerns recorded activity only.'))}
  details.append(section);
 }
 function render(){status.textContent=busy?t('Loading statistics…'):error?t('Statistics could not be verified. Refresh data to retry.'):'';details.replaceChildren();if(!state)return;const p=state.periods[Number(select.value)];if(!p)return;
  if(!state.published)details.append(make('p','Website is not currently published. Only public pages can record views.'));
  if(!state.complete){const warn=make('p','Some views could not be recorded. Counts may be incomplete.');warn.className='studio-ops-stale';details.append(warn)}
  if(state.firstDay){const first=make('p');first.textContent=t('First recorded day (UTC)')+': '+state.firstDay;details.append(first)}else details.append(make('p','No public page views recorded yet.'));
  const grid=make('div');grid.className='studio-ops-metrics';grid.append(metric('Public page views',p.days.some(d=>d.views!==null)?p.views:null),metric('Saved contact requests',p.requests.contacts),metric('Saved reservations',p.requests.reservations),metric('Saved orders',p.requests.orders));details.append(grid,make('p','Counts only requests still saved in this period, including manual entries. Deleted records are excluded.'));
  advancedRender(state.advanced,Number(select.value));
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
