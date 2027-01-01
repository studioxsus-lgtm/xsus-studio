import {recoverComponentControls} from './component-control-repair.mjs?v=167';
import {tableSortScript} from './table-sort-preview-runtime.mjs?v=62';
import {componentRepairCodes,componentRepairTypes,componentLink,checkComponentRepair} from './component-repair-contract.mjs?v=152';
import {recoverProgramControls} from './program-control-repair.mjs?v=142';
import {recoverTransferAnchor} from './transfer-repair-contract.mjs?v=126';
import {validTransferDefinitions} from './typed-transfer-runtime.mjs?v=124';
import {hasTypedInputs,typedProgramCss} from './program-input-domain.mjs?v=120';
import {compileProgramArtifact} from './program-preview-runtime.mjs?v=155';
import {programLayoutCss} from './program-edit-contract.mjs?v=155';
export const generatedRepairCodes=['repair-program-definition','repair-program-transfer-link','repair-program-controls','repair-program-runtime','repair-program-reference','repair-program-style-reference','repair-program-style','repair-collection-definition','repair-collection-identity',...componentRepairCodes,'repair-configurator-controls','repair-wizard-controls','repair-table-controls','repair-faq-controls'];
// Exact mirror of the known base program stylesheet; no raw source JS is run.
export const programCss='\n.xs-program{min-width:0;max-width:100%;overflow-wrap:anywhere}.xs-program-inputs,.xs-program-results{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem;margin-block:1rem}.xs-program-inputs label{display:grid;gap:.45rem;min-width:0}.xs-program-inputs input{width:100%;min-width:0;min-height:44px;padding:.7rem;font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--accent);border-radius:.5rem}.xs-program-results article{padding:1rem;border-inline-start:4px solid var(--accent);min-width:0}.xs-program-results output{display:block;font-size:clamp(1.25rem,3vw,2rem);font-weight:bold;overflow-wrap:anywhere}@media(max-width:640px){.xs-program-inputs,.xs-program-results{grid-template-columns:1fr}}';
const visible=html=>html.replace(/<!--[\s\S]*?-->|<(script|style|template|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length));
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const scriptTags=html=>[...html.replace(/<!--[\s\S]*?-->/g,m=>' '.repeat(m.length)).matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)];
const sourcePath=(path,src)=>{const a=path.split('/').slice(0,-1);for(const x of src.split('/')){if(!x||x==='.')continue;if(x==='..'){if(!a.length)return null;a.pop()}else a.push(x)}return a.join('/')};
const expectedLink=path=>'<script src="'+'../'.repeat(path.split('/').length-1)+'xs-program.js" defer></script>';
const reservedLinks=(html,path)=>scriptTags(html).filter(m=>{const open=m[0].match(/^<script\b[^>]*>/i)?.[0]??'',s=/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i.exec(open);return s&&sourcePath(path,s[1]??s[2])?.toLowerCase()==='xs-program.js'});
const reservedStyles=(html,path)=>[...visible(html).matchAll(/<link\b[^>]*>/gi)].filter(m=>{const s=/\bhref="([^"]+)"/i.exec(m[0]);return /\brel="stylesheet"/i.test(m[0])&&s&&sourcePath(path,s[1])?.toLowerCase()==='design.css'});
function blockFor(html,f,reference=html){
 if(f.code==='repair-collection-identity'){
  const target=blockFor(reference,{...f,code:'repair-collection-definition'}),expected=slot(target[0],'id');
  const matches=[...visible(html).matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)].filter(b=>slot(b[0],'id').skeleton===expected.skeleton);
  if(matches.length!==1)throw Error();return matches[0]
 }
 const attr=['repair-program-definition','repair-program-transfer-link','repair-program-controls','repair-configurator-controls','repair-wizard-controls','repair-table-controls','repair-faq-controls'].includes(f.code)?'aria-labelledby':'id';
 const matches=[...visible(html).matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)].filter(b=>b[0].match(/^<section\b[^>]*>/i)?.[0].includes(attr+'="'+f.componentId+'"'));
 if(matches.length!==1)throw Error();return matches[0]
}
function slot(block,name){
 const opening=block.match(/^<section\b[^>]*>/i)?.[0]??'',matches=[...opening.matchAll(new RegExp(' '+name+'="([^"]*)"','g'))];if(matches.length>1)throw Error();const m=matches[0];
 return m?{skeleton:block.slice(0,m.index)+block.slice(m.index+m[0].length),value:m[1]}:{skeleton:block,value:null};
}
function scanPrograms(files){
 const records=[];for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  const html=files[path],masked=visible(html),markers=[...masked.matchAll(/\bdata-xs-program\s*=/gi)].length,blocks=[...masked.matchAll(/<section\b[^>]*\bdata-xs-program="([^"]*)"[^>]*>[\s\S]*?<\/section>/gi)];
  if(markers!==blocks.length||blocks.length>4)throw Error();
  if(markers){const refs=reservedLinks(html,path);if(refs.length!==1||refs[0][0]!==expectedLink(path)||reservedStyles(html,path).length!==1)throw Error()}
  for(const b of blocks){const id=/\baria-labelledby="(xs-program-[1-9][0-9]*)"/.exec(b[0])?.[1],graph=JSON.parse(decode(b[1]));
   if(!id||!Array.isArray(graph.inputs)||graph.inputs.length>8||!Array.isArray(graph.outputs)||graph.outputs.length>6)throw Error();records.push({id,path,graph})}
 }
 if(records.length>4||new Set(records.map(r=>r.id)).size!==records.length||!validTransferDefinitions(records)||records.length&&files['xs-program.js']!==compileProgramArtifact(records))throw Error();
 return records;
}
function strip(html,path,fixes,reference){
 const edits=[];for(const f of fixes.filter(x=>['repair-program-definition','repair-program-transfer-link','repair-program-controls','repair-collection-definition','repair-collection-identity','repair-configurator-controls','repair-wizard-controls','repair-table-controls','repair-faq-controls'].includes(x.code))){const b=blockFor(html,f,reference);edits.push({index:b.index,length:b[0].length,replacement:'__XSUS_REPAIR_'+f.componentId+'__'})}
 if(fixes.some(f=>f.code==='repair-program-reference'))for(const m of reservedLinks(html,path))edits.push({index:m.index,length:m[0].length,replacement:''});
 for(const t of componentRepairTypes)if(fixes.some(f=>f.code==='repair-'+t.kind+'-reference')){const expected=componentLink(path,t),index=html.indexOf(expected);if(index>=0)edits.push({index,length:expected.length,replacement:''})}
 if(fixes.some(f=>f.code==='repair-program-style-reference'))for(const m of reservedStyles(html,path))edits.push({index:m.index,length:m[0].length,replacement:''});
 for(const e of edits.sort((a,b)=>b.index-a.index))html=html.slice(0,e.index)+e.replacement+html.slice(e.index+e.length);return html;
}
// Server independently derives the exact candidate from authenticated history.
// This browser-side check additionally restricts paths, definition slots, known
// runtime JS, complete CSS additions and required quality verification.
export function checkedGeneratedRepair(report,before,after){
 const fixes=Array.isArray(report?.fixes)?report.fixes.filter(f=>generatedRepairCodes.includes(f?.code)):[];
 if(!fixes.length){if(report?.generatedRecovery!==undefined)throw Error('Invalid generated repair evidence');return false}
 try{
  if(report.generatedRecovery!==true)throw Error();
  const records=scanPrograms(after);
  if(records.length&&(!after['design.css']?.includes(programCss)||records.some(r=>r.graph.layout)&&!after['design.css']?.includes(programLayoutCss)||records.some(r=>hasTypedInputs(r.graph))&&!after['design.css']?.includes(typedProgramCss)))throw Error();
  for(const f of fixes){
   if(componentRepairCodes.includes(f.code)){if(!checkComponentRepair(f,before,after))throw Error()}
   else if(f.code==='repair-program-definition'||f.code==='repair-collection-definition'){
    const program=f.code==='repair-program-definition',name=program?'data-xs-program':'data-xs-collection';
    if(typeof f.componentId!=='string'||!(program?/^xs-program-[1-9][0-9]*$/:/^xs-collection-[a-f0-9]{24}$/).test(f.componentId)||!f.path.endsWith('.html'))throw Error();
    const old=slot(blockFor(before[f.path],f)[0],name),next=slot(blockFor(after[f.path],f)[0],name);
    if(old.skeleton!==next.skeleton||old.value===next.value||next.value===null)throw Error();
    JSON.parse(decode(next.value));
   }else if(f.code==='repair-program-transfer-link'){
    const record=records.find(r=>r.id===f.componentId&&r.path===f.path);
    if(!record||record.graph.link?.direction!=='send')throw Error();
    const old=blockFor(before[f.path],f)[0],next=blockFor(after[f.path],f)[0];
    const declaration=slot(next,'data-xs-program');if(JSON.stringify(JSON.parse(decode(declaration.value)))!==JSON.stringify(record.graph))throw Error();
    if(recoverTransferAnchor(old,next,record.graph)?.block!==next)throw Error();
   }else if(f.code==='repair-program-controls'){
    const record=records.find(r=>r.id===f.componentId&&r.path===f.path);
    if(!record||before['xs-program.js']!==after['xs-program.js'])throw Error();
    const old=blockFor(before[f.path],f)[0],next=blockFor(after[f.path],f)[0];
    if(recoverProgramControls(old,next,record.graph)?.block!==next)throw Error();
   }else if(['repair-table-controls','repair-faq-controls'].includes(f.code)){
    const kind=f.code==='repair-table-controls'?'table':'faq';
    if(!/^xs-component-[1-9][0-9]?$/.test(f.componentId)||!f.path.endsWith('.html'))throw Error();
    if(kind==='table'&&(after['xs-table-sort.js']!==tableSortScript||Object.hasOwn(before,'xs-table-sort.js')&&before['xs-table-sort.js']!==tableSortScript))throw Error();
    const old=blockFor(before[f.path],f)[0],next=blockFor(after[f.path],f)[0],repair=recoverComponentControls(old);
    if(!repair||repair.id!==f.componentId||repair.kind!==kind||repair.block!==next)throw Error();
   }else if(['repair-configurator-controls','repair-wizard-controls'].includes(f.code)){
    const kind=f.code==='repair-configurator-controls'?'configurator':'wizard',type=componentRepairTypes.find(t=>t.kind===kind);
    if(!/^xs-component-[1-9][0-9]?$/.test(f.componentId)||!f.path.endsWith('.html')||after[type.file]!==type.script||!after['design.css']?.includes(type.css)||Object.hasOwn(before,type.file)&&before[type.file]!==type.script)throw Error();
    const old=blockFor(before[f.path],f)[0],next=blockFor(after[f.path],f)[0],repair=recoverComponentControls(old);
    if(!repair||repair.id!==f.componentId||repair.kind!==kind||repair.block!==next)throw Error();
   }else if(f.code==='repair-collection-identity'){
    if(typeof f.componentId!=='string'||!/^xs-collection-[a-f0-9]{24}$/.test(f.componentId)||!f.path.endsWith('.html'))throw Error();
    const old=slot(blockFor(before[f.path],f,after[f.path])[0],'id'),next=slot(blockFor(after[f.path],f)[0],'id');
    if(old.skeleton!==next.skeleton||old.value===next.value||next.value!==f.componentId)throw Error();
   }else if(f.componentId!==undefined)throw Error();
   else if(f.code==='repair-program-runtime'){if(f.path!=='xs-program.js'||!records.length||before[f.path]===after[f.path])throw Error()}
   else if(['repair-program-reference','repair-program-style-reference'].includes(f.code)){if(!records.some(r=>r.path===f.path)||!f.path.endsWith('.html')||before[f.path]===after[f.path])throw Error()}
   else if(f.code==='repair-program-style'){
    if(f.path!=='design.css'||typeof before[f.path]!=='string'||!records.length)throw Error();
    if(before[f.path]===after[f.path])throw Error();
   }
  }
  if(fixes.some(f=>f.code==='repair-program-style'||componentRepairTypes.some(t=>f.code==='repair-'+t.kind+'-style'))){
   let expected=before['design.css'];if(typeof expected!=='string')throw Error();
   if(fixes.some(f=>f.code==='repair-program-style')){if(!expected.includes(programCss))expected+=programCss;if(records.some(r=>r.graph.layout)&&!expected.includes(programLayoutCss))expected+=programLayoutCss;if(records.some(r=>hasTypedInputs(r.graph))&&!expected.includes(typedProgramCss))expected+=typedProgramCss}
   for(const t of componentRepairTypes)if(fixes.some(f=>f.code==='repair-'+t.kind+'-style'))expected+=t.css;
   if(expected!==after['design.css']||expected===before['design.css'])throw Error();
  }
  for(const path of new Set(fixes.filter(f=>f.path.endsWith('.html')).map(f=>f.path))){
   const pageFixes=fixes.filter(f=>f.path===path);
   if(!report.fixes.some(f=>f.path===path&&!generatedRepairCodes.includes(f.code))&&strip(before[path],path,pageFixes,after[path])!==strip(after[path],path,pageFixes,after[path]))throw Error();
  }
  return true;
 }catch{throw Error('Invalid generated repair evidence')}
}
