import {validateBackendRecord} from "./dynamic-backend-contract.js";
import {validateUnifiedAppSpec} from "./unified-app-spec.js";
import {normalizeRecords,removeRecord} from "./relational-records.js";
import {resolveRelationOptions,validateRelationSelection} from "./relational-options.js";
export function validateRelationalSnapshot(input,snapshot){
 const spec=validateUnifiedAppSpec(input);
 if(!snapshot||Object.getPrototypeOf(snapshot)!==Object.prototype)throw new TypeError("Invalid snapshot");
 const pages=spec.pages.filter(p=>p.fields.length);
 if(Object.keys(snapshot).some(k=>!pages.some(p=>p.id===k)))throw new TypeError("Unknown snapshot page");
 const normalized={};
 for(const page of pages){
  const rows=snapshot[page.id];
  if(!Array.isArray(rows)||rows.some(Array.isArray))throw new TypeError("Stable records required");
  normalized[page.id]=normalizeRecords(rows);
  if(normalized[page.id].some(r=>r.values.length!==page.fields.length))throw new TypeError("Record schema mismatch");
  for(const record of normalized[page.id])validateBackendRecord(spec,page.id,Object.fromEntries(page.fields.map((f,i)=>[f.id,record.values[i]])));
 }
 for(const relation of spec.relations??[]){
  const page=pages.find(p=>p.id===relation.sourcePage);
  const index=page.fields.findIndex(f=>f.id===relation.sourceField);
  const options=resolveRelationOptions(spec,normalized,page.id,relation.sourceField);
  for(const record of normalized[page.id])validateRelationSelection(options,record.values[index],{required:page.fields[index].required});
 }
 return Object.freeze(normalized);
}
export function deleteRelationalRecord(input,snapshot,pageId,recordId){
 const spec=validateUnifiedAppSpec(input),records=validateRelationalSnapshot(spec,snapshot);
 if(!Object.hasOwn(records,pageId))throw new TypeError("Unknown page");
 const referencedIds=[];
 for(const relation of spec.relations??[]){
  if(relation.targetPage!==pageId)continue;
  const page=spec.pages.find(p=>p.id===relation.sourcePage);
  const index=page.fields.findIndex(f=>f.id===relation.sourceField);
  for(const record of records[page.id])if(record.values[index])referencedIds.push(record.values[index]);
 }
 return validateRelationalSnapshot(spec,{...records,[pageId]:removeRecord(records[pageId],recordId,{referencedIds})});
}
