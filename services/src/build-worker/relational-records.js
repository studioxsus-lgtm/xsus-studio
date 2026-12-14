import {randomUUID} from "node:crypto";
const validId=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const validValues=v=>Array.isArray(v)&&v.length<=20&&v.every(x=>typeof x==="string"&&x.length<=2000);
export function normalizeRecords(rows,{makeId=randomUUID}={}){
 if(!Array.isArray(rows)||rows.length>1000)throw new TypeError("Invalid records");
 const seen=new Set();
 return Object.freeze(rows.map(row=>{
  const legacy=Array.isArray(row);
  if(!legacy&&(!row||Object.getPrototypeOf(row)!==Object.prototype||Object.keys(row).length!==2))throw new TypeError("Invalid record");
  const id=legacy?makeId():row.id,values=legacy?row:row.values;
  if(!validId(id)||seen.has(id.toLowerCase())||!validValues(values))throw new TypeError("Invalid record identity or values");
  seen.add(id.toLowerCase());
  return Object.freeze({id:id.toLowerCase(),values:Object.freeze([...values])});
 }));
}
export function updateRecord(rows,id,values){
 const records=normalizeRecords(rows);
 if(!validId(id)||!validValues(values)||!records.some(r=>r.id===id.toLowerCase()&&r.values.length===values.length))throw new TypeError("Invalid record update");
 return normalizeRecords(records.map(r=>r.id===id.toLowerCase()?{id:r.id,values}:r));
}
export function removeRecord(rows,id,{referencedIds=[]}={}){
 const records=normalizeRecords(rows);
 if(!validId(id)||!records.some(r=>r.id===id.toLowerCase())||!Array.isArray(referencedIds)||!referencedIds.every(validId))throw new TypeError("Invalid record removal");
 if(referencedIds.some(ref=>ref.toLowerCase()===id.toLowerCase()))throw new Error("Record is referenced");
 return Object.freeze(records.filter(r=>r.id!==id.toLowerCase()));
}
