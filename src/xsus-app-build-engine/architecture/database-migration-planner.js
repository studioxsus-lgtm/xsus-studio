import {createDynamicDatabaseSchema} from "./dynamic-database-schema.js";
const types={text:"TEXT",integer:"BIGINT",decimal:"NUMERIC",boolean:"BOOLEAN",date:"DATE",timestamp:"TIMESTAMPTZ",uuid:"UUID"};
const q=id=>'"'+id+'"';
const column=c=>q(c.name)+" "+types[c.type]+(c.primaryKey?" PRIMARY KEY":c.nullable?"":" NOT NULL");
export function planDatabaseMigration(previous,next,{fromVersion=0,toVersion=1}={}){
 if(!Number.isSafeInteger(fromVersion)||fromVersion<0||!Number.isSafeInteger(toVersion)||toVersion!==fromVersion+1)throw new TypeError("Invalid migration version");
 const before=createDynamicDatabaseSchema(previous),after=createDynamicDatabaseSchema(next);
 const old=new Map(before.tables.map(t=>[t.name,t])),target=new Map(after.tables.map(t=>[t.name,t]));
 const statements=[],rollback=[],blockers=[];
 for(const t of before.tables)if(!target.has(t.name))blockers.push({table:t.name,code:"table-removal"});
 for(const t of after.tables){
  const prior=old.get(t.name);
  if(!prior){
   statements.push("CREATE TABLE "+q(t.name)+" ("+t.columns.map(column).join(", ")+");");
   rollback.unshift("DROP TABLE "+q(t.name)+";");
   continue;
  }
  const fields=new Map(prior.columns.map(c=>[c.name,c])),nextFields=new Map(t.columns.map(c=>[c.name,c]));
  for(const c of prior.columns)if(!nextFields.has(c.name))blockers.push({table:t.name,field:c.name,code:"column-removal"});
  for(const c of t.columns){
   const p=fields.get(c.name);
   if(!p){
    if(!c.nullable){blockers.push({table:t.name,field:c.name,code:"backfill-required"});continue;}
    statements.push("ALTER TABLE "+q(t.name)+" ADD COLUMN "+column(c)+";");
    rollback.unshift("ALTER TABLE "+q(t.name)+" DROP COLUMN "+q(c.name)+";");
   }else if(p.type!==c.type||p.nullable!==c.nullable)blockers.push({table:t.name,field:c.name,code:"column-change-review"});
  }
 }
 const blocked=blockers.length>0;
 return Object.freeze({version:"1.0.0",dialect:"postgresql",fromVersion,toVersion,status:blocked?"blocked":statements.length?"draft":"no-change",statements:Object.freeze(blocked?[]:statements),rollbackDraft:Object.freeze(blocked?[]:rollback),blockers:Object.freeze(blockers.map(Object.freeze)),rollbackRequiresDataLossReview:rollback.length>0,requiresApproval:true,executed:false,verified:false});
}
