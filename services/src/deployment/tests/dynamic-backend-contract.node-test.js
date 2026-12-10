import test from "node:test";
import assert from "node:assert/strict";
import {compileBackendContract,validateBackendRecord} from "../../build-worker/dynamic-backend-contract.js";
const spec={version:"1.0",title:"Inventory",language:"en",pages:[{id:"items",title:"Items",fields:[{id:"name",label:"Name",type:"text",required:true},{id:"price",label:"Price",type:"number",required:true},{id:"date",label:"Date",type:"date",required:false},{id:"active",label:"Active",type:"checkbox",required:true}]},{id:"dashboard",title:"Dashboard",kind:"dashboard",fields:[]}]};
const record={name:"Item",price:"12.50",date:"2028-02-29",active:"false"};
test("only record pages expose CRUD contracts",()=>{const c=compileBackendContract(spec);assert.equal(c.resources.length,1);assert.deepEqual(c.resources[0].operations,["list","create","update","delete"]);assert.equal(c.requiresReview,true);});
test("valid typed record",()=>assert.deepEqual(validateBackendRecord(spec,"items",record),record));
test("invalid payloads fail closed",()=>{for(const patch of [{name:" "},{price:"Infinity"},{price:"0x12"},{date:"2027-02-29"},{active:"yes"},{extra:"x"}])assert.throws(()=>validateBackendRecord(spec,"items",{...record,...patch}),TypeError);assert.throws(()=>validateBackendRecord(spec,"dashboard",{}),TypeError);});
