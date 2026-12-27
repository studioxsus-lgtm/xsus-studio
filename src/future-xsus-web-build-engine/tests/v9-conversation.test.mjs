import test from 'node:test';import assert from 'node:assert/strict';import {generateFromPrompt} from '../intelligence.mjs';
import {prepareProgramEdit} from '../program-edits.mjs';import {programState} from '../program-source.mjs';import {inspectPublicationSource} from '../publication.mjs';import {compareFunctionalImpact} from '../functional-impact.mjs';import {collectionSourceState} from '../collection-source.mjs';
import {cases,transport} from './fixtures/v9-typed-program-fixtures.mjs';import {edits} from './fixtures/v9-conversation-fixtures.mjs';
const gen=async(lang,prompt=cases[lang].prompt,tx=transport)=>{const r=await generateFromPrompt({name:'QA Editor',language:lang,prompt},tx);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
for(const [lang,e] of Object.entries(edits))test('natural compound edit and contextual follow-up '+lang,async()=>{
 const files=await gen(lang),original=structuredClone(files),r=prepareProgramEdit(files,e.command,lang);assert.deepEqual(files,original);assert.deepEqual(r.operations.map(o=>o.kind),['program-range','program-option-value','program-formula']);
 const before=programState(files,'index.html').records[0].graph,after=programState(r.files,'index.html').records[0].graph;
 assert.deepEqual(after.inputs[0].domain,{kind:'integer',min:1,max:45});assert.deepEqual(after.inputs[1].domain.options.map(o=>o.value),[10,25]);assert.deepEqual(after.inputs[2],before.inputs[2]);assert.deepEqual(after.outputs[0],before.outputs[0]);assert.equal(after.outputs[1].program.at(-2),5);
 assert.equal(r.files['design.css'],files['design.css']);assert.notEqual(r.files['xs-program.js'],files['xs-program.js']);assert(inspectPublicationSource(r.files,'index.html').ok);
 assert.deepEqual(compareFunctionalImpact(files,r.files).changes[0].aspects,['fields','formula']);
 const follow=prepareProgramEdit(r.files,e.follow,lang,{focus:r.focus});assert.deepEqual(follow.operations.map(o=>o.kind),['program-option-add','program-option-rename']);
 let graph=programState(follow.files,'index.html').records[0].graph;assert.equal(graph.inputs[1].domain.options[1].label,'Gold');assert.deepEqual(graph.inputs[1].domain.options.map(o=>o.value),[10,25,35]);
 const remove=prepareProgramEdit(follow.files,e.remove,lang,{focus:follow.focus});graph=programState(remove.files,'index.html').records[0].graph;assert.deepEqual(graph.inputs[1].domain.options.map(o=>o.value),[25,35]);assert(inspectPublicationSource(remove.files,'index.html').ok);
});
test('ambiguous, unknown, conflicting and unsupported compound edits fail atomically',async()=>{
 const files=await gen('en'),before=structuredClone(files);
 for(const cmd of [
  'In tool "Rental estimate", set range of "Days" to 45..1',
  'In tool "Rental estimate", set range of "Days" to 1.5..45',
  'In tool "Rental estimate", set range of "Package" to 1..45',
  'In tool "Rental estimate", set range of "Days" to 1..45 and change value of option "Premium" in "Package" to 10',
  'In tool "Rental estimate", set range of "Days" to 1..45 and change value of option "Missing" in "Package" to 25',
  'In tool "Rental estimate", set range of "Days" to 1..45 and change value of option "Premium" in "Package" to a reasonable price',
  'In tool "Rental estimate", set range of "Days" to 1..45 and set range of "Days" to 1..60',
  'In tool "Rental estimate", remove option "Premium" in "Package"',
  'In tool "Rental estimate", add option "premium" in "Package" with value 35',
  'In tool "Rental estimate", rename option "Premium" in "Package" to "<img>"',
  'In tool "Rental estimate", set range of "Days" to 1..45 and change formula of "Base" to "Total plus Days"',
  'In tool "Rental estimate", set range of "Days" to 1..45 and send values to server',
  'In tool "Missing", set range of "Days" to 1..45',
  'In tool "Rental estimate", change value of option "Premium" in "Package" to 25 and change value of option "Premium" in "Package" to 26',
 ]){assert.throws(()=>prepareProgramEdit(files,cmd,'en'),/Clarification required/,cmd);assert.deepEqual(files,before)}
});
test('multi-page compound typed edits preserve unrelated page, private collection and unrequested source',async()=>{
 const tx={...transport,plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Home'}]},{path:'estimate.html',title:'Estimate',sections:[{kind:'hero',title:'Estimate'}]},{path:'contact.html',title:'Contact',sections:[{kind:'hero',title:'Contact'}]}]}})};
 const prompt=cases.en.prompt.replace('Create a website for a bicycle rental.','Create a website for a bicycle rental with 3 pages: Home, Estimate, Contact.')+'\nInteractive tool: Second quote\nFields: Hours [integer 1..10]; Rate [choice Regular=5|Priority=8]\nResults: Work = Hours times Rate; Final = Work plus 1\nTool page: estimate.html\nData collection: Work requests\nFields: Name = text; Email = email\nAccess: private\nRules: unique Email; maximum 25';
 const files=await gen('en',prompt,tx);
 const r=prepareProgramEdit(files,edits.en.command+'; In tool "Second quote", set range of "Hours" to 1..20 and change value of option "Priority" in "Rate" to 12.','en');
 assert.equal(r.programEdit.targets.length,2);assert.equal(r.operations.length,5);assert.equal(r.files['contact.html'],files['contact.html']);assert.equal(r.files['design.css'],files['design.css']);assert.deepEqual(collectionSourceState(r.files).records.map(({index,...r})=>r),collectionSourceState(files).records.map(({index,...r})=>r));
 const second=programState(r.files,'estimate.html').records[0].graph;assert.equal(second.inputs[0].domain.max,20);assert.equal(second.inputs[1].domain.options[1].value,12);
});
