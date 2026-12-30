// V9.5 compact owner-only engineering memory. It retains accepted revision
// metadata and canonical typed input checkpoints independently of full source
// snapshots. Raw prompts, visitor inputs, operational records and secrets are
// not collected. The version store seals and commits it atomically with source.
import {programState} from './program-source.mjs';
import {identifyTieredGraph,validTierCheckpoint} from './generative-code.mjs';
import {validProgramInput} from './program-input-domain.mjs';
export const journalLimit=100;
const pathOk=p=>typeof p==='string'&&p.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(html|css|js|mjs)$/.test(p);
const titleOk=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[<>\u0000-\u001f]/u.test(s);
const int=n=>Number.isSafeInteger(n)&&n>=1;
const kinds=['generated','manual','targeted-edit','replacement-draft','restore'];
export function typedCheckpoints(files){
 if(!Object.hasOwn(files,'xs-program.js'))return [];
 const pages=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),states=pages.map(path=>({path,...programState(files,path)}));
 if(states.some(s=>!s.ok))return [];
 return states.flatMap(s=>s.records.filter(r=>r.graph.inputs.some(i=>i.domain)).map(({id,graph})=>({id,path:s.path,title:graph.title,inputs:graph.inputs.filter(i=>i.domain).map(i=>structuredClone(i)),tierSchedule:identifyTieredGraph(graph)})));
}
export function journalEntry(v){
 const c=v.context;
 return {revision:v.revision,sha256:v.sha256,kind:c?.kind??null,operations:c?.operations??[],changedPaths:c?.changedPaths??[],restoredFrom:c?.restoredFrom??null,programs:typedCheckpoints(v.files)};
}
export function validateJournal(entries,revision){
 const invalid=()=>{throw Error('Integrity failure')};
 if(!Array.isArray(entries)||entries.length!==Math.min(journalLimit,entries.length)||!entries.length||entries.at(-1)?.revision!==revision)invalid();
 for(const [i,e] of entries.entries()){
  if(!e||!int(e.revision)||i&&e.revision!==entries[i-1].revision+1||! /^[a-f0-9]{64}$/.test(e.sha256)||e.kind!==null&&!kinds.includes(e.kind)||!Array.isArray(e.operations)||e.operations.length>8||e.operations.some(o=>!o||typeof o.kind!=='string'||o.kind.length>64||! /^[a-z-]+$/.test(o.kind)||o.path!==undefined&&!pathOk(o.path))||!Array.isArray(e.changedPaths)||e.changedPaths.length>100||e.changedPaths.some(p=>!pathOk(p))||e.restoredFrom!==null&&(!int(e.restoredFrom)||e.restoredFrom>=e.revision)||!Array.isArray(e.programs)||e.programs.length>4||new Set(e.programs.map(p=>p.id)).size!==e.programs.length)invalid();
  if(e.kind===null&&(e.operations.length||e.changedPaths.length||e.restoredFrom!==null))invalid();
  for(const p of e.programs)if(!p||! /^xs-program-[1-9][0-9]*$/.test(p.id)||!pathOk(p.path)||!p.path.endsWith('.html')||!titleOk(p.title)||!Array.isArray(p.inputs)||p.inputs.length<1||p.inputs.length>8||new Set(p.inputs.map(f=>f.key)).size!==p.inputs.length||p.inputs.some(f=>!validProgramInput(f)||!f.domain)||p.tierSchedule!==undefined&&p.tierSchedule!==null&&(p.inputs.length!==1||!validTierCheckpoint(p.tierSchedule,p.inputs[0])))invalid();
 }
 return entries;
}
export function decisionEntries(data){
 if(!data.journal)return data.versions.map(journalEntry);
 // Backfill older checkpoints only from retained, integrity-checked exact
 // source. Missing historical source is never reconstructed or guessed.
 const retained=new Map(data.versions.map(v=>[v.revision,v]));
 return data.journal.map(e=>{
  const source=retained.get(e.revision);
  if(!source||e.sha256!==source.sha256||!e.programs.some(p=>p.tierSchedule===undefined))return e;
  const assessed=typedCheckpoints(source.files);
  return {...e,programs:e.programs.map(p=>{
   if(p.tierSchedule!==undefined)return p;
   const a=assessed.find(x=>x.id===p.id&&x.path===p.path&&x.title===p.title&&JSON.stringify(x.inputs)===JSON.stringify(p.inputs));
   return {...p,tierSchedule:a?.tierSchedule??null};
  })};
 });
}
const tierIdentity=p=>p?.tierSchedule&&JSON.stringify([p.id,p.path,p.title,p.inputs.map(i=>[i.key,i.label,i.domain.kind]),p.tierSchedule.language,p.tierSchedule.mode,p.tierSchedule.currency,p.tierSchedule.bands.length]);
function sameTierLineage(entries,p){
 const identity=tierIdentity(p);return !!identity&&entries.every(e=>e.programs.some(q=>tierIdentity(q)===identity));
}
export function tierCheckpointAt(data,revision){
 const entries=decisionEntries(data),e=checkpointAt({...data,journal:entries},revision);
 if(!e)return null;
 return {...e,programs:e.programs.filter(p=>sameTierLineage(entries.filter(x=>x.revision>=revision),p))};
}
// A full replacement or whole-site restore starts a fresh conservative
// lineage. Do not recall configurations across a possible identity reuse.
function boundary(entries){return entries.findLast(e=>e.kind==='replacement-draft'||e.kind==='restore')?.revision??entries[0]?.revision??1}
export function checkpointAt(data,revision){
 const entries=decisionEntries(data);
 if(!int(revision)||revision>=data.revision||revision<boundary(entries))return null;
 const e=entries.find(x=>x.revision===revision);return e?structuredClone(e):null;
}
export function journalView(data,revision){
 const entries=decisionEntries(data).filter(e=>e.revision<=revision),retained=new Set(data.versions.map(v=>v.revision)),floor=boundary(entries);
 if(!entries.length)return null;
 return {version:1,limit:journalLimit,oldestRevision:entries[0].revision,truncated:entries[0].revision>1,entries:entries.map(e=>({revision:e.revision,kind:e.kind,operations:e.operations,changedPaths:e.changedPaths,restoredFrom:e.restoredFrom,sourceRetained:retained.has(e.revision),recallable:e.revision>=floor&&e.revision<revision&&e.programs.length>0,programs:e.programs.map(p=>({id:p.id,path:p.path,title:p.title,inputs:p.inputs.map(i=>({key:i.key,label:i.label,domain:i.domain})),...(p.tierSchedule?{tierSchedule:p.tierSchedule,tierRecallable:e.revision>=floor&&e.revision<revision&&sameTierLineage(entries.filter(x=>x.revision>=e.revision),p)}:{})}))}))};
}
