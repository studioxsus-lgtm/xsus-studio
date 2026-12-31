import {validWorkflowCondition,workflowConditionMatches} from './workflow-condition.mjs';
// A destination collection declares exactly one predecessor reference and a
// bounded field mapping. Approval creates one pending successor, never an
// automatic approval, arbitrary code execution, payment or external request.
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const key=v=>typeof v==='string'&&/^[a-z][a-z0-9_]{0,23}$/.test(v);
const input=f=>!['computed','lookup'].includes(f.type);
export function workflowSource(schema){return schema.workflow?schema.fields.find(f=>f.key===schema.workflow.via&&f.type==='reference')?.target:null}
export function validWorkflow(schema){
 const w=schema.workflow;
 if(schema.access!=='private'||!exact(w,['via','mappings',...(w&&Object.hasOwn(w,'condition')?['condition']:[])])||w.condition!==undefined&&!validWorkflowCondition(w.condition)||!key(w.via)||!schema.unique.includes(w.via)||!schema.fields.some(f=>f.key===w.via&&f.type==='reference'&&f.required)||!Array.isArray(w.mappings)||w.mappings.length>7||new Set(w.mappings.map(m=>m?.to)).size!==w.mappings.length)return false;
 return w.mappings.every(m=>exact(m,['to','from'])&&key(m.to)&&key(m.from)&&m.to!==w.via&&schema.fields.some(f=>f.key===m.to&&input(f)))&&schema.fields.filter(f=>input(f)&&f.required&&f.key!==w.via).every(f=>w.mappings.some(m=>m.to===f.key));
}
function compatible(to,from){
 if(!from||to.required&&!from.required)return false;
 if(to.type==='decimal'&&['integer','decimal','computed','lookup'].includes(from.type))return true;
 if(to.type!==from.type)return false;
 if(to.type==='reference')return to.target===from.target&&to.display===from.display;
 if(to.type==='choice')return from.options.every(x=>to.options.includes(x));
 return input(to)
}
export function validWorkflowRelation(schema,source){
 if(!schema.workflow)return true;
 return !!source&&validWorkflow(schema)&&(schema.workflow.condition===undefined||validWorkflowCondition(schema.workflow.condition,source))&&schema.workflow.mappings.every(m=>compatible(schema.fields.find(f=>f.key===m.to),source.fields.find(f=>f.key===m.from)));
}
export function workflowPayload(schema,sourceSchema,sourceRow){
 if(!validWorkflowRelation(schema,sourceSchema)||sourceRow?.status!=='approved'||!workflowConditionMatches(schema.workflow.condition,sourceRow.values))throw Error('Workflow source unavailable');
 const values=Object.create(null);values[schema.workflow.via]=sourceRow.id;
 for(const {to,from} of schema.workflow.mappings){if(!Object.hasOwn(sourceRow.values,from))throw Error('Workflow source unavailable');values[to]=sourceRow.values[from]}
 return values
}
