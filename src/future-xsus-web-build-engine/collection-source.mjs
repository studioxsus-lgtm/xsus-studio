import {parseWorkflowCondition} from './workflow-condition.mjs';
// Compile an explicit multilingual data contract, rather than inventing a DB
// schema from a business category. No arbitrary SQL, code or remote data source.
import {validCollectionReports} from './collection-reports.mjs';
import {validWorkflow,validWorkflowRelation,workflowSource} from './collection-workflow.mjs';
import {validCapacityRules,capacityTargets,validCapacityTarget} from './collection-capacity.mjs';
import {createHash} from 'node:crypto';
import {isBusinessRule,compileBusinessRules,validBusinessRules,applyBusinessRules} from './collection-business-rules.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const collectionId=/^[a-f0-9]{24}$/;
const key=/^[a-z][a-z0-9_]{0,23}$/;
const label=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=80&&!/[<>\u0000-\u001f]/u.test(s);
const own=(o,k)=>Object.hasOwn(o,k);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k));
export const escCollection=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const identifier=s=>fold(s).replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const w={
 sq:{question:'Përcakto Koleksion të dhënash: emri, Fushat: Emri = tekst; Email = email; Sasia = numër i plotë 1-10, Aksesi: privat ose kërkesa publike, Rregullat: unik Email; maksimum 30. Faqja e koleksionit: index.html (opsionale).',private:'Regjistrat menaxhohen privatisht në XSUS Web.',public:'Kërkesat dërgohen te pronari vetëm në website-in e publikuar.',consent:'Pranoj që këto të dhëna t’i dërgohen pronarit të website-it.',send:'Dërgo kërkesën',choose:'Zgjidh',received:'Kërkesa u ruajt dhe pret shqyrtimin e pronarit.',invalid:'Kërkesa nuk u ruajt. Kontrollo të dhënat ose kufirin e disponueshëm.',back:'Kthehu te website-i'},
 en:{question:'Specify Data collection: name, Fields: Name = text; Email = email; Quantity = integer 1-10, Access: private or public requests, Rules: unique Email; maximum 30. Collection page: index.html (optional).',private:'Records are managed privately in XSUS Web.',public:'Requests go to the owner only on the published website.',consent:'I agree to send these details to the website owner.',send:'Send request',choose:'Choose',received:'Your request was saved and awaits owner review.',invalid:'The request was not saved. Check the details or available capacity.',back:'Return to website'},
 fr:{question:'Précisez Collection de données: nom, Champs: Nom = texte; Email = email; Quantité = entier 1-10, Accès: privé ou demandes publiques, Règles: unique Email; maximum 30. Page de la collection: index.html (facultative).',private:'Les dossiers sont gérés en privé dans XSUS Web.',public:'Les demandes sont envoyées au propriétaire uniquement sur le site publié.',consent:'J’accepte de transmettre ces données au propriétaire du site.',send:'Envoyer la demande',choose:'Choisir',received:'Votre demande est enregistrée et attend l’examen du propriétaire.',invalid:'La demande n’a pas été enregistrée. Vérifiez les données ou les places disponibles.',back:'Retour au site'}
};
const head={title:/^(?:koleksion t[eë] dh[eë]nash|data collection|collection de donn[eé]es)\s*:\s*(.+)$/iu,fields:/^(?:fushat|fields|champs)\s*:\s*(.+)$/iu,access:/^(?:aksesi|access|acc[eè]s)\s*:\s*(.+)$/iu,rules:/^(?:rregullat|rules|r[eè]gles)\s*:\s*(.+)$/iu,page:/^(?:faqja e koleksionit|collection page|page de la collection)\s*:\s*(.+)$/iu};
export function validCollectionSchema(s){
 const required=s?.version===6?['version','title','access','fields','unique','limit','constraints','uniqueGroups','allocations','workflow']:s?.version===5?['version','title','access','fields','unique','limit','constraints','uniqueGroups','allocations']:s?.version===4?['version','title','access','fields','unique','limit','constraints','uniqueGroups']:s?.version===3?['version','title','access','fields','unique','limit','constraints']:['version','title','access','fields','unique','limit'];
 if(!exact(s,[...required,...(s&&own(s,'reports')?['reports']:[])])||![1,2,3,4,5,6].includes(s.version)||!label(s.title)||!['private','requests'].includes(s.access)||!Number.isSafeInteger(s.limit)||s.limit<1||s.limit>250||!Array.isArray(s.fields)||!s.fields.length||s.fields.length>8||new Set(s.fields.map(f=>f?.key)).size!==s.fields.length||!Array.isArray(s.unique)||s.unique.length>3||new Set(s.unique).size!==s.unique.length)return false;
 for(const f of s.fields){
  if(!f||typeof f.key!=='string'||!key.test(f.key)||['constructor','prototype'].includes(f.key)||!label(f.label)||typeof f.required!=='boolean')return false;
  const common=['key','label','type','required'];
  if(['text','email','date'].includes(f.type)){if(!exact(f,common))return false}
  else if(['integer','decimal'].includes(f.type)){if(!exact(f,[...common,'min','max'])||![f.min,f.max].every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e9)||f.min>f.max||f.type==='integer'&&![f.min,f.max].every(Number.isSafeInteger))return false}
  else if(f.type==='choice'){if(!exact(f,[...common,'options'])||!Array.isArray(f.options)||f.options.length<2||f.options.length>12||f.options.some(x=>!label(x))||new Set(f.options.map(fold)).size!==f.options.length)return false}
  else if(f.type==='computed'){if(![3,4,5,6].includes(s.version)||!f.required||!exact(f,[...common,'program']))return false}
  else if(f.type==='lookup'){if(![4,5,6].includes(s.version)||s.access!=='private'||!f.required||!exact(f,[...common,'via','source'])||typeof f.via!=='string'||!key.test(f.via)||typeof f.source!=='string'||!key.test(f.source)||!s.fields.some(r=>r.key===f.via&&r.type==='reference'&&r.required))return false}
  else if(f.type==='reference'){if(![2,3,4,5,6].includes(s.version)||s.access!=='private'||!exact(f,[...common,'target','display'])||typeof f.target!=='string'||!collectionId.test(f.target)||typeof f.display!=='string'||!key.test(f.display))return false}
  else return false;
 }
 const inputUnique=k=>s.fields.some(f=>f.key===k&&f.required&&!['computed','lookup'].includes(f.type));
 if(![3,4,5,6].includes(s.version)&&(s.version===2)!==s.fields.some(f=>f.type==='reference')||[3,4,5,6].includes(s.version)&&!validBusinessRules(s))return false;
 if([4,5,6].includes(s.version)&&(!Array.isArray(s.uniqueGroups)||s.uniqueGroups.length>3||s.version===4&&!s.uniqueGroups.length&&!s.fields.some(f=>f.type==='lookup')||s.uniqueGroups.some(g=>!Array.isArray(g)||g.length<2||g.length>4||new Set(g).size!==g.length||!g.every(inputUnique))||new Set(s.uniqueGroups.map(g=>JSON.stringify([...g].sort()))).size!==s.uniqueGroups.length))return false;
 return validCollectionReports(s)&&s.unique.every(inputUnique)&&(s.version!==5||validCapacityRules(s))&&(s.version!==6||validWorkflow(s)&&Array.isArray(s.allocations)&&(s.allocations.length===0||validCapacityRules(s)));
}
export function schemaFingerprint(s){if(!validCollectionSchema(s))throw TypeError('Invalid collection schema');return hash(JSON.stringify(s)).slice(0,24)}
function parseField(raw){
 const m=/^([^=]+)=\s*(.+)$/u.exec(raw.trim());if(!m)throw Error();
 const text=m[1].trim(),required=!text.endsWith('?'),name=required?text:text.slice(0,-1).trim(),type=fold(m[2]),base={key:identifier(name),label:name,required};
 if(['tekst','text','texte'].includes(type))return {...base,type:'text'};
 if(['email','e-mail','courriel'].includes(type))return {...base,type:'email'};
 if(['date','date calendrier','date kalendarike','data','date'].includes(type))return {...base,type:'date'};
 const range=/^(num[eë]r i plot[eë]|integer|entier|decimal|dhjetor|d[eé]cimal)\s+(-?\d+(?:\.\d+)?)\s*(?:to|deri|a|-)\s*(-?\d+(?:\.\d+)?)$/i.exec(type);
 if(range)return {...base,type:/^(?:numer i plote|integer|entier)$/i.test(range[1])?'integer':'decimal',min:Number(range[2]),max:Number(range[3])};
 const choice=/^(?:zgjedhje|choice|choix)\s*\(([^()]+)\)$/iu.exec(m[2].trim());
 if(choice)return {...base,type:'choice',options:choice[1].split('|').map(v=>v.trim())};
 const shorthand=/^(?:lidhje|reference|référence)\s*\(([^()|]+)\|([^()|]+)\)$/iu.exec(m[2].trim());
 const natural=[/^lidhje me (.+?) sipas (.+)$/iu,/^reference to (.+?) by (.+)$/iu,/^référence vers (.+?) par (.+)$/iu].map(re=>re.exec(m[2].trim())).find(Boolean);
 const ref=shorthand??natural;
 if(ref&&label(ref[1].trim())&&label(ref[2].trim()))return {...base,type:'reference',targetTitle:ref[1].trim(),displayLabel:ref[2].trim()};
 const lookup=/^(?:vler[eë]|lookup|valeur)\s*\(([^()|]+)\|([^()|]+)\)$/iu.exec(m[2].trim())??[/^merr nga (.+?) sipas (.+)$/iu,/^value from (.+?) by (.+)$/iu,/^valeur de (.+?) par (.+)$/iu].map(re=>re.exec(m[2].trim())).find(Boolean);
 if(lookup&&required&&label(lookup[1].trim())&&label(lookup[2].trim()))return {...base,type:'lookup',viaLabel:lookup[1].trim(),sourceLabel:lookup[2].trim()};
 throw Error();
}
export function validCollectionRelations(records){
 const byId=new Map(records.map(r=>[r.id,r]));
 if(byId.size!==records.length)return false;
 const seen=new Set(),pending=new Set();
 const walk=id=>{
  if(seen.has(id))return true;if(pending.has(id))return false;
  const r=byId.get(id);if(!r)return false;pending.add(id);
  for(const f of r.schema.fields.filter(f=>f.type==='reference')){
   const target=byId.get(f.target),display=target?.schema.fields.find(x=>x.key===f.display);
   if(!target||target.id===id||!display?.required||!['text','email'].includes(display.type)||!target.schema.unique.includes(f.display)||!walk(target.id))return false;
  }
  for(const f of r.schema.fields.filter(f=>f.type==='lookup')){
   const via=r.schema.fields.find(x=>x.key===f.via&&x.type==='reference'&&x.required),target=byId.get(via?.target),value=target?.schema.fields.find(x=>x.key===f.source);
   if(!value?.required||!['integer','decimal','computed','lookup'].includes(value.type))return false;
  }
  for(const a of capacityTargets(r.schema))if(!validCapacityTarget(byId.get(a.target)?.schema,a.field))return false;
  if(r.schema.workflow&&!validWorkflowRelation(r.schema,byId.get(workflowSource(r.schema))?.schema))return false;
  pending.delete(id);seen.add(id);return true;
 };
 return records.every(r=>walk(r.id));
}
function resolveCollectionPlans(plans){
 const resolved=new Map(),pending=new Set();
 const resolve=p=>{
  if(resolved.has(p))return resolved.get(p);if(pending.has(p))throw Error();pending.add(p);
  const refs=p.schema.fields.map(f=>{
   if(f.type!=='reference')return f;
   const targets=plans.filter(t=>fold(t.schema.title)===fold(f.targetTitle));
   if(targets.length!==1||targets[0]===p)throw Error();
   const target=resolve(targets[0]),display=identifier(f.displayLabel);
   const {targetTitle,displayLabel,...rest}=f;
   return {...rest,target:schemaFingerprint(target.schema),display};
  });
  const fields=refs.map(f=>{
   if(f.type!=='lookup')return f;
   const via=refs.find(r=>r.key===identifier(f.viaLabel)&&r.type==='reference'&&r.required);
   if(!via)throw Error();
   const target=[...resolved.values()].find(r=>schemaFingerprint(r.schema)===via.target),source=target?.schema.fields.find(x=>x.key===identifier(f.sourceLabel));
   if(!source?.required||!['integer','decimal','computed','lookup'].includes(source.type))throw Error();
   const {viaLabel,sourceLabel,...rest}=f;return {...rest,via:via.key,source:source.key};
  });
  const schema={...p.schema,version:[3,4,5,6].includes(p.schema.version)?p.schema.version:fields.some(f=>f.type==='reference')?2:1,fields};
  if(!validCollectionSchema(schema))throw Error();
  const result={...p,schema};resolved.set(p,result);pending.delete(p);return result;
 };
 const complete=plans.map(resolve),records=complete.map(p=>({id:schemaFingerprint(p.schema),schema:p.schema}));
 if(!validCollectionRelations(records))throw Error();
 return complete;
}
export function parseCollectionRequests(prompt,lang){
 const workflowHelp=({sq:'Rrjedha: Pas miratimit të Kërkesa; Kopjo Kodi nga Kodi. Kërkesa duhet të jetë një lidhje unike e detyrueshme; çdo fushë e detyrueshme plotësohet nga burimi.',en:'Workflow: After approval of Request; Copy Code from Code. Request must be a required unique reference and every required input must be mapped.',fr:'Flux: Après approbation de Demande; Copier Code depuis Code. Demande doit être une référence unique obligatoire et chaque champ requis doit être mappé.'})[lang];
 const capacityHelp=({sq:'Për kapacitetin: Rezervo Sasia nga Produkti sipas Stoku. Lidhja dhe sasia (numër i plotë pozitiv) duhet të jenë të detyrueshme; Stoku duhet të jetë numër i plotë jo negativ në tabelën e lidhur.',en:'Capacity: Reserve Quantity from Product using Stock. Use a required reference, a required positive integer quantity and a required nonnegative integer stock field in the linked table.',fr:'Capacité : Réserver Quantité depuis Produit selon Stock. Utilisez une référence obligatoire, une quantité entière positive obligatoire et un stock entier non négatif obligatoire dans la table liée.'})[lang];
 const lines=prompt.split(/\r?\n/),base=[],plans=[],invalid=()=>({questions:[w[lang].question,...(/^(?:rrjedha|workflow|flux)\s*:/imu.test(prompt)?[workflowHelp]:[]),...(/(?:rezervo|reserve|r[eé]server|r[eé]servez)\s+.+?\s+(?:nga|from|depuis)\s+/iu.test(prompt)?[capacityHelp]:[]),...(/(?:rregulla biznesi|business rules|r[eè]gles m[eé]tier|llogarit|calculate|calculez)/iu.test(prompt)?[{sq:'Për rregullat e serverit: Rregulla biznesi: Llogarit Totali si Sasia shumëzuar me Çmimi; Prano vetëm nëse Totali <= Buxheti. Fushat numerike duhet të jenë të detyrueshme. Për detyrime me kusht: Kërko Adresa është plotësuar kur Mënyra == "Dërgesë"; Adresa opsionale, Mënyra zgjedhje e detyrueshme.',en:'Server rules: Business rules: Calculate Total as Quantity times Price; Accept only if Total <= Budget. Numeric fields must be required. Conditional obligation: Require Address is provided when Method == "Delivery"; Address optional, Method a required choice.',fr:'Règles métier: Calculez Total comme Quantité multiplié par Prix; Acceptez seulement si Total <= Budget. Les champs numériques doivent être obligatoires. Obligation conditionnelle : Exigez Adresse est renseignée lorsque Mode == "Livraison" ; Adresse facultative et Mode un choix obligatoire.'}[lang]]:[])]});
 for(let i=0;i<lines.length;i++){const m=head.title.exec(lines[i].trim());if(!m){if(/^(?:koleksion t[eë] dh[eë]nash|data collection|collection de donn[eé]es|rregulla biznesi|business rules|r[eè]gles m[eé]tier|rrjedha|workflow|flux|reports|raporte|rapports)\s*:/iu.test(lines[i].trim()))return invalid();base.push(lines[i]);continue}
  try{
   if(plans.length>=4)throw Error();const fields=head.fields.exec(lines[++i]?.trim()??''),access=head.access.exec(lines[++i]?.trim()??''),rules=head.rules.exec(lines[++i]?.trim()??'');if(!fields||!access||!rules)throw Error();
   const mode=fold(access[1]),visibility=['privat','private','prive'].includes(mode)?'private':['kerkesa publike','public requests','demandes publiques'].includes(mode)?'requests':null;
   let schema={version:1,title:m[1].trim(),access:visibility,fields:fields[1].split(';').map(parseField),unique:[],limit:100};let limitSeen=false;const business=[],uniqueGroups=[],allocations=[];
   for(const rule of rules[1].split(';').map(s=>s.trim())){const allocation=/^(?:rezervo|reserve|r[eé]server|r[eé]servez)\s+(.+?)\s+(?:nga|from|depuis)\s+(.+?)\s+(?:sipas|using|selon)\s+(.+)$/iu.exec(rule),group=/^(?:unik s[eë] bashku|unique together|unique ensemble)\s+(.+)$/iu.exec(rule),u=/^(?:unik|unique)\s+(.+)$/iu.exec(rule),l=/^(?:maksimum|maximum|max)\s+(\d+)$/iu.exec(rule);if(allocation){allocations.push({quantity:identifier(allocation[1]),via:identifier(allocation[2]),capacity:identifier(allocation[3])})}else if(group){uniqueGroups.push(group[1].split(',').map(x=>identifier(x.trim())))}else if(u){const f=schema.fields.find(f=>f.key===identifier(u[1]));if(!f)throw Error();schema.unique.push(f.key)}else if(l&&!limitSeen){schema.limit=Number(l[1]);limitSeen=true}else if(isBusinessRule(rule))business.push(rule);else throw Error()}
   const businessLine=/^(?:rregulla biznesi|business rules|r[eè]gles m[eé]tier)\s*:\s*(.+)$/iu.exec(lines[i+1]?.trim()??'');if(businessLine){i++;business.push(...businessLine[1].split(';').map(x=>x.trim()))}
   if(business.length){const logic=compileBusinessRules(business,schema.fields);schema={...schema,version:3,fields:logic.fields,constraints:logic.constraints}}
   if(uniqueGroups.length||schema.fields.some(f=>f.type==='lookup'))schema={...schema,version:4,constraints:schema.constraints??[],uniqueGroups};
   if(allocations.length)schema={...schema,version:5,constraints:schema.constraints??[],uniqueGroups,allocations};
   const flow=/^(?:rrjedha|workflow|flux)\s*:\s*(.+)$/iu.exec(lines[i+1]?.trim()??'');
   if(flow){
    i++;const parts=flow[1].split(';').map(x=>x.trim()),start=/^(?:pas miratimit t[eë]|after approval of|apr[eè]s approbation de)\s+(.+)$/iu.exec(parts.shift()??'');if(!start)throw Error();
    const via=identifier(start[1]),conditions=parts.filter(p=>/^(?:when|kur|lorsque)\s+/iu.test(p));if(conditions.length>1)throw Error();const condition=conditions.length?parseWorkflowCondition(conditions[0].replace(/^(?:when|kur|lorsque)\s+/iu,'')):undefined;const mappings=parts.filter(p=>!conditions.includes(p)).map(part=>{const m=/^(?:kopjo|copy|copier|copiez)\s+(.+?)\s+(?:nga|from|depuis)\s+(.+)$/iu.exec(part);if(!m)throw Error();return {to:identifier(m[1]),from:identifier(m[2])}});
    if(!schema.unique.includes(via))schema.unique.push(via);
    schema={...schema,version:6,constraints:schema.constraints??[],uniqueGroups,allocations,workflow:{via,mappings,...(condition?{condition}:{})}}
   }
   const reports=/^(?:reports|raporte|rapports)\s*:\s*(.+)$/iu.exec(lines[i+1]?.trim()??'');
   if(reports){i++;schema={...schema,reports:JSON.parse(reports[1])}}
   const p=head.page.exec(lines[i+1]?.trim()??'');if(p)i++;plans.push({schema,page:p?p[1].trim():'index.html'});
  }catch{return invalid()}
 }
 const rest=base.join('\n').trim();if(plans.length&&(!rest||plans.some(p=>p.schema.access==='requests')&&/\b(?:pa formular[eë]?|no (?:forms|public submissions)|without forms|sans formulaires|pas de formulaires)\b/iu.test(rest)))return invalid();
 try{return {basePrompt:plans.length?rest:prompt,plans:resolveCollectionPlans(plans)}}catch{return {questions:[w[lang].question,...(plans.some(p=>p.schema.version===6)?[workflowHelp]:[]),...(plans.some(p=>p.schema.version===5)?[capacityHelp]:[]),...(plans.some(p=>[4,5,6].includes(p.schema.version))?[{sq:'Përdor Vlerë(Produkti|Çmimi) me një lidhje të detyrueshme te një fushë numerike e detyrueshme. Për kombinime: unik së bashku Klienti, Produkti.',en:'Use Lookup(Product|Price) with a required reference to a required numeric field. For combinations: unique together Customer, Product.',fr:'Utilisez Valeur(Produit|Prix) via une référence obligatoire vers un champ numérique obligatoire. Pour les combinaisons : unique ensemble Client, Produit.'}[lang]]:[]),({sq:'Për lidhjen private: Lidhje(Klientët|Email). Koleksioni i synuar duhet të ketë fushë unike të detyrueshme tekst/email; nuk lejohen cikle ose lidhje nga formularët publikë.',en:'Private references: Reference(Customers|Email). The target must have a required unique text/email field; cycles and references from public forms are not allowed.',fr:'Références privées : Référence(Clients|Email). La cible doit avoir un champ texte/email unique et obligatoire ; cycles et références depuis les formulaires publics interdits.'})[lang]]}};
}
function marker(schema,lang){const id=schemaFingerprint(schema);return '<section class="xs-data-collection" data-xs-collection="'+escCollection(JSON.stringify(schema))+'" id="xs-collection-'+id+'"><h2>'+escCollection(schema.title)+'</h2><p>'+escCollection(w[lang][schema.access==='private'?'private':'public'])+'</p>'+([3,4,5,6].includes(schema.version)&&(schema.fields.some(f=>f.type==='computed')||schema.constraints.length)?'<p>'+escCollection({sq:'Rregullat e biznesit dhe rezultatet e llogaritura zbatohen në server.',en:'Business rules and calculated results are enforced on the server.',fr:'Les règles métier et résultats calculés sont appliqués sur le serveur.'}[lang])+'</p>':'')+([4,5,6].includes(schema.version)?'<p>'+escCollection({sq:'Marrëdhëniet dhe kushtet e integritetit verifikohen në server.',en:'Relationships and integrity constraints are checked on the server.',fr:'Les relations et contraintes d’intégrité sont vérifiées sur le serveur.'}[lang])+'</p>':'')+((schema.version===5||schema.version===6&&schema.allocations.length)?'<p>'+escCollection({sq:'Kapaciteti rezervohet vetëm pas miratimit dhe lirohet me anulim.',en:'Capacity is reserved only after approval and released on cancellation.',fr:'La capacité est réservée après approbation et libérée lors de l’annulation.'}[lang])+'</p>':'')+(schema.version===6?'<p>'+escCollection({sq:'Regjistri krijohet automatikisht në pritje pas miratimit të burimit.',en:'A pending record is created automatically after source approval.',fr:'Un dossier en attente est créé automatiquement après approbation de la source.'}[lang])+'</p>':'')+'</section>'}
export function collectionPageState(source){
 const html=typeof source==='string'?source:'',visible=html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length)),lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1];
 const count=Math.max([...visible.matchAll(/\bdata-xs-collection\s*=/gi)].length,[...visible.matchAll(/<section\b[^>]*>/gi)].filter(m=>/\bid="xs-collection-[a-f0-9]{24}"/i.test(m[0])||/\bclass="xs-data-collection(?:[ "])/i.test(m[0])).length),blocks=[...visible.matchAll(/<section\b[^>]*\bdata-xs-collection="([^"]*)"[^>]*>[\s\S]*?<\/section>/gi)],records=[];
 try{if(count!==blocks.length||count>4)throw Error();for(const b of blocks){const schema=JSON.parse(decode(b[1])),id=schemaFingerprint(schema);if(!lang||marker(schema,lang)!==b[0]||records.some(r=>r.id===id))throw Error();records.push({id,schema,block:b[0],index:b.index})}return {ok:true,records,total:count}}catch{return {ok:false,records:[],total:count}}
}
export function collectionSourceState(files){
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),states=paths.map(path=>({path,...collectionPageState(files[path])})),records=states.flatMap(s=>s.records.map(r=>({...r,path:s.path}))),ok=states.every(s=>s.ok)&&records.length<=4&&new Set(records.map(r=>r.id)).size===records.length&&validCollectionRelations(records);
 return {ok,records:ok?records:[],total:states.reduce((n,s)=>n+s.total,0)}
}
export function synthesizeCollections(project,plans,lang){
 if(!plans.length||project.status!=='draft')return project;
 const files={...project.files},invalid=()=>({status:'clarification_required',questions:[w[lang].question]});
 try{
  for(const p of plans){const path=resolveAssistantPage(files,p.page),html=files[path],siteLang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1];if(!siteLang||html.split('</main>').length!==2)throw Error();files[path]=html.replace('</main>',()=>marker(p.schema,siteLang)+'</main>')}
  if(!collectionSourceState(files).ok)throw Error();const base=validateProject(files),audit=auditGeneratedWebsite(files),validation={valid:base.valid&&audit.valid,errors:[...base.errors,...audit.errors],technical:audit};
  if(!validation.valid)return {...project,status:'validation_failed',validation};
  const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:hash(files[path])}));return {...project,files,manifest,validation};
 }catch{return invalid()}
}
// A browser never submits arbitrary keys or rules; only the approved schema is
// used to validate typed values. The normalized response contains no extra keys.
export function validateCollectionValues(schema,input,{stored=false,lookup}={}){
 if(!validCollectionSchema(schema)||!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!schema.fields.some(f=>f.key===k&&(stored||!['computed','lookup'].includes(f.type)))))throw TypeError('Invalid collection data');
 const values=Object.create(null);
 for(const f of schema.fields){
  if(['computed','lookup'].includes(f.type))continue;
  let x=own(input,f.key)?input[f.key]:null;
  if(x===null||x===undefined||typeof x==='string'&&!x.trim()){if(f.required)throw TypeError('Invalid collection data');values[f.key]=null;continue}
  if(f.type==='integer'||f.type==='decimal'){
   if(typeof x==='string'&&/^-?\d+(?:\.\d+)?$/.test(x))x=Number(x);
   if(typeof x!=='number'||!Number.isFinite(x)||x<f.min||x>f.max||f.type==='integer'&&!Number.isSafeInteger(x))throw TypeError('Invalid collection data');
  }else{
   if(typeof x!=='string')throw TypeError('Invalid collection data');x=x.trim();
   if(x.length>200||/[\u0000-\u001f]/u.test(x))throw TypeError('Invalid collection data');
   if(f.type==='email'){if(x.length>200||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(x))throw TypeError('Invalid collection data');x=x.toLowerCase()}
   if(f.type==='date'){if(!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x))||new Date(x).toISOString().slice(0,10)!==x)throw TypeError('Invalid collection data')}
   if(f.type==='choice'&&!f.options.includes(x))throw TypeError('Invalid collection data');
   if(f.type==='reference'&&!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x))throw TypeError('Invalid collection data');
  }
  values[f.key]=x
 }
 for(const f of schema.fields.filter(f=>f.type==='lookup')){
  if(typeof lookup!=='function')throw Error('Related record unavailable');const n=lookup(f,values);
  if(typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e12)throw Error('Related record unavailable');values[f.key]=n;
 }
 return applyBusinessRules(schema,values);
}
// Only render obligations from the validated saved schema. Legacy forms
// retain their exact markup; no customer values or executable code are emitted.
function obligationHelp(schema,lang){
 const words={en:{when:'When',require:'required:',present:'must be provided',and:' and ',or:' or '},sq:{when:'Kur',require:'kërkohet:',present:'duhet plotësuar',and:' dhe ',or:' ose '},fr:{when:'Lorsque',require:'obligatoire :',present:'doit être renseigné',and:' et ',or:' ou '}}[lang];
 const field=k=>schema.fields.find(f=>f.key===k).label;
 const describe=p=>p.kind==='present'?field(p.field)+' '+words.present:p.kind==='choice'?field(p.field)+' '+p.compare+' «'+p.value+'»':field(p.left)+' '+p.compare+' '+(p.right.kind==='field'?field(p.right.value):String(p.right.value));
 const group=g=>g.predicates.map(describe).join(g.mode==='all'?words.and:words.or);
 return (schema.constraints??[]).filter(g=>g.mode==='when').map(g=>'<p class="xs-business-obligation">'+escCollection(words.when+' '+group(g.trigger)+', '+words.require+' '+group(g.require)+'.')+'</p>').join('');
}
export function collectionForm(record,release,lang,requestId){
 const {id,schema}=record,word=w[lang],esc=escCollection;
 if(schema.access!=='requests'||schemaFingerprint(schema)!==id)throw Error('Invalid collection');
 const fields=schema.fields.filter(f=>!['computed','lookup'].includes(f.type)).map(f=>{
  const name='f_'+f.key,required=f.required?' required':'';
  const control=f.type==='choice'?'<select name="'+name+'"'+required+'><option value="">'+esc(word.choose)+'</option>'+f.options.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('')+'</select>':'<input name="'+name+'" type="'+(['integer','decimal'].includes(f.type)?'number':f.type==='text'?'text':f.type)+'"'+required+(['integer','decimal'].includes(f.type)?' min="'+f.min+'" max="'+f.max+'" step="'+(f.type==='integer'?'1':'any')+'"':['text','email'].includes(f.type)?' maxlength="200"':'')+'>';
  return '<label>'+esc(f.label)+control+'</label>';
 }).join('');
 return '<form class="xsus-public-form" method="post" action="/sites/'+release.id+'/collect/'+id+'"><input type="hidden" name="release" value="'+release.release+'"><input type="hidden" name="requestId" value="'+requestId+'">'+obligationHelp(schema,lang)+fields+'<label><input name="consent" type="checkbox" required>'+esc(word.consent)+'</label><button type="submit">'+esc(word.send)+'</button></form>';
}
export function collectionReceipt(release,path,lang,ok){
 const word=w[lang],esc=escCollection,href='/sites/'+release.id+'/'+path;
 return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+esc(ok?word.received:word.invalid)+'</title><style>body{font-family:system-ui;margin:2rem;line-height:1.6}a{display:inline-block;padding:1rem}</style></head><body><main><h1>'+esc(ok?word.received:word.invalid)+'</h1><a href="'+href+'">'+esc(word.back)+'</a></main></body></html>';
}
