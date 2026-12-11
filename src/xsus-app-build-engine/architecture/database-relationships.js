import {createDynamicDatabaseSchema} from "./dynamic-database-schema.js";
export function createRelationalSchema(entities,relationships=[]){
 const schema=createDynamicDatabaseSchema(entities);
 if(!Array.isArray(relationships)||relationships.length>500)throw new TypeError("Invalid relationships");
 const tables=new Map(schema.tables.map(t=>[t.name,t]));
 const used=new Set(),junctions=new Set();
 const constraints=relationships.map(r=>{
  if(!r||!tables.has(r.from)||!tables.has(r.to)||!["one-to-one","one-to-many","many-to-many"].includes(r.kind))throw new TypeError("Invalid relationship");
  if(r.kind==="many-to-many"){
   if(r.from===r.to||typeof r.junction!=="string"||tables.has(r.junction)||junctions.has(r.junction))throw new TypeError("Invalid junction");
   const junction=createDynamicDatabaseSchema([{name:r.junction,fields:[{name:"left_id",type:"uuid",nullable:false},{name:"right_id",type:"uuid",nullable:false}]}]).tables[0];
   junctions.add(r.junction);
   return Object.freeze({kind:r.kind,from:r.from,to:r.to,junction,foreignKeys:Object.freeze([Object.freeze({column:"left_id",references:r.from}),Object.freeze({column:"right_id",references:r.to})]),uniqueColumns:Object.freeze(["left_id","right_id"])});
  }
  // from is the referencing table (many side for one-to-many).
  const column=tables.get(r.from).columns.find(c=>c.name===r.column);
  const key=r.from+"."+r.column;
  if(!column||column.primaryKey||column.type!=="uuid"||used.has(key))throw new TypeError("Invalid foreign key");
  used.add(key);
  return Object.freeze({kind:r.kind,from:r.from,to:r.to,column:r.column,referencesColumn:"id",unique:r.kind==="one-to-one",onDelete:"restrict"});
 });
 return Object.freeze({schema,constraints:Object.freeze(constraints),requiresApproval:true,verified:false,executed:false});
}
