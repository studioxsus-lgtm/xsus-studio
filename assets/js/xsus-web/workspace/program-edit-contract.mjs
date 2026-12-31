import {validTransferDefinitions} from './typed-transfer-runtime.mjs?v=124';
import {hasTypedInputs,validProgramInput,typedProgramCss} from './program-input-domain.mjs?v=120';
import {compileProgramArtifact} from './program-preview-runtime.mjs?v=155';
// Verify the authorized target blocks and canonical generated JS locally.
// The server separately replays the request against the owner's saved bytes.
const tierEditKinds=['program-tier-rate','program-tier-threshold'];
const naturalBusinessEditKinds=['program-natural-decision','program-natural-formula','program-natural-threshold'];
const domainEditKinds=['program-range','program-option-value','program-option-add','program-option-remove','program-option-rename'];
export const programEditKinds=Object.freeze(['program-percent','program-formula','program-add-output','program-add-input','program-remove-output','program-remove-input','program-rename-output','program-rename-input','program-move-output','program-title','program-layout','program-relative','program-link-map','program-link-create','program-unlink','program-link-peer','program-memory-restore',...domainEditKinds,...tierEditKinds,...naturalBusinessEditKinds]);
export const programLayoutCss='\n/* XSUS generated program layout */.xs-program.xs-program-stack :is(.xs-program-inputs,.xs-program-results){grid-template-columns:minmax(0,1fr)}.xs-program.xs-program-columns :is(.xs-program-inputs,.xs-program-results){grid-template-columns:repeat(2,minmax(0,1fr))}.xs-program.xs-program-compact :is(.xs-program-inputs,.xs-program-results){gap:.5rem;margin-block:.6rem}.xs-program.xs-program-compact .xs-program-results article{padding:.75rem}@media(max-width:640px){.xs-program.xs-program-columns :is(.xs-program-inputs,.xs-program-results){grid-template-columns:minmax(0,1fr)}}';
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const idOk=s=>typeof s==='string'&&/^xs-program-[1-9][0-9]*$/.test(s);
const fieldKey=s=>typeof s==='string'&&/^[a-z][a-z0-9_]{0,23}$/.test(s);
const label=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[<>\u0000-\u001f]/u.test(s);
function scan(files){
 const records=[];for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  const html=files[path],visible=html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length));
  const blocks=[...visible.matchAll(/<section\b[^>]*\bdata-xs-program="([^"]*)"[^>]*>[\s\S]*?<\/section>/gi)];
  if(blocks.length!==[...visible.matchAll(/\bdata-xs-program\s*=/gi)].length)throw Error();
  for(const b of blocks){const id=/\baria-labelledby="(xs-program-[1-9][0-9]*)"/.exec(b[0])?.[1],graph=JSON.parse(decode(b[1]));
   if(!idOk(id)||!label(graph.title)||graph.layout!==undefined&&!['stack','columns','compact'].includes(graph.layout)||!Array.isArray(graph.inputs)||graph.inputs.length<1||graph.inputs.length>8||graph.inputs.some(f=>!validProgramInput(f))||!Array.isArray(graph.outputs)||graph.outputs.length<2||graph.outputs.length>6||[...graph.inputs,...graph.outputs].some(n=>!n||!fieldKey(n.key)||!label(n.label)))throw Error();
   records.push({id,path,graph,block:b[0],index:b.index});
  }
 }
 if(!records.length||records.length>4||!validTransferDefinitions(records)||new Set(records.map(r=>r.id)).size!==records.length||compileProgramArtifact(records)!==files['xs-program.js']||records.some(r=>r.graph.layout)&&!files['design.css']?.includes(programLayoutCss)||records.some(r=>hasTypedInputs(r.graph))&&!files['design.css']?.includes(typedProgramCss))throw Error();
 return records;
}
function stripped(html,records){for(const r of [...records].sort((a,b)=>b.index-a.index))html=html.slice(0,r.index)+'__XSUS_PROGRAM_'+r.id+'__'+html.slice(r.index+r.block.length);return html}
// Display the actual tier label changes from the checked source. Server
// replay reconstructs the full canonical schedule and verifies the command.
function tierSchedule(graph){
 const bands=graph.outputs.filter(o=>/^band[1-5]$/u.test(o.key));
 if(graph.inputs.length!==1||bands.length<2||bands.length>5||!graph.inputs[0].domain||!['integer','decimal'].includes(graph.inputs[0].domain.kind))throw Error();
 const vocabulary=[['Tier','above','up to','unit','all units'],['Niveli','mbi','deri në','njësi','të gjitha njësitë'],['Tranche','au-delà de','jusqu’à','unité','toutes unités']];
 const candidates=[];
 for(const [name,above,upto,unit,flat] of vocabulary)for(const mode of ['progressive','flat']){
  try{let previous=0,currency=null;const schedule=bands.map((b,i)=>{
   const parts=b.label.split(' · ');if(b.key!=='band'+(i+1)||parts.length!==3||parts[0]!==name+' '+(i+1))throw Error();
   const prefix=i?above+' '+previous+(i===bands.length-1?'':' – '):'',tail=parts[1].slice(prefix.length);if(!parts[1].startsWith(prefix))throw Error();
   const limit=i===bands.length-1?null:tail.startsWith(upto+' ')?Number(tail.slice(upto.length+1)):NaN;
   if(i===bands.length-1?tail!==''||i===0:!Number.isFinite(limit)||limit<=previous||limit<=graph.inputs[0].domain.min||limit>=graph.inputs[0].domain.max)throw Error();
   const r=/^(\d+(?:\.\d+)?) (EUR|USD|GBP)\/(.+)$/u.exec(parts[2]);
   if(!r||Number(r[1])>1000000||r[3]!==unit+(mode==='flat'?' ('+flat+')':'')||currency&&currency!==r[2])throw Error();
   currency=r[2];if(limit!==null)previous=limit;return {threshold:limit,rate:Number(r[1]),label:b.label,key:b.key}
  });candidates.push({mode,currency,name,schedule})}catch{}
 }
 if(candidates.length!==1)throw Error();return candidates[0];
}
// A natural business edit may only change expressions of existing outputs.
// Distinguish a precise threshold revision from a full conditional rewrite.
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function thresholdOnly(a,b){
 if(Array.isArray(a)||Array.isArray(b)||a?.version!==b?.version||![1,2].includes(a?.version))return false;
 const copy=structuredClone(b),old=a.version===2?a.conditions:[a],next=copy.version===2?copy.conditions:[copy];
 if(!Array.isArray(old)||!Array.isArray(next)||old.length!==next.length)return false;
 const changed=old.map((p,i)=>p.threshold!==next[i].threshold?i:-1).filter(i=>i>=0);
 if(changed.length!==1)return false;
 const i=changed[0];if(old.filter(p=>p.field===old[i].field).length!==1)return false;
 next[i].threshold=old[i].threshold;
 return same(a,copy);
}
function displayRule(program,graph,lang){
 const names=new Map([...graph.inputs,...graph.outputs].map(n=>[n.key,n.label])),symbols={'*':'×','/':'÷','+':'+','-':'−'};
 const expr=tokens=>{
  const stack=[];for(const t of tokens){if(typeof t==='number')stack.push(String(t));else if(t.startsWith('$'))stack.push(names.get(t.slice(1))??t);else{const b=stack.pop(),a=stack.pop();stack.push('('+a+' '+symbols[t]+' '+b+')')}}
  return stack[0];
 };
 if(Array.isArray(program))return expr(program);
 const lex={en:['If','and','or','then','otherwise'],sq:['Nëse','dhe','ose','atëherë','përndryshe'],fr:['Si','et','ou','alors','sinon']}[lang]??['If','and','or','then','otherwise'];
 const conditions=program.version===2?program.conditions:[program],cond=conditions.map(p=>(names.get(p.field)??p.field)+' '+p.compare+' '+p.threshold).join(' '+(program.mode==='any'?lex[2]:lex[1])+' ');
 return lex[0]+' '+cond+', '+lex[3]+' '+expr(program.yes)+', '+lex[4]+' '+expr(program.no);
}
export function checkedProgramEdit(raw,before,after,operations,focus,restore){
 const requested=operations?.some(o=>programEditKinds.includes(o.kind))===true;
 if(!requested&&raw===undefined&&restore===undefined)return null;
 try{
  if(!requested||!raw||raw.version!==1||!Array.isArray(raw.targets)||!raw.targets.length||raw.targets.length>4||new Set(raw.targets.map(t=>t.id)).size!==raw.targets.length||!operations.every(o=>programEditKinds.includes(o.kind))||raw.targets.some(t=>!t||!idOk(t.id)||!label(t.title)||typeof t.path!=='string'||!t.path.endsWith('.html')||!Number.isSafeInteger(t.operations)||t.operations<1||t.operations>8)||raw.targets.reduce((n,t)=>n+t.operations,0)!==operations.length)throw Error();
  const old=scan(before),next=scan(after),ids=new Set(raw.targets.map(t=>t.id));
  if(old.length!==next.length||Object.keys(before).length!==Object.keys(after).length||Object.keys(before).some(p=>!Object.hasOwn(after,p)))throw Error();
  for(const r of old){const n=next.find(x=>x.id===r.id&&x.path===r.path);if(!n||!ids.has(r.id)&&r.block!==n.block||ids.has(r.id)&&JSON.stringify(r.graph)===JSON.stringify(n.graph))throw Error()}
  // Link edits must cover both halves of an existing reciprocal pair. The
  // server additionally replays the exact user's command before accepting.
  const linkKinds=['program-link-map','program-link-create','program-unlink','program-link-peer'],linkOps=operations.filter(o=>linkKinds.includes(o.kind)),linkChanges=[];
  for(const r of old){
   const n=next.find(x=>x.id===r.id),a=r.graph.link,b=n.graph.link;
   if(JSON.stringify(a)===JSON.stringify(b))continue;
   if(!ids.has(r.id))throw Error();
   if(!a){
    const peer=old.find(x=>x.id===b?.peer),peerNext=next.find(x=>x.id===b?.peer),q=peerNext?.graph.link;
    if(!b||!peer||peer.graph.link||peer.path===r.path||!ids.has(peer.id)||!q||q.peer!==r.id||q.direction===b.direction||q.binding!==b.binding||JSON.stringify(q.mapping)!==JSON.stringify(b.mapping)||!['send','receive'].includes(b.direction))throw Error();
    if(b.direction==='send')linkChanges.push({kind:'program-link-create',path:r.path},{kind:'program-link-peer',path:peer.path});
    continue;
   }
   const peerOld=old.find(x=>x.id===a.peer),peerNext=next.find(x=>x.id===a.peer),p=peerOld?.graph.link,q=peerNext?.graph.link;
   if(!p||!ids.has(peerOld.id)||p.peer!==r.id||p.direction===a.direction||p.binding!==a.binding||JSON.stringify(p.mapping)!==JSON.stringify(a.mapping))throw Error();
   if(a.direction==='send'){
    const kind=b?'program-link-map':'program-unlink';
    if(b&&(!q||b.direction!=='send'||q.direction!=='receive'||b.peer!==a.peer||q.peer!==r.id||b.path!==a.path||b.binding===a.binding||q.binding!==b.binding||JSON.stringify(b.mapping)!==JSON.stringify(q.mapping)||JSON.stringify(b.mapping)===JSON.stringify(a.mapping))||!b&&q)throw Error();
    linkChanges.push({kind,path:r.path},{kind:'program-link-peer',path:peerOld.path});
   }
  }
  const linkSignature=xs=>xs.map(({kind,path})=>kind+'|'+path).sort();
  if(JSON.stringify(linkSignature(linkOps))!==JSON.stringify(linkSignature(linkChanges)))throw Error();
  for(const t of raw.targets){const n=next.find(x=>x.id===t.id&&x.path===t.path);if(!n||n.graph.title!==t.title)throw Error()}
  const paths=new Set(raw.targets.map(t=>t.path));
  for(const path of paths){
   if(raw.targets.filter(t=>t.path===path).reduce((n,t)=>n+t.operations,0)!==operations.filter(o=>o.path===path).length||stripped(before[path],old.filter(r=>r.path===path&&ids.has(r.id)))!==stripped(after[path],next.filter(r=>r.path===path&&ids.has(r.id))))throw Error();
  }
  if(Object.keys(before).some(p=>!paths.has(p)&&!['design.css','xs-program.js'].includes(p)&&before[p]!==after[p]))throw Error();
  const expectedCss=next.some(r=>r.graph.layout)&&!before['design.css'].includes(programLayoutCss)?before['design.css']+programLayoutCss:before['design.css'];
  if(after['design.css']!==expectedCss)throw Error();
  const last=raw.targets.at(-1);if(focus?.kind!=='section'||focus.path!==last.path||focus.name!==last.title)throw Error();
  const recalling=operations.some(o=>o.kind==='program-memory-restore');
  if(recalling!==(restore!==undefined))throw Error();
  if(recalling){
   if(!restore||restore.version!==1||!Number.isSafeInteger(restore.revision)||restore.revision<1||operations.length!==1||raw.targets.length!==1||restore.id!==raw.targets[0].id||restore.path!==raw.targets[0].path||!Array.isArray(restore.fieldKeys)||!restore.fieldKeys.length||restore.fieldKeys.length>8||new Set(restore.fieldKeys).size!==restore.fieldKeys.length||restore.fieldKeys.some(k=>!fieldKey(k)))throw Error();
   const a=old.find(r=>r.id===restore.id),b=next.find(r=>r.id===restore.id),copy=structuredClone(b.graph);
   for(const key of restore.fieldKeys){
    const from=a.graph.inputs.find(f=>f.key===key),to=copy.inputs.find(f=>f.key===key);
    if(!from?.domain||!to?.domain||from.domain.kind!==to.domain.kind||JSON.stringify(from.domain)===JSON.stringify(to.domain))throw Error();
    to.domain=structuredClone(from.domain);
   }
   if(JSON.stringify(a.graph)!==JSON.stringify(copy)||before['design.css']!==after['design.css'])throw Error();
  }
  // Derive the exact reviewed domain differences from checked source, not
  // from a free-form server description. Display these before approval.
  const domainChanges=[];
  const describe=d=>d.kind==='choice'?d.options.map(o=>o.label+' = '+o.value).join(' | '):String(d.min)+' … '+String(d.max);
  for(const r of old.filter(r=>ids.has(r.id))){
   const n=next.find(x=>x.id===r.id);
   for(const f of r.graph.inputs){
    const changed=n.graph.inputs.find(x=>x.key===f.key);
    if(!changed||JSON.stringify(f.domain)===JSON.stringify(changed.domain))continue;
    if(!f.domain||!changed.domain||f.domain.kind!==changed.domain.kind||!operations.some(o=>o.path===r.path&&(o.kind==='program-memory-restore'||(f.domain.kind==='choice'?domainEditKinds.slice(1).includes(o.kind):o.kind==='program-range'))))throw Error();
    domainChanges.push({path:r.path,title:n.graph.title,field:changed.label,before:describe(f.domain),after:describe(changed.domain)});
   }
  }
  if(operations.some(o=>domainEditKinds.includes(o.kind)&&!domainChanges.some(c=>c.path===o.path)))throw Error();
  const tierChanges=[];
  if(operations.some(o=>tierEditKinds.includes(o.kind))){
   if(!operations.every(o=>tierEditKinds.includes(o.kind))||before['design.css']!==after['design.css'])throw Error();
   const actual=[];
   for(const r of old.filter(r=>ids.has(r.id))){
    const n=next.find(x=>x.id===r.id),{outputs:a,...restA}=r.graph,{outputs:b,...restB}=n.graph;
    if(JSON.stringify(restA)!==JSON.stringify(restB)||JSON.stringify(a.map(x=>x.key))!==JSON.stringify(b.map(x=>x.key)))throw Error();
    const x=tierSchedule(r.graph),y=tierSchedule(n.graph);
    if(x.mode!==y.mode||x.currency!==y.currency||x.name!==y.name||x.schedule.length!==y.schedule.length)throw Error();
    let changedThreshold=false;for(let i=0;i<x.schedule.length;i++){
     const old=x.schedule[i],fresh=y.schedule[i];if(old.rate!==fresh.rate)actual.push({kind:'program-tier-rate',path:r.path});if(old.threshold!==fresh.threshold){changedThreshold=true;actual.push({kind:'program-tier-threshold',path:r.path})}
     if(old.label!==fresh.label)tierChanges.push({path:r.path,title:r.graph.title,before:old.label,after:fresh.label})
    }
    for(let i=0;i<a.length;i++){if(JSON.stringify(a[i])===JSON.stringify(b[i]))continue;const band=x.schedule.findIndex(x=>x.key===a[i].key);
     if(band>=0){if(x.schedule[band].label===y.schedule[band].label)throw Error()}else if(!changedThreshold||!/^excess[1-4]$/u.test(a[i].key))throw Error();
    }
   }
   const signature=xs=>xs.map(o=>o.kind+'|'+o.path).sort();if(JSON.stringify(signature(actual))!==JSON.stringify(signature(operations))||!tierChanges.length)throw Error();
  }
  const businessRuleChanges=[];
  if(operations.some(o=>naturalBusinessEditKinds.includes(o.kind))){
   if(!operations.every(o=>naturalBusinessEditKinds.includes(o.kind))||before['design.css']!==after['design.css'])throw Error();
   const byPath=new Map();
   for(const r of old.filter(r=>ids.has(r.id))){
    const n=next.find(x=>x.id===r.id),{outputs:a,...restA}=r.graph,{outputs:b,...restB}=n.graph,target=raw.targets.find(t=>t.id===r.id);
    if(!same(restA,restB)||!same(a.map(({program,...x})=>x),b.map(({program,...x})=>x))||a.length!==b.length)throw Error();
    const counts=byPath.get(r.path)??{formula:0,conditional:0,threshold:0};
    let amended=0;
    for(let i=0;i<a.length;i++){
     if(same(a[i].program,b[i].program))continue;
     amended++;
     if(Array.isArray(b[i].program))counts.formula++;
     else{counts.conditional++;if(thresholdOnly(a[i].program,b[i].program))counts.threshold++}
     const lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(before[r.path])?.[1]??'en';
     businessRuleChanges.push({path:r.path,title:r.graph.title,field:a[i].label,before:displayRule(a[i].program,r.graph,lang),after:displayRule(b[i].program,n.graph,lang)});
    }
    if(amended!==target.operations)throw Error();
    byPath.set(r.path,counts);
   }
   for(const [path,c] of byPath){const kinds=operations.filter(o=>o.path===path).map(o=>o.kind),formula=kinds.filter(k=>k===naturalBusinessEditKinds[1]).length,decision=kinds.filter(k=>k===naturalBusinessEditKinds[0]).length,threshold=kinds.filter(k=>k===naturalBusinessEditKinds[2]).length;if(formula!==c.formula||decision+threshold!==c.conditional||threshold>c.threshold)throw Error()}
   if(businessRuleChanges.length!==operations.length)throw Error();
  }
  return {version:1,targets:raw.targets.map(({id,path,title,operations})=>({id,path,title,operations})),...(domainChanges.length?{domainChanges}:{}),...(tierChanges.length?{tierChanges}:{}),...(businessRuleChanges.length?{businessRuleChanges}:{})};
 }catch{throw Error('Invalid program edit proposal')}
}

// V17.8: independently reconstruct the program-only intermediate source from
// the recognized saved and candidate blocks. Then run the existing program
// contract and page transaction contract separately, not a weaker mixed mode.
export function isolatedApplicationPrograms(raw,before,after,operations){
 if(!raw||raw.version!==1||!Array.isArray(raw.targets)||!raw.targets.length||raw.targets.length>4)throw Error('Invalid application edit proposal');
 const old=scan(before),next=scan(after),ids=new Set(raw.targets.map(t=>t.id)),files={...before};
 if(old.length!==next.length||old.some(r=>!next.some(n=>n.id===r.id&&n.path===r.path)))throw Error('Invalid application edit proposal');
 for(const [path,html] of Object.entries(before).filter(([p])=>p.endsWith('.html'))){
  let current=html;
  for(const r of old.filter(r=>r.path===path).sort((a,b)=>b.index-a.index)){
   const n=next.find(x=>x.id===r.id);
   if(!ids.has(r.id)){if(n.block!==r.block)throw Error('Invalid application edit proposal');continue}
   current=current.slice(0,r.index)+n.block+current.slice(r.index+r.block.length);
  }
  files[path]=current;
 }
 files['xs-program.js']=after['xs-program.js'];
 if(next.some(r=>r.graph.layout)&&!before['design.css'].includes(programLayoutCss))files['design.css']+=programLayoutCss;
 const last=raw.targets.at(-1),focus={kind:'section',path:last.path,name:last.title};
 return {files,program:checkedProgramEdit(raw,before,files,operations,focus,undefined)};
}
