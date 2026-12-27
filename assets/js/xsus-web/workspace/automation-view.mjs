// Private server-backed automation queue; no public forms or external actions.
const RULES=['contact_review','booking_review','order_review','order_fulfill','stock_low','invoice_overdue','crm_followup'];
const T={
 'Business automation':['Automatizimi i biznesit','Automatisation métier'],
 'Internal tasks are generated when business records change. Date-based tasks are also evaluated when you run a check. No background timer, messages or payments.':['Detyrat e brendshme krijohen kur ndryshojnë rekordet e biznesit. Detyrat sipas datës vlerësohen edhe kur nis kontrollin. Pa kohëmatës në sfond, mesazhe ose pagesa.','Les tâches internes sont créées lorsque les données métier changent. Les échéances sont aussi évaluées lors d’une vérification. Pas de minuterie en arrière-plan, de messages ni de paiements.'],
 'Review unread messages':['Shqyrto mesazhet e palexuara','Examiner les messages non lus'],
 'Review pending bookings':['Shqyrto rezervimet në pritje','Examiner les réservations en attente'],
 'Review pending orders':['Shqyrto porositë në pritje','Examiner les commandes en attente'],
 'Fulfill confirmed orders':['Përmbush porositë e konfirmuara','Exécuter les commandes confirmées'],
 'Replenish low stock':['Furnizo stokun e ulët','Réapprovisionner le stock faible'],
 'Review overdue offline balances':['Shqyrto detyrimet offline të vonuara','Examiner les soldes hors ligne échus'],
 'Review due CRM follow-ups':['Shqyrto ndjekjet e klientëve në afat','Examiner les suivis clients échus'],
 'Enable selected internal rules':['Aktivizo rregullat e brendshme të zgjedhura','Activer les règles internes sélectionnées'],
 'I approve automatic internal tasks for these rules.':['Miratoj krijimin automatik të detyrave të brendshme për këto rregulla.','J’approuve les tâches internes automatiques pour ces règles.'],
 'Save automation rules':['Ruaj rregullat e automatizimit','Enregistrer les règles d’automatisation'],
 'Evaluate now':['Kontrollo tani','Évaluer maintenant'],
 'Last evaluation (UTC)':['Kontrolli i fundit (UTC)','Dernière évaluation (UTC)'],
 'Not yet evaluated':['Ende pa kontroll','Pas encore évalué'],
 'Open tasks':['Detyrat e hapura','Tâches ouvertes'],
 'No open tasks.':['Nuk ka detyra të hapura.','Aucune tâche ouverte.'],
 'Acknowledged':['E parë','Prise en compte'],
 'Needs attention':['Kërkon vëmendje','À traiter'],
 'Acknowledge task':['Shëno si të parë','Prendre en compte'],
 'Open related section':['Hap seksionin përkatës','Ouvrir la section associée'],
 'Acknowledgment does not close or modify the business record. Tasks close automatically when their condition is resolved.':['Shënimi si e parë nuk mbyll ose ndryshon rekordin e biznesit. Detyrat mbyllen automatikisht kur zgjidhet kushti.','La prise en compte ne clôture ni ne modifie la donnée métier. Les tâches se ferment automatiquement lorsque leur condition est résolue.'],
 'Recent closed tasks':['Detyrat e mbyllura së fundmi','Tâches récemment fermées'],
 'Resolved':['Zgjidhur','Résolue'],'Rule disabled':['Rregulli u çaktivizua','Règle désactivée'],'Condition changed':['Kushti ndryshoi','Condition modifiée'],
 'Additional matching records waiting for task space':['Rekorde të tjera që presin hapësirë për detyrë','Autres données en attente de place'],
 'Older closed tasks omitted':['Detyra të vjetra të mbyllura jashtë historikut','Anciennes tâches fermées non affichées'],
 'Source record':['Rekordi burimor','Donnée source'],'Due date (UTC)':['Data e afatit (UTC)','Échéance (UTC)'],
 'Refresh verified business data before editing.':['Rifresko të dhënat e verifikuara para ndryshimit.','Actualisez les données vérifiées avant modification.']
};
const labels=['Review unread messages','Review pending bookings','Review pending orders','Fulfill confirmed orders','Replenish low stock','Review overdue offline balances','Review due CRM follow-ups'];
const tag=['contact','booking','orders','orders','inventory','billing','crm'];
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v,day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z')),count=v=>Number.isSafeInteger(v)&&v>=0;
const keys=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
const fields=['id','rule','sourceId','dueOn','createdAt','acknowledgedAt'];
function source(d,r){const fields={contact_review:d.contacts,booking_review:d.reservations,order_review:d.orders,order_fulfill:d.orders,stock_low:d.catalog,invoice_overdue:d.billing?.documents,crm_followup:d.crm?.profiles};return fields[r.rule]?.find(x=>x.id===r.sourceId)}
export function validAutomationData(d){
 const a=d?.automation;if(a===undefined)return true;
 const check=t=>uuid(t.id)&&RULES.includes(t.rule)&&uuid(t.sourceId)&&(t.dueOn===null||day(t.dueOn))&&stamp(t.createdAt)&&(t.acknowledgedAt===null||stamp(t.acknowledgedAt));
 return keys(a,['version','rules','active','history','historyOmitted','backlog','lastEvaluatedAt'])&&a.version===1&&Array.isArray(a.rules)&&new Set(a.rules).size===a.rules.length&&a.rules.every(r=>RULES.includes(r))&&count(a.historyOmitted)&&count(a.backlog)&&(a.lastEvaluatedAt===null||stamp(a.lastEvaluatedAt))&&Array.isArray(a.active)&&a.active.length<=200&&Array.isArray(a.history)&&a.history.length<=80&&a.active.every(t=>keys(t,fields)&&check(t)&&a.rules.includes(t.rule)&&source(d,t))&&a.history.every(t=>keys(t,[...fields,'closedAt','reason'])&&check(t)&&stamp(t.closedAt)&&['resolved','disabled','changed'].includes(t.reason))&&new Set(a.active.map(t=>t.rule+':'+t.sourceId)).size===a.active.length&&new Set([...a.active,...a.history].map(t=>t.id)).size===a.active.length+a.history.length;
}
export function mountAutomationView({document,container,mutate,navigate}){
 const host=document.createElement('div');container.append(host);
 const t=k=>(document.documentElement.lang==='sq'?T[k]?.[0]:document.documentElement.lang==='fr'?T[k]?.[1]:k)??k;
 const el=(tag,copy)=>{const a=document.createElement(tag);if(copy)a.textContent=t(copy);return a};
 const button=(copy,fn,disabled)=>{const b=el('button',copy);b.type='button';b.disabled=disabled;b.addEventListener('click',fn);return b};
 function render(data,blocked){
  host.replaceChildren();if(!data?.automation)return;
  const a=data.automation;
  host.append(el('p','Internal tasks are generated when business records change. Date-based tasks are also evaluated when you run a check. No background timer, messages or payments.'));
  if(blocked)host.append(el('p','Refresh verified business data before editing.'));
  const form=el('form');form.className='studio-ops-manual';form.append(el('h4','Enable selected internal rules'));
  const opts=RULES.map((rule,i)=>{const label=el('label'),input=el('input');input.type='checkbox';input.name=rule;input.checked=a.rules.includes(rule);input.disabled=blocked;label.append(input,document.createTextNode(' '+t(labels[i])));const line=el('p');line.append(label);form.append(line);return {rule,input}});
  const approval=el('input');approval.type='checkbox';approval.required=true;approval.disabled=blocked;const agree=el('label');agree.append(approval,document.createTextNode(' '+t('I approve automatic internal tasks for these rules.')));const approveLine=el('p');approveLine.append(agree);form.append(approveLine);
  const save=el('button','Save automation rules');save.type='submit';save.disabled=blocked;form.append(save);form.addEventListener('submit',e=>{e.preventDefault();if(!blocked&&approval.checked)void mutate('automation.configure',{rules:opts.filter(x=>x.input.checked).map(x=>x.rule),approved:true})});host.append(form);
  host.append(el('p',t('Last evaluation (UTC)')+': '+(a.lastEvaluatedAt??t('Not yet evaluated'))),button('Evaluate now',()=>mutate('automation.evaluate',{}),blocked),el('p','Acknowledgment does not close or modify the business record. Tasks close automatically when their condition is resolved.'));
  if(a.backlog)host.append(el('p',t('Additional matching records waiting for task space')+': '+a.backlog));
  host.append(el('h4',t('Open tasks')+' ('+a.active.length+')'));
  if(!a.active.length)host.append(el('p','No open tasks.'));
  const list=el('div');list.className='studio-ops-rows';host.append(list);
  for(const task of [...a.active].sort((a,b)=>a.createdAt.localeCompare(b.createdAt))){
   const i=RULES.indexOf(task.rule),record=source(data,task),row=el('article');row.className='studio-ops-record';row.dataset.automationTask=task.id;
   const title=el('strong',labels[i]);const name=record?.name??record?.number??task.sourceId;row.append(title,el('p',t('Source record')+': '+name),el('p',task.sourceId),el('p',task.acknowledgedAt?'Acknowledged':'Needs attention'));
   if(task.dueOn)row.append(el('p',t('Due date (UTC)')+': '+task.dueOn));
   row.append(button('Open related section',()=>navigate(tag[i]),false));
   if(!task.acknowledgedAt)row.append(button('Acknowledge task',()=>mutate('automation.acknowledge',{id:task.id}),blocked));list.append(row);
  }
  const hist=el('details');hist.append(el('summary',t('Recent closed tasks')+' ('+a.history.length+')'));
  for(const task of [...a.history].reverse()){const row=el('article');row.className='studio-ops-record';row.append(el('strong',labels[RULES.indexOf(task.rule)]),el('p',task.sourceId),el('p',t({resolved:'Resolved',disabled:'Rule disabled',changed:'Condition changed'}[task.reason])+' · '+task.closedAt));hist.append(row)}
  if(a.historyOmitted)hist.append(el('p',t('Older closed tasks omitted')+': '+a.historyOmitted));host.append(hist);
 }
 return {render};
}
