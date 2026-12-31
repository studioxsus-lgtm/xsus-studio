import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {generateFromPrompt} from '../intelligence.mjs';import {editWebsiteContextually} from '../contextual-edit.mjs';import {prepareCoordinatedEdit} from '../coordinated-edit.mjs';import {filterSourceState,filterScript,filterScriptV2,filterPaginationCss,filterPaginationSharedChange} from '../filter-synthesis.mjs';import {compareFunctionalImpact} from '../functional-impact.mjs';import {inspectPublicationSource} from '../publication.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {importArchive} from '../archive-import.mjs';import {commands,compound,examples,brief,make,transport} from './fixtures/v16-filter-conversation-fixtures.mjs';
const get=(files,path)=>filterSourceState(files,path).blocks[0];
for(const l of Object.keys(commands))test('atomic multilingual AI pagination enable/reorder, follow-up resize and disable '+l,async()=>{
 const original=await make(l,null),{path}=original,base=original.files,old=get(base,path),c=commands[l];
 const first=editWebsiteContextually(compound(l),base,l);const next=get(first.files,path);assert.deepEqual(first.operations.map(x=>x.kind),['filter-pagination','filter-reorder-entry']);
 assert.equal(next.pageSize,2);assert.equal(next.id,old.id);assert.deepEqual(next.entries.map(({title,category,body})=>({title,category,body})),[old.entries[1],old.entries[0],...old.entries.slice(2)].map(({title,category,body})=>({title,category,body})));
 assert.equal(base['xs-filter.js'],filterScript);assert.equal(first.files['xs-filter.js'],filterScriptV2);assert.equal(first.files['design.css'],base['design.css']+filterPaginationCss);
 for(const p of Object.keys(base).filter(p=>![path,'xs-filter.js','design.css'].includes(p)))assert.equal(base[p],first.files[p]);
 const impact=compareFunctionalImpact(base,first.files);assert.equal(impact.newIssueCount,0);assert.deepEqual(impact.changes[0].paginationChange,{before:null,after:2});assert(impact.changes[0].aspects.includes('filter-entries'));assert(inspectPublicationSource(first.files,path).ok);
 const second=editWebsiteContextually(c.resize,first.files,l,{focus:first.focus});assert.equal(get(second.files,path).pageSize,3);assert.equal(second.files['xs-filter.js'],filterScriptV2);assert.equal(second.files['design.css'],first.files['design.css']);
 const third=editWebsiteContextually(c.disable,second.files,l,{focus:second.focus});assert.equal(get(third.files,path).pageSize,undefined);assert.equal(third.files['xs-filter.js'],filterScript);assert.deepEqual(get(third.files,path).entries.map(x=>x.title),next.entries.map(x=>x.title));assert(inspectPublicationSource(third.files,path).ok);
 for(const p of Object.keys(base))if(![path,'xs-filter.js','design.css'].includes(p))assert.equal(third.files[p],base[p]);
 assert.equal(old.pageSize,undefined);
});
test('bounds and ambiguous/refused edits never create a partial candidate',async()=>{
 const {files,path}=await make('en',2),snapshot=JSON.stringify(files);
 for(const p of ['Change page size in list "Museum directory" to 0','Change page size in list "Museum directory" to 13','Change page size in list "Museum directory" to 2.5','Show 3 items per page in this list','Move entry "Coins" before entry "Coins" in list "Museum directory"','Move entry "Coins" after entry "Missing" in list "Museum directory"','Change page size in list "Museum directory" to 3; Move entry "Coins" after entry "Missing" in this list'])assert.throws(()=>editWebsiteContextually(p,files,'en'),/Clarification required/,p);
 assert.equal(JSON.stringify(files),snapshot);assert.throws(()=>editWebsiteContextually('Show 3 items per page in list "Museum directory"',{...files,'xs-filter.js':'alert(1)'},'en'),/Clarification required/);
 assert.equal(filterPaginationSharedChange(files,{...files,'xs-filter.js':'alert(1)'},'xs-filter.js'),false);
});
test('two identical lists: named pages or coordinated group required; runtime upgrade atomic',async()=>{
 const p=brief('en',null)+'\nFilter list: Museum directory\nEntry: Boats | Art | Boat art\nEntry: Photos | History | Historical photos\nFilter list page: index.html';
 const r=await generateFromPrompt({name:'QA two lists',language:'en',prompt:p},transport);assert.equal(r.status,'draft');const files=r.result.project.files;
 assert.throws(()=>editWebsiteContextually('Change page size in list "Museum directory" to 2',files,'en'),/Clarification required/);
 const n=prepareCoordinatedEdit(files,'On pages "Home" and "Exhibitions": Change page size in list "Museum directory" to 2','en');
 assert.deepEqual(n.operations.map(o=>o.kind),['filter-pagination','filter-pagination']);assert.equal(get(n.files,'index.html').pageSize,2);assert.equal(get(n.files,'exhibitions.html').pageSize,2);assert.equal(get(files,'index.html').pageSize,undefined);assert.equal(n.files['xs-filter.js'],filterScriptV2);
 assert.deepEqual(n.coordinatedEdit.sharedPaths,['design.css','xs-filter.js']);
 const a=editWebsiteContextually('Disable pagination in list "Museum directory" on page "Home"',n.files,'en');assert.equal(a.files['xs-filter.js'],filterScriptV2);assert.equal(a.files['exhibitions.html'],n.files['exhibitions.html']);
 const b=editWebsiteContextually('Disable pagination in list "Museum directory" on page "Exhibitions"',a.files,'en');assert.equal(b.files['xs-filter.js'],filterScript);assert(inspectPublicationSource(b.files,'index.html').ok);
});
test('authenticated proposal requires exact replay and private quality receipt, history and focus persist',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v168-'));let forged=false;
 const opts={directory,verifyIdentity:async token=>token==='owner'?{id:token}:token==='other'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{const out=await createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision});if(forged)out.files['index.html']=out.files['index.html'].replace('</main>','<p>Unauthorized</p></main>');return out}};
 let rt=await createPersistentRuntime(opts);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate('owner',{name:'QA V16.8',language:'en',prompt:brief('en',null)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const req={name:'QA V16.8',language:'en',expectedRevision:1,files,prompt:compound('en'),executionAllowed:false,verifyProposal:true};
 await assert.rejects(rt.proposeVersion('other',id,req));forged=true;await assert.rejects(rt.proposeVersion('owner',id,req),/Invalid filter edit proposal/);forged=false;
 const proposal=await rt.proposeVersion('owner',id,req);assert(proposal.qualityVerification.staticPassed);assert(proposal.developmentCycle.readyForBrowser);assert.equal((await rt.listVersions('owner',id)).revision,1);
 await assert.rejects(rt.saveVersion('owner',id,proposal.files,1,proposal.proposalId),/verification/i);
 const quality=await rt.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:1,files:proposal.files,paths:proposal.qualityVerification.pages});assert(quality.qualityReceipt);assert.equal(quality.pages.find(p=>p.path==='exhibitions.html').behavior.caseCount,14);assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);
 await rt.saveVersion('owner',id,proposal.files,1,proposal.proposalId,quality.qualityReceipt);await rt.flushTraffic();rt=await createPersistentRuntime(opts);
 const next=await rt.proposeVersion('owner',id,{...req,expectedRevision:2,files:proposal.files,prompt:commands.en.resize});assert.equal(get(next.files,'exhibitions.html').pageSize,3);assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);assert.equal((await rt.getPublication('owner',id)).published,false);
});
