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

test("six-module composite preview preserves report navigation and valid runtime",()=>{
 const expanded={...spec,application:{...spec.application,pages:[{id:"dashboard",title:"Dashboard",kind:"dashboard",fields:[]},...spec.application.pages,{id:"analytics",title:"Analytics",kind:"analytics",fields:[]}]}};
 const result=generateWorkerStaticPreview({name:"Restaurant",compositeSpec:expanded});
 const html=result.files.find(f=>f.path==="index.html").content;
 for(const id of ["dashboard","menu","orders","clients","analytics","reservations"])assert.ok(html.includes('data-page="'+id+'"'),id);
 for(const kind of ["dashboard","analytics"])assert.ok(html.includes('data-report="'+kind+'"'),kind);
 assert.ok(html.includes('id="xsus-reservation-module"'));
 assert.doesNotThrow(()=>new Function(result.files.find(f=>f.path==="main.js").content));
 assert.equal(result.requiresReview,true);
});

test("relation contract preserves valid endpoints and rejects invalid references",async()=>{
 const {validateUnifiedAppSpec}=await import("../../build-worker/unified-app-spec.js");
 const relation={sourcePage:"orders",sourceField:"name",targetPage:"clients",targetField:"name"};
 const input={...spec.application,relations:[relation]};
 assert.deepEqual(validateUnifiedAppSpec(input).relations,[relation]);
 for(const invalid of [{...relation,targetPage:"missing"},{...relation,targetField:"missing"},{...relation,targetPage:"orders"},{...relation,extra:true}])assert.throws(()=>validateUnifiedAppSpec({...input,relations:[invalid]}));
 assert.throws(()=>validateUnifiedAppSpec({...input,relations:[relation,relation]}));
 assert.equal(validateUnifiedAppSpec(spec.application).relations,undefined);
});
