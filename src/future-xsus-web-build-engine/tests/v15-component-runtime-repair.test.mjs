import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {repairWebsite,diagnoseWebsite,prepareRepairProposal} from '../automatic-repair.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {componentState} from '../component-synthesis.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {wizardScript,wizardCss} from '../wizard-component.mjs';
import {configuratorScript,configuratorCss} from '../configurator-component.mjs';
import {cases,brief,commands,damaged,transport} from './fixtures/v15-component-repair-fixtures.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const input=l=>({name:'QA V15.9',language:l,prompt:brief(l)});
const fixture=async l=>{const r=await generateFromPrompt(input(l),transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const kinds=['wizard','configurator'].flatMap(k=>['runtime','reference','style'].map(x=>'repair-'+k+'-'+x));
const verify=(good,bad,r,l)=>{
 assert.equal(r.status,'ready',JSON.stringify(r.after));assert.equal(r.after.findings.length,0);assert(r.generatedRecovery);assert.deepEqual(new Set(r.changes.map(x=>x.code)),new Set(kinds));
 assert.equal(r.files['xs-wizard.js'],wizardScript);assert.equal(r.files['xs-configurator.js'],configuratorScript);
 assert.equal(r.files['design.css'],bad['design.css']+wizardCss+configuratorCss);
 for(const path of ['index.html',cases[l].path]){
  assert.deepEqual(componentState(r.files,path).blocks,componentState(good,path).blocks);
  assert.equal(r.files[path],good[path]); // only exact missing links restored
 }
 assert.equal(compareFunctionalImpact(bad,r.files).newIssueCount,0);
 assert.equal(compareFunctionalImpact(bad,r.files).afterIssueCount,0);
};
for(const l of Object.keys(cases))test('six missing generated resources repaired before saving without changing data and options '+l,async()=>{
 const good=await fixture(l),bad=damaged(good,l),copy=structuredClone(bad);
 assert(!diagnoseWebsite(bad).valid);
 const r=repairWebsite(bad,{language:l});verify(good,bad,r,l);assert.deepEqual(bad,copy);
 const p=await createCoreRegeneration({transport,name:'QA',language:l})({files:bad,prompt:commands[l],executionAllowed:false,revision:1});
 assert(p.repairReport.generatedRecovery);assert.equal(p.repairReport.historyRevision,undefined);assert.equal(p.repairReport.afterCount,0);assert.deepEqual(p.files,r.files);
});
test('tampered code, partial style blocks, malformed definitions and duplicated references are NOT overwritten',async()=>{
 const f=await fixture('en'),path=cases.en.path;
 const casesBad=[
 {...f,'xs-wizard.js':'/* unreviewed */ void 0'}, {...f,'xs-configurator.js':configuratorScript+'\n// custom'},
 {...f,'design.css':f['design.css'].replace(configuratorCss,configuratorCss.slice(0,200))},
 {...f,[path]:f[path].replace('data-xs-config-min="0"','data-xs-config-min="9"')},
 {...f,[path]:f[path].replace('<script src="xs-configurator.js" defer></script>','<script src="xs-configurator.js" defer></script><script src="xs-configurator.js" defer></script>')},
 {...damaged(f,'en'),'xs-wizard.js':'void 0'},
 {...f,[path]:f[path].replace('</body>','<script>void 0</script></body>')}
 ];
 for(const bad of casesBad){const r=repairWebsite(bad,{language:'en',history:{revision:1,files:f}});assert.equal(r.status,'unresolved');assert.deepEqual(r.files,bad);assert.deepEqual(r.changes,[])}
});
test('new legitimate prices and selection bounds are retained rather than reverted from history',async()=>{
 const good=await fixture('en'),first=await createCoreRegeneration({transport,name:'QA',language:'en'})({files:good,prompt:'Change the base price in configurator "Print quote" to 32 EUR; Change selection limits in this configurator to 1 to 2 options',executionAllowed:false,revision:1});
 const bad=damaged(first.files,'en'),r=repairWebsite(bad,{history:{revision:1,files:good}});verify(first.files,bad,r,'en');assert.equal(componentState(r.files,cases.en.path).blocks.find(b=>b.kind==='configurator').configuration.base,3200);
});
test('server independently replays repair, requires receipt and preserves the damaged and original saved versions',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v159-'));let forged='';
 const config={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{
  const result=await createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision});
  if(forged==='runtime')result.files['xs-configurator.js']='void 0';
  if(forged==='content')result.files['index.html']=result.files['index.html'].replace('</main>','<p>Not authorized</p></main>');
  return result
 }};
 const runtime=await createPersistentRuntime(config);t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input('sq')),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const bad=damaged(f,'sq');await runtime.saveVersion('owner',id,bad,1);
 const req={...input('sq'),files:bad,prompt:commands.sq,executionAllowed:false,expectedRevision:2,verifyProposal:true};
 for(const value of ['runtime','content']){forged=value;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid repair proposal/);assert.equal((await runtime.listVersions('owner',id)).revision,2)}
 forged='';const p=await runtime.proposeVersion('owner',id,req);assert(p.qualityVerification.staticPassed);assert.equal(p.repairCycle.after.findingCount,0);
 await assert.rejects(runtime.saveVersion('owner',id,p.files,2,p.proposalId),/verification|receipt|quality/i);
 const qa=await runtime.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:2,files:p.files,paths:p.qualityVerification.pages});assert.equal(qa.pages.length,2);
 assert(qa.pages.every(x=>x.behavior.caseCount===4||x.behavior.caseCount===8));
 await runtime.saveVersion('owner',id,p.files,2,p.proposalId,qa.qualityReceipt);
 const restarted=await createPersistentRuntime(config);assert.deepEqual((await restarted.getVersion('owner',id,1)).files,f);assert.deepEqual((await restarted.getVersion('owner',id,2)).files,bad);assert.deepEqual((await restarted.getVersion('owner',id,3)).files,p.files);await restarted.flushTraffic();
});
