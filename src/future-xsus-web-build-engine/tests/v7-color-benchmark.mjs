// One exact restaurant request, 100 independent private drafts via production
// runtime. Reviewed core-plan fixtures; no real user data/public release.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {validColorTheme} from '../color-intelligence.mjs';
import {contrastRatio} from '../brand.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v74-repeat-'));
try{
 const config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,visualTransport)};
 let runtime=await createPersistentRuntime(config);
 const palettes=new Set(),accents=new Set();let min=Infinity,contract;
 for(let i=0;i<100;i++){
  if(i===50)runtime=await createPersistentRuntime(config);
  const out=await runtime.generate('owner',visualCases[0]),files=importArchive((await runtime.download('owner',out.job.id)).archive).files;
  assert.equal(out.publicationAuthorized,false);
  const palette=Object.fromEntries([...files['design.css'].matchAll(/--(bg|fg|accent|surface):(#[0-9a-f]{6})/gi)].map(m=>[m[1],m[2].toUpperCase()]));
  assert(validColorTheme(palette));palettes.add(JSON.stringify(palette));accents.add(palette.accent);
  min=Math.min(min,...['bg','surface'].flatMap(b=>['fg','accent'].map(f=>contrastRatio(palette[b],palette[f]))));
  const now={paths:Object.keys(files).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(files),collections:collectionSourceState(files).records.map(({index,...r})=>r)};
  if(i===0)contract=now;else assert.deepEqual(now,contract);
 }
 console.log(JSON.stringify({projects:100,distinctPalettes:palettes.size,distinctAccents:accents.size,minimumContrast:min,contractsPreserved:100,publications:0},null,2));
}finally{await rm(directory,{force:true,recursive:true})}
