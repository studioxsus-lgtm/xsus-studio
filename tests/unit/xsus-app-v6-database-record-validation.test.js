import {describe,it,expect} from "vitest";
import {validateDatabaseRecord} from "../../src/xsus-app-build-engine/architecture/database-record-validation.js";
const id="12345678-1234-1234-1234-123456789abc";
const run=(type,value)=>validateDatabaseRecord([{name:"records",fields:[{name:"value",type,nullable:false}]}],"records",{id,value});
describe("V6.4 record validation",()=>{
 it.each([["text","hello"],["integer",42],["decimal",12.5],["boolean",false],["date","2024-02-29"],["timestamp","2024-02-29T12:30:00Z"],["uuid",id]])("accepts valid %s",(type,value)=>expect(run(type,value).valid).toBe(true));
 it.each([["text",42],["integer",1.5],["decimal",Infinity],["boolean","false"],["date","2025-02-29"],["timestamp","2024-02-29T24:00:00Z"],["uuid","invalid"]])("rejects invalid %s",(type,value)=>expect(run(type,value).issues).toEqual([{field:"value",code:"invalid-type"}]));
 it("rejects missing required value",()=>expect(run("text",null).issues).toEqual([{field:"value",code:"required"}]));
 it("rejects unknown fields",()=>expect(validateDatabaseRecord([{name:"records",fields:[]}],"records",{id,extra:true}).issues).toEqual([{field:"extra",code:"unknown-field"}]));
 it("accepts omitted nullable field",()=>expect(validateDatabaseRecord([{name:"records",fields:[{name:"note",type:"text",nullable:true}]}],"records",{id}).valid).toBe(true));
 it("rejects unknown table",()=>expect(()=>validateDatabaseRecord([],"missing",{id})).toThrow("Unknown table"));
 it("does not claim persistence",()=>expect(run("text","hello").persisted).toBe(false));
});
