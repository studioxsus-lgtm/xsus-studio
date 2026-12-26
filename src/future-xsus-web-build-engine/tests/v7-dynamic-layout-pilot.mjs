// Reproducible isolated pilot. Actual compiler, persistent runtime, publication
// preview sanitizer and backend tests; reviewed core-plan fixtures only.
import assert from 'node:assert/strict';
import {mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {layoutCases,layoutTransport} from './fixtures/v7-dynamic-layout-fixtures.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {clearDynamicLayout} from '../dynamic-layout.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
const root=resolve(process.argv[2]??'/tmp/xsus-dynamic-pilot'),base=process.argv[3]?await import(pathToFileURL(join(resolve(process.argv[3]),'intelligence.mjs'))):null;
const directory=await mkdtemp(join(tmpdir(),'xsus-v73-layout-'));
const entries=[];
async function save(target,data){await mkdir(dirname(target),{recursive:true});await writeFile(target,data)}
try{
 for(const input of layoutCases){
  let analysis;const config={directory,verifyIdentity:async token=>({id:token}),generate:async req=>{const out=await generateFromPrompt(req,layoutTransport);analysis=out.visualIntelligence;return out}};
  const runtime=await createPersistentRuntime(config);
  const created=await runtime.generate('owner',input),files=importArchive((await runtime.download('owner',created.job.id)).archive).files;
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),key=input.language;
  const groupMap=Object.fromEntries(paths.map(path=>[path,analysis.dynamicLayoutGroups.filter(g=>g.path===path)]));
  const publicationInput={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
  const check=await runtime.checkPublication('owner',created.job.id,publicationInput);assert(check.ready,input.name);
  for(const [path,data] of Object.entries(files))await save(join(root,'raw',key,path),data);
  for(const path of paths){
   const preview=await runtime.previewPublication('owner',created.job.id,{...publicationInput,path});assert.equal(preview.publicAccess,false);assert.equal(preview.submissionsEnabled,false);
   await save(join(root,'preview',key,path),preview.html);
  }
  if(key==='en'){
   await save(join(root,'raw',key,'qa-manual.html'),files['index.html'].replace('xs-flow-lead-start','xs-flow-lead-start xs-ve-layout-one'));
   await save(join(root,'raw',key,'qa-orphan.html'),files['index.html'].replace(' xs-flow-trio-middle',''));
  }
  if(base){
   const old=await base.generateFromPrompt(input,layoutTransport);assert.equal(old.status,'draft');
   // The production runtime may choose a new creative identity, so compare a
   // direct compiler call with the same deterministic plan and no diversity
   // reservation. Only page-composition classes and appended CSS may differ.
   const direct=await generateFromPrompt(input,layoutTransport);const current=direct.result.project.files;
   for(const path of Object.keys(old.result.project.files)){
    if(path.endsWith('.html'))assert.equal(clearDynamicLayout(current[path]),old.result.project.files[path],path);
    else if(path==='design.css')assert(current[path].startsWith(old.result.project.files[path]));
    else assert.equal(current[path],old.result.project.files[path],path);
   }
   const collectionContract=f=>collectionSourceState(f).records.map(({index,...r})=>r);assert.deepEqual(collectionContract(current),collectionContract(old.result.project.files));
   assert.deepEqual(websiteFeatures(current),websiteFeatures(old.result.project.files));
   for(const [path,data] of Object.entries(old.result.project.files))await save(join(root,'base',key,path),data);
  }
  // Existing draft can be loaded after restart, byte-for-byte unchanged.
  const again=await createPersistentRuntime(config);assert.deepEqual(importArchive((await again.download('owner',created.job.id)).archive).files,files);
  const proof=check.backendVerification;
  assert.equal(proof.status,'passed',input.name);
  entries.push({name:input.name,language:key,paths,groupMap,backend:proof.counts,preflightReady:check.ready,contractPreserved:!!base});
 }
 await save(join(root,'report.json'),JSON.stringify(entries,null,2));console.log(JSON.stringify(entries,null,2));
}finally{await rm(directory,{force:true,recursive:true})}
