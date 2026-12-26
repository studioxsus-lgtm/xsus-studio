// Isolated real compiler/runtime and sanitized private previews, using reviewed
// core-plan fixtures. All assets local; no publication or customer records.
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
import {clearTypographyPresentation} from '../typography-intelligence.mjs';
import {trustedTypefaceStylesheet} from '../typeface-catalog.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
const root=resolve(process.argv[2]??'/tmp/xsus-v75-pilot'),base=process.argv[3]?await import(pathToFileURL(join(resolve(process.argv[3]),'intelligence.mjs'))):null;
const directory=await mkdtemp(join(tmpdir(),'xsus-v75-type-'));
const cases=[...visualCases.map(c=>({...c,transport:visualTransport})),...layoutCases.map(c=>({...c,transport:layoutTransport})),{...layoutCases[0],name:'Editorial Museum QA',prompt:layoutCases[0].prompt.replace('\nWEBSITE PAGES:','\nHeading font: Lora\nBody font: Inter\nWEBSITE PAGES:'),transport:layoutTransport}];
const entries=[],pairs=new Set();
const contract=f=>({routes:Object.keys(f).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(f),collections:collectionSourceState(f).records.map(({index,...r})=>r)});
async function save(target,data){await mkdir(dirname(target),{recursive:true});await writeFile(target,data)}
try{
 for(let i=0;i<cases.length;i++){
  const c=cases[i],key=String(i+1).padStart(2,'0')+'-'+c.language,input={name:c.name,prompt:c.prompt,language:c.language};let analysis;
  const runtime=await createPersistentRuntime({directory:join(directory,key),verifyIdentity:async token=>({id:token}),generate:async req=>{const out=await generateFromPrompt(req,c.transport);analysis=out.visualIntelligence;return out}});
  const generated=await runtime.generate('owner',input),files=importArchive((await runtime.download('owner',generated.job.id)).archive).files;
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),type=analysis.typographyIntelligence;assert(type.applied,c.name);assert(trustedTypefaceStylesheet(files['xsus-typefaces.css']));assert.equal(generated.publicationAuthorized,false);pairs.add(type.heading.id+'/'+type.body.id);
  const proof=await runtime.checkPublication('owner',generated.job.id,{sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(proof.ready,c.name);assert.equal(proof.backendVerification.status,'passed');
  for(const [path,data] of Object.entries(files))await save(join(root,'raw',key,path),data);
  if(base){
   const old=await base.generateFromPrompt(input,c.transport),now=await generateFromPrompt({...input,typographySeed:c.name},c.transport);assert.equal(now.status,'draft');assert.equal(old.status,'draft');
   assert.deepEqual(contract(files),contract(old.result.project.files));
   for(const [path,data] of Object.entries(old.result.project.files)){
    if(path.endsWith('.html'))assert.equal(clearTypographyPresentation(now.result.project.files[path]).replace(/<link rel="stylesheet" href="(?:\.\.\/)*xsus-typefaces\.css">/,''),data,path);
    else if(path!=='design.css')assert.equal(now.result.project.files[path],data,path);
   }
  }
  const preview=i>=12;
  if(preview)for(const path of paths){const p=await runtime.previewPublication('owner',generated.job.id,{sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false,path});assert.equal(p.publicAccess,false);assert.equal(p.submissionsEnabled,false);await save(join(root,'preview',key,path),p.html)}
  entries.push({key,name:c.name,language:c.language,paths,preview,type,typographyBytes:Buffer.byteLength(files['xsus-typefaces.css']),backend:proof.backendVerification.counts});
 }
 await save(join(root,'report.json'),JSON.stringify(entries,null,2));console.log(JSON.stringify({projects:entries.length,pairings:pairs.size,backendPassed:entries.reduce((n,x)=>n+x.backend.passed,0),minBytes:Math.min(...entries.map(x=>x.typographyBytes)),maxBytes:Math.max(...entries.map(x=>x.typographyBytes))},null,2));
}finally{await rm(directory,{force:true,recursive:true})}
