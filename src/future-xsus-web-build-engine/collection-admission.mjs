// V14.8: prospective, schema-stable admission ranges. The immutable source
// fingerprint and previously accepted records are never rewritten.
import {parseBusinessNumber} from './business-number.mjs';
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const fold=s=>String(s).normalize('NFC').trim().toLowerCase();
export const eligibleField=f=>f.required&&['integer','decimal'].includes(f.type);
const validBound=(f,n)=>typeof n==='number'&&Number.isFinite(n)&&n>=f.min&&n<=f.max&&(f.type!=='integer'||Number.isSafeInteger(n));
export function validAdmissionRules(schema,rules){
 return schema.access==='private'&&Array.isArray(rules)&&rules.length<=schema.fields.length&&new Set(rules.map(r=>r?.field)).size===rules.length&&rules.every(r=>{
  const f=schema.fields.find(f=>f.key===r?.field);
  return exact(r,['field','min','max'])&&f&&eligibleField(f)&&validBound(f,r.min)&&validBound(f,r.max)&&r.min<=r.max&&(r.min!==f.min||r.max!==f.max)
 });
}
export function admitRecord(rules,values){
 if((rules??[]).some(r=>!Number.isFinite(values[r.field])||values[r.field]<r.min||values[r.field]>r.max))throw Error('Business rule rejected');
}
const patterns=[
 [/^for new (?:records|requests),? require "([^"\n]+)" to be (?:at most|no more than) (.+)$/iu,'max'],
 [/^for new (?:records|requests),? require "([^"\n]+)" to be (?:at least|no less than) (.+)$/iu,'min'],
 [/^p[eë]r (?:regjistrat e rinj|regjistrat e reja|k[eë]rkesat e reja),? k[eë]rko (?:q[eë] )?"([^"\n]+)" (?:t[eë] jet[eë] )?(?:maksimumi|m[eë] s[eë] shumti) (.+)$/iu,'max'],
 [/^p[eë]r (?:regjistrat e rinj|regjistrat e reja|k[eë]rkesat e reja),? k[eë]rko (?:q[eë] )?"([^"\n]+)" (?:t[eë] jet[eë] )?(?:minimumi|t[eë] pakt[eë]n) (.+)$/iu,'min'],
 [/^pour les nouveaux (?:dossiers|enregistrements),? exigez que "([^"\n]+)" soit (?:au maximum|au plus) (.+)$/iu,'max'],
 [/^pour les nouveaux (?:dossiers|enregistrements),? exigez que "([^"\n]+)" soit (?:au minimum|au moins) (.+)$/iu,'min'],
 [/^pour les nouvelles demandes,? exigez que "([^"\n]+)" soit (?:au maximum|au plus) (.+)$/iu,'max'],
 [/^pour les nouvelles demandes,? exigez que "([^"\n]+)" soit (?:au minimum|au moins) (.+)$/iu,'min']
];
const clarification=reason=>({status:'clarification',reason});
export function planAdmissionRule(schema,rules,records,prompt){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>500||/[\u0000-\u001f]/u.test(prompt))throw TypeError('Invalid collection rule prompt');
 if(!validAdmissionRules(schema,rules))return clarification('unsupported_collection');
 let command=prompt.normalize('NFC').trim().replace(/[“”«»]/gu,'"').replace(/\s+/gu,' ').replace(/[.!]$/u,'');
 const target=/^(?:in table|n[eë] tabel[eë]n|dans la table) "([^"]+)",?\s+(.+)$/iu.exec(command);
 if(target){if(fold(target[1])!==fold(schema.title))return clarification('unknown_table');command=target[2]}
 let match,side;for(const [re,direction] of patterns){const m=re.exec(command);if(m){match=m;side=direction;break}}
 if(!match)return clarification('unsupported_request');
 const fields=schema.fields.filter(f=>eligibleField(f)&&(fold(f.label)===fold(match[1])||f.key===fold(match[1])));
 if(fields.length!==1)return clarification('unknown_field');
 const f=fields[0],value=parseBusinessNumber(match[2]);if(!validBound(f,value))return clarification('invalid_value');
 const before=rules.find(r=>r.field===f.key)??{field:f.key,min:f.min,max:f.max},after={...before,[side]:value};
 if(after.min>after.max)return clarification('invalid_value');
 const next=rules.filter(r=>r.field!==f.key);
 if(after.min!==f.min||after.max!==f.max)next.push(after);
 next.sort((a,b)=>a.field.localeCompare(b.field,'en'));
 if(!validAdmissionRules(schema,next))return clarification('invalid_value');
 const outside=records.filter(r=>r.values[f.key]<after.min||r.values[f.key]>after.max).length;
 return {status:before.min===after.min&&before.max===after.max?'unchanged':'review',change:{field:f.key,before:{min:before.min,max:before.max},after:{min:after.min,max:after.max},existing:records.length,outside},rules:next};
}
