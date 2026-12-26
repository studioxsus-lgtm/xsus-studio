// Reproducible, isolated visual pilot. No production account, data or
// network service. Optional baseline directory must be a trusted V6 checkout.
// Usage: node tests/v7-visual-pilot.mjs /tmp/visual-pilot /path/to/V6-engine
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chooseDiverseAxes} from '../design-diversity.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {visualStructureSignature,compareVisualStructure} from '../visual-intelligence.mjs';
import {runCollectionQA} from '../collection-qa.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const dest=resolve(process.argv[2]??'/tmp/xsus-v7-pilot');
const baseline=process.argv[3]?await import(pathToFileURL(join(resolve(process.argv[3]),'intelligence.mjs'))):null;
const result=[],current=[],history=[];
const contract=files=>({pages:Object.keys(files).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(files),schema:collectionSourceState(files).records.map(({id,schema,path})=>({id,schema,path}))});
async function save(files,sub){for(const [path,data] of Object.entries(files)){const target=join(dest,sub,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,data)}}
for(let i=0;i<visualCases.length;i++){
 const c=visualCases[i],r=await generateFromPrompt({...c,selectVisualVariant:(_,base)=>{const axes=chooseDiverseAxes(base,{seed:c.name,history});history.push(axes);return axes}},visualTransport);assert.equal(r.status,'draft');const files=r.result.project.files;
 const output=String(i+1).padStart(2,'0')+'-'+c.positioning+'-'+c.language;await save(files,'v7/'+output);current.push(files);
 const qa=await runCollectionQA({files,projectId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sourceRevision:1,createRuntime:createPersistentRuntime});assert.equal(qa.status,'passed');
 const entry={output,name:c.name,language:c.language,positioning:c.positioning,analysis:r.visualIntelligence,signature:visualStructureSignature(files),qa:qa.counts};
 if(baseline){const old=await baseline.generateFromPrompt(c,visualTransport);assert.equal(old.status,'draft');const prior=old.result.project.files;await save(prior,'v6/'+output);assert.deepEqual(contract(files),contract(prior));entry.baselineSignature=visualStructureSignature(prior);entry.functionalContractPreserved=true;}
 result.push(entry);
}
const closePairs=[];for(let i=0;i<current.length;i++)for(let j=i+1;j<current.length;j++)if(compareVisualStructure(current[i],current[j]).close)closePairs.push([result[i].output,result[j].output]);
const summary={version:1,projects:result.length,distinctV7Axes:new Set(result.map(x=>JSON.stringify(x.signature.axes))).size,distinctV6Axes:baseline?new Set(result.map(x=>JSON.stringify(x.baselineSignature.axes))).size:null,closePairs,totalPairs:current.length*(current.length-1)/2,backendPassed:result.reduce((a,x)=>a+x.qa.passed,0),backendFailed:result.reduce((a,x)=>a+x.qa.failed,0),backendInconclusive:result.reduce((a,x)=>a+x.qa.inconclusive,0),backendNotApplicable:result.reduce((a,x)=>a+x.qa.notApplicable,0),projectsDetail:result};
await writeFile(join(dest,'report.json'),JSON.stringify(summary,null,2));
console.log(JSON.stringify({...summary,projectsDetail:undefined},null,2));
