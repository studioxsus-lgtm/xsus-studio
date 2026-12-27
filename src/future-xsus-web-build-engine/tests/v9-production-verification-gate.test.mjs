import {test} from 'node:test';import assert from 'node:assert/strict';import {productionCases} from './fixtures/v9-production-verification-fixtures.mjs';import {evaluateV9ProductionBenchmark} from '../v9-production-verification-gate.mjs';
test('frozen benchmark has 30 distinct briefs, ten sectors and three equally represented languages',()=>{
 assert.equal(productionCases.length,30);assert.equal(new Set(productionCases.map(c=>c.id)).size,30);assert.equal(new Set(productionCases.map(c=>c.prompt)).size,30);assert.equal(new Set(productionCases.map(c=>c.sector)).size,10);for(const l of ['en','sq','fr'])assert.equal(productionCases.filter(c=>c.language===l).length,10);
 assert(productionCases.every(c=>c.expected.collections>0&&(c.expected.programs>0||c.expected.components>0)&&c.expected.pageCount>=2));
});
const complete=()=>productionCases.map(c=>({id:c.id,sector:c.sector,family:c.family,language:c.language,status:'passed',contractPreserved:true,pages:c.expected.pageCount,backendStatus:'passed',backendPassed:c.expected.minBackend,backendFailed:0,backendInconclusive:0,originalBackendPassed:true,views:c.expected.pageCount*3,viewsPassed:c.expected.pageCount*3,functions:24,expectedFunctions:24,transfers:c.expected.linked?24:0,expectedTransfers:c.expected.linked?24:0,candidateSaved:true,prematureSaveDenied:true,sealedEvidence:true,originalPreserved:true,rollbackVerified:true,privateDataUnchanged:true,...(c.expected.linked?{repair:{before:7,after:0,exactSource:true,views:c.expected.pageCount*3,functions:48,expectedFunctions:48,transfers:24,expectedTransfers:24}}:{}),publicHead:c.expected.pageCount,publicGet:c.expected.pageCount,publicWithdrawn:c.expected.pageCount,paymentsDisabled:true,browserErrors:0}));
test('release evidence gate rejects missing samples, broken backend, skipped functions, wrong repair, missing rollback and exposed routes',()=>{
 const rows=complete();assert(evaluateV9ProductionBenchmark(rows,productionCases).ready);
 for(const [key,change] of [['sample',r=>r.pop()],['contracts',r=>r[0].contractPreserved=false],['backend',r=>r[0].backendInconclusive=1],['browser',r=>r[0].functions--],['safeDevelopment',r=>r[0].rollbackVerified=false],['repair',r=>r[0].repair.after=1],['publicRoutes',r=>r[0].publicWithdrawn--],['noErrors',r=>r[0].browserErrors=1]]){
  const copy=complete();change(copy);const gate=evaluateV9ProductionBenchmark(copy,productionCases);assert(!gate.ready);assert(gate.blocked.includes(key),key);
 }
});

test('live smoke accepts only all five families and a blocked unsaved incompatible edit',async()=>{
 const {v9LiveCases,evaluateV9LiveSmoke}=await import('../v9-production-verification-gate.mjs');
 const rows=Object.entries(v9LiveCases).map(([id,c])=>({id,savedRevision:2,private:true,publicHomeStatus:404,backendFailed:0,backendInconclusive:0,backend:c.minBackend,views:c.pages*3,viewsPassed:c.pages*3,functions:24,functionsPassed:24}));
 const negative={id:'equipment-rental-sq',blockedDevices:3,acceptDisabled:true,rejected:true,beforeRevision:2,afterRevision:2,private:true};
 assert(evaluateV9LiveSmoke(rows,negative).ready);
 assert(!evaluateV9LiveSmoke(rows.slice(1),negative).ready);
 assert(!evaluateV9LiveSmoke(rows,{...negative,afterRevision:3}).ready);
 assert(!evaluateV9LiveSmoke(rows.map((x,i)=>i===0?{...x,publicHomeStatus:200}:x),negative).ready);
});
