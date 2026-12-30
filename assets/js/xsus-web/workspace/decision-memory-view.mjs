import {validProgramInput} from './program-input-domain.mjs?v=120';
const pathOk=p=>typeof p==='string'&&p.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(html|css|js|mjs)$/.test(p);
const titleOk=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[<>\u0000-\u001f]/u.test(s);
const int=n=>Number.isSafeInteger(n)&&n>=1;
const kinds=['generated','manual','targeted-edit','replacement-draft','restore'];
const numeric=n=>typeof n==='number'&&Number.isFinite(n)&&/^(?:0|[1-9]\d{0,6})(?:\.\d{1,6})?$/.test(String(n));
function validTierSchedule(plan,inputs){
 if(!plan||Object.keys(plan).sort().join(',')!=='bands,currency,language,mode'||!['en','sq','fr'].includes(plan.language)||!['progressive','flat'].includes(plan.mode)||!['EUR','USD','GBP'].includes(plan.currency)||inputs.length!==1||!['integer','decimal'].includes(inputs[0].domain.kind)||!Array.isArray(plan.bands)||plan.bands.length<2||plan.bands.length>(plan.mode==='progressive'?3:5))return false;
 const d=inputs[0].domain;if(d.min<0||d.max>1000000)return false;let previous=0;
 return plan.bands.every((b,i)=>{if(!b||Object.keys(b).sort().join(',')!=='rate,threshold'||!numeric(b.rate)||b.rate>1000000||b.rate*d.max>1e12)return false;if(i===plan.bands.length-1)return b.threshold===null;if(!numeric(b.threshold)||b.threshold<=previous||b.threshold<=d.min||b.threshold>=d.max||d.kind==='integer'&&!Number.isSafeInteger(b.threshold))return false;previous=b.threshold;return true});
}
const tierIdentity=p=>p?.tierSchedule&&JSON.stringify([p.id,p.path,p.title,p.inputs.map(i=>[i.key,i.label,i.domain.kind]),p.tierSchedule.language,p.tierSchedule.mode,p.tierSchedule.currency,p.tierSchedule.bands.length]);
export function tierMatchesSummary(plan,program){
 const words={en:['Tier','above','up to','unit','all units'],sq:['Niveli','mbi','deri në','njësi','të gjitha njësitë'],fr:['Tranche','au-delà de','jusqu’à','unité','toutes unités']}[plan.language];
 const bands=program.outputs.filter(o=>/^band[1-5]$/.test(o.key));
 return bands.length===plan.bands.length&&plan.bands.every((b,i)=>{
  const prev=i?plan.bands[i-1].threshold:0,cap=b.threshold;
  const range=(i?words[1]+' '+prev+(cap===null?'':' – '):'')+(cap===null?'':words[2]+' '+cap);
  return bands[i].key==='band'+(i+1)&&bands[i].label===words[0]+' '+(i+1)+' · '+range+' · '+b.rate+' '+plan.currency+'/'+words[3]+(plan.mode==='flat'?' ('+words[4]+')':'');
 });
}
export function checkedDecisionMemory(raw,revision,knownKinds){
 if(raw===undefined||raw===null)return null;
 const invalid=()=>{throw Error('Invalid project decision memory')};
 if(!raw||raw.version!==1||raw.limit!==100||!int(raw.oldestRevision)||raw.truncated!==(raw.oldestRevision>1)||!Array.isArray(raw.entries)||raw.entries.length<1||raw.entries.length>100||raw.entries[0]?.revision!==raw.oldestRevision||raw.entries.at(-1)?.revision!==revision)invalid();
 const entries=raw.entries.map((e,i)=>{
  if(!e||!int(e.revision)||i&&e.revision!==raw.entries[i-1].revision+1||e.kind!==null&&!kinds.includes(e.kind)||!Array.isArray(e.operations)||e.operations.length>8||e.operations.some(o=>!o||!knownKinds.has(o.kind)||o.path!==undefined&&!pathOk(o.path))||!Array.isArray(e.changedPaths)||e.changedPaths.length>100||e.changedPaths.some(p=>!pathOk(p))||e.restoredFrom!==null&&(!int(e.restoredFrom)||e.restoredFrom>=e.revision)||typeof e.sourceRetained!=='boolean'||typeof e.recallable!=='boolean'||e.recallable&&(e.revision>=revision||!e.programs?.length)||!Array.isArray(e.programs)||e.programs.length>4||new Set(e.programs.map(p=>p.id)).size!==e.programs.length)invalid();
  if(e.kind===null&&(e.operations.length||e.changedPaths.length||e.restoredFrom!==null))invalid();
  if(e.revision===revision&&!e.sourceRetained)invalid();
  return {revision:e.revision,kind:e.kind,operations:e.operations.map(({kind,path})=>({kind,...(path?{path}:{})})),changedPaths:[...e.changedPaths],restoredFrom:e.restoredFrom,sourceRetained:e.sourceRetained,recallable:e.recallable,programs:e.programs.map(p=>{
   if(!p||! /^xs-program-[1-9][0-9]*$/.test(p.id)||!pathOk(p.path)||!p.path.endsWith('.html')||!titleOk(p.title)||!Array.isArray(p.inputs)||p.inputs.length<1||p.inputs.length>8||new Set(p.inputs.map(f=>f.key)).size!==p.inputs.length||p.inputs.some(f=>!validProgramInput(f)||!f.domain))invalid();
   if(p.tierSchedule!==undefined&&(!validTierSchedule(p.tierSchedule,p.inputs)||typeof p.tierRecallable!=='boolean')||p.tierSchedule===undefined&&p.tierRecallable!==undefined)invalid();
   return {id:p.id,path:p.path,title:p.title,inputs:p.inputs.map(({key,label,domain})=>({key,label,domain:structuredClone(domain)})),...(p.tierSchedule?{tierSchedule:structuredClone(p.tierSchedule),tierRecallable:p.tierRecallable}:{})};
  })};
 });
 const floor=entries.findLast(e=>e.kind==='replacement-draft'||e.kind==='restore')?.revision??entries[0].revision;
 if(entries.some(e=>e.recallable!==(e.revision>=floor&&e.revision<revision&&e.programs.length>0)))invalid();
 if(entries.some(e=>e.programs.some(p=>p.tierSchedule&&p.tierRecallable!==(e.recallable&&entries.filter(x=>x.revision>=e.revision).every(x=>x.programs.some(q=>tierIdentity(q)===tierIdentity(p)))))))invalid();
 return {version:1,limit:100,oldestRevision:raw.oldestRevision,truncated:raw.truncated,entries};
}
export function decisionMemoryPanel(document,journal,t,operationLabels,language){
 if(!journal)return null;
 const make=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};
 const panel=make('details');panel.className='studio-decision-memory';
 panel.append(make('summary',t('Project decision memory')+' · '+journal.entries.length),make('p',t('Accepted decisions only. Up to 100 checkpoints are retained separately from full website versions.')));
 if(journal.truncated)panel.append(make('p',t('Older decisions are unavailable. Earliest recorded version')+' '+journal.oldestRevision));
 const labels={generated:'Website generated',manual:'Manual source save','targeted-edit':'Accepted AI changes','replacement-draft':'Accepted website replacement',restore:'Restored version'};
 const list=make('ol');
 for(const e of [...journal.entries].reverse()){
  const row=make('li'),d=make('details');row.append(d);
  d.append(make('summary',t('Saved version')+' '+e.revision+' · '+t(labels[e.kind]??'No recorded change')+' · '+t(e.sourceRetained?'Full source retained':'Decision memory only')));
  if(e.restoredFrom!==null)d.append(make('p',t('Recalled from version')+' '+e.restoredFrom));
  if(e.operations.length)d.append(make('p',e.operations.map(o=>t(operationLabels[o.kind]??'Proposed change')+(o.path?' ('+o.path+')':'')).join(' · ')));
  if(e.changedPaths.length)d.append(make('p',t('Source files')+': '+e.changedPaths.join(', ')));
  for(const p of e.programs){
   const fields=p.inputs.map(i=>i.label+': '+(i.domain.kind==='choice'?i.domain.options.map(o=>o.label+' = '+o.value).join(' | '):i.domain.min+' … '+i.domain.max));
   d.append(make('p',p.title+' ('+p.path+') · '+fields.join(' · ')));
   const present=journal.entries.at(-1).programs.find(x=>x.id===p.id&&x.path===p.path&&x.title===p.title);
   if(p.tierSchedule){
    const words={en:['Saved tier schedule','above','up to','progressive','flat'],sq:['Tarifimi i ruajtur','mbi','deri në','progresiv','unik'],fr:['Barème enregistré','au-delà de','jusqu’à','progressif','unique']}[language]??['Saved tier schedule','above','up to','progressive','flat'];
    const plan=p.tierSchedule;
    d.append(make('p',words[0]+' ('+words[plan.mode==='progressive'?3:4]+') · '+plan.bands.map((b,i)=>(b.threshold===null?words[1]+' '+plan.bands[i-1].threshold:words[2]+' '+b.threshold)+': '+b.rate+' '+plan.currency).join(' | ')));
    if(p.tierRecallable&&present?.tierSchedule&&validTierSchedule(plan,present.inputs)&&JSON.stringify(plan.bands)!==JSON.stringify(present.tierSchedule.bands)&&plan.bands.reduce((n,b,i)=>n+Number(b.rate!==present.tierSchedule.bands[i].rate)+Number(b.threshold!==present.tierSchedule.bands[i].threshold),0)<=8&&!/[“”«»"]/u.test(p.title)){
     const command={en:'Restore tier schedule of tool "'+p.title+'" from version '+e.revision,sq:'Rikthe tarifimin me nivele të mjetit "'+p.title+'" nga versioni '+e.revision,fr:'Restaurez le barème de l’outil "'+p.title+'" de la version '+e.revision}[language];
     if(command)d.append(make('p',t('Recall with a request')+': '+command));
    }
   }
   const compatible=present&&present.inputs.length===p.inputs.length&&present.inputs.every(f=>p.inputs.some(x=>x.key===f.key&&x.label===f.label&&x.domain.kind===f.domain.kind));
   if(e.recallable&&compatible&&JSON.stringify(present.inputs)!==JSON.stringify(p.inputs)&&!/[“”«»"]/u.test(p.title)){
    const command={en:'Restore input settings of tool "'+p.title+'" from version '+e.revision,sq:'Rikthe parametrat e mjetit "'+p.title+'" nga versioni '+e.revision,fr:'Restaurez les paramètres de l’outil "'+p.title+'" de la version '+e.revision}[language]??'Restore input settings of tool "'+p.title+'" from version '+e.revision;
    d.append(make('p',t('Recall with a request')+': '+command));
   }
  }
  list.append(row);
 }
 panel.append(list);return panel;
}
