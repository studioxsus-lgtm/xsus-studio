// V14.9: prospective conditions are independent of immutable schema rules.
// Only the existing typed, side-effect-free obligation evaluator is allowed.
import {compileConditionalObligation,validCollectionGuard,matchesCollectionGuard} from './collection-business-rules.mjs';
const fold=s=>String(s).normalize('NFC').trim().toLowerCase();
const identity=guard=>JSON.stringify([guard.mode,...[guard.trigger,guard.require].map(g=>[g.mode,g.predicates.map(p=>JSON.stringify(Object.entries(p).sort())).sort()])]);
export function validAdmissionConditions(schema,conditions){
 return schema.access==='private'&&Array.isArray(conditions)&&conditions.length<=4&&conditions.every(g=>g?.mode==='when'&&validCollectionGuard(schema,g))&&new Set(conditions.map(identity)).size===conditions.length
}
export function admitConditions(conditions,values){
 if((conditions??[]).some(g=>!matchesCollectionGuard(g,values)))throw Error('Business rule rejected')
}
const clarification=reason=>({status:'clarification',reason});
export function planAdmissionCondition(schema,conditions,records,prompt){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>500||/[\u0000-\u001f]/u.test(prompt))throw TypeError('Invalid collection rule prompt');
 if(!validAdmissionConditions(schema,conditions))return clarification('unsupported_collection');
 let command=prompt.normalize('NFC').trim().replace(/[“”«»]/gu,'"').replace(/[.!]$/u,'');
 const target=/^(?:in table|n[eë] tabel[eë]n|dans la table) "([^"]+)",?\s+(.+)$/iu.exec(command);
 if(target){if(fold(target[1])!==fold(schema.title))return clarification('unknown_table');command=target[2]}
 const prospective=/^(?:for new (?:records|requests)|p[eë]r (?:regjistrat e rinj|k[eë]rkesat e reja)|pour les nouveaux (?:dossiers|enregistrements)|pour les nouvelles demandes),?\s+(.+)$/iu.exec(command);
 if(!prospective)return clarification('unsupported_request');
 command=prospective[1];
 // Also accept condition-first prose, with an explicit comma and requirement.
 const first=/^(?:when|kur|lorsque)\s+(.+?),\s*((?:require|k[eë]rko|exigez)\s+.+)$/iu.exec(command);
 if(first)command=first[2]+' when '+first[1];
 let guard;
 try{guard=compileConditionalObligation(command,schema.fields)}catch{return clarification('unsupported_request')}
 if(!validCollectionGuard(schema,guard))return clarification('invalid_value');
 const duplicate=conditions.some(g=>identity(g)===identity(guard));
 if(!duplicate&&conditions.length>=4)return clarification('condition_limit');
 const after=duplicate?conditions:[...conditions,guard];
 const outside=records.filter(r=>!matchesCollectionGuard(guard,r.values)).length;
 return {status:duplicate?'unchanged':'review',change:{kind:'condition',condition:guard,existing:records.length,outside},conditions:after};
}
