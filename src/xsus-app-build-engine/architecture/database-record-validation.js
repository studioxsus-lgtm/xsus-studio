import {createDynamicDatabaseSchema} from "./dynamic-database-schema.js";
const dateValid=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const validators={
 text:v=>typeof v==="string"&&v.length<=100000,
 integer:v=>Number.isSafeInteger(v),
 decimal:v=>typeof v==="number"&&Number.isFinite(v),
 boolean:v=>typeof v==="boolean",
 date:dateValid,
 timestamp:v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(v)&&dateValid(v.slice(0,10))&&Number.isFinite(Date.parse(v))&&Number(v.slice(11,13))<24&&Number(v.slice(14,16))<60&&Number(v.slice(17,19))<60,
 uuid:v=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)
};
export function validateDatabaseRecord(entities,tableName,record){
 const table=createDynamicDatabaseSchema(entities).tables.find(t=>t.name===tableName);
 if(!table)throw new TypeError("Unknown table");
 if(!record||typeof record!=="object"||Array.isArray(record)||![Object.prototype,null].includes(Object.getPrototypeOf(record)))throw new TypeError("Invalid record");
 const issues=[],columns=new Map(table.columns.map(c=>[c.name,c]));
 for(const key of Object.keys(record))if(!columns.has(key))issues.push(Object.freeze({field:key,code:"unknown-field"}));
 for(const column of table.columns){
 const present=Object.hasOwn(record,column.name);
 const value=present?record[column.name]:undefined;
 const code=!present||value===null?(!column.nullable?"required":null):!validators[column.type](value)?"invalid-type":null;
 if(code)issues.push(Object.freeze({field:column.name,code}));
 }
 return Object.freeze({valid:issues.length===0,issues:Object.freeze(issues),scope:"record-shape",persisted:false});
}
