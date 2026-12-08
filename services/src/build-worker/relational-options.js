import {normalizeRecords} from "./relational-records.js";
import {validateUnifiedAppSpec} from "./unified-app-spec.js";
export function resolveRelationOptions(input,recordsByPage,sourcePage,sourceField){
 const spec=validateUnifiedAppSpec(input);
 const relation=spec.relations?.find(r=>r.sourcePage===sourcePage&&r.sourceField===sourceField);
 if(!relation)throw new TypeError("Unknown relation");
 if(!recordsByPage||Object.getPrototypeOf(recordsByPage)!==Object.prototype||!Object.hasOwn(recordsByPage,relation.targetPage))throw new TypeError("Target records unavailable");
 const page=spec.pages.find(p=>p.id===relation.targetPage);
 const index=page.fields.findIndex(f=>f.id===relation.targetField);
 const raw=recordsByPage[page.id];
 if(!Array.isArray(raw)||raw.some(Array.isArray))throw new TypeError("Stable record identities required");
 const records=normalizeRecords(raw);
 return Object.freeze(records.map(record=>{
  if(record.values.length!==page.fields.length)throw new TypeError("Record schema mismatch");
  return Object.freeze({value:record.id,label:record.values[index]});
 }));
}
export function validateRelationSelection(options,value,{required=true}={}){
 if(value===""&&!required)return "";
 if(typeof value!=="string"||!Array.isArray(options)||!options.some(option=>option.value===value))throw new TypeError("Invalid relation selection");
 return value;
}
