import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {lowerComplexManagement} from '../complex-management-intent.mjs';
import {parseGeneratedApis} from '../generated-apis.mjs';
import {parseGeneratedDashboards} from '../generated-dashboards.mjs';
import {collectionSourceState,validateCollectionValues} from '../collection-source.mjs';
import {componentState} from '../component-synthesis.mjs';
import {programState,programOrder} from '../program-source.mjs';
import {evaluateCalculationOracle} from '../calculation-behavior.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {cases,transport} from './fixtures/v20-complex-website-fixtures.mjs';
for(const row of cases){
 const {language:l,b,c,r,a,prompt,legacy,management,pages}=row;
 test('V20.2 full website in '+l,async()=>{
  const lowered=lowerComplexManagement(prompt,l);assert(!lowered.questions);
  const old=await generateFromPrompt({name:'QA Complex',language:l,prompt:legacy},transport);
  const now=await generateFromPrompt({name:'QA Complex',language:l,prompt},transport);
  assert.equal(now.status,'draft',JSON.stringify(now.questions));assert(!now.publicationAuthorized);
  assert.equal(old.status,'draft',JSON.stringify(old.questions));
  assert.deepEqual(now.generatedApis,old.generatedApis);assert.deepEqual(now.generatedDashboards,old.generatedDashboards);
  assert.equal(now.generatedApis.length,2);assert.equal(now.generatedDashboards.length,1);
  const files=now.result.project.files;
  assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),[...pages].sort());
  assert.deepEqual(componentState(files,'index.html').blocks[0].rows,r.rows);
  assert.deepEqual(componentState(files,c.path).blocks[0].items,r.questions);
  assert.equal(componentState(files,b.path).blocks.length,0);
  const g=programState(files,c.path).records[0].graph;
  const schema=collectionSourceState(files).records[0].schema;
  for(const vector of c.vectors){
   const known=Object.fromEntries(g.inputs.map((f,i)=>[f.key,vector.input[i]]));
   for(const node of programOrder(g))known[node.key]=evaluateCalculationOracle(node.program,known,{raw:true});
   assert.deepEqual(g.outputs.map(o=>Number(known[o.key].toPrecision(12))),vector.expected);
  }
  for(const entry of b.rows){
   const raw=Object.fromEntries(b.fields.map((k,i)=>[k,entry.input[i]]));
   assert.equal(validateCollectionValues(schema,raw)[a.total],entry.total);
   assert.throws(()=>validateCollectionValues(schema,{...raw,[b.fields[5]]:entry.total-.01}));
  }
  for(const path of pages){assert(inspectPublicationSource(files,path).ok);assert(!files[path].includes(a.apiKey));assert(!files[path].includes(b.dashboardKey))}
  const nav=now.result.plan.design.siteArchitecture.pages;
  assert.deepEqual(nav['index.html'][0].links.map(x=>x.path),[c.path]);
  assert.deepEqual(nav[c.path][0].links.map(x=>x.path),[b.path]);
 });
 test('private management leaves legacy prompt intact '+l,()=>assert.deepEqual(lowerComplexManagement(legacy,l),{prompt:legacy}));
 const lines=management.split('\n'),firstApi=lines.findIndex(x=>x.startsWith('### ')&&/API/u.test(x)&&!/(dashboard|panel|tableau de bord)/iu.test(x));
 const casesBad=[
  [...lines.slice(0,firstApi+1),...lines.slice(firstApi+2)].join('\n'),
  [...lines.slice(0,firstApi+2),lines[firstApi+1],...lines.slice(firstApi+2)].join('\n'),
  [...lines.slice(0,firstApi+1),'- unknown: fake',...lines.slice(firstApi+1)].join('\n'),
  lines.map((x,i)=>i===firstApi?x.replace('### ','#### '):x).join('\n'),
  management+'\n'+management,
  lines.map((x,i)=>i===firstApi?x.replace(/API (?:private|privée)|Private API/u,'Public API'):x).join('\n'),
  lines[0],
 ];
 for(const [i,invalid] of casesBad.entries())test('reject incomplete or unauthorized block '+l+' '+i,async()=>{
  assert.notEqual(invalid,management);let calls=0;
  const result=await generateFromPrompt({name:'QA invalid',language:l,prompt:prompt.replace(management,invalid)},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});
  assert.equal(result.status,'clarification_required',JSON.stringify(result.questions));assert.equal(calls,0);assert(!result.publicationAuthorized);
 });
 test('reject duplicate API across old and new syntax '+l,async()=>{
  let calls=0;const result=await generateFromPrompt({name:'QA duplicate',language:l,prompt:prompt+'\n'+a.decl},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});
  assert.equal(result.status,'clarification_required');assert.equal(calls,0);
 });
 test('reject unknown collection binding and dashboard source '+l,async()=>{
  for(const change of [management.replace('"'+b.title+'"','"Missing"'),management.replace('"'+a.api+'"','"Missing"')]){
   let calls=0;assert.notEqual(change,management);
   const result=await generateFromPrompt({name:'QA binding',language:l,prompt:prompt.replace(management,change)},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});
   assert.equal(result.status,'clarification_required',JSON.stringify(result.questions));assert.equal(calls,0);
  }
 });
}
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
for(const row of cases)test('authenticated preflight and persisted complex contract '+row.language,async()=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v202-http-'));
 const rt=await createPersistentRuntime({directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,transport)});
 try{
  const {job}=await rt.generate('owner',{name:'QA V20.2',language:row.language,prompt:row.prompt});
  const files=importArchive((await rt.download('owner',job.id)).archive).files;
  await rt.saveVersion('owner',job.id,files,0);
  const state=await rt.getVersion('owner',job.id,1);
  assert.deepEqual(state.files,files);
  assert(state.memory.analysis.namedArchitecture.sourceMatches);
  assert.equal(state.memory.origin.generatedApis.length,2);
  assert.equal(state.memory.origin.generatedDashboards.length,1);
  await assert.rejects(rt.getVersion('other',job.id,1),/Not found/);
 }finally{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
});
