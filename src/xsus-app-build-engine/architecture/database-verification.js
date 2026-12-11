import {createRelationalSchema} from "./database-relationships.js";
import {planDatabaseMigration} from "./database-migration-planner.js";
import {validateDatabaseRecord} from "./database-record-validation.js";
export function verifyDatabaseDraft({entities,relationships=[],previousEntities=[],samples=[]}={}){
 const relational=createRelationalSchema(entities,relationships);
 const migration=planDatabaseMigration(previousEntities,entities);
 if(!Array.isArray(samples)||samples.length>1000)throw new TypeError("Invalid sample records");
 const records=Object.freeze(samples.map((sample,index)=>{
  if(!sample||typeof sample!=="object")throw new TypeError("Invalid sample");
  return Object.freeze({index,validation:validateDatabaseRecord(entities,sample.table,sample.record)});
 }));
 const blockers=[];
 if(migration.status==="blocked")blockers.push("migration-blocked");
 if(records.some(r=>!r.validation.valid))blockers.push("invalid-sample-record");
 if(relationships.length)blockers.push("relationship-migration-not-implemented");
 const securityRequirements=Object.freeze(["tenant-isolation","server-side-authorization","parameterized-record-queries","database-constraint-verification","backup-and-restore-verification"]);
 return Object.freeze({version:"1.0.0",relational,migration,records,blockers:Object.freeze(blockers),structuralValidationPassed:blockers.length===0,securityRequirements,securityVerified:false,productionReady:false,requiresApproval:true,executed:false});
}
