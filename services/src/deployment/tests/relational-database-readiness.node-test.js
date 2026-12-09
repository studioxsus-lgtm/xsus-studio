import test from "node:test";
import assert from "node:assert/strict";
import {assertRelationalDatabaseReady} from "../relational-database-readiness.js";
const valid={identity:"xsus_relational_login",snapshot_read:true,snapshot_insert:true,snapshot_update:true,snapshot_delete:false,spec_read:true,spec_write:false,protected_tables:2,restricted_role:true};
test("dedicated restricted role passes",async()=>assert.equal(await assertRelationalDatabaseReady(async()=>({rows:[valid]})),true));
test("unsafe or incomplete privileges fail closed",async()=>{
 for(const patch of [{identity:"postgres"},{snapshot_delete:true},{spec_write:true},{protected_tables:1},{restricted_role:false},{snapshot_insert:false},{spec_read:false}]){
  await assert.rejects(assertRelationalDatabaseReady(async()=>({rows:[{...valid,...patch}]})),/readiness failed/);
 }
 await assert.rejects(assertRelationalDatabaseReady(async()=>({rows:[]})),/readiness failed/);
});
