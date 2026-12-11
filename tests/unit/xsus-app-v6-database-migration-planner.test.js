import {describe,it,expect} from "vitest";
import {planDatabaseMigration as plan} from "../../src/xsus-app-build-engine/architecture/database-migration-planner.js";
const field=(name,type="text",nullable=true)=>({name,type,nullable});
const table=(fields=[])=>[{name:"records",fields}];
describe("V6.4 migration planning",()=>{
 it("creates PostgreSQL table draft",()=>expect(plan([],table()).statements).toEqual(['CREATE TABLE "records" ("id" UUID PRIMARY KEY);']));
 it("adds nullable columns",()=>expect(plan(table(),table([field("note")])).statements).toEqual(['ALTER TABLE "records" ADD COLUMN "note" TEXT;']));
 it("blocks table removal",()=>expect(plan(table(),[]).status).toBe("blocked"));
 it("blocks column removal",()=>expect(plan(table([field("note")]),table()).blockers[0].code).toBe("column-removal"));
 it("blocks type changes",()=>expect(plan(table([field("note")]),table([field("note","integer")])).status).toBe("blocked"));
 it("blocks required additions",()=>expect(plan(table(),table([field("note","text",false)])).blockers[0].code).toBe("backfill-required"));
 it("blocks nullable changes",()=>expect(plan(table([field("note")]),table([field("note","text",false)])).status).toBe("blocked"));
 it("suppresses all SQL when any change is blocked",()=>expect(plan(table([field("old")]),table([field("new")])).statements).toEqual([]));
 it("marks rollback for data loss review",()=>{const r=plan([],table());expect(r.rollbackDraft).toEqual(['DROP TABLE "records";']);expect(r.rollbackRequiresDataLossReview).toBe(true);});
 it("rejects version gaps",()=>expect(()=>plan([],table(),{fromVersion:1,toVersion:3})).toThrow());
 it("detects no changes",()=>expect(plan(table(),table()).status).toBe("no-change"));
 it("rejects unsafe identifiers",()=>expect(()=>plan([],[{name:'bad"name',fields:[]}])).toThrow());
 it("never claims execution",()=>{const r=plan([],table());expect(r.executed).toBe(false);expect(r.verified).toBe(false);expect(r.requiresApproval).toBe(true);});
});
