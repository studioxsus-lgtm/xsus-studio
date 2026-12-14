// Pure migration: original snapshot remains untouched, removed values are archived.
const validField=f=>f&&typeof f.id==="string"&&/^[a-z][a-z0-9-]{0,39}$/.test(f.id)&&["text","number","date","email","textarea","checkbox"].includes(f.type);
function validateFields(fields){
 if(!Array.isArray(fields)||fields.length<1||fields.length>20||!fields.every(validField)||new Set(fields.map(f=>f.id)).size!==fields.length)throw new TypeError("Invalid migration schema");
}
export function migrateApplicationRows({previousFields,nextFields,rows}){
 validateFields(previousFields);validateFields(nextFields);
 if(!Array.isArray(rows)||rows.length>1000||!rows.every(r=>Array.isArray(r)&&r.length===previousFields.length&&r.every(v=>typeof v==="string"&&v.length<=2000)))throw new TypeError("Invalid migration rows");
 const previous=new Map(previousFields.map((f,i)=>[f.id,{...f,index:i}]));
 const next=new Map(nextFields.map(f=>[f.id,f]));
 const incompatible=previousFields.filter(f=>!next.has(f.id)||next.get(f.id).type!==f.type);
 const added=nextFields.filter(f=>!previous.has(f.id)||previous.get(f.id).type!==f.type);
 return {
  rows:rows.map(row=>nextFields.map(f=>{const old=previous.get(f.id);return old?.type===f.type?row[old.index]:f.type==="checkbox"?"false":""})),
  archived:rows.map(row=>incompatible.map(f=>({fieldId:f.id,type:f.type,value:row[previous.get(f.id).index]}))),
  requiresReview:incompatible.length>0||added.some(f=>f.required===true),
  addedFieldIds:added.map(f=>f.id),archivedFieldIds:incompatible.map(f=>f.id)
 };
}
