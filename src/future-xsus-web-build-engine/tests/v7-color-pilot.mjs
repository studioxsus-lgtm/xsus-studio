// Real compiler + authenticated isolated persistent runtime + private preview
// using reviewed fixture core plans only. No public release or user records.
import assert from 'node:assert/strict';
import {mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
import {layoutCases,layoutTransport} from './fixtures/v7-dynamic-layout-fixtures.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {validColorTheme} from '../color-intelligence.mjs';
import {contrastRatio} from '../brand.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
const root=resolve(process.argv[2]??'/tmp/xsus-v74-pilot'),base=process.argv[3]?await import(pathToFileURL(join(resolve(process.argv[3]),'intelligence.mjs'))):null;
const directory=await mkdtemp(join(tmpdir(),'xsus-v74-color-'));
const cases=[...visualCases.map(c=>({...c,transport:visualTransport})),...layoutCases.map(c=>({...c,transport:layoutTransport})),{...layoutCases[0],name:'Exact Gold Museum QA',prompt:layoutCases[0].prompt.replace('\nWEBSITE PAGES:','\nCOLORS:\n#0B0B0F\n#FFFFFF\n#D4AF37\nWEBSITE PAGES:'),transport:layoutTransport},{...layoutCases[2],name:'Blue Atelier QA',prompt:layoutCases[2].prompt.replace('\nPAGES DU SITE:','\nCOULEURS: bleu\nPAGES DU SITE:'),transport:layoutTransport}];
const entries=[],roots=new Set();
const token=css=>Object.fromEntries([...css.matchAll(/--(bg|fg|accent|surface):(#[0-9a-f]{6})/gi)].map(m=>[m[1],m[2].toUpperCase()]));
const contract=f=>({routes:Object.keys(f).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(f),collections:collectionSourceState(f).records.map(({index,...r})=>r)});
async function save(target,data){await mkdir(dirname(target),{recursive:true});await writeFile(target,data)}
try{
 for(let i=0;i<cases.length;i++){
  const c=cases[i],key=String(i+1).padStart(2,'0')+'-'+c.language, input={name:c.name,prompt:c.prompt,language:c.language};
  // Isolated account per project avoids accumulating source quotas. Same
  // sector diversity is measured separately; no customer history read.
  let analysis;const runtime=await createPersistentRuntime({directory:join(directory,key),verifyIdentity:async token=>({id:token}),generate:async req=>{const out=await generateFromPrompt(req,c.transport);analysis=out.visualIntelligence;return out}});
  const generated=await runtime.generate('owner',input),files=importArchive((await runtime.download('owner',generated.job.id)).archive).files;
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),palette=token(files['design.css']);assert(validColorTheme(palette));assert.deepEqual(palette,analysis.colorIntelligence.palette);
  roots.add(JSON.stringify(palette));assert.equal(generated.publicationAuthorized,false);
  const proof=await runtime.checkPublication('owner',generated.job.id,{sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(proof.ready,c.name);assert.equal(proof.backendVerification.status,'passed');
  for(const [path,data] of Object.entries(files))await save(join(root,'raw',key,path),data);
  // Compare identical review/compiler inputs without the independent V7.2
  // structural allocator: HTML and all functional assets must be unchanged.
  if(base){
   const old=await base.generateFromPrompt(input,c.transport),now=await generateFromPrompt({...input,colorSeed:c.name},c.transport);assert.equal(now.status,'draft');assert.equal(old.status,'draft');
   assert.deepEqual(contract(files),contract(old.result.project.files));
   for(const [path,data] of Object.entries(old.result.project.files))if(path!=='design.css')assert.equal(now.result.project.files[path],data,path);
  }
  // Also exercise sanitized preview for the exact owner palette and the
  // three richer dynamic-layout projects, including actual collection forms.
  const preview=i>=12;
  if(preview)for(const path of paths){const p=await runtime.previewPublication('owner',generated.job.id,{sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false,path});assert.equal(p.publicAccess,false);assert.equal(p.submissionsEnabled,false);await save(join(root,'preview',key,path),p.html)}
  entries.push({key,name:c.name,language:c.language,paths,preview,palette,mode:analysis.colorIntelligence.mode,backend:proof.backendVerification.counts,minimumContrast:Math.min(...['bg','surface'].flatMap(b=>['fg','accent'].map(f=>contrastRatio(palette[b],palette[f]))))});
 }
 assert.equal(roots.size,cases.length);
 await save(join(root,'report.json'),JSON.stringify(entries,null,2));console.log(JSON.stringify({projects:entries.length,palettes:roots.size,backendPassed:entries.reduce((n,x)=>n+x.backend.passed,0),minContrast:Math.min(...entries.map(x=>x.minimumContrast)),modes:[...new Set(entries.map(x=>x.mode))]},null,2));
}finally{await rm(directory,{force:true,recursive:true})}
