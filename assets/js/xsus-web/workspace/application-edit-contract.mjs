import {isolatedApplicationPrograms,programEditKinds} from './program-edit-contract.mjs?v=163';
import {checkedCoordinatedEdit} from './coordinated-edit.mjs?v=158';
const sorted=a=>[...a].sort();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const allowedPage=new Set(['page-style','add-section','section-text','section-layout','link-button','button-label','headline','text','title','legacy-title','card-text','card-style','section-style','card-title','component-configurator-base','component-configurator-price','component-configurator-add','component-configurator-remove','component-configurator-rename','component-configurator-limits']);
export function checkedApplicationEdit(raw,before,after,operations){
 if(raw===undefined)return null;
 try{
  if(!raw||raw.version!==1||!Array.isArray(operations)||operations.length>8||!Number.isSafeInteger(raw.programOperationCount)||raw.programOperationCount<1||raw.programOperationCount>=operations.length||!same(sorted(Object.keys(before)),sorted(Object.keys(after))))throw Error();
  const programOperations=operations.slice(0,raw.programOperationCount),pageOperations=operations.slice(raw.programOperationCount);
  if(!programOperations.every(o=>programEditKinds.includes(o.kind))||!pageOperations.every(o=>allowedPage.has(o.kind)))throw Error();
  const intermediate=isolatedApplicationPrograms(raw.programEdit,before,after,programOperations);
  const page=checkedCoordinatedEdit(raw.pageEdit,intermediate.files,after,pageOperations);
  if(!intermediate.program||!page)throw Error();
  const changed=sorted(Object.keys(before).filter(p=>before[p]!==after[p])),changedPages=changed.filter(p=>p.endsWith('.html')),preservedPages=sorted(Object.keys(before).filter(p=>p.endsWith('.html')&&!changedPages.includes(p))),sharedPaths=changed.filter(p=>!p.endsWith('.html'));
  if(!same(raw.changedPages,changedPages)||!same(raw.preservedPages,preservedPages)||!same(raw.sharedPaths,sharedPaths)||!same(sorted(new Set(operations.map(o=>o.path))),changedPages))throw Error();
  // Reuse the current review UI with a single combined, accurate footprint.
  return {programEdit:intermediate.program,coordinatedEdit:{version:1,groups:[{step:1,operations:programOperations},...page.groups.map((g,i)=>({step:i+2,operations:g.operations}))],changedPages,preservedPages,sharedPaths}};
 }catch{throw Error('Invalid application edit proposal')}
}
