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

 // Explicit custom relationships: Relation: Source.Field -> Target.Field
 export function compileCustomRelationshipDraft(goal,spec){
  if(typeof goal!=="string"||goal.length>2000||!Array.isArray(spec?.pages)||!["en","sq","fr"].includes(spec.language))return null;
  const lines=goal.split(/\r?\n/).filter(line=>/^\s*(?:relation|lidhje)\s*:/iu.test(line));
  if(!lines.length||lines.length>40)return null;
  const norm=value=>value.normalize("NFC").trim().toLowerCase();
  const find=(items,value,key)=>{const matches=items.filter(item=>norm(item[key])===norm(value));return matches.length===1?matches[0]:null;};
  const relations=[],used=new Set();
  for(const line of lines){
   const match=/^\s*(?:relation|lidhje)\s*:\s*([^.:]+)\.([^.:]+?)\s*->\s*([^.:]+)\.([^.:]+)\s*$/iu.exec(line);
   if(!match)return null;
   const source=find(spec.pages,match[1],"title"),target=find(spec.pages,match[3],"title");
   if(!source||!target||source.id===target.id)return null;
   const sf=find(source.fields,match[2],"label"),tf=find(target.fields,match[4],"label");
   if(!sf||!tf||sf.type!=="text"||tf.type!=="text"||!tf.required)return null;
   const key=source.id+":"+sf.id;
   if(used.has(key))return null;
   used.add(key);
   relations.push({sourcePage:source.id,sourceField:sf.id,targetPage:target.id,targetField:tf.id});
  }
  return {...spec,pages:spec.pages.map(p=>({...p,fields:p.fields.map(f=>({...f}))})),relations};
 }
