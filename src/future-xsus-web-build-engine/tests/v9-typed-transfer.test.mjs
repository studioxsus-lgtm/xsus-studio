import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {cases,combinedPrompt,generate} from './fixtures/v9-typed-transfer-fixtures.mjs';import {programState,programAnalysis,recompileProgramSource} from '../program-source.mjs';import {transferScript} from '../program-transfer.mjs';import {transferScriptV2,domainsOverlap,validTransferDefinitions} from '../typed-transfer-runtime.mjs';import {inspectPublicationSource,publicCsp} from '../publication.mjs';import {integrationAnalysis} from '../integration-memory.mjs';import {prepareProgramEdit} from '../program-edits.mjs';import {collectionSourceState} from '../collection-source.mjs';
for(const lang of Object.keys(cases))test('typed links and real server relationship graph '+lang,async()=>{
 const r=await generate(combinedPrompt(lang),lang);assert.equal(r.status,'draft',JSON.stringify(r.questions));const {files}=r.result.project;
 const a=programAnalysis(files),src=a.programs.find(p=>p.link.direction==='send'),dst=a.programs.find(p=>p.link.direction==='receive');assert(a.complete);assert.equal(src.link.mapping.length,3);assert.equal(dst.inputs[2].domain.max,20);assert(files['xs-program.js'].endsWith(transferScriptV2));assert(!files['xs-program.js'].endsWith(transferScript));assert(publicCsp.includes(createHash('sha256').update(transferScriptV2).digest('base64')));
 assert.equal(collectionSourceState(files).records.length,3);
 const report=integrationAnalysis(files);assert(report.complete);assert.equal(report.programCount,2);assert.equal(report.collectionCount,3);assert.deepEqual(report.edges.map(x=>x.kind).sort(),['numeric-transfer','record-reference','record-reference','server-lookup']);assert.equal(report.edges[0].mappings.length,3);assert(report.edges[0].mappings.some(m=>m.from.type==='choice'&&m.to.type==='choice'));assert(report.edges.some(e=>e.kind==='server-lookup'&&e.from.path!==e.to.path));assert(!JSON.stringify(report).includes(src.link.binding));
 assert(r.engineeringPlan.programs.some(p=>p.dependsOn.length===1));for(const p of [src,dst])assert(inspectPublicationSource(files,p.path).ok);
 const changed=structuredClone(programState(files,dst.path).records[0].graph);changed.inputs[2].domain.min=31;changed.inputs[2].domain.max=40;assert.throws(()=>recompileProgramSource(files,[{id:dst.id,graph:changed}]));
 const records=[src,dst].map(p=>({id:p.id,path:p.path,graph:programState(files,p.path).records[0].graph}));assert(validTransferDefinitions(records));const invalid=structuredClone(records);invalid[1].graph.link.binding='12345678-1234-1234-1234-123456789abc';assert(!validTransferDefinitions(invalid));
 const damaged={...files,[dst.path]:files[dst.path].replaceAll(dst.link.binding,'12345678-1234-1234-1234-123456789abc')};assert.equal(integrationAnalysis(damaged).complete,false);
});
test('new typed transfer supports overlap, rejects impossible input domains; legacy byte selection unchanged',async()=>{
 const p=cases.en.prompt;for(const invalid of [p.replace('Duration [integer 1..20]','Duration [integer 31..40]'),p.replace('Selected rate [choice Basic=10|Premium=20]','Selected rate [choice A=30|B=40]')])assert.equal((await generate(invalid,'en')).status,'clarification_required',invalid);
 assert(domainsOverlap({kind:'integer',min:1,max:4},{kind:'decimal',min:3.2,max:4.2}));assert(!domainsOverlap({kind:'integer',min:1,max:4},{kind:'decimal',min:3.2,max:3.8}));
 const legacy=p.replace(/\s*\[(?:integer|decimal|choice) [^\]]+\]/g,'');const r=await generate(legacy,'en');assert.equal(r.status,'draft');assert(r.result.project.files['xs-program.js'].endsWith(transferScript));
 for(const mixed of [p.replace('Hours [integer 1..30]; Rate [choice Basic=10|Premium=20]','Hours; Rate'),p.replace('Quote amount [decimal 0..1000]; Extra [decimal 0..50]; Duration [integer 1..20]; Selected rate [choice Basic=10|Premium=20]','Quote amount; Extra; Duration; Selected rate')]){const result=await generate(mixed,'en');assert.equal(result.status,'draft',JSON.stringify(result.questions));assert(result.result.project.files['xs-program.js'].endsWith(transferScriptV2))}
});
test('conversational link creation between saved typed tools and domain editing revalidates the pair',async()=>{
 const noLink=cases.en.prompt.replace('Transfer to: Estimate review; Total = Quote amount; Hours = Duration; Rate = Selected rate\n','');const r=await generate(noLink,'en');assert.equal(r.status,'draft');const files=r.result.project.files;
 const edit=prepareProgramEdit(files,'Edit program "Quote": Connect to program "Estimate review" transferring "Total" to "Quote amount", "Hours" to "Duration", "Rate" to "Selected rate".','en',{projectId:'11111111-1111-4111-8111-111111111111',revision:1});assert.equal(edit.operations.length,2);assert.equal(integrationAnalysis(edit.files).edges.length,1);assert(edit.files['xs-program.js'].endsWith(transferScriptV2));
 assert.throws(()=>prepareProgramEdit(edit.files,'In tool "Estimate review", set range of "Duration" to 31..40.','en'),/Clarification required/);
});
test('integration memory exposes verified approval workflow and capacity edges, not customer records',async()=>{
 const {cases:workflow}=await import('./fixtures/v6-workflow-fixtures.mjs');
 for(const [language,c] of Object.entries(workflow)){
  const r=await generate(c.prompt,language);assert.equal(r.status,'draft',JSON.stringify(r.questions));const report=integrationAnalysis(r.result.project.files);assert(report.complete);assert.equal(report.collectionCount,4);
  const links=report.edges.filter(e=>e.kind==='approval-workflow');assert.equal(links.length,2);assert(links.some(e=>e.from.title===c.request&&e.to.title===c.order));assert(links.some(e=>e.from.title===c.order&&e.to.title===c.dispatch));const cap=report.edges.find(e=>e.kind==='capacity-reservation');assert.equal(cap.from.title,c.order);assert.equal(cap.to.title,c.product);assert.equal(cap.mappings[0].to.key,c.stock);
 }
});
