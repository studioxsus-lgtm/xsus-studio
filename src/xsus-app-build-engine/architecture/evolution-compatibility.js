import {createModuleIntegrationArchitecture} from "./module-integration-architecture.js";
import {planDatabaseMigration} from "./database-migration-planner.js";
import {isDeepStrictEqual} from "node:util";
export function reviewEvolutionCompatibility(previous,next,{previousEntities=[],nextEntities=[],fromVersion=0}={}){
 const before=createModuleIntegrationArchitecture(previous.architecture,previous.dependencies??[]);
 const after=createModuleIntegrationArchitecture(next.architecture,next.dependencies??[]);
 const blockers=[];
 const check=(items,target,code,key)=>{for(const item of items)if(!target.some(candidate=>isDeepStrictEqual(candidate,item)))blockers.push({code,id:key(item)});};
 if(before.architecture.slug!==after.architecture.slug)blockers.push({code:"project-identity-changed"});
 check(before.architecture.modules,after.architecture.modules,"module-changed",m=>m.id);
 check(before.architecture.routes,after.architecture.routes,"route-changed",r=>r.id);
 check(before.dependencies,after.dependencies,"dependency-removed",d=>d.from+":"+d.to);
 const migration=planDatabaseMigration(previousEntities,nextEntities,{fromVersion,toVersion:fromVersion+1});
 for(const issue of migration.blockers)blockers.push({...issue,code:"database-"+issue.code});
 return {blockers,migration:blockers.length?null:migration,structuralCompatibilityPassed:blockers.length===0,requiresApproval:true,backupRequired:migration.status!=="no-change",dataPreservationVerified:false,executed:false,productionReady:false};
}
