import {describe,it,expect} from "vitest";
import {createRelationalSchema} from "../../src/xsus-app-build-engine/architecture/database-relationships.js";
const entities=[{name:"customers",fields:[]},{name:"orders",fields:[{name:"customer_id",type:"uuid",nullable:false},{name:"label",type:"text",nullable:false}]}];
const edge={from:"orders",to:"customers",column:"customer_id",kind:"one-to-many"};
const run=edges=>createRelationalSchema(entities,edges);
describe("V6.4 relational schema",()=>{
 it("creates foreign key",()=>expect(run([edge]).constraints[0]).toMatchObject({referencesColumn:"id",unique:false,onDelete:"restrict"}));
 it("creates unique one-to-one",()=>expect(run([{...edge,kind:"one-to-one"}]).constraints[0].unique).toBe(true));
 it("creates junction draft",()=>{const r=run([{from:"orders",to:"customers",kind:"many-to-many",junction:"order_customers"}]).constraints[0];expect(r.junction.columns.map(c=>c.name)).toEqual(["id","left_id","right_id"]);expect(r.uniqueColumns).toEqual(["left_id","right_id"]);});
 it.each([{to:"missing"},{column:"label"},{column:"id"},{kind:"unknown"}])("rejects invalid relationship %j",patch=>expect(()=>run([{...edge,...patch}])).toThrow());
 it("rejects duplicate foreign keys",()=>expect(()=>run([edge,edge])).toThrow());
 it("rejects junction collision",()=>expect(()=>run([{from:"orders",to:"customers",kind:"many-to-many",junction:"orders"}])).toThrow());
 it("preserves advisory status",()=>{const r=run([edge]);expect(r.executed).toBe(false);expect(r.requiresApproval).toBe(true);expect(Object.isFrozen(r.constraints[0])).toBe(true);});
});
