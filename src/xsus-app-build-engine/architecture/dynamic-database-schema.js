const ID=/^[a-z][a-z0-9_]{0,62}$/;
const TYPES=new Set(["text","integer","decimal","boolean","date","timestamp","uuid"]);
const validId=x=>typeof x==="string"&&ID.test(x)&&!["__proto__","constructor","prototype"].includes(x);
export function createDynamicDatabaseSchema(entities){
 if(!Array.isArray(entities)||entities.length>100)throw new TypeError("Invalid entities");
 const names=new Set();
 const tables=entities.map(entity=>{
  if(!entity||!validId(entity.name)||names.has(entity.name)||!Array.isArray(entity.fields)||entity.fields.length>99)throw new TypeError("Invalid entity");
  names.add(entity.name);
  const fields=new Set(["id"]);
  const columns=[Object.freeze({name:"id",type:"uuid",nullable:false,primaryKey:true})];
  for(const field of entity.fields){
   if(!field||!validId(field.name)||fields.has(field.name)||!TYPES.has(field.type)||typeof field.nullable!=="boolean")throw new TypeError("Invalid field");
   fields.add(field.name);
   columns.push(Object.freeze({name:field.name,type:field.type,nullable:field.nullable,primaryKey:false}));
  }
  return Object.freeze({name:entity.name,columns:Object.freeze(columns)});
 });
 return Object.freeze({version:"1.0.0",tables:Object.freeze(tables),requiresApproval:true,verified:false,executed:false});
}
