import test from "node:test";
import assert from "node:assert/strict";
import {normalizeRecords,updateRecord,removeRecord} from "../../build-worker/relational-records.js";
const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222";
test("legacy migration preserves values and stable identities after serialization",()=>{
 const ids=[a,b];const rows=normalizeRecords([["Alice"],["Bob"]],{makeId:()=>ids.shift()});
 assert.deepEqual(normalizeRecords(JSON.parse(JSON.stringify(rows))),rows);
 assert.deepEqual(rows.map(r=>r.id),[a,b]);
 const updated=updateRecord(rows,a,["Alicia"]);
 assert.equal(updated[0].id,a);assert.equal(updated[0].values[0],"Alicia");assert.equal(rows[0].values[0],"Alice");
});
test("rejects duplicate identities and malformed values",()=>{
 assert.throws(()=>normalizeRecords([{id:a,values:["A"]},{id:a,values:["B"]}]));
 assert.throws(()=>normalizeRecords([{id:"bad",values:["A"]}]));
 assert.throws(()=>normalizeRecords([{id:a,values:[42]}]));
});
test("referenced records cannot be removed",()=>{
 const rows=normalizeRecords([{id:a,values:["A"]},{id:b,values:["B"]}]);
 assert.throws(()=>removeRecord(rows,a,{referencedIds:[a]}),/referenced/);
 assert.deepEqual(removeRecord(rows,a).map(r=>r.id),[b]);
 assert.throws(()=>updateRecord(rows,a,["A","B"]));
 assert.throws(()=>removeRecord(rows,"bad"));
});
