import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {componentState} from '../component-synthesis.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {cases,brief,transport} from './fixtures/v15-component-generation-fixtures.mjs';
import {edits} from './fixtures/v15-configurator-edits-fixtures.mjs';
const input=l=>({name:'QA V15.7',language:l,prompt:brief(l)});
const generate=async l=>{const r=await generateFromPrompt(input(l),transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const propose=(files,prompt,language,focus)=>createCoreRegeneration({transport,name:'QA V15.7',language})({files,prompt,executionAllowed:false,revision:1,focus});
const block=(f,l)=>componentState(f,cases[l].path).blocks.find(b=>b.kind==='configurator');
const kinds=['price','base','add','rename','limits','remove'].map(k=>'component-configurator-'+k);
for(const [l,commands] of Object.entries(edits))test('six atomic multilingual edits and contextual follow-up '+l,async()=>{
 const original=await generate(l),before=structuredClone(original),c=cases[l];
 const r=await propose(original,commands.join('; '),l);
 assert.deepEqual(r.operations.map(o=>o.kind),kinds);assert.deepEqual(r.focus,{kind:'configurator',path:c.path,name:c.title});
 const b=block(r.files,l);assert.equal(b.id,block(original,l).id);assert.deepEqual(b.configuration.options.map(o=>o.price),l==='en'?[225,635,125]:l==='sq'?[1550,500,125]:[550,1435,125]);
 assert.equal(b.configuration.base,l==='en'?2000:l==='sq'?3000:3500);assert.equal(b.configuration.max,l==='fr'?3:2);assert.equal(b.configuration.min,l==='sq'?0:1);
 assert.deepEqual(original,before);for(const path of Object.keys(original).filter(p=>p!==c.path))assert.equal(r.files[path],original[path],path);
 const changed=compareFunctionalImpact(original,r.files);assert.equal(changed.newIssueCount,0);assert.equal(changed.changedCount,1);
 const first=await propose(original,commands[0],l),follow=await propose(first.files,commands[1],l,first.focus);assert.equal(block(follow.files,l).configuration.base,b.configuration.base);
 assert.equal(r.publicationAuthorized,false);assert.equal(r.reviewRequired,true);
});
test('invalid inputs never mutate original, and malformed prices cannot be repurposed',async()=>{
 const files=await generate('en'),before=structuredClone(files);
 for(const cmd of [
 'Change the base price in configurator "Print quote" to 20 USD',
 'Change the base price in configurator "Print quote" to -1 EUR',
 'Change the base price in configurator "Print quote" to 20.999 EUR',
 'Change the base price in configurator "Print quote" to 1000001 EUR',
 'Change the base price in configurator "Print quote" to 20',
 'Change the price of option "Unknown" in configurator "Print quote" to 2 EUR',
 'Add option "binding" with price 1 EUR to configurator "Print quote"',
 'Add option "<script>" with price 1 EUR to configurator "Print quote"',
 'Remove option "Binding" from configurator "Print quote"',
 'Change selection limits in configurator "Print quote" to 3 to 2 options',
 'Change selection limits in configurator "Print quote" to 1 to 8 options',
 'Change the base price in this configurator to 20 EUR',
 'Change the base price in configurator "Print quote" on page "Missing" to 20 EUR',
 edits.en[0]+'; Change the base price in this configurator to 5 USD'
 ]){await assert.rejects(propose(files,cmd,'en'),undefined,cmd);assert.deepEqual(files,before)}
});
test('mixed edit changes only specified data and heading',async()=>{
 const f=await generate('en'),r=await propose(f,edits.en[0]+'; Change the heading on page Home to "Photo printing"','en');
 assert.equal(block(r.files,'en').configuration.options[1].price,635);assert.match(r.files['index.html'],/Photo printing/);assert.equal(r.files['xs-configurator.js'],f['xs-configurator.js']);assert.equal(r.files['design.css'],f['design.css']);
});
test('saved revision replays exactly, rejects forged data, and persists contextual price and history',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v157-'));let forged='';
 const config={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{
  const result=await createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision});
  if(forged==='source')result.files['index.html']=result.files['index.html'].replace('</main>','<p>Not authorized</p></main>');
  if(forged==='operation')result.operations=[{kind:'text',path:cases.en.path}];
  if(forged==='mode')result.mode='replacement-draft';
  return result
 }};
 const runtime=await createPersistentRuntime(config);t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input('en')),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={...input('en'),files:f,prompt:edits.en[0],executionAllowed:false,expectedRevision:1};
 for(const value of ['source','operation','mode']){forged=value;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid component edit proposal/);assert.equal((await runtime.listVersions('owner',id)).revision,1)}
 forged='';const p=await runtime.proposeVersion('owner',id,req);await runtime.saveVersion('owner',id,p.files,1,p.proposalId);
 const v2=await runtime.getVersion('owner',id,2);assert.deepEqual(v2.files,p.files);assert.equal(v2.memory.lastChange.operations[0].kind,kinds[0]);
 const follow=await runtime.proposeVersion('owner',id,{...req,files:p.files,expectedRevision:2,prompt:edits.en[1]});
 await runtime.saveVersion('owner',id,follow.files,2,follow.proposalId);
 const restarted=await createPersistentRuntime(config);assert.deepEqual((await restarted.getVersion('owner',id,1)).files,f);assert.equal(block((await restarted.getVersion('owner',id,3)).files,'en').configuration.base,2000);await restarted.flushTraffic();
});
test('two explicitly named pages can be updated together; duplicate title needs a page',async()=>{
 const p=brief('en').replace('## Interactive components','## Interactive components\n- '+cases.en.command.replace('on page "Prices"','on page "Home"'));
 const r=await generateFromPrompt({...input('en'),prompt:p},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));const f=r.result.project.files;
 await assert.rejects(propose(f,'Change the base price in configurator "Print quote" to 20 EUR','en'),/Clarification required/);
 const proposal=await propose(f,'On pages "Home" and "Prices", change the base price in configurator "Print quote" to 20 EUR','en');
 assert.deepEqual(proposal.coordinatedEdit.changedPages,['index.html','prices.html']);for(const path of proposal.coordinatedEdit.changedPages)assert.equal(componentState(proposal.files,path).blocks.find(b=>b.kind==='configurator').configuration.base,2000);
 assert.equal(proposal.files['xs-configurator.js'],f['xs-configurator.js']);assert.equal(proposal.files['design.css'],f['design.css']);
});
test('unrelated copy mentioning the component is still editable',async()=>{
 const f=await generate('en'),r=await propose(f,'Change the heading on page Home to "Configurator"','en');assert.match(r.files['index.html'],/Configurator/);assert.equal(r.files['prices.html'],f['prices.html']);
});
test('configurator edit leaves generated backend contracts byte-identical',async()=>{
 const {brief:backendBrief}=await import('./fixtures/v15-backend-generation-fixtures.mjs');
 const {collectionSourceState}=await import('../collection-source.mjs');
 const c=cases.sq,command=c.command.replace('faqen "Çmimet"','faqen "Kërkesat"');
 const r=await generateFromPrompt({name:'QA mixed',language:'sq',prompt:backendBrief('sq')+'\n## Komponentët interaktivë\n- '+command},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));
 const f=r.result.project.files,p=await propose(f,edits.sq[0].replace('faqen "Çmimet"','faqen "Kërkesat"'),'sq');
 assert.deepEqual(collectionSourceState(p.files),collectionSourceState(f));for(const path of Object.keys(f).filter(p=>p!=='kerkesat.html'))assert.equal(p.files[path],f[path]);
});
