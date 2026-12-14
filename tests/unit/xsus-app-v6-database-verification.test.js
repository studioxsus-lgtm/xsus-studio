import {describe,it,expect} from "vitest";
import {verifyDatabaseDraft as verify} from "../../src/xsus-app-build-engine/architecture/database-verification.js";
const entities=[{name:"records",fields:[]}];
const id="12345678-1234-1234-1234-123456789abc";
describe("V6.4 database verification",()=>{
 it("coordinates valid schema migration and samples",()=>{const r=verify({entities,samples:[{table:"records",record:{id}}]});expect(r.structuralValidationPassed).toBe(true);expect(r.migration.status).toBe("draft");expect(r.records[0].validation.valid).toBe(true);});
 it("blocks destructive migration",()=>expect(verify({entities:[],previousEntities:entities}).blockers).toContain("migration-blocked"));
 it("blocks invalid records",()=>expect(verify({entities,samples:[{table:"records",record:{id:"bad"}}]}).blockers).toContain("invalid-sample-record"));
 it("blocks unimplemented relationship migrations",()=>expect(verify({entities:[...entities,{name:"items",fields:[{name:"record_id",type:"uuid",nullable:false}]}],relationships:[{from:"items",to:"records",column:"record_id",kind:"one-to-many"}]}).blockers).toContain("relationship-migration-not-implemented"));
 it("never certifies production security",()=>{const r=verify({entities});expect(r.securityVerified).toBe(false);expect(r.productionReady).toBe(false);expect(r.executed).toBe(false);expect(r.requiresApproval).toBe(true);expect(r.securityRequirements).toHaveLength(5);});
 it("rejects unknown sample table",()=>expect(()=>verify({entities,samples:[{table:"missing",record:{id}}]})).toThrow());
 it("rejects oversized sample list",()=>expect(()=>verify({entities,samples:Array(1001).fill({table:"records",record:{id}})})).toThrow());
});
