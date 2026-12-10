import {validateUnifiedAppSpec} from "./unified-app-spec.js";
export function compileBackendContract(input){
 const spec=validateUnifiedAppSpec(input);
 return Object.freeze({version:"1.0",requiresReview:true,resources:Object.freeze(spec.pages.filter(p=>p.fields.length).map(p=>Object.freeze({id:p.id,operations:Object.freeze(["list","create","update","delete"]),fields:p.fields})))});
}
export function validateBackendRecord(input,pageId,record){
 const spec=validateUnifiedAppSpec(input),page=spec.pages.find(p=>p.id===pageId&&p.fields.length);
 if(!page||!record||Object.getPrototypeOf(record)!==Object.prototype||Object.keys(record).some(k=>!page.fields.some(f=>f.id===k)))throw new TypeError("Invalid record");
 const entries=page.fields.map(f=>{
 const value=Object.hasOwn(record,f.id)?record[f.id]:"";
 if(typeof value!=="string"||value.length>2000||(f.required&&!value.trim()))throw new TypeError("Invalid field value");
 if(value!==""){
 if(f.type==="number"&&(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)||!Number.isFinite(Number(value))))throw new TypeError("Invalid number");
 if(f.type==="checkbox"&&!["true","false"].includes(value))throw new TypeError("Invalid checkbox");
 if(f.type==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))throw new TypeError("Invalid email");
 if(f.type==="date"||f.type==="datetime-local"){
 const date=value.slice(0,10),pattern=f.type==="date"?/^\d{4}-\d{2}-\d{2}$/:/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
 const ms=Date.parse(date+"T00:00:00Z");
 if(!pattern.test(value)||!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==date)throw new TypeError("Invalid date");
 }
 }
 return [f.id,value];
 });
 return Object.freeze(Object.fromEntries(entries));
}
