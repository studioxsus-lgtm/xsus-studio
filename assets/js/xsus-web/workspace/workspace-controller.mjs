import {parseInertSource} from './preview-isolation.mjs?v=152';
import {proposalQualityPassed} from './proposal-quality.mjs?v=157';
import {checkedProjectMemory} from './project-memory.mjs?v=155';
import {createSourceEditor} from './source-editor.mjs';
import {createRegeneration} from './regeneration.mjs?v=157';
export function createWorkspaceController({versions,propose}={}){
 if(!versions||['list','get','save'].some(k=>typeof versions[k]!=='function')||typeof propose!=='function')throw TypeError('Invalid workspace adapters');
 let editor=null,regeneration=null,id=null,revision=0,dirty=false,busy=false,epoch=0,proposalServerRevision=null,focus=null,memory=null;
 const listeners=new Set();
 const snapshot=()=>({id,revision,dirty,busy,source:editor?.snapshot()??null,proposal:regeneration?.snapshot()??null,focus:focus?structuredClone(focus):null,memory:memory?structuredClone(memory):null});
 function notify(){for(const fn of listeners)try{fn(snapshot())}catch{}return snapshot()}
 function ready(){if(busy||!editor)throw Error('Workspace unavailable')}
 function install(next){focus=null;memory=null;editor=next;regeneration=createRegeneration({editor,propose});proposalServerRevision=null}
 async function run(work){if(busy)throw Error('Operation in progress');const e=epoch;busy=true;notify();try{const apply=await work();if(e!==epoch)throw Error('Session changed');apply()}finally{if(e===epoch){busy=false;notify()}}return snapshot()}
 return Object.freeze({
 snapshot,
 subscribe(fn){if(typeof fn!=='function'||listeners.size>=100)throw TypeError('Invalid subscriber');listeners.add(fn);return ()=>listeners.delete(fn)},
 reset(){epoch++;focus=null;memory=null;editor=null;regeneration=null;id=null;revision=0;dirty=false;busy=false;proposalServerRevision=null;return notify()},
 open(projectId,initial){if(dirty)throw Error('Unsaved changes');if(typeof projectId!=='string'||!projectId)throw TypeError('Invalid project');return run(async()=>{const history=await versions.list(projectId);if(!Number.isSafeInteger(history.revision)||history.revision<0)throw Error('Invalid history');const record=history.revision?await versions.get(projectId,history.revision):null,files=record?.files??initial,next=createSourceEditor(files),stored=checkedProjectMemory(record?.memory,{id:projectId,revision:history.revision,files:next.snapshot().files});return ()=>{id=projectId;revision=history.revision;dirty=!revision;install(next);memory=stored;focus=stored?.focus??null}})},
 edit(method,...args){ready();if(!['update','add','remove','undo','redo'].includes(method))throw TypeError('Invalid edit');editor[method](...args);focus=null;regeneration.reject();proposalServerRevision=null;dirty=true;return notify()},
 save(){ready();const projectId=id,expected=revision,files=editor.snapshot().files;return run(async()=>{const result=await versions.save(projectId,files,expected);if(result.revision!==expected+1)throw Error('Invalid saved revision');const stored=checkedProjectMemory(result.memory,{id:projectId,revision:result.revision,files});return ()=>{revision=result.revision;dirty=false;regeneration.reject();proposalServerRevision=null;memory=stored;focus=stored?.focus??null}})},
 replaceAndSave(files,expectedSource,expectedRevision){
  ready();if(dirty||regeneration.snapshot()||editor.snapshot().revision!==expectedSource||revision!==expectedRevision)throw Error('Revision conflict');
  const next=createSourceEditor(files),projectId=id,serverRevision=revision;
  return run(async()=>{const result=await versions.save(projectId,next.snapshot().files,serverRevision);if(result.revision!==serverRevision+1)throw Error('Invalid saved revision');const stored=checkedProjectMemory(result.memory,{id:projectId,revision:result.revision,files:next.snapshot().files});return ()=>{install(next);revision=result.revision;dirty=false;memory=stored;focus=stored?.focus??null}})
 },
 applyIntelligentSeo(input){
  ready();if(dirty||regeneration.snapshot()||typeof versions.applyIntelligentSeo!=='function'||!input||input.expectedRevision!==revision||input.approved!==true||input.action!=='apply'||!Array.isArray(input.paths)||!input.paths.length)throw Error('Revision conflict');
  const projectId=id,expected=revision,before=editor.snapshot().files,selected=[...input.paths];
  return run(async()=>{const result=await versions.applyIntelligentSeo(projectId,input);
   if(result?.version!==1||result.projectId!==projectId||result.revision!==expected+1||result.publicationAuthorized!==false||!Array.isArray(result.changedPaths)||JSON.stringify(result.changedPaths)!==JSON.stringify(selected)||typeof result.sourceDigest!=='string'||! /^[a-f0-9]{64}$/.test(result.sourceDigest))throw Error('Invalid SEO repair response');
   const saved=await versions.get(projectId,result.revision),next=createSourceEditor(saved.files),files=next.snapshot().files;
   if(saved.revision!==result.revision||Object.keys(before).length!==Object.keys(files).length||Object.keys(before).some(path=>!Object.hasOwn(files,path)||!selected.includes(path)&&before[path]!==files[path]))throw Error('Invalid SEO repair response');
   for(const path of selected){const old=before[path],updated=files[path],end=/<\/head\s*>/i.exec(old),newEnd=/<\/head\s*>/i.exec(updated);if(!end||!newEnd||old.slice(end.index)!==updated.slice(newEnd.index))throw Error('Invalid SEO repair response')}
   const payload=new TextEncoder().encode(JSON.stringify(Object.keys(files).sort().map(p=>[p,files[p]])));
   if(!globalThis.crypto?.subtle)throw Error('SEO integrity verification unavailable');
   const digest=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',payload)),x=>x.toString(16).padStart(2,'0')).join('');if(digest!==result.sourceDigest)throw Error('Invalid SEO repair response');
   const stored=checkedProjectMemory(saved.memory,{id:projectId,revision:result.revision,files});
   return ()=>{install(next);revision=result.revision;dirty=false;memory=stored;focus=stored?.focus??null}
  })
 },
 prepare(prompt){ready();if(dirty)throw Error('Unsaved changes');const r=regeneration,expected=revision;proposalServerRevision=null;return run(async()=>{await r.prepare(prompt,focus);return ()=>{proposalServerRevision=expected}})},
 restoreFocus(saved,expected){
  ready();if(memory?.focusManaged||dirty||regeneration.snapshot()||revision!==expected||!saved||!['section','card','page','filter'].includes(saved.kind)||typeof saved.path!=='string'||typeof saved.name!=='string'||!saved.name.trim()||saved.name.length>200||!Object.hasOwn(editor.snapshot().files,saved.path)||!saved.path.endsWith('.html'))return notify();
  if(typeof document==='undefined')return notify();
  const doc=parseInertSource(document,editor.snapshot().files[saved.path]),fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
  const headings=[...doc.querySelectorAll(saved.kind==='page'?'main h1':saved.kind==='card'?'main article h3':saved.kind==='filter'?'main section[data-xs-filter="1"] h2':'main section h2')].filter(e=>fold(e.textContent)===fold(saved.name));
  if(headings.length===1)focus={kind:saved.kind,path:saved.path,name:saved.name};return notify();
 },
 clearFocus(){ready();if(regeneration.snapshot())throw Error('Proposal pending');if(memory&&typeof versions.clearFocus==='function'){
  const projectId=id,expected=revision,files=editor.snapshot().files;return run(async()=>{const result=await versions.clearFocus(projectId,expected);if(result.revision!==expected)throw Error('Revision conflict');const stored=checkedProjectMemory(result.memory,{id:projectId,revision:expected,files});if(!stored||stored.focus!==null)throw Error('Invalid project memory');return ()=>{memory=stored;focus=null}});
 }focus=null;return notify()},
 reject(){ready();regeneration.reject();proposalServerRevision=null;return notify()},
 accept(expected){ready();if(regeneration.snapshot()?.qualityVerification)throw Error('Proposal verification required');install(regeneration.accept(expected));dirty=true;return notify()},
 acceptAndSave(expected,verification){
  ready();const pending=regeneration.snapshot();
  if(dirty||!pending||pending.baseRevision!==expected||editor.snapshot().revision!==expected||proposalServerRevision!==revision)throw Error('Revision conflict');
  if(pending.qualityVerification&&!proposalQualityPassed(pending,id,revision,verification))throw Error('Proposal verification required');
  const projectId=id,serverRevision=revision,next=createSourceEditor(pending.files);
  return run(async()=>{const result=await versions.save(projectId,pending.files,serverRevision,pending.proposalId,verification?.qualityReceipt);if(result.revision!==serverRevision+1)throw Error('Invalid saved revision');const stored=checkedProjectMemory(result.memory,{id:projectId,revision:result.revision,files:pending.files});if(pending.developmentCycle&&stored?.lastChange?.development?.candidateDigest!==pending.developmentCycle.candidateDigest)throw Error('Saved development evidence unavailable');return ()=>{install(next);memory=stored;focus=stored?stored.focus:pending.focus??null;revision=result.revision;dirty=false}});
 },
 async history(){ready();const projectId=id,expected=revision;const result=await versions.list(projectId);if(id!==projectId||revision!==expected||result.revision!==expected||!Array.isArray(result.versions))throw Error('Revision conflict');return result.versions.map(v=>v.revision).filter(v=>Number.isSafeInteger(v)&&v>0&&v<=expected).sort((a,b)=>b-a)},
 restoreSavedVersion(target){
  ready();if(dirty||regeneration.snapshot()||typeof versions.restore!=='function'||!Number.isSafeInteger(target)||target<1||target>=revision)throw Error('Invalid restore');
  const projectId=id,expected=revision;
  return run(async()=>{const result=await versions.restore(projectId,target,expected);if(result.revision!==expected+1)throw Error('Invalid saved revision');const restored=await versions.get(projectId,result.revision);const next=createSourceEditor(restored.files),stored=checkedProjectMemory(restored.memory,{id:projectId,revision:result.revision,files:restored.files});return ()=>{install(next);revision=result.revision;dirty=false;memory=stored;focus=stored?.focus??null}});
 }
 });
}
