// V9.8: bounded, read-only diagnosis of the exact source revision.
// Existing validation and canonical contract checks remain authoritative.
// Never send raw source, exception stacks, credentials, or customer data.
import {Script} from 'node:vm';
import {diagnoseWebsite} from './automatic-repair.mjs';
import {validateProject} from './quality.mjs';
import {createTransferBehaviorPlan} from './transfer-behavior.mjs';
const filepath=p=>typeof p==='string'&&p.length<=220&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(html|css|js)$/.test(p);
const safeCode=c=>typeof c==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(c);
const lineAt=(source,index)=>1+(source.slice(0,index).match(/\n/g)?.length??0);
const safeReference=s=>typeof s==='string'&&s.length<=220&&/^(?:\.\.\/|\.\/)*(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:html|css|js)(?:#[a-zA-Z0-9_-]+)?$/.test(s);
function locate(files,f,validation){
 const source=files[f.path];if(typeof source!=='string')return {};
 if(f.code==='invalid_script_syntax'&&f.path.endsWith('.js')){
  try{new Script(source,{filename:'xsus-diagnostic.js'})}catch(e){const line=Number(/^xsus-diagnostic\.js:(\d+)/.exec(String(e.stack??''))?.[1]);if(Number.isSafeInteger(line)&&line>0&&line<=100000)return {line}}
 }
 // Reference location is emitted only where a single exact local reference
 // is identified in the actual saved source. Missing assets have no line.
 const ref=validation.errors.filter(e=>e.path===f.path&&e.code==='MISSING_TARGET'&&safeReference(e.target));
 if(['MISSING_TARGET','missing_link','missing_script','missing_stylesheet'].includes(f.code)&&ref.length===1){
  const target=ref[0].target,quoted=['"'+target+'"',"'"+target+"'"],matches=quoted.flatMap(q=>{const found=[];let from=0;while(true){const i=source.indexOf(q,from);if(i<0)break;found.push(i);from=i+q.length}return found});
  if(matches.length===1)return {line:lineAt(source,matches[0]),reference:target};
  return {reference:target};
 }
 return {};
}
export function diagnoseSavedRevision(files,sourceRevision){
 if(!Number.isSafeInteger(sourceRevision)||sourceRevision<0)throw Error('Invalid diagnostic revision');
 const rows=[],seen=new Set(),add=f=>{const k=[f.path,f.code,f.component??'',f.target??''].join('|');if(!seen.has(k)&&filepath(f.path)&&safeCode(f.code)){seen.add(k);rows.push(f)}};
 let complete=true;
 try{const validation=validateProject(files),staticReport=diagnoseWebsite(files);for(const f of staticReport.findings)add({stage:'source',path:f.path,code:f.code,...locate(files,f,validation)})}catch{complete=false}
 try{for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  const plan=createTransferBehaviorPlan(files,path);
  for(const edge of plan?.edges??[])if(edge.inconclusive&&edge.search)add({stage:'planning',path,code:'transfer_no_valid_witness',component:edge.source,target:edge.path,peer:edge.target,search:edge.search});
 }}catch{complete=false}
 rows.sort((a,b)=>a.path.localeCompare(b.path)||a.stage.localeCompare(b.stage)||a.code.localeCompare(b.code));
 return {version:1,sourceRevision,method:'saved-source-and-finite-transfer-search',complete,findingCount:rows.length,findings:rows.slice(0,100),truncated:rows.length>100};
}
