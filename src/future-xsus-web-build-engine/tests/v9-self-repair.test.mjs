import test from 'node:test';import assert from 'node:assert/strict';import {cases,generate} from './fixtures/v9-typed-transfer-fixtures.mjs';import {prepareRepairProposal,repairWebsite} from '../automatic-repair.mjs';import {describeRepairCycle,unresolvedTransferQuestion} from '../self-repair-cycle.mjs';import {createTransferBehaviorPlan} from '../transfer-behavior.mjs';import {programAnalysis} from '../program-source.mjs';
for(const [lang,c] of Object.entries(cases))test('repair the generated transfer anchor only '+lang,async()=>{
 const good=(await generate(c.prompt,lang)).result.project.files,source=programAnalysis(good).programs.find(p=>p.link.direction==='send'),anchor=good[source.path].match(/<a class="xs-program-transfer-go"[^>]*>[^<]+<\/a>/)[0];
 for(const damaged of ['',anchor.replace(/href="[^"]+"/,'href="#"'),anchor.replace('xs-program-transfer-go','broken-transfer-go').replace(' hidden>','>')]){
  const broken={...good,[source.path]:good[source.path].replace(anchor,damaged)},original=JSON.stringify(broken),repair=prepareRepairProposal(broken,lang);
  assert.deepEqual(repair.files,good);assert.deepEqual(repair.repairReport.fixes,[{path:source.path,code:'repair-program-transfer-link',componentId:source.id}]);assert.equal(repair.repairReport.historyRevision,undefined);assert.equal(JSON.stringify(broken),original);
  const proof=describeRepairCycle(broken,repair.files,2,repair.repairReport);assert(proof.before.findings.some(f=>f.code==='program_transfer_markup_invalid'));assert.equal(proof.after.findingCount,0);assert.deepEqual(proof.changedFiles,[source.path]);assert.notEqual(proof.sourceDigest,proof.candidateDigest);assert(!proof.saved&&proof.browserRequired);assert.equal(createTransferBehaviorPlan(repair.files,source.path).edges[0].inconclusive,false);
 }
 // Changing the label or adding executable content is not a known defect;
 // neither may be silently overwritten. Unrelated source remains intact.
 for(const damaged of [anchor.replace(/>[^<]+<\/a>/,'>Owner text</a>'),anchor.replace(' hidden>',' onclick="alert(1)" hidden>')]){
  const broken={...good,[source.path]:good[source.path].replace(anchor,damaged)},r=repairWebsite(broken,{language:lang});assert.equal(r.status,'unresolved');assert.deepEqual(r.files,broken);
 }
});
test('refuse invented semantics and unverified new code',async()=>{
 const good=(await generate(cases.en.prompt,'en')).result.project.files,a=programAnalysis(good).programs.find(p=>p.link.direction==='send'),broken={...good,[a.path]:good[a.path].replace('class="xs-program-transfer-go" href="'+a.link.path+'"','class="xs-program-transfer-go" href="#"'),'xs-program.js':'/* unverified custom code */'};
 assert.equal(repairWebsite(broken).status,'unresolved');
 const impossible=(await generate(cases.en.prompt.replace('Base times 1.2','Base plus 1000'),'en')).result.project.files;
 assert.equal(repairWebsite(impossible).status,'clean');const q=unresolvedTransferQuestion(impossible,1,'en');assert(q.some(x=>x.includes('1010')));assert(q.some(x=>x.includes('will not guess')));assert.equal(unresolvedTransferQuestion(good,1,'en'),null);
});
