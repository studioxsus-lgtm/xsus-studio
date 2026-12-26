import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {visualProfile,compareVisualProfiles} from '../similarity-metric.mjs';
import {actualVisualIdentity} from '../design-diversity.mjs';
import {sectorHeroModes} from '../sector-visual-recipes.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {universalSectors as standard} from './fixtures/v7-universal-sector-fixtures.mjs';
import {universalSectors as independent} from './fixtures/v7184-independent-fixtures.mjs';
const universalSectors=process.env.XSUS_AUDIT_INDEPENDENT==='1'?independent:standard;
const sector=process.argv[2]??'museum',count=Number(process.argv[3]??100),out=process.argv[4]??'/tmp/v7-source-'+sector+'.json';
assert(Object.hasOwn(universalSectors,sector)&&Number.isSafeInteger(count)&&count>0&&count<=100);
const {cases,transport}=universalSectors[sector],dir=await mkdtemp(join(tmpdir(),'xs-v7183-src-'));
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)}),rows=[],pairs=[];
const contract=f=>JSON.stringify({pages:Object.keys(f).filter(n=>n.endsWith('.html')).sort(),features:websiteFeatures(f),schema:collectionSourceState(f).records.map(({id,schema,path,block})=>({id,schema,path,block}))});
let baseline;
function report(){return {sector,requested:count,generated:rows.length,original:rows.filter(r=>r.original).length,specialized:rows.filter(r=>sectorHeroModes.includes(r.identity?.axes?.[0])).length,identities:new Set(rows.map(r=>JSON.stringify(r.identity))).size,profiles:new Set(rows.map(r=>JSON.stringify(r.profile))).size,similar:pairs.filter(p=>p.similar).length,pairs:pairs.length,max:pairs.length?Math.max(...pairs.map(p=>p.score)):null}}
try{
 for(let i=0;i<count;i++){
  const a=await runtime.generate('owner',cases[0]),files=importArchive((await runtime.download('owner',a.job.id)).archive).files;
  const row={n:i+1,identity:actualVisualIdentity(files),profile:visualProfile(files),original:files['index.html'].includes('xs-original-composition')};
  assert(row.identity&&row.profile&&row.original);const c=contract(files);if(i===0)baseline=c;assert.equal(c,baseline);
  for(const old of rows)pairs.push({a:old.n,b:row.n,...compareVisualProfiles(old.profile,row.profile)});
  rows.push(row);
  if((i+1)%10===0||i+1===count){console.log(JSON.stringify(report()));await writeFile(out,JSON.stringify({result:report(),rows,pairs}))}
 }
}catch(e){console.error(e);process.exitCode=1}
finally{await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
