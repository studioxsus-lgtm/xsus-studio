// Owner-only, server-reviewed changes. Never send a caller-edited operation.
const RULES=['contact_review','booking_review','order_review','order_fulfill','stock_low','invoice_overdue','crm_followup'];
const C={
 title:['AI Business Editor','Editori AI i biznesit','Éditeur IA métier'],
 prompt:['Describe one business change','Përshkruaj një ndryshim të biznesit','Décrivez une modification métier'],
 help:['Request supported changes to a low-stock threshold, booking capacity, CRM follow-up date or internal automation rule. Use the exact name in quotes and a specific value.','Kërko ndryshim të pragut të stokut të ulët, kapacitetit të rezervimeve, datës së ndjekjes në CRM ose rregullit të automatizimit të brendshëm. Vendos emrin e saktë në thonjëza dhe vlerën konkrete.','Demandez une modification du seuil de stock faible, de la capacité des réservations, de la date de suivi CRM ou d’une règle interne. Utilisez le nom exact entre guillemets et une valeur précise.'],
 examples:['Examples (adapt to your saved records)','Shembuj (përshtati me rekordet e ruajtura)','Exemples (adaptez à vos données enregistrées)'],
 exampleStock:['Set low-stock threshold for "Product name" to 3 units.','Vendos pragun e stokut të ulët për "Emri i produktit" në 3 copë.','Fixe le seuil de stock faible pour "Nom du produit" à 3 unités.'],
 exampleCapacity:['Set booking capacity to 12 people per hour.','Vendos kapacitetin e rezervimeve në 12 persona për orë.','Fixe la capacité des réservations à 12 personnes par heure.'],
 exampleCRM:['Set CRM follow-up for "Customer name" to 2027-01-15.','Cakto datën e ndjekjes së klientit "Emri i klientit" më 2027-01-15.','Fixe le suivi du client "Nom du client" au 2027-01-15.'],
 exampleRule:['Enable automation for low stock.','Aktivizo automatizimin për stokun e ulët.','Active l’automatisation pour stock faible.'],
 propose:['Analyze and propose','Analizo dhe propozo','Analyser et proposer'],
 analyzing:['Analyzing saved business data…','Po analizohen të dhënat e ruajtura…','Analyse des données enregistrées…'],
 safe:['No source, design, stock quantity, price, payment or authorization changes. No external messages. Existing internal tasks may be reconciled.','Nuk ndryshohet kodi, dizajni, sasia e stokut, çmimet, pagesat ose autorizimet. Nuk dërgohen mesazhe jashtë sistemit. Detyrat e brendshme mund të rakordohen.','Aucune modification du code, du design, des quantités, des prix, des paiements ou des autorisations. Aucun message externe. Les tâches internes peuvent être rapprochées.'],
 review:['Review the proposed change','Shqyrto ndryshimin e propozuar','Examiner la modification proposée'],
 old:['Current value','Vlera aktuale','Valeur actuelle'],next:['Proposed value','Vlera e propozuar','Valeur proposée'],
 stock:['Low-stock threshold','Pragu i stokut të ulët','Seuil de stock faible'],
 capacity:['Booking capacity per hour','Kapaciteti i rezervimeve për orë','Capacité de réservation par heure'],
 followup:['CRM follow-up date (UTC)','Data e ndjekjes në CRM (UTC)','Date de suivi CRM (UTC)'],
 rule:['Internal automation rule','Rregulli i automatizimit të brendshëm','Règle d’automatisation interne'],
 none:['Not configured','E pakonfiguruar','Non configurée'],on:['Enabled','Aktiv','Activée'],off:['Disabled','Joaktiv','Désactivée'],
 disabledRule:['The related internal automation rule is OFF. This proposal will not enable it. No email or push alert will be sent.','Rregulli përkatës i automatizimit është JOAKTIV. Ky propozim nuk e aktivizon. Nuk dërgohet email ose njoftim push.','La règle interne associée est désactivée. Cette proposition ne l’active pas. Aucun courriel ni notification push ne sera envoyé.'],
 enabledRule:['The related rule is enabled; matching internal tasks may be created or closed.','Rregulli përkatës është aktiv; detyrat e brendshme që përputhen mund të krijohen ose mbyllen.','La règle associée est activée ; des tâches internes correspondantes peuvent être créées ou fermées.'],
 capacityImpact:['Existing bookings are preserved; conflicts prevent saving. Republish separately to update public booking settings.','Rezervimet ekzistuese ruhen; konfliktet pengojnë ruajtjen. Ripubliko veçmas për cilësimet publike të rezervimeve.','Les réservations existantes sont conservées ; les conflits empêchent l’enregistrement. Republiez séparément pour actualiser les paramètres publics.'],
 ruleImpact:['This affects internal tasks for all matching records. No background timer or external notification.','Kjo prek detyrat e brendshme për të gjitha rekordet që përputhen. Pa kohëmatës në sfond ose njoftime të jashtme.','Cela concerne les tâches internes de toutes les données correspondantes. Aucun minuteur en arrière-plan ni notification externe.'],
 approve:['I approve exactly this change','Miratoj pikërisht këtë ndryshim','J’approuve exactement cette modification'],
 apply:['Apply approved change','Zbato ndryshimin e miratuar','Appliquer la modification approuvée'],
 cancel:['Discard proposal','Hiq propozimin','Annuler la proposition'],
 unchanged:['The requested value is already saved. Nothing changed.','Vlera e kërkuar është tashmë e ruajtur. Asgjë nuk ndryshoi.','La valeur demandée est déjà enregistrée. Rien n’a changé.'],
 stale:['Data changed or proposal expired. Analyze again before applying.','Të dhënat ndryshuan ose propozimi skadoi. Analizo përsëri para zbatimit.','Les données ont changé ou la proposition a expiré. Analysez à nouveau avant application.'],
 unsupported_request:['This request is not supported. Specify one supported change; no changes were made.','Kjo kërkesë nuk mbështetet. Specifiko një ndryshim të mbështetur; asgjë nuk u ndryshua.','Cette demande n’est pas prise en charge. Précisez une modification prise en charge ; rien n’a changé.'],
 product_not_unique:['The exact product name was missing or not unique. Check your catalog.','Emri i saktë i produktit mungon ose nuk është unik. Kontrollo katalogun.','Le nom exact du produit manque ou n’est pas unique. Vérifiez le catalogue.'],
 customer_not_unique:['The exact CRM customer name was missing or not unique. Check CRM.','Emri i saktë i klientit në CRM mungon ose nuk është unik. Kontrollo CRM.','Le nom exact du client CRM manque ou n’est pas unique. Vérifiez le CRM.'],
 invalid_value:['Provide a valid number or exact YYYY-MM-DD date.','Vendos numër të vlefshëm ose datën e saktë YYYY-MM-DD.','Indiquez un nombre valide ou une date exacte AAAA-MM-JJ.'],
 feature_unavailable:['The required business feature is not available on this saved project.','Funksioni i biznesit nuk është në dispozicion në këtë projekt të ruajtur.','La fonction métier requise n’est pas disponible dans ce projet enregistré.'],
 rule_not_supported:['Specify one supported internal automation rule.','Specifiko një rregull të mbështetur të automatizimit të brendshëm.','Précisez une règle interne prise en charge.'],
 contact_review:['Unread messages','Mesazhet e palexuara','Messages non lus'],booking_review:['Pending bookings','Rezervimet në pritje','Réservations en attente'],order_review:['Pending orders','Porositë në pritje','Commandes en attente'],order_fulfill:['Confirmed orders','Porositë e konfirmuara','Commandes confirmées'],stock_low:['Low stock','Stoku i ulët','Stock faible'],invoice_overdue:['Overdue offline balances','Detyrimet offline të vonuara','Soldes hors ligne échus'],crm_followup:['CRM follow-ups','Ndjekjet e klientëve','Suivis CRM']
};
const reasons=['unsupported_request','product_not_unique','customer_not_unique','invalid_value','feature_unavailable','rule_not_supported'];
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max,day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const keys=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
export function validBusinessProposal(p,d,projectId){
 const base=['version','projectId','sourceRevision','operationsRevision','publicAccess','status'];
 if(!p||p.version!==1||p.projectId!==projectId||p.sourceRevision!==d.sourceRevision||p.operationsRevision!==d.revision||p.publicAccess!==false)return false;
 if(p.status==='clarification')return keys(p,[...base,'reason'])&&reasons.includes(p.reason);
 if(p.status==='review'){if(!keys(p,[...base,'proposalId','expiresAt','change'])||!uuid(p.proposalId)||!Number.isFinite(Date.parse(p.expiresAt)))return false}
 else if(p.status!=='unchanged'||!keys(p,[...base,'change']))return false;
 const c=p.change;if(!keys(c,['kind','targetId','targetLabel','before','after','ruleEnabled'])||(p.status==='unchanged')!==(c.before===c.after))return false;
 if(c.kind==='stock'){const a=d.catalog.find(x=>x.id===c.targetId),v=d.inventory?.products.find(x=>x.id===c.targetId);return !!a&&!!v&&d.features.catalog&&c.targetLabel===a.name&&c.before===v.threshold&&int(c.after,0,1000000)&&c.ruleEnabled===d.automation.rules.includes('stock_low')}
 if(c.kind==='capacity')return c.targetId===null&&c.targetLabel===null&&d.features.booking&&c.before===d.capacity&&int(c.after,1,10000)&&c.ruleEnabled===null;
 if(c.kind==='followup'){const a=d.crm?.profiles.find(x=>x.id===c.targetId);return !!a&&a.name===c.targetLabel&&a.followUpDate===c.before&&day(c.after)&&c.ruleEnabled===d.automation.rules.includes('crm_followup')}
 if(c.kind==='rule')return RULES.includes(c.targetId)&&c.targetLabel===null&&typeof c.after==='boolean'&&c.before===d.automation.rules.includes(c.targetId)&&c.ruleEnabled===null;
 return false;
}
export function mountBusinessEditor({document,container,propose,mutate}){
 const host=document.createElement('div'),form=document.createElement('form'),label=document.createElement('label'),prompt=document.createElement('textarea'),help=document.createElement('p'),examples=document.createElement('details'),safe=document.createElement('p'),submit=document.createElement('button'),result=document.createElement('div');
 prompt.name='businessPrompt';prompt.required=true;prompt.maxLength=500;prompt.rows=4;label.append(document.createElement('span'),prompt);submit.type='submit';form.append(label,submit);
 host.className='studio-business-editor';host.append(help,examples,form,safe,result);container.append(host);
 let data=null,projectId=null,blocked=true,proposal=null,reviewKey=null,approved=false,message=null,timer=null,seq=0;
 const t=k=>C[k]?.[document.documentElement.lang==='sq'?1:document.documentElement.lang==='fr'?2:0]??k;
 const el=(tag,copy)=>{const a=document.createElement(tag);if(copy)a.textContent=t(copy);return a};
 const value=v=>v===null?t('none'):typeof v==='boolean'?t(v?'on':'off'):String(v);
 function clear(next=null){seq++;proposal=null;approved=false;message=next;clearTimeout(timer);timer=null}
 function show(){
  label.firstChild.textContent=t('prompt');help.textContent=t('help');safe.textContent=t('safe');submit.textContent=t('propose');prompt.disabled=blocked;submit.disabled=blocked;
  const open=examples.open;examples.replaceChildren(el('summary','examples'),...['exampleStock','exampleCapacity','exampleCRM','exampleRule'].map(k=>el('p',k)));examples.open=open;
  result.replaceChildren();if(message)result.append(el('p',message));if(!proposal)return;
  if(proposal.status==='clarification'){result.append(el('p',proposal.reason));return}
  if(proposal.status==='unchanged'){result.append(el('p','unchanged'));return}
  const c=proposal.change,info=el('article');info.className='studio-ops-record';info.append(el('h4','review'),el('strong',c.kind),el('p',c.targetLabel??(c.kind==='rule'?t(c.targetId):'')),el('p',t('old')+': '+value(c.before)),el('p',t('next')+': '+value(c.after)));
  if(c.ruleEnabled!==null)info.append(el('p',c.ruleEnabled?'enabledRule':'disabledRule'));if(c.kind==='capacity')info.append(el('p','capacityImpact'));if(c.kind==='rule')info.append(el('p','ruleImpact'));
  const consent=el('input');consent.type='checkbox';consent.checked=approved;consent.disabled=blocked;const agree=el('label');agree.append(consent,document.createTextNode(' '+t('approve')));info.append(agree);
  const apply=el('button','apply');apply.type='button';apply.disabled=blocked||!approved;consent.addEventListener('change',()=>{approved=consent.checked;apply.disabled=blocked||!approved});apply.addEventListener('click',()=>{if(blocked||!approved||!proposal)return;if(Date.now()>=Date.parse(proposal.expiresAt)){clear('stale');show();return}const id=proposal.proposalId;clear();show();void mutate('business.apply',{proposalId:id,approved:true})});
  const cancel=el('button','cancel');cancel.type='button';cancel.disabled=blocked;cancel.addEventListener('click',()=>{clear();show()});info.append(apply,cancel);result.append(info)
 }
 prompt.addEventListener('input',()=>{clear();show()});
 form.addEventListener('submit',async e=>{e.preventDefault();if(blocked||!prompt.value.trim()||!data)return;clear('analyzing');const mark=seq,expected=data,project=projectId;show();
  const response=await propose(prompt.value.trim());if(seq!==mark)return;
  if(!response||!validBusinessProposal(response,expected,project)){clear('stale');show();return}
  message=null;proposal=response;if(response.status==='review'){if(Date.now()>=Date.parse(response.expiresAt)){clear('stale');show();return}timer=setTimeout(()=>{clear('stale');show()},Math.max(0,Date.parse(response.expiresAt)-Date.now()))}show()
 });
 return {render(next,disable,id){const key=next&&id?id+':'+next.sourceRevision+':'+next.revision:null;if(key!==reviewKey){clear(proposal?'stale':null);if(projectId!==id)prompt.value='';reviewKey=key}data=next;projectId=id;blocked=disable||!next;show()},reset(){clear();prompt.value='';data=null;projectId=null;reviewKey=null;show()},dispose(){clear()}};
}
