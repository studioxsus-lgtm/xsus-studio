import {describe,it,expect} from "vitest";
import {reviewEvolutionCompatibility as review} from "../../src/xsus-app-build-engine/architecture/evolution-compatibility.js";
const app=()=>({architecture:{name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"},{id:"orders",kind:"page"}],routes:[{id:"home",path:"/",moduleId:"home"},{id:"orders",path:"/orders",moduleId:"orders"}]},dependencies:[{from:"home",to:"orders"}]});
const entity={name:"orders",fields:[{name:"title",type:"text",nullable:false}]};
describe("evolution compatibility",()=>{
 it("accepts unchanged application",()=>expect(review(app(),app()).structuralCompatibilityPassed).toBe(true));
 it("accepts additive module",()=>{const n=app();n.architecture.modules.push({id:"storage",kind:"service"});expect(review(app(),n).structuralCompatibilityPassed).toBe(true);});
 it("blocks changed identity",()=>{const n=app();n.architecture.slug="other";expect(review(app(),n).blockers).toContainEqual({code:"project-identity-changed"});});
 it("blocks changed route",()=>{const n=app();n.architecture.routes[1].path="/new";expect(review(app(),n).blockers).toContainEqual({code:"route-changed",id:"orders"});});
 it("blocks removed dependency",()=>{const n=app();n.dependencies=[];expect(review(app(),n).blockers).toContainEqual({code:"dependency-removed",id:"home:orders"});});
 it("blocks removed module",()=>{const n=app();n.architecture.modules.pop();n.architecture.routes.pop();n.dependencies=[];expect(review(app(),n).blockers).toContainEqual({code:"module-changed",id:"orders"});});
 it("plans new table",()=>expect(review(app(),app(),{nextEntities:[entity]}).migration.status).toBe("draft"));
 it("requires backup for migration",()=>expect(review(app(),app(),{nextEntities:[entity]}).backupRequired).toBe(true));
 it("blocks table removal",()=>expect(review(app(),app(),{previousEntities:[entity]}).blockers[0].code).toBe("database-table-removal"));
 it("blocks required column addition",()=>expect(review(app(),app(),{previousEntities:[entity],nextEntities:[{...entity,fields:[...entity.fields,{name:"amount",type:"decimal",nullable:false}]}]}).migration).toBeNull());
 it("accepts nullable column addition",()=>expect(review(app(),app(),{previousEntities:[entity],nextEntities:[{...entity,fields:[...entity.fields,{name:"amount",type:"decimal",nullable:true}]}]}).structuralCompatibilityPassed).toBe(true));
 it("never claims data preservation",()=>expect(review(app(),app())).toMatchObject({dataPreservationVerified:false,executed:false,productionReady:false,requiresApproval:true}));
});
