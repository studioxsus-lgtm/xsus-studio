import test from "node:test";
import assert from "node:assert/strict";
import {compositeReservationFiles} from "../../build-worker/composite-reservation-preview.js";
import {generateWorkerStaticPreview} from "../../build-worker/static-preview-build.js";
const spec={version:"1.0",application:{version:"1.0",title:"Restaurant",language:"en",pages:["menu","orders","clients"].map(id=>({id,title:id,fields:[{id:"name",label:"Name",type:"text",required:true}]}))},reservation:{version:1,rule:"exclusive-time-range",resource:"table",ruleCapacity:"party-fits-table",seats:[2,4,6],durationMinutes:90}};
test("composite preview preserves all pages and specialized reservations",()=>{
 const files=compositeReservationFiles(spec);
 assert.deepEqual(files.map(f=>f.path),["index.html","styles.css","main.js"]);
 for(const id of ["menu","orders","clients","reservations"])assert.ok(files[0].content.includes('data-page="'+id+'"'));
 assert.ok(files[0].content.includes('id="xsus-reservation-module"'));
 assert.ok(files[2].content.includes("xsus-record-count"));
 assert.doesNotThrow(()=>new Function(files[2].content));
});
test("worker routes composite specifications",()=>{
 const result=generateWorkerStaticPreview({name:"Restaurant",compositeSpec:spec});
 assert.equal(result.kind,"static-preview");
 assert.ok(result.files[0].content.includes('data-page="reservations"'));
});
test("worker rejects conflicting specifications",()=>{
 assert.throws(()=>generateWorkerStaticPreview({name:"Restaurant",compositeSpec:spec,unifiedSpec:spec.application}));
});
