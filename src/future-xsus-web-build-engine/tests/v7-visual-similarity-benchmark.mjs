// Source-level stress benchmark, not 100 live sites or screenshot verification.
// Same exact restaurant brief, reviewed core fixtures, isolated persistence.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {actualVisualIdentity} from '../design-diversity.mjs';import {visualProfile,compareVisualProfiles} from '../similarity-metric.mjs';
import {collectionSourceState} from '../collection-source.mjs';import {websiteFeatures} from '../website-operations.mjs';import {validateProject} from '../quality.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const count=Number(process.argv[2]??100);assert(Number.isSafeInteger(count)&&count>0&&count<=100);
const directory=await mkdtemp(join(tmpdir(),'xs-v714-bench-'));
try{
 const config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,visualTransport)};
 let runtime=await createPersistentRuntime(config);const profiles=[],axes=new Set(),distinct=new Set();let pairCount=0,similarPairs=0,totalScore=0,worst=0,contract;
 for(let i=0;i<count;i++){
  if(i===50)runtime=await createPersistentRuntime(config);
  const a=await runtime.generate('benchmark-owner',visualCases[0]),files=importArchive((await runtime.download('benchmark-owner',a.job.id)).archive).files;
  assert.equal(a.publicationAuthorized,false);assert(validateProject(files).valid);assert(collectionSourceState(files).ok);
  const current={pages:Object.keys(files).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(files),schema:collectionSourceState(files).records.map(({id,schema,path})=>({id,schema,path}))};
  if(contract)assert.deepEqual(current,contract);else contract=current;
  const signature=JSON.stringify(actualVisualIdentity(files));assert(!axes.has(signature));axes.add(signature);
  const p=visualProfile(files);assert(p);distinct.add(JSON.stringify(p));
  for(const old of profiles){const c=compareVisualProfiles(old,p);pairCount++;similarPairs+=Number(c.similar);totalScore+=c.score;worst=Math.max(worst,c.score)}
  profiles.push(p);if((i+1)%10===0)console.log('generated',i+1);
 }
 console.log(JSON.stringify({projects:count,distinctReservationAxes:axes.size,distinctSourceProfiles:distinct.size,pairs:pairCount,similarPairs,averageSimilarity:Math.round(totalScore/Math.max(1,pairCount)*10)/10,maxSimilarity:worst,functionalContractsPreserved:count,browserViews:0,publicProjects:0}));
}finally{await rm(directory,{force:true,recursive:true})}
