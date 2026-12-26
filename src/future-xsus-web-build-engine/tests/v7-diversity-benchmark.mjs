// Isolated repeat-request benchmark. Uses the real persisted production entry
// point and compiler with deterministic reviewed core-plan fixtures. No live
// account, public publication, customer data, or online payments.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {visualStructureSignature,compareVisualStructure} from '../visual-intelligence.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {validateProject} from '../quality.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const count=Number(process.argv[2]??100);assert(Number.isSafeInteger(count)&&count>0&&count<=100);
const directory=await mkdtemp(join(tmpdir(),'xs-v7-benchmark-'));
try{
 const config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,visualTransport)};
 let runtime=await createPersistentRuntime(config);
 const files=[],signatures=new Set(),input=visualCases[0];
 const contract=f=>({routes:Object.keys(f).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(f),collections:collectionSourceState(f).records.map(({id,schema,path})=>({id,schema,path}))});
 let closePairs=0,minDistance=5;
 for(let i=0;i<count;i++){
  if(i===50)runtime=await createPersistentRuntime(config);
  const out=await runtime.generate('benchmark-owner',input);assert.equal(out.publicationAuthorized,false);
  const current=importArchive((await runtime.download('benchmark-owner',out.job.id)).archive).files;
  assert(validateProject(current).valid);assert(collectionSourceState(current).ok);
  if(files.length)assert.deepEqual(contract(current),contract(files[0]));
  const sig=visualStructureSignature(current),key=JSON.stringify(sig.axes);assert(!signatures.has(key),'Repeated structural signature at project '+(i+1));signatures.add(key);
  for(const old of files){const cmp=compareVisualStructure(current,old);if(cmp.close)closePairs++;minDistance=Math.min(minDistance,5-cmp.axisMatches)}
  files.push(current);
 }
 console.log(JSON.stringify({projects:count,distinctStructuralSignatures:signatures.size,unchangedFunctionalContracts:count,closePairs,totalPairs:count*(count-1)/2,minDistance,productionPublication:false,renderedBrowserViews:0,scope:'same restaurant, exact same brief, isolated saved drafts'},null,2));
}finally{await rm(directory,{force:true,recursive:true})}
