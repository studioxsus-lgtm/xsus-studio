// Bounded natural-language business editor. No raw prompt execution, source
// rewriting, external model calls or money/permission mutations. Only an exact,
// validated server proposal can become an existing domain mutation.
import {planCatalogEdit} from './catalog-ai-edit.mjs';
import {randomUUID} from 'node:crypto';
import {BUSINESS_RULES} from './business-automation.mjs';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const keys=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
const fold=s=>s.normalize('NFC').trim().toLocaleLowerCase('en');
const date=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const q='["\']([^"\'\n]{1,120})["\']';
const n='(\\d{1,7})';
const rx=s=>new RegExp('^'+s+'[.!]?$', 'iu');
const patterns=[
 ['stock',rx('(?:set|change) (?:the )?low[- ]stock threshold for '+q+' to '+n+'(?: units?| pieces?)?')],
 ['stock',rx('(?:alert me|notify me) when '+q+' has '+n+'(?: units?| pieces?)? left')],
 ['stock',rx('(?:vendos|ndrysho) pragun e stokut të ulët për '+q+' në '+n+'(?: copë| njësi)?')],
 ['stock',rx('për '+q+',? më njofto kur të mbeten '+n+'(?: copë| njësi)?')],
 ['stock',rx('(?:fixe|fixer|définis|définir|modifie) (?:le )?seuil de stock faible (?:pour|de) '+q+' à '+n+'(?: unités?| pièces?)?')],
 ['stock',rx('(?:avertis-moi|préviens-moi) quand il reste '+n+'(?: unités?| pièces?)? de '+q),true],
 ['capacity',rx('(?:set|change) (?:the )?(?:booking|reservation) capacity to '+n+'(?: people| places| per hour)?(?: per hour)?')],
 ['capacity',rx('(?:vendos|ndrysho) kapacitetin e rezervimeve në '+n+'(?: persona| vende)?(?: për orë)?')],
 ['capacity',rx('(?:fixe|fixer|définis|définir|modifie) (?:la )?capacité des réservations à '+n+'(?: personnes| places)?(?: par heure)?')],
 ['followup',rx('(?:set|change|schedule) (?:the )?(?:CRM )?follow[- ]up (?:date )?for '+q+' (?:to|on) (\\d{4}-\\d{2}-\\d{2})')],
 ['followup',rx('(?:vendos|ndrysho|cakto) (?:datën e )?ndjekjes së klientit '+q+' (?:më|në) (\\d{4}-\\d{2}-\\d{2})')],
 ['followup',rx('(?:fixe|fixer|planifie|définis|modifie) (?:la date du |le )?suivi (?:du client |de )'+q+' (?:au|le) (\\d{4}-\\d{2}-\\d{2})')],
 ['rule',rx('(enable|disable|activate|deactivate) (?:the )?(?:internal )?(?:automation rule for |automation for )(.{1,80})')],
 ['rule',rx('(aktivizo|çaktivizo) (?:rregullin e automatizimit|automatizimin|automatizimit) për (.{1,80})')],
 ['rule',rx('(active|désactive|activer|désactiver) (?:la règle d[’\']|l[’\'])automatisation (?:pour|des?) (.{1,80})')]
];
const names=[
 ['unread messages','mesazhet e palexuara','messages non lus'],
 ['pending bookings','rezervimet në pritje','réservations en attente'],
 ['pending orders','porositë në pritje','commandes en attente'],
 ['confirmed orders','porositë e konfirmuara','commandes confirmées'],
 ['low stock','stokun e ulët','stock faible'],
 ['overdue offline balances','detyrimet offline të vonuara','soldes hors ligne échus'],
 ['crm follow-ups','ndjekjet e klientëve','suivis crm']
];
function normalizedPrompt(prompt){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>500||/[\u0000-\u001f]/u.test(prompt))throw TypeError('Invalid business editor prompt');
 // Only these exact preservation disclaimers may follow the one requested edit.
 return prompt.normalize('NFC').trim().replace(/[“”«»]/gu,'"').replace(/[‘’]/gu,"'").replace(/\s+/gu,' ').replace(/\.\s*(?:do not change (?:the )?stock, prices? (?:or|and) payments|mos ndrysho stokun, çmimin (?:ose|dhe) pagesat|ne change pas le stock, (?:le prix|les prix) (?:ni|ou|et) les paiements)\.?$/iu,'');
}
const review=(kind,targetId,targetLabel,before,after,ruleEnabled,action,payload)=>({status:before===after?'unchanged':'review',change:{kind,targetId,targetLabel,before,after,ruleEnabled},action,payload});
const clarify=reason=>({status:'clarification',reason});
function findExact(rows,name){const options=rows.filter(r=>fold(r.name)===fold(name));return options.length===1?options[0]:null}
export function planBusinessEdit(prompt,state,features){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>3000)throw TypeError('Invalid business editor prompt');
 const catalogue=planCatalogEdit(prompt,state,features);if(catalogue)return catalogue;
 const cmd=normalizedPrompt(prompt);
 for(const [kind,re,reverse] of patterns){
  const m=re.exec(cmd);if(!m)continue;
  if(kind==='stock'){
   const [label,num]=reverse?[m[2],m[1]]:[m[1],m[2]],threshold=Number(num);
   if(!features.catalog)return clarify('feature_unavailable');
   if(!Number.isSafeInteger(threshold)||threshold<0||threshold>1000000)return clarify('invalid_value');
   const p=findExact(state.catalog,label);if(!p)return clarify('product_not_unique');
   const item=state.inventory.products.find(x=>x.id===p.id);if(!item)return clarify('feature_unavailable');
   return review(kind,p.id,p.name,item.threshold,threshold,state.automation.rules.includes('stock_low'),'inventory.configure',{id:p.id,threshold});
  }
  if(kind==='capacity'){
   const capacity=Number(m[1]);if(!features.booking)return clarify('feature_unavailable');if(!Number.isSafeInteger(capacity)||capacity<1||capacity>10000)return clarify('invalid_value');
   // Use existing saved schedule, timezone, and capacity conflict protection.
   return review(kind,null,null,state.capacity,capacity,null,'booking.configure',{capacity,timeZone:state.bookingTimeZone,schedule:structuredClone(state.bookingSchedule)});
  }
  if(kind==='followup'){
   if(!date(m[2]))return clarify('invalid_value');const p=findExact(state.crm.profiles,m[1]);if(!p)return clarify('customer_not_unique');
   return review(kind,p.id,p.name,p.followUpDate,m[2],state.automation.rules.includes('crm_followup'),'crm.followup',{id:p.id,followUpDate:m[2]});
  }
  const i=names.findIndex(a=>a.includes(fold(m[2].replace(/[.!]$/u,''))));if(i<0)return clarify('rule_not_supported');
  const rule=BUSINESS_RULES[i],before=state.automation.rules.includes(rule),after=['enable','activate','aktivizo','active','activer'].includes(fold(m[1]));
  const rules=state.automation.rules.filter(r=>r!==rule);if(after)rules.push(rule);
  return review(kind,rule,null,before,after,null,'automation.configure',{rules,approved:true});
 }
 return clarify('unsupported_request');
}
const TTL=5*60*1000,MAX=500;
export function createBusinessEditor({clock=Date.now}={}){
 const receipts=new Map();
 function clean(now){for(const [id,p] of receipts)if(p.until<=now)receipts.delete(id);while(receipts.size>=MAX)receipts.delete(receipts.keys().next().value)}
 function envelope(scope,revision){return {version:1,projectId:scope.projectId,sourceRevision:scope.sourceRevision,operationsRevision:revision,publicAccess:false}}
 function validateInput(input,scope){
  if(!keys(input,['action','payload','requestId','expectedRevision','sourceRevision'])||!uuid(input.requestId)||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||input.sourceRevision!==scope.sourceRevision||scope.sourceRevision<1)throw TypeError('Invalid business editor request');
 }
 return {
  propose(scope,state,input,features){
   validateInput(input,scope);
   if(!keys(input.payload,['prompt']))throw TypeError('Invalid business editor request');
   if(state.revision!==input.expectedRevision)throw Error('Revision conflict');
   const result=planBusinessEdit(input.payload.prompt,state,features),base=envelope(scope,state.revision);
   if(result.status==='clarification')return {...base,status:result.status,reason:result.reason};
   if(result.status==='unchanged')return {...base,status:result.status,change:result.change};
   const now=clock(),proposalId=randomUUID();clean(now);const until=now+TTL;
   receipts.set(proposalId,{...scope,revision:state.revision,until,action:result.action,payload:structuredClone(result.payload)});
   return {...base,status:'review',proposalId,expiresAt:new Date(until).toISOString(),change:result.change};
  },
  resolve(scope,input){
   validateInput(input,scope);
   if(!keys(input.payload,['proposalId','approved'])||input.payload.approved!==true||!uuid(input.payload.proposalId))throw TypeError('Invalid business editor approval');
   const p=receipts.get(input.payload.proposalId);
   if(!p||p.until<=clock())throw Error('Proposal expired');
   if(p.owner!==scope.owner||p.projectId!==scope.projectId||p.sourceRevision!==scope.sourceRevision||p.revision!==input.expectedRevision)throw Error('Proposal mismatch');
   return {...input,action:p.action,payload:structuredClone(p.payload)};
  },
  consume(id){receipts.delete(id)}
 };
}
