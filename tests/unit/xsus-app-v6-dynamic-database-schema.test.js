import {describe,it,expect} from "vitest";
import {createDynamicDatabaseSchema as compile} from "../../src/xsus-app-build-engine/architecture/dynamic-database-schema.js";
const field=(name,type="text",nullable=false)=>({name,type,nullable});
describe("V6.4 dynamic database schema",()=>{
 it("creates typed tables and primary keys",()=>{const r=compile([{name:"products",fields:[field("price","decimal"),field("description","text",true)]}]);expect(r.tables[0].columns).toEqual([{name:"id",type:"uuid",nullable:false,primaryKey:true},{name:"price",type:"decimal",nullable:false,primaryKey:false},{name:"description",type:"text",nullable:true,primaryKey:false}]);expect(r.executed).toBe(false);expect(r.requiresApproval).toBe(true);});
 it.each(["text","integer","decimal","boolean","date","timestamp","uuid"])("supports %s",type=>expect(compile([{name:"records",fields:[field("value",type)]}]).tables[0].columns[1].type).toBe(type));
 it.each(["id","constructor","bad-name","x;drop table","__proto__"])("rejects unsafe or reserved field %s",name=>expect(()=>compile([{name:"records",fields:[field(name)]}])).toThrow());
 it("rejects duplicate tables",()=>expect(()=>compile([{name:"records",fields:[]},{name:"records",fields:[]}])).toThrow());
 it("rejects duplicate columns",()=>expect(()=>compile([{name:"records",fields:[field("value"),field("value")]}])).toThrow());
 it("rejects unsupported types",()=>expect(()=>compile([{name:"records",fields:[field("value","sql")]}])).toThrow());
 it("freezes schema",()=>expect(Object.isFrozen(compile([{name:"records",fields:[]}]).tables[0].columns[0])).toBe(true));
});
