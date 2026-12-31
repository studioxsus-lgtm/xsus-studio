import {restoreComponentControls,controlRepairCodes} from './component-control-recovery.mjs';
import {diagnoseComponentRuntimes,repairComponentRuntimes,componentRepairCodes} from './component-runtime-repair.mjs';
// Evidence-bound repairs for generated program graphs and backend schemas.
// Definitions are recovered only from a prior canonical block whose OTHER
// bytes match exactly. A valid newer declaration is never silently reverted.
import {recoverProgramControls} from './program-control-repair.mjs';
import {recoverTransferAnchor} from './transfer-repair-contract.mjs';
import {readProgramPage,programMarkup,programState,programOrder,programScriptReferences,programStyleReferences,compileProgramArtifact,programCss,programLayoutCss,typedProgramCss,hasTypedInputs} from './program-source.mjs';
import {collectionPageState,collectionSourceState,validCollectionSchema} from './collection-source.mjs';
import {balancedCss} from './quality-audit.mjs';
const paths=files=>Object.keys(files).filter(p=>p.endsWith('.html')).sort();
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const visible=html=>html.replace(/<!--[\s\S]*?-->|<(script|style|template|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length));
const definitionSnapshot=files=>{
 const states=paths(files).map(path=>({path,...readProgramPage(files,path,{definitionOnly:true})})),records=states.flatMap(s=>s.records.map(r=>({...r,path:s.path})));return {states,records,ok:states.every(s=>s.ok)&&records.length<=4&&new Set(records.map(r=>r.id)).size===records.length};
};
export const generatedRepairCodes=Object.freeze(['repair-program-definition','repair-program-transfer-link','repair-program-controls','repair-program-runtime','repair-program-reference','repair-program-style-reference','repair-program-style','repair-collection-definition','repair-collection-identity',...componentRepairCodes,...controlRepairCodes]);
function slot(block,attribute){
 const open=block.match(/^<section\b[^>]*>/i)?.[0];if(!open)return null;
 const matches=[...open.matchAll(new RegExp(' '+attribute+'="([^"]*)"','g'))];
 if(matches.length>1)return null;
 if(!matches.length)return {skeleton:block,value:null};
 const m=matches[0];return {skeleton:block.slice(0,m.index)+block.slice(m.index+m[0].length),value:m[1]};
}
function hasValidDeclaration(value,type){
 if(value===null)return false;
 try{const parsed=JSON.parse(decode(value));return type==='program'?!!programOrder(parsed):validCollectionSchema(parsed)}catch{return false}
}
function recoverDefinitions(files,prior){
 const changed=[],candidate={...files},oldProgram=definitionSnapshot(prior),oldCollections=collectionSourceState(prior);
 if(!oldProgram.ok||oldProgram.states.some(s=>!programState(prior,s.path).ok)||!oldCollections.ok)return {files:candidate,changes:[]};
 const records=[...oldProgram.records.map(r=>({...r,type:'program',attribute:'data-xs-program',identity:'aria-labelledby="'+r.id+'"'})),...oldCollections.records.map(r=>({...r,type:'collection',attribute:'data-xs-collection',identity:'id="xs-collection-'+r.id+'"'}))];
 for(const path of paths(files)){
  const source=files[path],blocks=[...visible(source).matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)],edits=[];
  for(const record of records.filter(r=>r.path===path)){
   const current=blocks.filter(b=>b[0].match(/^<section\b[^>]*>/i)?.[0].includes(record.identity));
   // An intact declaration with only its derived ID missing or damaged
   // can be restored when the entire remaining block matches saved history.
   // A changed but syntactically valid schema never matches this evidence.
   if(record.type==='collection'){
    const then=slot(record.block,'id'),matches=blocks.filter(b=>{const now=slot(b[0],'id');return now&&then&&now.skeleton===then.skeleton});
    if(matches.length===1){
     const b=matches[0],now=slot(b[0],'id');
     if(now.value!==then.value){edits.push({index:b.index,length:b[0].length,block:record.block,code:'repair-collection-identity',componentId:'xs-collection-'+record.id});continue}
    }
   }
   if(current.length!==1)continue;
   const b=current[0],now=slot(b[0],record.attribute),then=slot(record.block,record.attribute);
   // Exact skeleton equality disallows changes to title, inputs, outputs,
   // IDs, links, visible text, CSS classes and all other source bytes.
   if(!now||!then||now.skeleton!==then.skeleton||now.value===then.value||hasValidDeclaration(now.value,record.type))continue;
   edits.push({index:b.index,length:b[0].length,block:record.block,code:record.type==='program'?'repair-program-definition':'repair-collection-definition',componentId:record.type==='program'?record.id:'xs-collection-'+record.id});
  }
  for(const e of edits.sort((a,b)=>b.index-a.index)){candidate[path]=candidate[path].slice(0,e.index)+e.block+candidate[path].slice(e.index+e.length);changed.push({path,code:e.code,componentId:e.componentId})}
 }
 return {files:candidate,changes:changed};
}
// The entire block apart from the generated anchor must match the
// canonical interpretation of its own saved graph. Final reciprocal
// source, runtime and publication checks still have to succeed.
function restoreTransferAnchors(original){
 const files={...original},changes=[];
 for(const path of paths(original)){
  const source=original[path],lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(source)?.[1];if(!lang)continue;
  const edits=[];
  for(const b of visible(source).matchAll(/<section\b[^>]*\bdata-xs-program="([^"]*)"[^>]*>[\s\S]*?<\/section>/gi)){
   try{const graph=JSON.parse(decode(b[1])),id=/\baria-labelledby="(xs-program-[1-9][0-9]*)"/.exec(b[0])?.[1];if(!id||graph.link?.direction!=='send')continue;
    const canonical=programMarkup(graph,id,lang),current=source.slice(b.index,b.index+b[0].length),repair=recoverTransferAnchor(current,canonical,graph);
    if(repair)edits.push({index:b.index,length:current.length,block:repair.block,path,code:'repair-program-transfer-link',componentId:id});
   }catch{}
  }
  for(const e of edits.sort((a,b)=>b.index-a.index)){files[path]=files[path].slice(0,e.index)+e.block+files[path].slice(e.index+e.length);changes.push({path,code:e.code,componentId:e.componentId})}
 }
 return {files,changes};
}
// A derived control can be reconstructed only if ALL graphs still compile
// to the exact existing executable artifact. A changed graph/runtime or
// ambiguity is not evidence for a new business rule.
function restoreProgramControls(original){
 const files={...original},changes=[];
 for(const path of paths(original)){
  const source=original[path],lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(source)?.[1];if(!lang)continue;
  const edits=[];
  for(const b of visible(source).matchAll(/<section\b[^>]*\bdata-xs-program="([^"]*)"[^>]*>[\s\S]*?<\/section>/gi)){
   try{
    const graph=JSON.parse(decode(b[1])),id=/\baria-labelledby="(xs-program-[1-9][0-9]*)"/.exec(b[0])?.[1];if(!id)continue;
    const canonical=programMarkup(graph,id,lang),current=source.slice(b.index,b.index+b[0].length);
    if(recoverProgramControls(current,canonical,graph))edits.push({index:b.index,length:current.length,block:canonical,path,code:'repair-program-controls',componentId:id});
   }catch{}
  }
  for(const e of edits.sort((a,b)=>b.index-a.index)){files[path]=files[path].slice(0,e.index)+e.block+files[path].slice(e.index+e.length);changes.push({path,code:e.code,componentId:e.componentId})}
 }
 const defs=definitionSnapshot(files);
 if(!changes.length||!defs.ok||!defs.records.length||original['xs-program.js']!==compileProgramArtifact(defs.records))return {files:{...original},changes:[]};
 return {files,changes};
}
export function diagnoseGeneratedContracts(files){
 const result=[...diagnoseComponentRuntimes(files)],defs=definitionSnapshot(files),collections=collectionSourceState(files);
 for(const c of restoreComponentControls(files).changes)result.push({path:c.path,code:c.code==='repair-configurator-controls'?'configurator_controls_markup_invalid':'wizard_controls_markup_invalid'});
 for(const c of restoreProgramControls(files).changes)result.push({path:c.path,code:'program_controls_markup_invalid'});
 for(const c of restoreTransferAnchors(files).changes)result.push({path:c.path,code:'program_transfer_markup_invalid'});
 for(const s of defs.states){
  if(!s.ok)result.push({path:s.path,code:'program_definition_invalid'});
  else if(s.records.length){if(!programScriptReferences(files,s.path).linked)result.push({path:s.path,code:'program_reference_invalid'});if(!programStyleReferences(files,s.path).linked)result.push({path:s.path,code:'program_style_reference_invalid'})}
 }
 if(!defs.ok&&defs.states.every(s=>s.ok))result.push({path:defs.states.find(s=>s.records.length)?.path??'index.html',code:'program_definition_invalid'});
 if(defs.ok&&defs.records.length){
  const expected=compileProgramArtifact(defs.records);
  if(!Object.hasOwn(files,'xs-program.js'))result.push({path:'xs-program.js',code:'program_runtime_missing'});
  else if(files['xs-program.js']!==expected)result.push({path:'xs-program.js',code:'program_runtime_mismatch'});
  if(!files['design.css']?.includes(programCss)||defs.records.some(r=>r.graph.layout)&&!files['design.css']?.includes(programLayoutCss)||defs.records.some(r=>hasTypedInputs(r.graph))&&!files['design.css']?.includes(typedProgramCss))result.push({path:'design.css',code:'program_style_missing'});
 }
 if(!collections.ok){
  const local=paths(files).filter(p=>!collectionPageState(files[p]).ok);
  for(const path of local.length?local:['index.html'])result.push({path,code:'collection_definition_invalid'});
 }
 return result;
}
// Returns a fully valid generated-contract candidate OR the exact original
// files. Other source checks and publication QA remain the caller's gates.
export function repairGeneratedContracts(original,{history}={}){
 const fail=()=>({files:{...original},changes:[],historyUsed:false});
 try{
  const prior=history?.files,priorValid=!!prior&&Number.isSafeInteger(history.revision)&&history.revision>=1&&diagnoseGeneratedContracts(prior).length===0;
  const recovery=priorValid?recoverDefinitions(original,prior):{files:{...original},changes:[]},anchorRecovery=restoreTransferAnchors(recovery.files),controls=restoreProgramControls(anchorRecovery.files),files=controls.files,changes=[...recovery.changes,...anchorRecovery.changes,...controls.changes];let historyUsed=recovery.changes.length>0;
  if(new Set(changes.filter(c=>c.componentId).map(c=>c.path+'|'+c.componentId)).size!==changes.filter(c=>c.componentId).length)return fail();
  const defs=definitionSnapshot(files),collections=collectionSourceState(files);if(!defs.ok||!collections.ok)return fail();
  if(defs.records.length){
   const expected=compileProgramArtifact(defs.records);
   if(files['xs-program.js']!==expected){
    if(Object.hasOwn(files,'xs-program.js')){
     // Existing mismatched executable code is overwritten only when the
     // previous saved generated artifact proves the exact intended code OR
     // it is the unchanged old artifact of a valid newer declaration.
     if(!priorValid||!definitionSnapshot(prior).records.length||typeof prior['xs-program.js']!=='string'||(prior['xs-program.js']!==expected&&prior['xs-program.js']!==files['xs-program.js']))return fail();
     historyUsed=true;
    }
    files['xs-program.js']=expected;changes.push({path:'xs-program.js',code:'repair-program-runtime'});
   }
   for(const s of defs.states.filter(s=>s.records.length)){
    for(const [inspect,closing,code] of [[programScriptReferences,'</body>','repair-program-reference'],[programStyleReferences,'</head>','repair-program-style-reference']]){
     const state=inspect(files,s.path);if(state.linked)continue;
     if(state.references.some(r=>!r.repairable))return fail();
     let html=files[s.path];
     if(!state.references.length){
      const older=priorValid&&typeof prior[s.path]==='string'?inspect(prior,s.path):null,oldRef=older?.references?.length===1?older.references[0]:null;
      // Preserve exact historical placement if the entire remainder matches.
      if(oldRef?.canonical&&prior[s.path].slice(0,oldRef.index)+prior[s.path].slice(oldRef.index+oldRef.raw.length)===html)html=prior[s.path];
      else {if(code==='repair-program-style-reference'&&/<link\b[^>]*\brel="stylesheet"/i.test(visible(html)))return fail();if(html.split(closing).length!==2)return fail();html=html.replace(closing,()=>state.expected+closing)}
     }
     else for(const [i,r] of state.references.map((r,i)=>[i,r]).reverse())html=html.slice(0,r.index)+(i===0?state.expected:'')+html.slice(r.index+r.raw.length);
     files[s.path]=html;changes.push({path:s.path,code});
    }
   }
   if(typeof files['design.css']!=='string'||!balancedCss(files['design.css']))return fail();
   let css=files['design.css'];
   // Restore complete absent engine blocks, not modified custom styles.
   if(!css.includes(programCss)){if(css.includes('.xs-program{'))return fail();css+=programCss}
   if(defs.records.some(r=>r.graph.layout)&&!css.includes(programLayoutCss)){if(css.includes('/* XSUS generated program layout */'))return fail();css+=programLayoutCss}
   if(defs.records.some(r=>hasTypedInputs(r.graph))&&!css.includes(typedProgramCss)){if(css.includes('/* XSUS typed program inputs */'))return fail();css+=typedProgramCss}
   if(css!==files['design.css']){files['design.css']=css;changes.push({path:'design.css',code:'repair-program-style'})}
  }
  const restored=restoreComponentControls(files);Object.assign(files,restored.files);changes.push(...restored.changes);
  const componentRecovery=repairComponentRuntimes(files);Object.assign(files,componentRecovery.files);changes.push(...componentRecovery.changes);
  if(diagnoseGeneratedContracts(files).length)return fail();
  if(paths(files).some(path=>!programState(files,path).ok)||!collectionSourceState(files).ok)return fail();
  return {files,changes,historyUsed};
 }catch{return fail()}
}
