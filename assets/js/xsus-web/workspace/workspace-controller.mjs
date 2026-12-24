import {createSourceEditor} from './source-editor.mjs';
import {createRegeneration} from './regeneration.mjs?v=25';
export function createWorkspaceController({versions,propose}={}){
 if(!versions||['list','get','save'].some(k=>typeof versions[k]!=='function')||typeof propose!=='function')throw TypeError('Invalid workspace adapters');
 let editor=null,regeneration=null,id=null,revision=0,dirty=false,busy=false,epoch=0,proposalServerRevision=null;
 const listeners=new Set();
 const snapshot=()=>({id,revision,dirty,busy,source:editor?.snapshot()??null,proposal:regeneration?.snapshot()??null});
 function notify(){for(const fn of listeners)try{fn(snapshot())}catch{}return snapshot()}
 function ready(){if(busy||!editor)throw Error('Workspace unavailable')}
 function install(next){editor=next;regeneration=createRegeneration({editor,propose});proposalServerRevision=null}
 async function run(work){if(busy)throw Error('Operation in progress');const e=epoch;busy=true;notify();try{const apply=await work();if(e!==epoch)throw Error('Session changed');apply()}finally{if(e===epoch){busy=false;notify()}}return snapshot()}
 return Object.freeze({
 snapshot,
 subscribe(fn){if(typeof fn!=='function'||listeners.size>=100)throw TypeError('Invalid subscriber');listeners.add(fn);return ()=>listeners.delete(fn)},
 reset(){epoch++;editor=null;regeneration=null;id=null;revision=0;dirty=false;busy=false;proposalServerRevision=null;return notify()},
 open(projectId,initial){if(dirty)throw Error('Unsaved changes');if(typeof projectId!=='string'||!projectId)throw TypeError('Invalid project');return run(async()=>{const history=await versions.list(projectId);if(!Number.isSafeInteger(history.revision)||history.revision<0)throw Error('Invalid history');const files=history.revision?(await versions.get(projectId,history.revision)).files:initial;const next=createSourceEditor(files);return ()=>{id=projectId;revision=history.revision;dirty=!revision;install(next)}})},
 edit(method,...args){ready();if(!['update','add','remove','undo','redo'].includes(method))throw TypeError('Invalid edit');editor[method](...args);regeneration.reject();proposalServerRevision=null;dirty=true;return notify()},
 save(){ready();const projectId=id,expected=revision,files=editor.snapshot().files;return run(async()=>{const result=await versions.save(projectId,files,expected);if(result.revision!==expected+1)throw Error('Invalid saved revision');return ()=>{revision=result.revision;dirty=false;regeneration.reject();proposalServerRevision=null}})},
 replaceAndSave(files,expectedSource,expectedRevision){
  ready();if(dirty||regeneration.snapshot()||editor.snapshot().revision!==expectedSource||revision!==expectedRevision)throw Error('Revision conflict');
  const next=createSourceEditor(files),projectId=id,serverRevision=revision;
  return run(async()=>{const result=await versions.save(projectId,next.snapshot().files,serverRevision);if(result.revision!==serverRevision+1)throw Error('Invalid saved revision');return ()=>{install(next);revision=result.revision;dirty=false}})
 },
 prepare(prompt){ready();if(dirty)throw Error('Unsaved changes');const r=regeneration,expected=revision;proposalServerRevision=null;return run(async()=>{await r.prepare(prompt);return ()=>{proposalServerRevision=expected}})},
 reject(){ready();regeneration.reject();proposalServerRevision=null;return notify()},
 accept(expected){ready();install(regeneration.accept(expected));dirty=true;return notify()},
 acceptAndSave(expected){
  ready();const pending=regeneration.snapshot();
  if(dirty||!pending||pending.baseRevision!==expected||editor.snapshot().revision!==expected||proposalServerRevision!==revision)throw Error('Revision conflict');
  const projectId=id,serverRevision=revision,next=createSourceEditor(pending.files);
  return run(async()=>{const result=await versions.save(projectId,pending.files,serverRevision);if(result.revision!==serverRevision+1)throw Error('Invalid saved revision');return ()=>{install(next);revision=result.revision;dirty=false}});
 },
 async history(){ready();const projectId=id,expected=revision;const result=await versions.list(projectId);if(id!==projectId||revision!==expected||result.revision!==expected||!Array.isArray(result.versions))throw Error('Revision conflict');return result.versions.map(v=>v.revision).filter(v=>Number.isSafeInteger(v)&&v>0&&v<=expected).sort((a,b)=>b-a)},
 restoreSavedVersion(target){
  ready();if(dirty||regeneration.snapshot()||typeof versions.restore!=='function'||!Number.isSafeInteger(target)||target<1||target>=revision)throw Error('Invalid restore');
  const projectId=id,expected=revision;
  return run(async()=>{const result=await versions.restore(projectId,target,expected);if(result.revision!==expected+1)throw Error('Invalid saved revision');const restored=await versions.get(projectId,result.revision);const next=createSourceEditor(restored.files);return ()=>{install(next);revision=result.revision;dirty=false}});
 }
 });
}



