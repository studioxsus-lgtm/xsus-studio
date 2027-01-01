import {recoverComponentControls} from './component-control-repair.mjs';
import {componentState} from './component-synthesis.mjs';
import {configuratorScript} from './configurator-component.mjs';
import {wizardScript} from './wizard-component.mjs';
import {tableSortScript} from './table-sort-runtime.mjs';
export const controlRepairCodes=Object.freeze(['repair-configurator-controls','repair-wizard-controls','repair-table-controls','repair-faq-controls']);
const visible=html=>html.replace(/<!--[\s\S]*?-->|<(script|style|template|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length));
export function restoreComponentControls(original){
 const failed=()=>({files:{...original},changes:[]});
 try{
  const files={...original},changes=[],paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  for(const path of paths){
   const html=files[path],edits=[];
   for(const m of visible(html).matchAll(/<section\b[^>]*\bdata-xs-component="(?:configurator|wizard|table|faq)"[^>]*>[\s\S]*?<\/section>/g)){
    const before=html.slice(m.index,m.index+m[0].length),r=recoverComponentControls(before);if(!r)continue;
    const runtime={configurator:configuratorScript,wizard:wizardScript,table:tableSortScript}[r.kind],filename=r.kind==='table'?'xs-table-sort.js':'xs-'+r.kind+'.js';
    if(runtime&&Object.hasOwn(original,filename)&&original[filename]!==runtime)return failed();
    edits.push({index:m.index,length:before.length,block:r.block,code:'repair-'+r.kind+'-controls',componentId:r.id,path});
   }
   for(const e of edits.sort((a,b)=>b.index-a.index)){files[path]=files[path].slice(0,e.index)+e.block+files[path].slice(e.index+e.length);changes.push({path,code:e.code,componentId:e.componentId})}
  }
  if(!changes.length||paths.some(path=>!componentState(files,path,{definitionOnly:true}).ok)||new Set(changes.map(c=>c.path+'|'+c.componentId)).size!==changes.length)return failed();
  return {files,changes};
 }catch{return failed()}
}
