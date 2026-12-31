import {checkedGeneratedDashboards,checkedDashboardResponse,renderGeneratedDashboards} from './generated-dashboard-view.mjs?v=162';
import {checkedGeneratedApis,checkedApiResponse,renderGeneratedApis} from './generated-api-view.mjs?v=160';
import {checkedBackendReports,checkedReportResponse,renderBackendReports} from './backend-report-view.mjs?v=156';
import {mountCollectionQA} from './collection-qa-view.mjs?v=161';
// Owner-only generated data collections. No records are put in source, preview,
// public site markup or local storage.
const labels={
 'Generated dashboards':['Panelet e gjeneruara','Tableaux de bord générés'],
 'Owner only · Verified data from the saved project':['Vetëm pronari · Të dhëna të verifikuara nga projekti i ruajtur','Propriétaire uniquement · Données vérifiées du projet enregistré'],
 'Dashboard unavailable: restore the original data sources.':['Paneli nuk është i disponueshëm: rikthe burimet origjinale të të dhënave.','Tableau de bord indisponible : restaurez les sources originales.'],
 'Refresh dashboard':['Rifresko panelin','Actualiser le tableau de bord'],
 'Dashboard verified':['Paneli u verifikua','Tableau de bord vérifié'],
 'Dashboard unavailable. Refresh records.':['Paneli nuk është i disponueshëm. Rifresko regjistrat.','Tableau de bord indisponible. Actualisez les dossiers.'],
 'Data revision':['Versioni i të dhënave','Révision des données'],
 'Refresh to load verified server results.':['Rifresko për të ngarkuar rezultatet e verifikuara nga serveri.','Actualisez pour charger les résultats vérifiés du serveur.'],
 'Metric':['Tregues','Indicateur'],'Chart':['Grafik','Graphique'],'Table':['Tabelë','Tableau'],
 'Showing first':['Shfaqen të parët','Premiers résultats'],
 'Bar length shows absolute magnitude; signs shown in text.':['Gjatësia tregon madhësinë absolute; shenja shfaqet në tekst.','La longueur indique la valeur absolue ; le signe figure dans le texte.'],
 'Route condition':['Kushti i rrugëtimit','Condition du parcours'],
 'Skipped: condition did not match':['Nuk u krijua: kushti nuk u plotësua','Ignoré : condition non satisfaite'],
 'Created automatically when source approval matches the condition. Review the pending record.':['Krijohet automatikisht kur miratimi plotëson kushtin. Shqyrto regjistrin në pritje.','Créé automatiquement lorsque l’approbation satisfait la condition. Examinez le dossier en attente.'],
 'Generated APIs':['API-të e gjeneruara','API générées'],
 'Owner only · Read-only · Verified response':['Vetëm pronari · Vetëm lexim · Përgjigje e verifikuar','Propriétaire uniquement · Lecture seule · Réponse vérifiée'],
 'Run API':['Ekzekuto API-n','Exécuter l’API'],
 'API verified':['API u verifikua','API vérifiée'],
 'API unavailable: restore the original collection.':['API nuk disponohet: rikthe koleksionin origjinal.','API indisponible : restaurez la collection originale.'],
 'API unavailable. Refresh records.':['API nuk disponohet. Rifresko regjistrat.','API indisponible. Actualisez les dossiers.'],
 'Page size':['Madhësia e faqes','Taille de page'],'Page':['Faqja','Page'],
 'Previous page':['Faqja e mëparshme','Page précédente'],'Next page':['Faqja tjetër','Page suivante'],
 'No matching records':['Nuk ka regjistra përkatës','Aucun dossier correspondant'],

 'Server reports':['Raportet e serverit','Rapports du serveur'],
 'Run server report':['Ekzekuto raportin','Exécuter le rapport'],
 'Server report verified':['Raporti u verifikua në server','Rapport vérifié sur le serveur'],
 'Server report unavailable. Refresh records.':['Raporti nuk është i disponueshëm. Rifresko regjistrat.','Rapport indisponible. Actualisez les dossiers.'],
 'Count':['Numërim','Nombre'],'Sum':['Shumë','Somme'],'Average':['Mesatare','Moyenne'],'Minimum':['Minimumi','Minimum'],'Maximum':['Maksimumi','Maximum'],
 'All statuses':['Të gjitha gjendjet','Tous les statuts'],'Grouped by':['Grupuar sipas','Regroupé par'],'Result':['Rezultati','Résultat'],'Records':['Regjistra','Dossiers'],'Not available':['Nuk disponohet','Non disponible'],
 'Data collections':['Koleksionet e të dhënave','Collections de données'],
 'Private records on the server. Public requests are accepted only after publication.':['Regjistra privatë në server. Kërkesat publike pranohen vetëm pas publikimit.','Dossiers privés sur le serveur. Les demandes publiques sont acceptées uniquement après publication.'],
 'Refresh records':['Rifresko regjistrat','Actualiser les dossiers'],
 'Saved on server':['U ruajt në server','Enregistré sur le serveur'],
 'Records unavailable. Refresh to retry.':['Regjistrat nuk janë të disponueshëm. Rifresko për të riprovuar.','Dossiers indisponibles. Actualisez pour réessayer.'],
 'Save failed. Refresh to check the latest data.':['Ruajtja dështoi. Rifresko për të kontrolluar të dhënat e fundit.','Échec de l’enregistrement. Actualisez pour vérifier.'],
 'Public request form':['Formular kërkesash publike','Formulaire de demandes publiques'],
 'Owner only':['Vetëm pronari','Propriétaire uniquement'],
 'Archived schema (existing records retained)':['Skemë e arkivuar (regjistrat ruhen)','Schéma archivé (dossiers conservés)'],
 'Maximum records':['Maksimumi i regjistrave','Maximum de dossiers'],
 'Unique fields':['Fushat unike','Champs uniques'],
 'No records yet':['Nuk ka ende regjistra','Aucun dossier'],
 'Add record':['Shto regjistër','Ajouter un dossier'],
 'Update record':['Përditëso regjistrin','Modifier le dossier'],
 'Edit record':['Modifiko regjistrin','Modifier le dossier'],
 'Cancel edit':['Anulo modifikimin','Annuler la modification'],
 'Approve request':['Mirato kërkesën','Approuver la demande'],
 'Reject request':['Refuzo kërkesën','Refuser la demande'],
 'Delete record':['Fshi regjistrin','Supprimer le dossier'],
 'Delete this record permanently?':['Ta fshijmë përgjithmonë këtë regjistër?','Supprimer définitivement ce dossier ?'],
 'Generated by workflow':['Gjeneruar nga procesi','Généré par le processus'],
 'Workflow source':['Burimi i procesit','Source du processus'],
 'Next stage on approval':['Faza tjetër pas miratimit','Étape suivante après approbation'],
 'Open stage page':['Hap faqen e fazës','Ouvrir la page de l’étape'],
 'Created automatically after source approval. Review the pending record.':['Krijohet automatikisht pas miratimit të burimit. Shqyrto regjistrin në pritje.','Créé automatiquement après approbation de la source. Examinez le dossier en attente.'],
 'Workflow source unavailable':['Burimi i procesit nuk është i disponueshëm.','Source du processus indisponible.'],
 'Cancelled':['Anuluar','Annulé'],
 'Cancel allocation':['Anulo rezervimin e kapacitetit','Annuler la réservation de capacité'],
 'Cancel and release reserved capacity?':['Të anulohet dhe lirohet kapaciteti i rezervuar?','Annuler et libérer la capacité réservée ?'],
 'Reserved capacity':['Kapaciteti i rezervuar','Capacité réservée'],
 'Available capacity':['Kapaciteti i disponueshëm','Capacité disponible'],
 'Capacity rules':['Rregullat e kapacitetit','Règles de capacité'],
 'Insufficient collection capacity':['Kapacitet i pamjaftueshëm. Kërkesa mbetet në pritje.','Capacité insuffisante. La demande reste en attente.'],
 'Pending':['Në pritje','En attente'],'Approved':['Miratuar','Approuvé'],'Rejected':['Refuzuar','Refusé'],
 'Visitor':['Vizitor','Visiteur'],'Owner':['Pronar','Propriétaire'],
 'Choose':['Zgjidh','Choisir'],
 'Duplicate collection value':['Kjo vlerë unike ekziston tashmë.','Cette valeur unique existe déjà.'],
 'Collection quota exceeded':['Është arritur kufiri i regjistrave.','La limite des dossiers est atteinte.'],
 'Revision conflict':['Të dhënat kanë ndryshuar. Rifresko regjistrat.','Les données ont changé. Actualisez les dossiers.'],
 'Invalid collection transition':['Ky ndryshim nuk lejohet për gjendjen aktuale.','Cette modification est interdite dans l’état actuel.'],
 'Related record unavailable':['Regjistri i lidhur nuk është i disponueshëm ose i miratuar.','Le dossier lié est indisponible ou non approuvé.'],
 'Related record in use':['Regjistri është i lidhur me regjistra të tjerë.','Le dossier est lié à d’autres dossiers.'],
 'Approve a related record first':['Mirato fillimisht një regjistër për lidhjen.','Approuvez d’abord un dossier à lier.'],
 'Linked records':['Regjistra të lidhur','Dossiers liés'],
 'From linked record':['Marrë nga regjistri i lidhur','Issu du dossier lié'],
 'Unique combinations':['Kombinime unike','Combinaisons uniques'],
 'Calculated on server':['Llogaritet në server','Calculé sur le serveur'],
 'Business constraints':['Kushtet e biznesit','Conditions métier'],
 'Business rule rejected':['Rregulli i biznesit nuk u plotësua. Kontrollo kushtet dhe vlerat.','La règle métier n’est pas satisfaite. Vérifiez les conditions et les valeurs.'],
 'AND':['DHE','ET'],'OR':['OSE','OU'],'When':['Kur','Lorsque'],'required:':['kërkohet:','obligatoire :'],'must be provided':['duhet plotësuar','doit être renseigné'],
 'AI table rules':['Rregullat e tabelës me AI','Règles de la table par IA'],
 'New and edited records only; existing records and source versions stay unchanged.':['Vetëm regjistrat e rinj dhe të modifikuar; regjistrat ekzistues dhe versionet e kodit nuk ndryshojnë.','Uniquement les nouveaux dossiers et les dossiers modifiés ; les dossiers existants et les versions du code restent inchangés.'],
 'Prospective admission rules':['Rregullat për regjistrat e ardhshëm','Règles d’admission prospectives'],
 'Describe a table rule':['Përshkruaj rregullin e tabelës','Décrivez une règle de la table'],
 'Propose table rule':['Propozo rregullin e tabelës','Proposer la règle de la table'],
 'Approve table rule':['Mirato rregullin e tabelës','Approuver la règle de la table'],
 'Discard rule proposal':['Hidh poshtë propozimin','Annuler la proposition'],
 'New conditional rule':['Rregull i ri i kushtëzuar','Nouvelle règle conditionnelle'],
 'Existing records not satisfying the new condition (retained)':['Regjistra ekzistues që nuk plotësojnë kushtin e ri (ruhen)','Dossiers existants ne satisfaisant pas la nouvelle condition (conservés)'],
 'Specify a prospective numeric range or a conditional requirement.':['Përcakto një kufi numerik ose një kërkesë të kushtëzuar për regjistrat e rinj.','Indiquez une limite numérique ou une exigence conditionnelle pour les nouveaux dossiers.'],
 'At most four conditional rules per table.':['Maksimumi katër rregulla të kushtëzuara për tabelë.','Quatre règles conditionnelles maximum par table.'],
 'Current range':['Kufijtë aktualë','Limites actuelles'],
 'New range':['Kufijtë e rinj','Nouvelles limites'],
 'Existing records retained':['Regjistra ekzistues të ruajtur','Dossiers existants conservés'],
 'Existing records outside the new range (retained)':['Regjistra ekzistues jashtë kufijve të rinj (ruhen)','Dossiers existants hors limites (conservés)'],
 'Rule saved on server':['Rregulli u ruajt në server','Règle enregistrée sur le serveur'],
 'Rule already applied':['Rregulli është tashmë aktiv','Règle déjà appliquée'],
 'Specify one required numeric field and a minimum or maximum for new records.':['Përcakto një fushë numerike të detyrueshme dhe minimumin ose maksimumin për regjistrat e rinj.','Indiquez un champ numérique obligatoire et un minimum ou maximum pour les nouveaux dossiers.'],
 'Rule proposal expired. Refresh and propose again.':['Propozimi skadoi. Rifresko dhe propozo përsëri.','Proposition expirée. Actualisez et proposez à nouveau.'],
 'Loading records…':['Duke ngarkuar regjistrat…','Chargement des dossiers…']
};
const key=x=>typeof x==='string'&&/^[a-z][a-z0-9_]{0,23}$/.test(x);
const text=x=>typeof x==='string'&&x.length>0&&x.length<=200&&!/[\u0000-\u001f]/u.test(x);
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
function validSchema(s){
 return [1,2,3,4,5,6].includes(s?.version)&&text(s.title)&&['private','requests'].includes(s.access)&&Number.isSafeInteger(s.limit)&&s.limit>=1&&s.limit<=250&&Array.isArray(s.unique)&&s.unique.length<=3&&Array.isArray(s.fields)&&s.fields.length>=1&&s.fields.length<=8&&new Set(s.fields.map(f=>f.key)).size===s.fields.length&&s.fields.every(f=>key(f.key)&&text(f.label)&&typeof f.required==='boolean'&&['text','email','date','integer','decimal','choice','reference','computed','lookup'].includes(f.type)&&(!['integer','decimal'].includes(f.type)||Number.isFinite(f.min)&&Number.isFinite(f.max)&&f.min<=f.max)&& (f.type!=='choice'||Array.isArray(f.options)&&f.options.length>=2&&f.options.length<=12&&f.options.every(text)))&&s.fields.every(f=>f.type!=='reference'||[2,3,4,5,6].includes(s.version)&&s.access==='private'&&/^[a-f0-9]{24}$/.test(f.target)&&key(f.display))&&([3,4,5,6].includes(s.version)?validBusinessSchema(s):(s.version===2)===s.fields.some(f=>f.type==='reference')&&!s.fields.some(f=>['computed','lookup'].includes(f.type)))&&s.fields.every(f=>f.type!=='lookup'||[4,5,6].includes(s.version)&&s.access==='private'&&f.required&&key(f.via)&&key(f.source)&&s.fields.some(r=>r.key===f.via&&r.type==='reference'&&r.required))&&s.unique.every(k=>s.fields.some(f=>f.key===k&&!['computed','lookup'].includes(f.type)))&&(![4,5,6].includes(s.version)||Array.isArray(s.uniqueGroups)&&s.uniqueGroups.length<=3&&([5,6].includes(s.version)||s.uniqueGroups.length||s.fields.some(f=>f.type==='lookup'))&&s.uniqueGroups.every(g=>Array.isArray(g)&&g.length>=2&&g.length<=4&&new Set(g).size===g.length&&g.every(k=>s.fields.some(f=>f.key===k&&f.required&&!['computed','lookup'].includes(f.type))))&&new Set(s.uniqueGroups.map(g=>JSON.stringify([...g].sort()))).size===s.uniqueGroups.length)&&(s.version!==5||validAllocations(s))&&(s.version!==6||validWorkflow(s)&&Array.isArray(s.allocations)&&(s.allocations.length===0||validAllocations(s)));
}
function workflowVia(s){return s.workflow?s.fields.find(f=>f.key===s.workflow.via&&f.type==='reference'):null}
function validRoute(c,source){
 return exact(c,['mode','predicates'])&&['all','any'].includes(c.mode)&&Array.isArray(c.predicates)&&c.predicates.length>=1&&c.predicates.length<=2&&(c.predicates.length!==1||c.mode==='all')&&new Set(c.predicates.map(x=>JSON.stringify(x))).size===c.predicates.length&&c.predicates.every(p=>{
  if(!exact(p,['field','op','value'])||!key(p.field)||!['==','!=','>=','<=','>','<'].includes(p.op))return false;
  const n=typeof p.value==='number'&&Number.isFinite(p.value)&&Math.abs(p.value)<=1e12,q=typeof p.value==='string'&&p.value===p.value.trim()&&p.value.length>0&&p.value.length<=80&&!/[<>\u0000-\u001f]/u.test(p.value)&&['==','!='].includes(p.op);
  if(!n&&!q)return false;if(!source)return true;const f=source.fields.find(x=>x.key===p.field);
  return !!f?.required&&(n?['integer','decimal','computed','lookup'].includes(f.type):f.type==='choice'&&f.options.includes(p.value));
 });
}
export function routeMatches(c,values){
 if(!c)return true;const matches=c.predicates.map(({field,op,value})=>{const v=values[field];return typeof v===typeof value&&(op==='=='?v===value:op==='!='?v!==value:op==='>='?v>=value:op==='<='?v<=value:op==='>'?v>value:v<value)});return c.mode==='any'?matches.some(Boolean):matches.every(Boolean);
}
export function routeLabel(c,source,language){const join=c.mode==='any'?({en:' OR ',sq:' OSE ',fr:' OU '}[language]??' OR '):({en:' AND ',sq:' DHE ',fr:' ET '}[language]??' AND ');return c.predicates.map(p=>(source?.fields.find(f=>f.key===p.field)?.label??p.field)+' '+p.op+' '+JSON.stringify(p.value)).join(join)}
function validWorkflow(s){const w=s.workflow;return !!w&&exact(w,['via','mappings',...(Object.hasOwn(w,'condition')?['condition']:[])])&&(w.condition===undefined||validRoute(w.condition))&&s.access==='private'&&workflowVia(s)?.required&&s.unique.includes(w.via)&&Array.isArray(w.mappings)&&w.mappings.length<=7&&new Set(w.mappings.map(m=>m?.to)).size===w.mappings.length&&w.mappings.every(m=>m&&Object.keys(m).length===2&&key(m.from)&&m.to!==w.via&&s.fields.some(f=>f.key===m.to&&!['computed','lookup'].includes(f.type)))&&s.fields.filter(f=>f.required&&!['computed','lookup'].includes(f.type)&&f.key!==w.via).every(f=>w.mappings.some(m=>m.to===f.key))}
function validAllocations(s){return s.access==='private'&&Array.isArray(s.allocations)&&s.allocations.length>=1&&s.allocations.length<=2&&new Set(s.allocations.map(a=>a?.via+':'+a?.capacity)).size===s.allocations.length&&s.allocations.every(a=>a&&Object.keys(a).length===3&&key(a.capacity)&&s.fields.some(f=>f.key===a.via&&f.type==='reference'&&f.required)&&s.fields.some(f=>f.key===a.quantity&&f.type==='integer'&&f.required&&f.min>=1))}
function validAvailability(r,schema){if(r.availability===undefined)return true;const a=r.availability;return r.status==='approved'&&a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length>0&&Object.entries(a).every(([k,v])=>schema.fields.some(f=>f.key===k&&f.type==='integer'&&f.required&&f.min>=0)&&v&&Object.keys(v).length===3&&[v.total,v.used,v.available].every(n=>Number.isSafeInteger(n)&&n>=0)&&v.total===r.values[k]&&v.total===v.used+v.available)}
function validBusinessGuard(s,guard){
 const numeric=k=>s.fields.some(f=>f.key===k&&f.required&&['integer','decimal','computed','lookup'].includes(f.type)),number=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e12;
 const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const legacy=p=>p&&numeric(p.left)&&['>=','>','<=','<','==','!='].includes(p.compare)&&p.right&&(p.right.kind==='number'?number(p.right.value):p.right.kind==='field'&&numeric(p.right.value));
 const typed=p=>{
  if(p?.kind==='numeric')return exact(p,['kind','left','compare','right'])&&exact(p.right,['kind','value'])&&legacy(p)&&(p.right.kind!=='field'||p.right.value!==p.left);
  const f=s.fields.find(f=>f.key===p?.field);
  if(p?.kind==='choice')return exact(p,['kind','field','compare','value'])&&f?.type==='choice'&&f.required&&['==','!='].includes(p.compare)&&f.options.includes(p.value);
  return p?.kind==='present'&&exact(p,['kind','field'])&&f&&!f.required&&['text','email','date','integer','decimal','choice'].includes(f.type)
 };
 const group=(c,valid,strict=false)=>c&&(!strict||exact(c,['mode','predicates']))&&['all','any'].includes(c.mode)&&Array.isArray(c.predicates)&&c.predicates.length>=1&&c.predicates.length<=2&&(!strict||(c.predicates.length!==1||c.mode==='all')&&new Set(c.predicates.map(p=>JSON.stringify(p))).size===c.predicates.length)&&c.predicates.every(valid);
 return (c=>c?.mode==='when'?exact(c,['mode','trigger','require'])&&group(c.trigger,typed,true)&&group(c.require,typed,true):group(c,legacy))(guard);
}
function validBusinessSchema(s){
 return Array.isArray(s.constraints)&&s.constraints.length<=4&&(s.constraints.length>0||s.fields.some(f=>f.type==='computed')||[4,5,6].includes(s.version))&&s.fields.filter(f=>f.type==='computed').length<=4&&s.fields.every(f=>f.type!=='computed'||f.required===true&&(Array.isArray(f.program)||f.program&&typeof f.program==='object'))&&s.constraints.every(c=>validBusinessGuard(s,c));

}
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const numericField=f=>f.required&&['integer','decimal'].includes(f.type);
const validRange=(f,r)=>f&&numericField(f)&&exact(r,['min','max'])&&[r.min,r.max].every(n=>Number.isFinite(n)&&n>=f.min&&n<=f.max&&(f.type!=='integer'||Number.isSafeInteger(n)))&&r.min<=r.max;
function checkedRules(c){
 const rules=c.admissionRules;
 if(rules===undefined)return true;
 return c.schema.access==='private'&&Array.isArray(rules)&&rules.length<=c.schema.fields.length&&new Set(rules.map(r=>r?.field)).size===rules.length&&rules.every(r=>{const f=c.schema.fields.find(f=>f.key===r?.field);return exact(r,['field','min','max'])&&validRange(f,{min:r.min,max:r.max})&&(r.min!==f.min||r.max!==f.max)});
}
const conditionIdentity=g=>JSON.stringify([g.mode,...[g.trigger,g.require].map(x=>[x.mode,x.predicates.map(p=>JSON.stringify(Object.entries(p).sort())).sort()])]);
function validConditions(c){
 const rules=c.admissionConditions;
 return rules===undefined||c.schema.access==='private'&&Array.isArray(rules)&&rules.length<=4&&rules.every(g=>g?.mode==='when'&&validBusinessGuard(c.schema,g))&&new Set(rules.map(conditionIdentity)).size===rules.length;
}
function conditionMatches(g,v){
 const match=p=>{
  if(p.kind==='present')return v[p.field]!==null&&v[p.field]!==undefined;
  if(p.kind==='choice')return p.compare==='=='?v[p.field]===p.value:v[p.field]!==p.value;
  const a=v[p.left],b=p.right.kind==='number'?p.right.value:v[p.right.value];
  if(!Number.isFinite(a)||!Number.isFinite(b))throw Error('Invalid collection rule response');
  return {'>=':a>=b,'>':a>b,'<=':a<=b,'<':a<b,'==':a===b,'!=':a!==b}[p.compare];
 };
 const group=x=>x.mode==='all'?x.predicates.every(match):x.predicates.some(match);
 return !group(g.trigger)||group(g.require);
}
export function describeCondition(schema,rule,t){
 const label=k=>schema.fields.find(f=>f.key===k)?.label??k;
 const describe=p=>p.kind==='present'?label(p.field)+' '+t('must be provided'):p.kind==='choice'?label(p.field)+' '+p.compare+' «'+p.value+'»':label(p.left)+' '+p.compare+' '+(p.right.kind==='field'?label(p.right.value):p.right.value);
 const group=g=>g.predicates.map(describe).join(' '+t(g.mode==='any'?'OR':'AND')+' ');
 return t('When')+' '+group(rule.trigger)+', '+t('required:')+' '+group(rule.require);
}
export function checkedAdmissionProposal(p,data,c,sourceRevision){
 if(!p||p.version!==1||p.admissionRuleVersion!==1||p.publicAccess!==false||p.sourceRevision!==sourceRevision||p.revision!==data.revision||p.collectionId!==c.id||!c.active||c.schema.access!=='private'||!['review','unchanged','clarification'].includes(p.status))throw Error('Invalid collection rule proposal');
 if(p.status==='clarification'){if(!['unsupported_collection','unknown_table','unsupported_request','unknown_field','invalid_value','condition_limit'].includes(p.reason))throw Error('Invalid collection rule proposal');return p}
 const h=p.change;
 if(h?.kind==='condition'){
  const g=h.condition,conditions=c.admissionConditions??[];
  if(p.admissionConditionVersion!==1||data.admissionConditionVersion!==1||!exact(h,['kind','condition','existing','outside'])||g?.mode!=='when'||!validBusinessGuard(c.schema,g)||h.existing!==c.records.length||h.outside!==c.records.filter(r=>!conditionMatches(g,r.values)).length)throw Error('Invalid collection rule proposal');
  const present=conditions.some(x=>conditionIdentity(x)===conditionIdentity(g));
  if(p.status==='review'?(present||conditions.length>=4||!uuid(p.proposalId)||!Number.isFinite(Date.parse(p.expiresAt))):!present)throw Error('Invalid collection rule proposal');
  return p;
 }
 const f=c.schema.fields.find(f=>f.key===h?.field);
 if(!exact(h,['field','before','after','existing','outside'])||!validRange(f,h.before)||!validRange(f,h.after)||h.existing!==c.records.length||h.outside!==c.records.filter(r=>r.values[h.field]<h.after.min||r.values[h.field]>h.after.max).length)throw Error('Invalid collection rule proposal');
 const current=(c.admissionRules??[]).find(r=>r.field===h.field)??f;
 if(current.min!==h.before.min||current.max!==h.before.max||Number(h.before.min!==h.after.min)+Number(h.before.max!==h.after.max)!==(p.status==='review'?1:0)||p.status==='review'&&(!uuid(p.proposalId)||!Number.isFinite(Date.parse(p.expiresAt))))throw Error('Invalid collection rule proposal');
 return p;
}
export function verifyAdmissionSaved(previous,next,proposal){
 const c=previous.collections.find(c=>c.id===proposal.collectionId),conditional=proposal.change.kind==='condition';
 let expected=c.admissionRules??[],conditions=c.admissionConditions??[];
 if(conditional){conditions=[...conditions,proposal.change.condition];if(next.admissionConditionVersion!==1)throw Error('Invalid collection rule response')}
 else{
  const f=c.schema.fields.find(f=>f.key===proposal.change.field),after=proposal.change.after;
  expected=expected.filter(r=>r.field!==f.key);
  if(after.min!==f.min||after.max!==f.max)expected.push({field:f.key,...after});
  expected.sort((a,b)=>a.field.localeCompare(b.field,'en'));
 }
 if(next.revision!==previous.revision+1||next.replayed!==false||next.admissionRuleVersion!==1||next.collections.length!==previous.collections.length)throw Error('Invalid collection rule response');
 for(const old of previous.collections){
  const n=next.collections.find(x=>x.id===old.id);
  if(!n||JSON.stringify(n.schema)!==JSON.stringify(old.schema)||n.active!==old.active||n.path!==old.path||JSON.stringify(n.records)!==JSON.stringify(old.records)||JSON.stringify(n.admissionRules??[])!==JSON.stringify(old.id===c.id?expected:old.admissionRules??[])||JSON.stringify(n.admissionConditions??[])!==JSON.stringify(old.id===c.id?conditions:old.admissionConditions??[]))throw Error('Invalid collection rule response');
 }
 return next;
}
export function checkedCollections(raw,revision){
 if(!raw||raw.version!==1||raw.backendReportVersion!==undefined&&raw.backendReportVersion!==1||raw.admissionRuleVersion!==undefined&&raw.admissionRuleVersion!==1||raw.admissionConditionVersion!==undefined&&raw.admissionConditionVersion!==1||raw.publicAccess!==false||raw.sourceRevision!==revision||!Number.isSafeInteger(raw.revision)||raw.revision<0||!Array.isArray(raw.collections)||raw.collections.length>24||new Set(raw.collections.map(c=>c.id)).size!==raw.collections.length)throw Error('Invalid collection response');
 let count=0;for(const c of raw.collections){
  if(!c||! /^[a-f0-9]{24}$/.test(c.id)||typeof c.active!=='boolean'||c.active&&(typeof c.path!=='string'||! /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(c.path))||!c.active&&c.path!==null||!validSchema(c.schema)||!checkedRules(c)||!validConditions(c)||!Array.isArray(c.records)||c.records.length>c.schema.limit||new Set(c.records.map(r=>r.id)).size!==c.records.length)throw Error('Invalid collection response');
  count+=c.records.length;
  for(const r of c.records){if(!r||!uuid(r.id)||!['pending','approved','rejected','cancelled'].includes(r.status)||r.status==='cancelled'&&!c.schema.allocations?.length||!['visitor','owner','member','workflow'].includes(r.origin)||(r.origin==='workflow')!==!!c.schema.workflow||!r.values||Object.keys(r.values).length!==c.schema.fields.length||!c.schema.fields.every(f=>Object.hasOwn(r.values,f.key)&&(['computed','lookup'].includes(f.type)?typeof r.values[f.key]==='number'&&Number.isFinite(r.values[f.key])&&Math.abs(r.values[f.key])<=1e12:(r.values[f.key]===null&&!f.required||typeof r.values[f.key]==='string'&&r.values[f.key].length<=200||typeof r.values[f.key]==='number'&&Number.isFinite(r.values[f.key]))))||!Number.isFinite(Date.parse(r.createdAt))||!Number.isFinite(Date.parse(r.updatedAt))||!validAvailability(r,c.schema))throw Error('Invalid collection response')}
  checkedBackendReports(raw,c);
 }
 if(count>500)throw Error('Invalid collection response');
 for(const c of raw.collections)for(const f of c.schema.fields.filter(f=>f.type==='reference')){
  const target=raw.collections.find(x=>x.id===f.target),display=target?.schema.fields.find(x=>x.key===f.display);
  if(c.active&&(!target?.active||!display?.required||!['text','email'].includes(display.type)||!target.schema.unique.includes(f.display))||f.target===c.id)throw Error('Invalid collection response');
  for(const r of c.records){const v=r.values[f.key];if(v===null&&!f.required)continue;if(!uuid(v)||!display?.required||!['text','email'].includes(display.type)||!target.schema.unique.includes(f.display)||!target.records.some(x=>x.id===v&&x.status==='approved'))throw Error('Invalid collection response')}
 }
 for(const c of raw.collections)for(const f of c.schema.fields.filter(f=>f.type==='lookup')){
  const via=c.schema.fields.find(r=>r.key===f.via),target=raw.collections.find(x=>x.id===via?.target),value=target?.schema.fields.find(x=>x.key===f.source);
  if(c.active&&(!target?.active||!value?.required||!['integer','decimal','computed','lookup'].includes(value.type)))throw Error('Invalid collection response');
  for(const r of c.records){const related=target?.records.find(x=>x.id===r.values[f.via]&&x.status==='approved');if(!value?.required||!['integer','decimal','computed','lookup'].includes(value.type)||!related||related.values[f.source]!==r.values[f.key])throw Error('Invalid collection response')}
 }
 for(const c of raw.collections)for(const a of c.schema.allocations??[]){const via=c.schema.fields.find(f=>f.key===a.via),target=raw.collections.find(x=>x.id===via?.target);if(c.active&&(!target?.active||!target.schema.fields.some(f=>f.key===a.capacity&&f.type==='integer'&&f.required&&f.min>=0)))throw Error('Invalid collection response')}
 for(const c of raw.collections.filter(x=>x.schema.workflow)){
  const via=workflowVia(c.schema),source=raw.collections.find(x=>x.id===via?.target);
  if(c.schema.workflow.condition!==undefined&&(!source||!validRoute(c.schema.workflow.condition,source.schema)))throw Error('Invalid collection response');
  if(c.active&&(!source?.active||c.schema.workflow.mappings.some(m=>!source.schema.fields.some(f=>f.key===m.from))))throw Error('Invalid collection response');
  for(const r of c.records){const origin=source?.records.find(x=>x.id===r.values[via.key]&&x.status==='approved');if(!origin||!routeMatches(c.schema.workflow.condition,origin.values)||c.schema.workflow.mappings.some(m=>r.values[m.to]!==origin.values[m.from]))throw Error('Invalid collection response')}
 }
 checkedGeneratedApis(raw);checkedGeneratedDashboards(raw);return raw;
}
export function mountCollections({document,container,app,onOpenPage}){
 if(!app?.collections)return {dispose(){},translate(){}};
 const t=k=>(document.documentElement.lang==='sq'?labels[k]?.[0]:document.documentElement.lang==='fr'?labels[k]?.[1]:k)??k;
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy)e.textContent=t(copy);return e};
 const root=make('details');root.className='studio-operations studio-collections';root.hidden=true;
 const summary=make('summary','Data collections'),note=make('p','Private records on the server. Public requests are accepted only after publication.'),refresh=make('button','Refresh records'),status=make('p'),regions=make('div');
 refresh.type='button';status.setAttribute('role','status');regions.className='studio-ops-regions';root.append(summary,note,refresh,status);const qa=mountCollectionQA({document,container:root,app});root.append(regions);container.insertBefore(root,container.querySelector('.xsus-web-workspace'));
 const apiResults=new Map(),dashboardResults=new Map();
 let data=null,workspaceKey=null,epoch=0,busy=false,disposed=false,editing=null,statusCopy='',knownMarker=false,knownRecords=false,lastLock=null,rejectedDraft=null,ruleDraft=null,ruleReview=null;
 const snapshot=()=>app.workspace.snapshot();
 const locked=()=>{const s=snapshot();return busy||s.dirty||s.busy||!!s.proposal};
 function visibleMarker(s){return Object.values(s.source?.files??{}).some(v=>typeof v==='string'&&v.includes('data-xs-collection='))}
 function btn(copy,fn,disabled=false){const e=make('button',copy);e.type='button';e.disabled=disabled||locked();e.addEventListener('click',fn);return e}
 function related(f){return data?.collections.find(c=>c.id===f.target)}
 function labelFor(f,id){return related(f)?.records.find(r=>r.id===id)?.values[f.display]??''}
 function linkedCount(c,r){return (data?.collections??[]).reduce((n,x)=>n+x.records.filter(record=>x.schema.fields.some(f=>f.type==='reference'&&f.target===c.id&&record.values[f.key]===r.id)).length,0)}
 function render(){
  if(disposed)return;summary.textContent=t('Data collections');note.textContent=t('Private records on the server. Public requests are accepted only after publication.');refresh.textContent=t('Refresh records');refresh.disabled=locked();status.textContent=statusCopy?t(statusCopy):'';
  root.hidden=!(knownMarker||knownRecords||data?.collections.length||data?.generatedApis?.length||data?.generatedDashboards?.length);regions.replaceChildren();if(!data)return;
  const dashboardPanel=renderGeneratedDashboards({document,data,t,button:btn,onRun:typeof app.collections.dashboard==='function'?runDashboard:null,results:dashboardResults});if(dashboardPanel)regions.append(dashboardPanel);
  const apiPanel=renderGeneratedApis({document,data,projectId:snapshot().id,t,button:btn,onRun:typeof app.collections.api==='function'?runApi:null,results:apiResults});if(apiPanel)regions.append(apiPanel);
  for(const c of data.collections){
   const section=make('section');section.className='studio-ops-region';section.dataset.collectionId=c.id;
   const h=make('h3');h.textContent=c.schema.title;section.append(h,make('p',c.active?(c.schema.access==='requests'?'Public request form':'Owner only'):'Archived schema (existing records retained)'));
   const details=make('p');details.textContent=t('Maximum records')+': '+c.records.length+' / '+c.schema.limit+(c.schema.unique.length?' · '+t('Unique fields')+': '+c.schema.fields.filter(f=>c.schema.unique.includes(f.key)).map(f=>f.label).join(', '):'');section.append(details);
   if([3,4,5,6].includes(c.schema.version)){const label=k=>c.schema.fields.find(f=>f.key===k)?.label??k;
    const lookup=c.schema.fields.filter(f=>f.type==='lookup');if(lookup.length){const p=make('p');p.textContent=t('From linked record')+': '+lookup.map(f=>{const via=c.schema.fields.find(x=>x.key===f.via),target=related(via),source=target?.schema.fields.find(x=>x.key===f.source);return f.label+' ← '+label(f.via)+' / '+(source?.label??f.source)}).join(' · ');section.append(p)}
    if(c.schema.uniqueGroups?.length){const p=make('p');p.textContent=t('Unique combinations')+': '+c.schema.uniqueGroups.map(group=>group.map(label).join(' + ')).join(' · ');section.append(p)}
    if(c.schema.allocations?.length){const p=make('p');p.textContent=t('Capacity rules')+': '+c.schema.allocations.map(a=>label(a.quantity)+' → '+label(a.via)+' / '+(related(c.schema.fields.find(f=>f.key===a.via))?.schema.fields.find(f=>f.key===a.capacity)?.label??a.capacity)).join(' · ');section.append(p)}
    const calculated=c.schema.fields.filter(f=>f.type==='computed');if(calculated.length){const p=make('p');p.textContent=t('Calculated on server')+': '+calculated.map(f=>f.label).join(', ');section.append(p)}
    if(c.schema.constraints.length){const title=make('strong','Business constraints'),list=make('ul');for(const rule of c.schema.constraints){const row=make('li');const describe=p=>p.kind==='present'?label(p.field)+' '+t('must be provided'):p.kind==='choice'?label(p.field)+' '+p.compare+' «'+p.value+'»':label(p.left)+' '+p.compare+' '+(p.right.kind==='field'?label(p.right.value):p.right.value);const group=g=>g.predicates.map(describe).join(' '+t(g.mode==='any'?'OR':'AND')+' ');row.textContent=rule.mode==='when'?t('When')+' '+group(rule.trigger)+', '+t('required:')+' '+group(rule.require):group(rule);list.append(row)}section.append(title,list)}
   }
   if(c.admissionRules?.length){const list=make('p');list.textContent=t('Prospective admission rules')+': '+c.admissionRules.map(r=>c.schema.fields.find(f=>f.key===r.field).label+' '+r.min+'–'+r.max).join(' · ');section.append(list)}
   if(c.admissionConditions?.length){const list=make('ul');for(const condition of c.admissionConditions){const li=make('li');li.textContent=describeCondition(c.schema,condition,t);list.append(li)}section.append(make('strong','Prospective admission rules'),list)}
   const reports=renderBackendReports({document,data,c,t,button:btn,onRun:typeof app.collections.report==='function'?runReport:null});if(reports)section.append(reports);
   const conditional=data.admissionConditionVersion===1,fields=c.schema.fields,anyTrigger=fields.some(f=>f.required&&['integer','decimal','computed','lookup','choice'].includes(f.type));
   if(data.admissionRuleVersion===1&&c.active&&c.schema.access==='private'&&(fields.some(numericField)||conditional&&anyTrigger)){
    const panel=make('details');panel.className='studio-rule-editor';panel.open=ruleDraft?.id===c.id||ruleReview?.collectionId===c.id;
    panel.append(make('summary','AI table rules'),make('p','New and edited records only; existing records and source versions stay unchanged.'));
    const caption=make('label'),input=make('textarea');input.maxLength=500;input.rows=2;input.disabled=locked();input.value=ruleDraft?.id===c.id?ruleDraft.prompt:'';
    const sample=c.schema.fields.find(numericField),sampleValue=sample?Math.min(sample.max,sample.min+(sample.type==='integer'?1:0.5)):0;
    const choice=fields.find(f=>f.required&&f.type==='choice'),optional=fields.find(f=>!f.required&&['text','email','date','integer','decimal','choice'].includes(f.type));
    const lang=document.documentElement.lang;
    const example=conditional&&choice&&optional?({sq:'Për regjistrat e rinj, kërko "'+optional.label+'" të plotësohet kur "'+choice.label+'" është "'+choice.options[0]+'".',fr:'Pour les nouveaux dossiers, exigez que "'+optional.label+'" soit renseigné lorsque "'+choice.label+'" est "'+choice.options[0]+'".',en:'For new records, require "'+optional.label+'" is provided when "'+choice.label+'" equals "'+choice.options[0]+'".'}[lang]):sample?({sq:'Për regjistrat e rinj, kërko "'+sample.label+'" minimumi '+sampleValue+'.',fr:'Pour les nouveaux dossiers, exigez que "'+sample.label+'" soit au moins '+sampleValue+'.',en:'For new records, require "'+sample.label+'" to be at least '+sampleValue+'.'}[lang]):'';
    caption.append(make('span','Describe a table rule'),input);input.placeholder=example??'';
    if(conditional)panel.append(make('p','Specify a prospective numeric range or a conditional requirement.'));
    input.addEventListener('input',()=>{ruleDraft={id:c.id,prompt:input.value};if(ruleReview){ruleReview=null;const old=panel.querySelector('.studio-rule-review');old?.remove()}});
    panel.append(caption,btn('Propose table rule',()=>{if(input.value.trim())void ruleAction(c.id,'rule.propose',{prompt:input.value,...(conditional?{policyVersion:2}:{})})}));
    if(ruleReview?.collectionId===c.id){
     const preview=make('div');preview.className='studio-rule-review';const h=ruleReview.change,f=c.schema.fields.find(f=>f.key===h.field);
     if(h.kind==='condition'){preview.append(make('strong','New conditional rule'),make('p',describeCondition(c.schema,h.condition,t)),make('p',t('Existing records retained')+': '+h.existing),make('p',t('Existing records not satisfying the new condition (retained)')+': '+h.outside))}
     else preview.append(make('strong',f.label),make('p',t('Current range')+': '+h.before.min+'–'+h.before.max),make('p',t('New range')+': '+h.after.min+'–'+h.after.max),make('p',t('Existing records retained')+': '+h.existing),make('p',t('Existing records outside the new range (retained)')+': '+h.outside));preview.append(btn('Approve table rule',()=>void ruleAction(c.id,'rule.apply',{proposalId:ruleReview.proposalId,approved:true})),btn('Discard rule proposal',()=>{ruleReview=null;render()}));panel.append(preview)
    }
    section.append(panel);
   }
   const source=c.schema.workflow?related(workflowVia(c.schema)):null,successors=data.collections.filter(x=>x.active&&workflowVia(x.schema)?.target===c.id);
   if(c.schema.workflow){section.append(make('p',t('Workflow source')+': '+(source?.schema.title??'')+(source?.path?' · '+source.path:'')),make('p',c.schema.workflow.condition?'Created automatically when source approval matches the condition. Review the pending record.':'Created automatically after source approval. Review the pending record.'));if(c.schema.workflow.condition)section.append(make('p',t('Route condition')+': '+routeLabel(c.schema.workflow.condition,source?.schema,document.documentElement.lang)))}
   for(const stage of successors)section.append(make('p',t('Next stage on approval')+': '+stage.schema.title+' · '+stage.path+(stage.schema.workflow.condition?' · '+routeLabel(stage.schema.workflow.condition,c.schema,document.documentElement.lang):'')));
   if(c.active&&(c.schema.workflow||successors.length)&&typeof onOpenPage==='function')section.append(btn('Open stage page',()=>onOpenPage(c.path)));
   const target=editing?.collectionId===c.id?c.records.find(r=>r.id===editing.recordId):null;
   if(c.active&&!c.schema.workflow){
    const form=make('form');form.className='studio-ops-form';const controls=new Map();let blockedReference=false;
    for(const f of c.schema.fields.filter(f=>!['computed','lookup'].includes(f.type))){const label=make('label'),caption=make('span');caption.textContent=f.label;const el=make(['choice','reference'].includes(f.type)?'select':'input');el.name=f.key;el.required=f.required;el.disabled=locked();
     if(f.type==='choice'){const blank=make('option','Choose');blank.value='';el.append(blank);for(const x of f.options){const o=make('option');o.textContent=x;o.value=x;el.append(o)}}
     else if(f.type==='reference'){
      const collection=related(f),approved=collection?.active?collection.records.filter(r=>r.status==='approved'):[];
      const blank=make('option','Choose');blank.value='';el.append(blank);
      for(const row of approved){const o=make('option');const a=c.schema.allocations?.find(a=>a.via===f.key),available=a?row.availability?.[a.capacity]?.available:undefined;o.textContent=row.values[f.display]+(available===undefined?'':' · '+t('Available capacity')+': '+available);o.value=row.id;el.append(o)}
      if(!approved.length){label.append(make('p','Approve a related record first'));if(f.required)blockedReference=true}
     }
     else{el.type=['integer','decimal'].includes(f.type)?'number':f.type;if(['integer','decimal'].includes(f.type)){el.min=String(f.min);el.max=String(f.max);el.step=f.type==='integer'?'1':'any'}else if(['text','email'].includes(f.type))el.maxLength=200}
     el.value=(rejectedDraft?.collectionId===c.id&&rejectedDraft.recordId===(target?.id??null)?rejectedDraft.values[f.key]:target?.values[f.key])??'';controls.set(f.key,el);label.append(caption,el);form.append(label)
    }
    const save=make('button',target?'Update record':'Add record');save.type='submit';save.disabled=locked()||blockedReference;form.append(save);if(target)form.append(btn('Cancel edit',()=>{editing=null;rejectedDraft=null;render()}));
    form.addEventListener('submit',e=>{e.preventDefault();if(locked()||blockedReference||!form.checkValidity())return;const values=Object.fromEntries([...controls].map(([k,el])=>[k,el.value]));void mutate(c.id,target?'update':'create',target?{id:target.id,values}:{values})});section.append(form);
   }
   const rows=make('div');rows.className='studio-ops-rows';
   for(const r of [...c.records].reverse()){
    const item=make('article');item.className='studio-ops-record';
    const title=make('strong');title.textContent=t(r.status[0].toUpperCase()+r.status.slice(1))+' · '+(r.origin==='member'?(document.documentElement.lang==='sq'?'Përdorues i autorizuar':document.documentElement.lang==='fr'?'Utilisateur autorisé':'Authorized user'):t(r.origin==='workflow'?'Generated by workflow':r.origin==='visitor'?'Visitor':'Owner'));item.append(title);
    for(const f of c.schema.fields){const p=make('p');p.textContent=f.label+': '+(f.type==='reference'?labelFor(f,r.values[f.key]):r.values[f.key]??'');item.append(p)}
    for(const [k,v] of Object.entries(r.availability??{})){const p=make('p');p.textContent=(c.schema.fields.find(f=>f.key===k)?.label??k)+' · '+t('Reserved capacity')+': '+v.used+' / '+v.total+' · '+t('Available capacity')+': '+v.available;item.append(p)}
    if(r.status==='pending'){if(c.active&&!c.schema.workflow)item.append(btn('Edit record',()=>{editing={collectionId:c.id,recordId:r.id};rejectedDraft=null;render()}));item.append(btn('Approve request',()=>void mutate(c.id,'review',{id:r.id,status:'approved'})),btn('Reject request',()=>void mutate(c.id,'review',{id:r.id,status:'rejected'})))}
    for(const stage of successors){const child=stage.records.find(x=>x.values[stage.schema.workflow.via]===r.id);if(child){item.append(make('p',stage.schema.title+' · '+t(child.status[0].toUpperCase()+child.status.slice(1))));if(typeof onOpenPage==='function')item.append(btn('Open stage page',()=>onOpenPage(stage.path)))}else if(r.status==='approved'&&stage.schema.workflow.condition&&!routeMatches(stage.schema.workflow.condition,r.values))item.append(make('p',stage.schema.title+' · '+t('Skipped: condition did not match')))}
    const count=linkedCount(c,r);if(count){const p=make('p');p.textContent=t('Linked records')+': '+count;item.append(p)}
    if(c.schema.allocations?.length&&r.status==='approved')item.append(btn('Cancel allocation',()=>{if(document.defaultView.confirm(t('Cancel and release reserved capacity?')))void mutate(c.id,'cancel',{id:r.id,approved:true})},count>0));
    const remove=btn('Delete record',()=>{if(document.defaultView.confirm(t('Delete this record permanently?')))void mutate(c.id,'delete',{id:r.id,approved:true})},count>0||!!c.schema.workflow||c.schema.allocations?.length&&['approved','cancelled'].includes(r.status));if(count)remove.title=t('Related record in use');item.append(remove);rows.append(item);
   }
   if(!c.records.length)rows.append(make('p','No records yet'));section.append(rows);regions.append(section);
  }
 }
 async function load(){
  const s=snapshot(),key=s.id&&s.revision>=0?s.id+':'+s.revision:null;if(!key||s.busy||s.dirty)return;const turn=++epoch;
  busy=true;apiResults.clear();dashboardResults.clear();ruleReview=null;statusCopy='Loading records…';render();
  try{const result=await app.collections.get(s.id);if(disposed||turn!==epoch||workspaceKey!==key)return;data=checkedCollections(result,s.revision);knownRecords=data.collections.length>0;statusCopy=''}
  catch{if(disposed||turn!==epoch||workspaceKey!==key)return;data=null;statusCopy='Records unavailable. Refresh to retry.'}
  finally{if(!disposed&&turn===epoch&&workspaceKey===key){busy=false;render()}}
 }
 async function mutate(collectionId,action,payload){
  const s=snapshot(),key=workspaceKey;if(locked()||!data||key!==s.id+':'+s.revision)return;const turn=++epoch;busy=true;apiResults.clear();dashboardResults.clear();ruleReview=null;statusCopy='';rejectedDraft=(action==='create'||action==='update')?{collectionId,recordId:payload.id??null,values:{...payload.values}}:null;render();
  try{const requestId=document.defaultView.crypto.randomUUID(),input={collectionId,action,payload,requestId,sourceRevision:s.revision,expectedRevision:data.revision};const result=await app.collections.mutate(s.id,input);if(disposed||turn!==epoch||workspaceKey!==key)return;const next=checkedCollections(result,s.revision);if(next.revision!==input.expectedRevision+1||next.replayed!==false)throw Error('Invalid collection response');data=next;knownRecords=data.collections.length>0;editing=null;rejectedDraft=null;statusCopy='Saved on server'}
  catch(error){if(disposed||turn!==epoch||workspaceKey!==key)return;if(['Business rule rejected','Duplicate collection value','Insufficient collection capacity','Workflow source unavailable'].includes(error?.code)){statusCopy=error.code;return}data=null;editing=null;rejectedDraft=null;statusCopy=['Duplicate collection value','Collection quota exceeded','Revision conflict','Invalid collection transition','Related record unavailable','Related record in use'].includes(error?.code)?error.code:'Save failed. Refresh to check the latest data.'}
  finally{if(!disposed&&turn===epoch&&workspaceKey===key){busy=false;render()}}
 }
 async function runDashboard(dashboardKey){
  const s=snapshot(),key=workspaceKey;if(locked()||!data||key!==s.id+':'+s.revision)return;
  const previous=data,dashboard=previous.generatedDashboards?.find(d=>d.key===dashboardKey&&d.active);if(!dashboard)return;
  const turn=++epoch;busy=true;statusCopy='';dashboardResults.delete(dashboardKey);render();
  try{const result=await app.collections.dashboard(s.id,dashboardKey);if(disposed||turn!==epoch||workspaceKey!==key||snapshot().dirty||snapshot().busy||snapshot().proposal)return;dashboardResults.set(dashboardKey,checkedDashboardResponse(result,previous,dashboard));statusCopy='Dashboard verified'}
  catch{if(disposed||turn!==epoch||workspaceKey!==key)return;statusCopy='Dashboard unavailable. Refresh records.'}
  finally{if(!disposed&&turn===epoch&&workspaceKey===key){busy=false;render()}}
 }
 async function runApi(apiKey,page){
  const s=snapshot(),key=workspaceKey;if(locked()||!data||key!==s.id+':'+s.revision)return;
  const previous=data,api=previous.generatedApis?.find(a=>a.key===apiKey&&a.active);if(!api)return;
  const turn=++epoch;busy=true;statusCopy='';apiResults.delete(apiKey);render();
  try{const result=await app.collections.api(s.id,apiKey,page);if(disposed||turn!==epoch||workspaceKey!==key)return;apiResults.set(apiKey,checkedApiResponse(result,previous,api,page));statusCopy='API verified'}
  catch{if(disposed||turn!==epoch||workspaceKey!==key)return;statusCopy='API unavailable. Refresh records.'}
  finally{if(!disposed&&turn===epoch&&workspaceKey===key){busy=false;render()}}
 }
 async function runReport(collectionId,reportId){
  const s=snapshot(),key=workspaceKey;if(locked()||!data||key!==s.id+':'+s.revision)return;
  const previous=data,c=previous.collections.find(c=>c.id===collectionId&&c.active),r=c?.schema.reports?.find(x=>x.id===reportId);if(!r)return;
  const turn=++epoch;busy=true;statusCopy='';render();
  try{const result=await app.collections.report(s.id,collectionId,reportId);if(disposed||turn!==epoch||workspaceKey!==key)return;checkedReportResponse(result,s.revision,previous,c,r);statusCopy='Server report verified'}
  catch{if(disposed||turn!==epoch||workspaceKey!==key)return;statusCopy='Server report unavailable. Refresh records.'}
  finally{if(!disposed&&turn===epoch&&workspaceKey===key){busy=false;render()}}
 }
 async function ruleAction(collectionId,action,payload){
  const s=snapshot(),key=workspaceKey;if(locked()||!data||key!==s.id+':'+s.revision)return;
  const previous=data,c=previous.collections.find(c=>c.id===collectionId),review=ruleReview,turn=++epoch;
  if(!c||!c.active||c.schema.access!=='private'||action==='rule.apply'&&(!review||review.collectionId!==collectionId||review.revision!==previous.revision))return;
  busy=true;apiResults.clear();dashboardResults.clear();statusCopy='';ruleReview=null;render();
  try{
   const input={collectionId,action,payload,requestId:document.defaultView.crypto.randomUUID(),sourceRevision:s.revision,expectedRevision:previous.revision},result=await app.collections.mutate(s.id,input);
   if(disposed||turn!==epoch||workspaceKey!==key)return;
   if(action==='rule.propose'){
    const p=checkedAdmissionProposal(result,previous,c,s.revision);
    if(p.status==='review')ruleReview=p;else statusCopy=p.status==='unchanged'?'Rule already applied':p.reason==='condition_limit'?'At most four conditional rules per table.':previous.admissionConditionVersion===1?'Specify a prospective numeric range or a conditional requirement.':'Specify one required numeric field and a minimum or maximum for new records.';
   }else{
    data=verifyAdmissionSaved(previous,checkedCollections(result,s.revision),review);statusCopy='Rule saved on server';ruleDraft=null;editing=null;rejectedDraft=null;
   }
  }catch(error){if(disposed||turn!==epoch||workspaceKey!==key)return;statusCopy=error?.code==='Proposal expired'?'Rule proposal expired. Refresh and propose again.':error?.code==='Revision conflict'?'Revision conflict':'Save failed. Refresh to check the latest data.';if(action==='rule.apply'){data=null;editing=null;rejectedDraft=null}}
  finally{if(!disposed&&turn===epoch&&workspaceKey===key){busy=false;render()}}
 }
 function changed(){const s=snapshot(),blocked=locked(),key=s.id&&s.revision>=0?s.id+':'+s.revision:null;if(key!==workspaceKey){workspaceKey=key;epoch++;apiResults.clear();dashboardResults.clear();data=null;editing=null;rejectedDraft=null;ruleDraft=null;ruleReview=null;statusCopy='';busy=false;knownRecords=false;knownMarker=visibleMarker(s);render();if(key&&!s.busy&&!s.dirty)void load()}else{knownMarker=visibleMarker(s);if(key&&!s.busy&&!s.dirty&&!busy&&!data&&!statusCopy)void load();else if(lastLock!==blocked)render()}lastLock=blocked}
 refresh.addEventListener('click',()=>{if(!locked())void load()});const off=app.workspace.subscribe(changed);changed();
 return Object.freeze({translate(){render();qa.translate()},dispose(){disposed=true;epoch++;off?.();qa.dispose();root.remove()}});
}
