import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {make,brief,transport,examples} from './fixtures/v16-paginated-filter-fixtures.mjs';
import {filterPaginationCss,filterSourceState,repairFilterRuntime} from '../filter-synthesis.mjs';
import {diagnoseWebsite,repairWebsite} from '../automatic-repair.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';

export const repairCommands={en:'Check and repair website errors',sq:'Kontrollo dhe riparo gabimet',fr:'Vérifiez et réparez les erreurs'};
function damage(files,path){
 const out={...files,'design.css':files['design.css'].replace(filterPaginationCss,''),[path]:files[path].replace('<script src="xs-filter.js" defer></script>','')};delete out['xs-filter.js'];return out;
}
for(const language of Object.keys(examples))test('V16.9 exact pagination repair from saved evidence '+language,async()=>{
 const {files,path}=await make(language),bad=damage(files,path),snapshot=structuredClone(bad),history={revision:1,files};
 assert(diagnoseWebsite(bad).findings.some(x=>x.code==='filter_pagination_style_missing'));assert.equal(createInteractiveBehaviorPlan(bad,path).summary.sourceProblems,1);
 const result=repairWebsite(bad,{language,history});assert.equal(result.status,'ready',JSON.stringify(result.after));assert.deepEqual(result.files,files);
 assert.equal(result.changes.filter(x=>x.code==='repair-filter-runtime').length,3);assert.deepEqual(bad,snapshot);
 assert.equal(repairWebsite(result.files).status,'clean');assert.equal(createInteractiveBehaviorPlan(result.files,path).summary.caseCount,14);assert.deepEqual(filterSourceState(result.files,path).blocks,filterSourceState(files,path).blocks);
 // A later unrelated edit must remain unchanged, and absent exact style
 // can still be recovered without copying an older whole stylesheet.
 const newer={...bad,'design.css':bad['design.css']+'\n/* Owner note */\n'};
 const repaired=repairWebsite(newer,{language,history});assert.equal(repaired.status,'ready');assert.equal(repaired.files['design.css'],newer['design.css']+filterPaginationCss);
});
test('modified reserved stylesheet, duplicate exact style, custom executable and malformed definition fail closed',async()=>{
 const {files,path}=await make('en'),bad=damage(files,path);
 for(const candidate of [
  {...bad,'design.css':files['design.css'].replace('min-height:44px;max-width:100%;padding:.55rem','min-height:12px;max-width:100%;padding:.55rem')},
  {...bad,'design.css':files['design.css']+filterPaginationCss},
  {...bad,'xs-filter.js':'globalThis.custom=true'},
  {...bad,[path]:bad[path].replace('data-xs-filter-page-size="2"','data-xs-filter-page-size="0"')},
  {...bad,[path]:bad[path].replace('</body>','<script src="xs-filter.js" async></script></body>')},
 ]){
  const copy=structuredClone(candidate);assert.deepEqual(repairFilterRuntime(candidate),[]);assert.deepEqual(candidate,copy);
  const r=repairWebsite(candidate,{history:{revision:1,files}});assert.equal(r.status,'unresolved');assert.deepEqual(r.files,copy);
 }
});
test('authenticated repair is exact, requires quality receipt without requested verification, and preserves both revisions',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v169-'));let forged=false;
 const rt=await createPersistentRuntime({directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{const out=await createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision});if(forged)out.files['index.html']=out.files['index.html'].replace('</main>','<p>Unauthorized</p></main>');return out}});
 t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const language='en',name='QA V16.9',id=(await rt.generate('owner',{name,language,prompt:brief(language)})).job.id,good=importArchive((await rt.download('owner',id)).archive).files,path='exhibitions.html';
 await rt.saveVersion('owner',id,good,0);const bad=damage(good,path);await rt.saveVersion('owner',id,bad,1);
 const request={name,language,expectedRevision:2,files:bad,prompt:repairCommands.en,executionAllowed:false};
 await assert.rejects(rt.proposeVersion('other',id,request));forged=true;await assert.rejects(rt.proposeVersion('owner',id,request),/Invalid repair proposal/);forged=false;
 const p=await rt.proposeVersion('owner',id,request);assert.deepEqual(p.files,good);assert(p.qualityVerification.staticPassed);assert(p.developmentCycle.readyForBrowser);assert.equal(p.repairCycle.after.findingCount,0);
 await assert.rejects(rt.saveVersion('owner',id,p.files,2,p.proposalId),/verification/i);assert.deepEqual((await rt.getVersion('owner',id,2)).files,bad);
 const preview=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:2,files:p.files,paths:p.qualityVerification.pages});assert.equal(preview.pages.find(x=>x.path===path).behavior.caseCount,14);
 await rt.saveVersion('owner',id,p.files,2,p.proposalId,preview.qualityReceipt);
 assert.deepEqual((await rt.getVersion('owner',id,1)).files,good);assert.deepEqual((await rt.getVersion('owner',id,2)).files,bad);assert.deepEqual((await rt.getVersion('owner',id,3)).files,good);
 assert.equal((await rt.getPublication('owner',id)).published,false);
});
