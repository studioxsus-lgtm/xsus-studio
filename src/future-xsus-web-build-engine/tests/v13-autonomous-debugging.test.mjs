import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {repairWebsite,prepareRepairProposal} from '../automatic-repair.mjs';
import {describeRepairCycle} from '../self-repair-cycle.mjs';
import {cases,transport} from './fixtures/v13-tier-conversation-fixtures.mjs';
import {programAnalysis} from '../program-source.mjs';
for(const [language,c] of Object.entries(cases))test('exact generated control recovery: '+language,async()=>{
 const result=await generateFromPrompt({name:'QA V13.7',language,prompt:c.base+'\n'+c.tier+'\n'+c.constants+'\n'+c.collection},transport);
 assert.equal(result.status,'draft',JSON.stringify(result.questions));const good=result.result.project.files;
 const {path,id}=programAnalysis(good).programs.find(p=>p.title===c.title),html=good[path],input=html.match(/<input type="number" data-xs-program-input="hours"[^>]*>/)[0],out=html.match(/<output aria-live="polite" data-xs-program-output="total">[^<]*<\/output>/)[0];
 for(const damaged of [html.replace(input,''),html.replace(input,input.replace('max="100"','max="1"').replace('step="1"','step="any"').replace(' min="0"','')),html.replace(out,''),html.replace(input,'').replace(out,out.replace('aria-live="polite"','aria-live="off"')),html.replace(out,out.replace(' aria-live="polite"',''))]){
  const broken={...good,[path]:damaged},p=prepareRepairProposal(broken,language);
  assert.deepEqual(p.files,good);
  assert.deepEqual(p.repairReport.fixes,[{path,code:'repair-program-controls',componentId:id}]);
  assert.equal(p.repairReport.historyRevision,undefined);
  const proof=describeRepairCycle(broken,p.files,2,p.repairReport);assert(proof.before.findings.some(f=>f.code==='program_controls_markup_invalid'));assert.equal(proof.after.findingCount,0);
  assert.equal(broken[path],damaged);
 }
 for(const damaged of [html.replace(input,input.replace('hours','wrong')),html.replace(input,input.replace('>',' onfocus="alert(1)">')),html.replace(input,'').replace(c.title+'</h2>','Changed</h2>'),html.replace(out,out.replace('total','other')),html.replace(input,input+input)]){
  const bad={...good,[path]:damaged};const r=repairWebsite(bad);assert.equal(r.status,'unresolved');assert.deepEqual(r.files,bad);
 }
 const altered={...good,[path]:html.replace(input,''),'xs-program.js':good['xs-program.js']+'\n/* changed */'};
 assert.equal(repairWebsite(altered).status,'unresolved');
});
