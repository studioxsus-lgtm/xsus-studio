import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {prepareCreativeRedesign} from '../creative-redesign.mjs';
import {visualBatchScopes} from '../visual-batch-request.mjs';
import {importArchive} from '../archive-import.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {stockImagePlan,stockImageFigure} from '../image-intelligence.mjs';
import {cases} from './fixtures/v20-visual-batch-fixtures.mjs';
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const figure=s=>s.match(/<figure\b[^>]*\bxs-v193-scoped\b[^>]*>[\s\S]*?<\/figure>/)?.[0];
const strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,'')).replace(figure(s)??'','');
const ops=['index.html','menu.html'].map(path=>({kind:'creative-redesign',path}));
function expected(before,after,l){
 assert.deepEqual(Object.keys(after),Object.keys(before));
 for(const [p,id,motion] of [['index.html','fine-dining','none'],['menu.html','quick-service','cinematic']]){
  const old=figure(before[p]),variant=old.includes('width="384"')?'compact':'original';
  assert.equal(figure(after[p]),stockImageFigure(stockImagePlan(id,l,variant),{scoped:true}));
  assert.notEqual(figure(after[p]),old);assert(after[p].includes('xs-v195-media-framed'));assert(after[p].includes('xs-motion-'+motion));assert.equal(strip(before[p]),strip(after[p]));
 }
 for(const p of Object.keys(before))if(p==='design.css')assert(after[p].startsWith(before[p]));else if(!ops.some(o=>o.path===p))assert.equal(after[p],before[p]);
 assert.equal(compareFunctionalImpact(before,after).changedCount,0);
 assert.deepEqual(collectionSourceState(before),collectionSourceState(after));
}
for(const c of cases){
 test('atomic multi-page visual edit: '+c.language,async()=>{
  const r=await generateFromPrompt({...c,...seed},c.transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));const original=r.result.project.files,snapshot=structuredClone(original);
  assert.deepEqual(visualBatchScopes(original,c.batch).map(x=>x.path),['index.html','menu.html']);
  const p=prepareCreativeRedesign(original,c.batch,c.language);assert.deepEqual(p.operations,ops);assert.equal(p.focus,undefined);expected(original,p.files,c.language);assert.deepEqual(original,snapshot);
  const reverse=prepareCreativeRedesign(original,[c.commands[0],...c.commands.slice(1).reverse()].join('\n'),c.language);
  assert.equal(reverse.files['index.html'],p.files['index.html']);assert.equal(reverse.files['menu.html'],p.files['menu.html']);
 });
 test('invalid batch leaves all pages unchanged: '+c.language,async()=>{
  const original=(await generateFromPrompt({...c,...seed},c.transport)).result.project.files,copy=structuredClone(original),[head,...lines]=c.commands;
  for(const prompt of [
   [head,...lines,lines[1]].join('\n'),[head,...lines.slice(0,3)].join('\n'),
   [head,...lines,'Delete reservations'].join('\n'),[head,...lines.slice(0,5),'Motion on page "Missing": none'].join('\n'),
   [head,...lines.slice(0,5),'Motion on this page: none'].join('\n'),[head,...lines.slice(0,5),'Media layout on page "menu.html": cinematic'].join('\n'),
   [head,...lines.slice(0,3),'Image on page "menu.html": https://example.invalid/photo.jpg'].join('\n'),
   [head,...lines.slice(0,3),'Motion on page "index.html": lively'].join('\n'),
   [head,...lines.slice(0,3),'Image on page "menu.html": sculpture'].join('\n')
  ])assert.throws(()=>prepareCreativeRedesign(original,prompt,c.language),/Clarification required/,prompt);
  assert.deepEqual(original,copy);const owner={...original,'menu.html':original['menu.html'].replace('xs-ai-stock','xs-owner-photo')};assert.throws(()=>prepareCreativeRedesign(owner,c.batch,c.language),/Clarification required/);
 });
 test('authenticated replay, receipt, records, focus, history: '+c.language,async()=>{
  const directory=await mkdtemp(join(tmpdir(),'xs-v203-'));let forged=false,coreCalls=0;
  const cfg={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt({...input,...seed},c.transport),regenerate:async input=>{
   const proposal=await createCoreRegeneration({transport:{interpret:async()=>{coreCalls++;throw Error()},plan:async()=>{coreCalls++;throw Error()}},name:c.name,language:c.language})({...input,revision:input.expectedRevision});
   if(forged)proposal.files['reservations.html']=proposal.files['reservations.html'].replace('</main>','<p>Wrong scope</p></main>');
   return proposal;
  }};
  const rt=await createPersistentRuntime(cfg);
  try{
   const id=(await rt.generate('owner',{name:c.name,language:c.language,prompt:c.prompt})).job.id,original=importArchive((await rt.download('owner',id)).archive).files;
   await rt.saveVersion('owner',id,original,0);
   const initial=await rt.getCollections('owner',id),col=initial.collections[0],schema=collectionSourceState(original).records[0].schema;
   const values=Object.fromEntries(schema.fields.map(f=>[f.key,f.type==='text'?'QA sample':3]));
   await rt.mutateCollections('owner',id,{action:'create',collectionId:col.id,sourceRevision:1,expectedRevision:initial.revision,requestId:randomUUID(),payload:{values}});
   const record=await rt.getCollections('owner',id);
   const req={name:c.name,language:c.language,files:original,expectedRevision:1,prompt:c.batch,executionAllowed:false,verifyProposal:true};
   forged=true;await assert.rejects(rt.proposeVersion('owner',id,req),/Invalid creative redesign proposal/);forged=false;
   await assert.rejects(rt.proposeVersion('other',id,req),/Not found/);
   const proposal=await rt.proposeVersion('owner',id,req);assert.deepEqual(proposal.operations,ops);assert.equal(proposal.focus,undefined);assert.equal(coreCalls,0);assert(proposal.qualityVerification.required&&proposal.qualityVerification.staticPassed);expected(original,proposal.files,c.language);
   assert.equal((await rt.listVersions('owner',id)).revision,1);
   await assert.rejects(rt.saveVersion('owner',id,proposal.files,1,proposal.proposalId),/Proposal verification required/);
   const q=await rt.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:1,files:proposal.files,paths:proposal.qualityVerification.pages});assert(q.qualityReceipt&&!q.publicAccess);
   await rt.saveVersion('owner',id,proposal.files,1,proposal.proposalId,q.qualityReceipt);
   assert.deepEqual((await rt.getVersion('owner',id,1)).files,original);assert.deepEqual((await rt.getVersion('owner',id,2)).files,proposal.files);assert.equal((await rt.getVersion('owner',id,2)).memory.focus,null);
   assert.deepEqual((await rt.getCollections('owner',id)).collections,record.collections);
   await assert.rejects(rt.proposeVersion('owner',id,req),/Revision conflict/);
   const reopened=await createPersistentRuntime(cfg);try{assert.deepEqual((await reopened.getVersion('owner',id,2)).files,proposal.files);assert.deepEqual((await reopened.getCollections('owner',id)).collections,record.collections)}finally{await reopened.flushTraffic()}
   assert.equal((await rt.getPublication('owner',id)).published,false);
  }finally{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
 });
}
