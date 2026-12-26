import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {programState,programAnalysis,recompileProgramSource} from '../program-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {transferScript} from '../program-transfer.mjs';
import {samples,generate} from './fixtures/program-transfer-fixtures.mjs';
for(const [lang,prompt] of Object.entries(samples))test('reciprocal explicit source and destination '+lang,async()=>{
 const r=await generate(prompt,lang);assert.equal(r.status,'draft',JSON.stringify(r.questions));
 const files=r.result.project.files,a=programAnalysis(files);assert(a.complete);assert.equal(a.total,2);
 const from=a.programs.find(p=>p.link.direction==='send'),to=a.programs.find(p=>p.link.direction==='receive');
 assert.equal(from.path,'index.html');assert.notEqual(to.path,from.path);assert.equal(from.link.peer,to.id);assert.equal(to.link.peer,from.id);assert.equal(from.link.binding,to.link.binding);
 assert.equal(from.link.mapping.length,2);assert(files['xs-program.js'].endsWith(transferScript));
 for(const page of a.programs)assert(inspectPublicationSource(files,page.path).ok);
 const data=programState(files,from.path).records[0];const altered=structuredClone(data.graph);altered.outputs=altered.outputs.filter(x=>x.key!==from.link.mapping[0].from);assert.throws(()=>recompileProgramSource(files,[{id:from.id,graph:altered}]));
 const damaged={...files,[to.path]:files[to.path].replaceAll(to.link.binding,'12345678-1234-1234-1234-123456789abc')};assert(!programState(damaged,from.path).ok);
 const second=await generate(prompt,lang);assert.notEqual(programAnalysis(second.result.project.files).programs[0].link.binding,from.link.binding);
});
test('reject missing target, same page, duplicate destination and unknown fields',async()=>{
 for(const prompt of [samples.en.replace('Transfer to: Estimate review','Transfer to: Missing'),samples.en.replace('Tool page: Estimate','Tool page: Home'),samples.en.replace('Hours = Duration','Hours = Quote amount'),samples.en.replace('Total = Quote amount','Unknown = Quote amount'),samples.en.replace('Total = Quote amount','Total = Unknown'),samples.en.replace('Transfer to: Estimate review; Total = Quote amount; Hours = Duration','Transfer to:')]){
  assert.equal((await generate(prompt,'en')).status,'clarification_required',prompt);
 }
});
