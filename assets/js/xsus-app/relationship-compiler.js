// Advisory compiler: does not activate relational runtime or mutate the input.
const rules=[
 ["orders","clients","client",["Customer","Klienti","Client"],/\b(?:orders?\s+(?:linked to|for|by)\s+(?:customers?|clients?)|porosi(?:të)?\s+(?:për|sipas)\s+klient[ëe]\w*|commandes?\s+(?:liées aux|par|pour)\s+clients?)\b/iu],
 ["invoices","clients","client",["Customer","Klienti","Client"],/\b(?:invoices?\s+(?:for|linked to)\s+(?:customers?|clients?)|faturat?\s+për\s+klient[ëe]\w*|factures?\s+pour\s+clients?)\b/iu],
 ["tasks","employees","assignee",["Assignee","Përgjegjësi","Responsable"],/\b(?:tasks?\s+assigned to\s+employees?|detyrat?\s+për\s+punonj[ëe]s\w*|tâches?\s+attribuées aux\s+employés?)\b/iu]
];
export function compileRelationshipDraft(goal,spec){
 if(typeof goal!=="string"||goal.length>2000||!Array.isArray(spec?.pages)||!["en","sq","fr"].includes(spec.language))return null;
 const index=["en","sq","fr"].indexOf(spec.language),pages=spec.pages.map(p=>({...p,fields:p.fields.map(f=>({...f}))})),relations=[];
 for(const [sourceId,targetId,fieldId,labels,pattern] of rules){
  if(!pattern.test(goal.normalize("NFC")))continue;
  const source=pages.find(p=>p.id===sourceId),target=pages.find(p=>p.id===targetId);
  if(!source||!target||source.fields.length>=20||source.fields.some(f=>f.id===fieldId))continue;
  const labelField=target.fields.find(f=>f.type==="text"&&f.required);
  if(!labelField)continue;
  source.fields.push({id:fieldId,label:labels[index],type:"text",required:true});
  relations.push({sourcePage:sourceId,sourceField:fieldId,targetPage:targetId,targetField:labelField.id});
 }
 return relations.length?{...spec,pages,relations}:null;
}
