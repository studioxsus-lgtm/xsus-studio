// V9.7: independent finite scenario planner for canonical page handoffs.
// Every tested value is synthetic. A successful sender must emit the actual
// fragment from a native click; a fresh receiver consumes that same fragment.
import {programState,programOrder} from './program-source.mjs';
import {validProgramValue} from './program-input-domain.mjs';
import {evaluateCalculationOracle} from './calculation-behavior.mjs';
import {legacyTransferQA} from './program-transfer.mjs';
import {typedTransferQA} from './typed-transfer-runtime.mjs';

function samples(f){
 const d=f.domain;
 if(!d)return [2,7,0,1,-1,12,100];
 if(d.kind==='choice')return d.options.map(o=>o.value);
 return [...new Set([d.min,d.max,d.kind==='integer'?Math.floor((d.min+d.max)/2):(d.min+d.max)/2])];
}
function outputs(graph,values){
 const known=Object.assign(Object.create(null),values),display=Object.create(null);
 for(const n of programOrder(graph)){
  display[n.key]=evaluateCalculationOracle(n.program,known);
  known[n.key]=evaluateCalculationOracle(n.program,known,{raw:true})??NaN;
 }
 return display;
}
function vectors(a,b){
 const fields=a.graph.inputs,mapping=a.graph.link.mapping;
 const sets=fields.map(f=>{
  const targets=mapping.filter(m=>m.from===f.key).map(m=>b.graph.inputs.find(t=>t.key===m.to));
  const values=[...samples(f),...targets.flatMap(samples)];
  for(const t of targets){const d=t.domain;if(d&&d.kind!=='choice'&&f.domain&&f.domain.kind!=='choice'){const min=Math.max(d.min,f.domain.min),max=Math.min(d.max,f.domain.max);values.push(f.domain.kind==='integer'||d.kind==='integer'?Math.ceil(min):(min+max)/2)}}
  const good=[...new Set(values)].filter(n=>validProgramValue(f,n));
  return [...good.filter(n=>targets.every(t=>validProgramValue(t,n))),...good.filter(n=>targets.some(t=>!validProgramValue(t,n)))];
 });
 const make=(fn)=>Object.fromEntries(fields.map((f,i)=>[f.key,fn(sets[i],i)]));
 const rows=[make(s=>s[0])];
 for(let j=0;j<12;j++)rows.push(make((s,i)=>s[(i+j)%s.length]));
 for(let i=0;i<fields.length;i++)for(const n of sets[i])rows.push({...rows[0],[fields[i].key]:n});
 // Bounded mixed-domain search; lack of a witnessed valid handoff is not a pass.
 let combinations=[{}];
 for(let i=0;i<fields.length;i++)combinations=combinations.flatMap(row=>sets[i].map(n=>({...row,[fields[i].key]:n}))).slice(0,128);
 return [...new Map([...rows,...combinations].map(row=>[JSON.stringify(row),row])).values()];
}
export function createTransferBehaviorPlan(files,path){
 const local=programState(files,path);
 if(!local.ok||!local.records.some(r=>r.graph.link))return null;
 const all=Object.keys(files).filter(p=>p.endsWith('.html')).flatMap(p=>programState(files,p).records.map(r=>({...r,path:p})));
 const edges=[];
 for(const a of local.records.filter(r=>r.graph.link?.direction==='send')){
  const l=a.graph.link,b=all.find(r=>r.id===l.peer),accept=[],reject=[];let undefinedValues=0;
  if(!b)throw Error('Missing canonical transfer receiver');
  const extra=Object.fromEntries(b.graph.inputs.filter(f=>!l.mapping.some(m=>m.to===f.key)).map(f=>[f.key,samples(f)[0]]));
  const attempted=vectors(a,b);for(const values of attempted){
   const result=outputs(a.graph,values),mapped=Object.fromEntries(l.mapping.map(m=>[m.to,Object.hasOwn(values,m.from)?values[m.from]:result[m.from]===null?null:Number(result[m.from])]));
   if(Object.values(mapped).some(n=>n===null||!Number.isFinite(n))){undefinedValues++;continue}
   const params=new URLSearchParams([['xsus-transfer',l.binding],...Object.entries(mapped).map(([k,v])=>[k,String(v)])]),hash='#'+params.toString();
   const allowed=b.graph.inputs.filter(f=>Object.hasOwn(mapped,f.key)).every(f=>validProgramValue(f,mapped[f.key]));
   const item={values,hash,received:allowed?mapped:null,...(allowed?{extra,outputs:outputs(b.graph,{...mapped,...extra})}:{})};
   (allowed?accept:reject).push(item);
  }
  const scenarios=[...accept.slice(0,2),...reject.slice(0,1),{values:{},hash:null,received:null}];
  const invalid=f=>f.domain.kind==='choice'?1000000001:f.domain.min-1;
  const sourceField=a.graph.inputs.find(f=>f.domain);
  if(sourceField)scenarios.push({values:{...(accept[0]?.values??vectors(a,b)[0]),[sourceField.key]:invalid(sourceField)},hash:null,received:null,invalid:true});
  const targetField=b.graph.inputs.find(f=>f.domain&&l.mapping.some(m=>m.to===f.key));
  let search;
  if(!accept.length){
   // A bounded failed search is evidence of an unresolved handoff, never
   // a mathematical proof that every possible input is impossible.
   const example=reject[0],params=example?new URLSearchParams(example.hash.slice(1)):null;
   const field=params?b.graph.inputs.find(f=>params.has(f.key)&&!validProgramValue(f,Number(params.get(f.key)))):null;
   search={attempted:attempted.length,undefinedValues,receiverRejected:reject.length,...(field?{example:{field:field.key,value:Number(params.get(field.key)),domain:field.domain??null}}:{})};
  }
  edges.push({source:a.id,target:b.id,path:b.path,binding:l.binding,keys:l.mapping.map(m=>m.to),scenarios,inconclusive:accept.length===0,...(search?{search}:{}),...(targetField?{badReceiver:{key:targetField.key,value:invalid(targetField)}}:{})});
 }
 return {version:1,records:local.records.filter(r=>r.graph.link).map(r=>({id:r.id,direction:r.graph.link.direction,binding:r.graph.link.binding})),edges};
}

// A trusted script, inserted only in private batch QA. The source invokes
// the same transfer runtime that runs in the public page, in preview mode.
// Its emitted hash is forwarded by the host, not fabricated by this probe.
function browserTransferProbe(plan,run){
 const controls=box=>[...box.querySelectorAll('input[data-xs-program-input],select[data-xs-program-input]')];
 const fieldKey=e=>e.getAttribute('data-xs-program-input');
 const read=box=>Object.fromEntries(controls(box).map(e=>[fieldKey(e),e.value]));
 const set=(box,values)=>{for(const e of controls(box)){e.value=Object.hasOwn(values,fieldKey(e))?String(values[fieldKey(e)]):'';e.dispatchEvent(new Event('input',{bubbles:true}));if(e.tagName==='SELECT')e.dispatchEvent(new Event('change',{bubbles:true}))}};
 let used=false;
 addEventListener('message',e=>{
  const m=e.data;if(e.source!==parent||m?.type!=='xsus-transfer-qa-command'||used||!['send','receive'].includes(m.kind)||typeof m.channel!=='string'||! /^[a-f0-9-]{36}$/.test(m.channel)||!plan.records.some(r=>r.id===m.id&&r.direction===m.kind))return;
  used=true;let response={type:'xsus-transfer-qa-result',channel:m.channel,kind:m.kind,ok:false};
  try{
   const box=document.getElementById(m.id)?.closest('section[data-xs-program]');if(!box){response.reason='component-missing';throw Error()}
   set(box,{});
   if(m.kind==='send'){
    // The frame is disposable, and no external navigation is permitted.
    run({channel:m.channel,hash:'',targets:{}});
    set(box,m.values);
    const go=box.querySelector('a.xs-program-transfer-go');if(!go){response.reason='link-missing';throw Error()}
    const visible=!go.hidden&&getComputedStyle(go).display!=='none';
    if(visible)go.click();
    response={...response,ok:true,visible};
   }else{
    if(typeof m.hash!=='string'||m.hash.length>400)throw Error();
    run({channel:m.channel,hash:m.hash,targets:{}});
    const received=read(box);
    // Keep received values exactly as assigned by the production interpreter.
    for(const el of controls(box)){const k=fieldKey(el);if(Object.hasOwn(m.extra??{},k)){el.value=String(m.extra[k]);el.dispatchEvent(new Event('input',{bubbles:true}))}}
    const result=Object.fromEntries([...box.querySelectorAll('output[data-xs-program-output]')].map(o=>[o.getAttribute('data-xs-program-output'),o.textContent]));
    response={...response,ok:true,received,outputs:result,bad:box.getAttribute('data-xs-program-bad')};
   }
  }catch{if(!response.reason)response.reason='probe-error'}
  parent.postMessage(response,'*');
 });
 const ready=()=>parent.postMessage({type:'xsus-transfer-qa-ready',version:1},'*');
 if(document.readyState==='complete')ready();else addEventListener('load',ready,{once:true});
}
export const transferCaseCount=edge=>edge.scenarios.length+(edge.inconclusive?1:2+(edge.badReceiver?1:0));
export const privateTransferScript=(plan,typed)=>'('+browserTransferProbe.toString()+')('+JSON.stringify({records:plan.records}).replace(/</g,'\\u003c')+','+(typed?typedTransferQA:legacyTransferQA)+');';
