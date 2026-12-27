import {validProgramValue,validProgramDomain} from './program-input-domain.mjs?v=120';
// V9.7 - drive the real private publication frames, one scenario at a time.
// The host never follows a URL emitted by a frame. Only validated peer pages
// from the authenticated, revision-bound batch are loaded.
const id=s=>typeof s==='string'&&/^xs-program-[1-9][0-9]*$/.test(s);
const key=s=>typeof s==='string'&&/^[a-z][a-z0-9_]{0,23}$/.test(s);
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const page=s=>typeof s==='string'&&s.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(s);
const number=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e12;
const map=(v,limit,test)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<=limit&&Object.entries(v).every(([k,n])=>key(k)&&test(n));
const eq=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);
const decode=s=>s.replace(/&(quot|amp|lt|gt|#39);/g,(_,k)=>({quot:'"',amp:'&',lt:'<',gt:'>','#39':"'"})[k]);
function records(markup){
 const result=[];
 for(const m of markup.matchAll(/<section\b[^>]*\bdata-xs-program="([^"]*)"[^>]*>/g)){
  const g=JSON.parse(decode(m[1])),i=/\baria-labelledby="([^"]+)"/.exec(m[0])?.[1];
  if(g.link)result.push({id:i,direction:g.link.direction,binding:g.link.binding,graph:g});
 }
 return result;
}
export function checkedTransferPlan(raw,markup,path){
 const rec=records(markup),marker=[...markup.matchAll(/<meta name="xsus-transfer-qa" content="1">/g)];
 if(!rec.length){if(raw!==undefined||marker.length)throw Error('Unexpected transfer QA');return null}
 if(marker.length!==1||!raw||raw.version!==1||!Array.isArray(raw.records)||raw.records.length!==rec.length||!Array.isArray(raw.edges)||raw.edges.length!==rec.filter(r=>r.direction==='send').length)throw Error('Missing cross-page quality contract');
 if(rec.some((r,i)=>!id(r.id)||!uuid(r.binding)||!['send','receive'].includes(r.direction)||raw.records[i]?.id!==r.id||raw.records[i]?.direction!==r.direction||raw.records[i]?.binding!==r.binding))throw Error('Invalid cross-page quality record');
 const seen=new Set();
 for(const e of raw.edges){
  const r=rec.find(r=>r.id===e?.source&&r.direction==='send'),l=r?.graph.link;
  if(!r||seen.has(e.source)||e.target!==l.peer||!id(e.target)||e.binding!==l.binding||!page(e.path)||e.path===path||!Array.isArray(e.keys)||JSON.stringify(e.keys)!==JSON.stringify(l.mapping.map(m=>m.to))||!Array.isArray(e.scenarios)||e.scenarios.length<1||e.scenarios.length>5||typeof e.inconclusive!=='boolean')throw Error('Invalid cross-page quality edge');
  seen.add(e.source);const rel=(a,b)=>{const x=a.split('/').slice(0,-1),y=b.split('/');while(x.length&&x[0]===y[0]){x.shift();y.shift()}return '../'.repeat(x.length)+y.join('/')};
  if(rel(path,e.path)!==l.path)throw Error('Invalid cross-page destination');
  let accepted=0,empty=0,invalid=0;
  for(const c of e.scenarios){
   if(!c||!map(c.values,8,number))throw Error('Invalid cross-page QA vector');
   if(c.hash===null){if(c.received!==null||c.extra!==undefined||c.outputs!==undefined)throw Error('Invalid missing-values probe');
    if(c.invalid===true){if(!eq(Object.fromEntries(r.graph.inputs.map(f=>[f.key,true])),Object.fromEntries(Object.keys(c.values).map(k=>[k,true])))||r.graph.inputs.filter(f=>!validProgramValue(f,c.values[f.key])).length!==1)throw Error('Invalid boundary probe');invalid++}
    else{if(c.invalid!==undefined||Object.keys(c.values).length)throw Error('Invalid empty probe');empty++}continue}
   if(c.invalid!==undefined||r.graph.inputs.some(f=>!validProgramValue(f,c.values[f.key])))throw Error('Invalid source domain values');
   if(!eq(Object.fromEntries(r.graph.inputs.map(f=>[f.key,true])),Object.fromEntries(Object.keys(c.values).map(k=>[k,true])))||typeof c.hash!=='string'||c.hash.length>400||!c.hash.startsWith('#xsus-transfer='))throw Error('Invalid source value contract');
   const p=new URLSearchParams(c.hash.slice(1));if(p.size!==e.keys.length+1||p.get('xsus-transfer')!==e.binding||e.keys.some(k=>!key(k)||p.getAll(k).length!==1||!p.get(k)||!number(Number(p.get(k)))))throw Error('Invalid verified fragment');
   if(c.received!==null){if(!map(c.received,4,number)||!eq(c.received,Object.fromEntries(e.keys.map(k=>[k,Number(p.get(k))])))||!map(c.extra,8,number)||Object.keys(c.extra).some(k=>e.keys.includes(k))||!map(c.outputs,6,n=>n===null||typeof n==='string'&&n.length<=40&&number(Number(n))))throw Error('Invalid receiving value contract');accepted++}
   else if(c.extra!==undefined||c.outputs!==undefined)throw Error('Unexpected receiver expectation');
  }
  if(e.search!==undefined&&!validSearch(e.search,e.keys,e.inconclusive))throw Error('Invalid transfer search evidence');
  if(empty!==1||invalid!==(r.graph.inputs.some(f=>f.domain)?1:0)||accepted>2||e.inconclusive!==(accepted===0)||e.badReceiver!==undefined&&(!e.badReceiver||!e.keys.includes(e.badReceiver.key)||!number(e.badReceiver.value)))throw Error('Incomplete cross-page scenario plan');
 }
 return structuredClone(raw);
}
export function validSearch(search,keys,inconclusive=true){
 if(!inconclusive||!search||!['attempted','undefinedValues','receiverRejected'].every(k=>Number.isSafeInteger(search[k])&&search[k]>=0&&search[k]<=10000)||search.attempted<1||search.undefinedValues+search.receiverRejected!==search.attempted)return false;
 const e=search.example;
 return search.receiverRejected===0?e===undefined:!!e&&keys.includes(e.field)&&number(e.value)&&validProgramDomain(e.domain)&&!validProgramValue({domain:e.domain},e.value);
}
export function assertTransferPeer(source,edge,target){
 const s=source.transfer?.records.find(r=>r.id===edge.source&&r.direction==='send'),t=target.transfer?.records.find(r=>r.id===edge.target&&r.direction==='receive');
 if(!s||!t||t.binding!==s.binding||target.path!==edge.path)throw Error('Unverified transfer peer');
 const sourceMarkup=source.html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<!--[^]*?-->/g,''),sender=records(sourceMarkup).find(x=>x.id===s.id);
 const markup=target.html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<!--[^]*?-->/g,''),r=records(markup).find(x=>x.id===t.id);
 if(!r||!sender||r.graph.link.peer!==s.id||JSON.stringify(r.graph.link.mapping)!==JSON.stringify(sender.graph.link.mapping))throw Error('Unverified receiving mapping');
 const mappedFields=r.graph.inputs.filter(f=>edge.keys.includes(f.key));
 const typedField=mappedFields.find(f=>f.domain);
 if(edge.search?.example){const e=edge.search.example,f=mappedFields.find(x=>x.key===e.field),rejected=edge.scenarios.find(c=>c.hash&&c.received===null);if(!f||JSON.stringify(f.domain)!==JSON.stringify(e.domain)||!rejected||Number(new URLSearchParams(rejected.hash.slice(1)).get(e.field))!==e.value)throw Error('Unverified transfer diagnosis')}
 if(!!typedField!==!!edge.badReceiver||typedField&&(edge.badReceiver.key!==typedField.key||validProgramValue(typedField,edge.badReceiver.value)))throw Error('Invalid receiving boundary probe');
 for(const c of edge.scenarios.filter(c=>c.hash!==null)){
  const p=new URLSearchParams(c.hash.slice(1)),valid=mappedFields.every(f=>validProgramValue(f,Number(p.get(f.key))));
  if(valid!==(c.received!==null))throw Error('Wrong receiver domain expectation');
 }
 for(const c of edge.scenarios.filter(c=>c.received!==null)){
  if(!eq(Object.fromEntries(r.graph.inputs.map(f=>[f.key,true])),Object.fromEntries([...Object.keys(c.received),...Object.keys(c.extra)].map(k=>[k,true])))||!eq(Object.fromEntries(r.graph.outputs.map(f=>[f.key,true])),Object.fromEntries(Object.keys(c.outputs).map(k=>[k,true]))))throw Error('Incomplete receiving scenario');
 }
 return r.graph.inputs.map(f=>f.key);
}
export function expectedTransferEdges(files){
 const edges=[];
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  const markup=files[path].replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<!--[^]*?-->/g,'');
  for(const r of records(markup).filter(r=>r.direction==='send')){
   const target=new URL(r.graph.link.path,'https://xsus.invalid/'+path);
   if(target.origin!=='https://xsus.invalid'||target.search||target.hash||!page(target.pathname.slice(1)))throw Error('Invalid source transfer path');
   edges.push({path,target:target.pathname.slice(1)});
  }
 }
 return edges;
}
export const transferCaseCount=edge=>edge.scenarios.length+(edge.inconclusive?1:2+(edge.badReceiver?1:0));
const reasons=new Set(['component-missing','link-missing','probe-error','frame-not-ready','frame-timeout','missing-evidence','source-hidden','source-no-fragment','source-fragment-mismatch','unexpected-transfer','receiver-controls-missing','receiver-non-atomic','receiver-value-mismatch','receiver-output-mismatch','no-valid-witness','prerequisite-missing']);
export function checkedTransferResult(result,edge){return result?.path===edge.path&&result.caseCount===transferCaseCount(edge)&&Number.isSafeInteger(result.passed)&&result.passed>=0&&Number.isSafeInteger(result.failed)&&result.failed>=0&&result.passed+result.failed===result.caseCount&&Array.isArray(result.failures)&&result.failures.length===result.failed&&(result.details===undefined||Array.isArray(result.details)&&result.details.length===result.failed&&result.details.every((d,i)=>d?.code===result.failures[i]&&reasons.has(d.reason)&&[edge.source,edge.target].includes(d.component)&&Number.isSafeInteger(d.scenario)&&d.scenario>=0&&d.scenario<result.caseCount&&(d.field===undefined||key(d.field))))}
const abortError=()=>Object.assign(Error('Quality check cancelled'),{name:'AbortError'});
// Use a fresh opaque-origin frame for each command. A timeout, malformed
// message or missing actual click is a failed measurement, not success.
export function transferCommand({document,stage,surface,device,signal,page,kind,id,values,extra,hash,timeoutMs=5000}){
 const win=document.defaultView;
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(abortError());return}
  const frame=document.createElement('iframe'),channel=win.crypto.randomUUID();frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');frame.title='Private cross-page functional test';
  frame.style.width=device.width+'px';frame.style.height='800px';frame.style.border='0';const scale=Math.min(1,(surface.clientWidth||device.width)/device.width);frame.style.transformOrigin='top left';frame.style.transform='scale('+scale+')';stage.style.width=Math.floor(device.width*scale)+'px';stage.style.height=Math.floor(800*scale)+'px';
  let closed=false,ready=false,behaviorReady=!page.behavior,started=false,timer,actualHash=null,duplicate=false;
  function finish(data,error){if(closed)return;closed=true;win.clearTimeout(timer);win.removeEventListener('message',onMessage);signal.removeEventListener('abort',cancel);frame.remove();if(error)reject(error);else resolve(data)}
  function cancel(){finish(null,abortError())}
  function onMessage(e){
   if(e.source!==frame.contentWindow||e.origin!=='null')return;
   const d=e.data;
   if(d?.type==='xsus-transfer-qa-ready'&&d.version===1)ready=true;
   if(d?.type==='xsus-behavior-v'+page.behavior?.version&&d.ready===true&&d.caseCount===page.behavior?.caseCount)behaviorReady=true;
   if(ready&&behaviorReady&&!started){started=true;frame.contentWindow.postMessage({type:'xsus-transfer-qa-command',channel,kind,id,values,extra,hash},'*')}
   if(!started||d?.channel!==channel)return;
   if(d.type==='xsus-program-transfer-v1'){
    if(actualHash!==null)duplicate=true;
    if(typeof d.hash==='string'&&d.hash.length<=400)actualHash=d.hash;else duplicate=true;
   }
   if(d.type==='xsus-transfer-qa-result'&&d.kind===kind){
    // postMessage delivery from a single frame is ordered; a sender reports
    // result after its native click has queued the transfer message.
    finish(d.ok===true&&!duplicate?{...d,actualHash}:{ok:false,reason:reasons.has(d.reason)?d.reason:'probe-error'});
   }
  }
  win.addEventListener('message',onMessage);signal.addEventListener('abort',cancel,{once:true});timer=win.setTimeout(()=>finish({ok:false,reason:started?'frame-timeout':'frame-not-ready'}),timeoutMs);frame.srcdoc=page.html;stage.replaceChildren(frame);
 });
}
export async function measureTransferEdge(args,source,edge,target,command=transferCommand){
 const targetKeys=assertTransferPeer(source,edge,target);
 let passed=0,failed=0,goodHash=null,scenario=0;const failures=[],details=[];
 const check=(ok,code,reason,component,field)=>{if(ok)passed++;else{failed++;failures.push(code);details.push({code,reason,component,scenario,...(field?{field}:{})})}scenario++};
 const receiver=async(hash,expectation)=>{
  const r=await command({...args,page:target,kind:'receive',id:edge.target,hash,extra:expectation?.extra??{}});
  if(!r||r.ok===false)return {ok:false,reason:reasons.has(r?.reason)?r.reason:'missing-evidence'};
  if(!r.received||!map(r.received,8,v=>typeof v==='string'&&v.length<=80)||!eq(Object.fromEntries(targetKeys.map(k=>[k,true])),Object.fromEntries(Object.keys(r.received).map(k=>[k,true]))))return {ok:false,reason:'receiver-controls-missing'};
  if(!expectation){const field=targetKeys.find(k=>r.received[k]!=='');return field?{ok:false,reason:'receiver-non-atomic',field}:{ok:true}}
  const expected=Object.fromEntries(Object.entries(expectation.received).map(([k,v])=>[k,String(v)]));
  for(const k of Object.keys(expectation.extra))expected[k]='';
  const field=targetKeys.find(k=>r.received[k]!==expected[k]);if(field)return {ok:false,reason:'receiver-value-mismatch',field};
  const outputs=Object.fromEntries(Object.entries(expectation.outputs).map(([k,v])=>[k,v===null?r.bad:v]));
  if(!eq(r.outputs,outputs)){const output=Object.keys(outputs).find(k=>r.outputs?.[k]!==outputs[k]);return {ok:false,reason:'receiver-output-mismatch',field:output}}
  return {ok:true};
 };
 const checkReceiver=async(hash,expectation,code)=>{const r=await receiver(hash,expectation);check(r.ok,code,r.reason,edge.target,r.field)};
 for(const c of edge.scenarios){
  const s=await command({...args,page:source,kind:'send',id:edge.source,values:c.values});
  const failure=!s||s.ok===false?(reasons.has(s?.reason)?s.reason:'missing-evidence'):null;
  if(c.hash===null){check(!failure&&s?.visible===false&&s.actualHash===null,c.invalid?'invalid-source':'empty-source',failure??'unexpected-transfer',edge.source);continue}
  if(failure||s.visible!==true||s.actualHash!==c.hash){check(false,'source-click-or-fragment',failure??(s.visible!==true?'source-hidden':s.actualHash===null?'source-no-fragment':'source-fragment-mismatch'),edge.source);continue}
  await checkReceiver(s.actualHash,c.received===null?null:c,c.received===null?'recipient-rejection':'recipient-values-or-calculation');
  if(c.received!==null&&goodHash===null)goodHash=s.actualHash;
 }
 if(edge.inconclusive){check(false,'no-valid-handoff','no-valid-witness',edge.source)}
 else if(goodHash){
  const p=new URLSearchParams(goodHash.slice(1));p.append(edge.keys[0],p.get(edge.keys[0]));await checkReceiver('#'+p.toString(),null,'duplicate-fragment');
  const wrong=new URLSearchParams(goodHash.slice(1));wrong.set('xsus-transfer',edge.binding==='00000000-0000-0000-0000-000000000000'?'11111111-1111-1111-1111-111111111111':'00000000-0000-0000-0000-000000000000');await checkReceiver('#'+wrong.toString(),null,'wrong-binding');
  if(edge.badReceiver){const bad=new URLSearchParams(goodHash.slice(1));bad.set(edge.badReceiver.key,String(edge.badReceiver.value));await checkReceiver('#'+bad.toString(),null,'recipient-invalid-domain')}
 }else{check(false,'duplicate-fragment','prerequisite-missing',edge.target);check(false,'wrong-binding','prerequisite-missing',edge.target);if(edge.badReceiver)check(false,'recipient-invalid-domain','prerequisite-missing',edge.target)}
 return {path:edge.path,caseCount:passed+failed,passed,failed,failures,...(details.length?{details}:{})};
}
