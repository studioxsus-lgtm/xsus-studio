import test from "node:test";
import assert from "node:assert/strict";
import {validateUnifiedAppSpec} from "../../build-worker/unified-app-spec.js";
import {generateWorkerStaticPreview} from "../../build-worker/static-preview-build.js";
const spec={version:"1.0",title:"Business & clients",language:"sq",pages:[{id:"clients",title:"Klientët",fields:[{id:"email",label:"Email",type:"email",required:true}]},{id:"invoices",title:"Faturat",fields:[{id:"amount",label:"Shuma",type:"number",required:true}]}]};
test("validates and freezes specification",()=>{const result=validateUnifiedAppSpec(spec);assert.equal(result.pages.length,2);assert.ok(Object.isFrozen(result.pages[0].fields));});
test("rejects executable and duplicate inputs",()=>{assert.throws(()=>validateUnifiedAppSpec({...spec,script:"alert(1)"}));assert.throws(()=>validateUnifiedAppSpec({...spec,pages:[spec.pages[0],spec.pages[0]]}));});
test("generates distinct pages and escapes labels",()=>{const result=generateWorkerStaticPreview({name:"Business",unifiedSpec:spec});const html=result.files.find(f=>f.path==="index.html").content;assert.match(html,/Business &amp; clients/);assert.match(html,/data-section="clients"/);assert.match(html,/data-section="invoices"/);assert.equal(result.requiresReview,true);assert.equal(result.files.length,3);});
test("rejects conflicting specifications",()=>assert.throws(()=>generateWorkerStaticPreview({name:"Business",unifiedSpec:spec,appSpec:{}})));
test("preserves legacy generation",()=>assert.equal(generateWorkerStaticPreview({name:"Task manager"}).files.length,3));

test("generates scheduling fields alongside business modules",()=>{
 const combined={...spec,pages:[...spec.pages,{id:"calendar",title:"Kalendari",fields:[{id:"start",label:"Data dhe ora",type:"datetime-local",required:true}]}]};
 const result=generateWorkerStaticPreview({name:"Business",unifiedSpec:combined});
 const html=result.files.find(f=>f.path==="index.html").content;
 assert.match(html,/data-section="calendar"/);
 assert.match(html,/name="start" type="datetime-local" required/);
 assert.match(html,/data-section="clients"/);
 assert.match(html,/data-section="invoices"/);
 const js=result.files.find(f=>f.path==="main.js").content;
 assert.doesNotThrow(()=>new Function(js));
 assert.match(js,/xsus-record-count/);
});
