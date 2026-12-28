import {originalCards,originalHeroes,originalNavs} from './original-visual-axes.mjs';
import {mkdir,readFile,open,rename,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {validVisualAxes,chooseDiverseAxes,diversityFamily} from './design-diversity.mjs';
import {randomUUID} from 'node:crypto';
import {validVisualProfile,similarityReport,compareVisualProfiles} from './similarity-metric.mjs';
export async function openJobRegistry({directory,maxJobs=1000,clock=Date.now}={}){
 if(typeof directory!=='string'||!directory||!Number.isInteger(maxJobs)||maxJobs<1||maxJobs>10000||typeof clock!=='function')throw TypeError('Invalid registry configuration');
 const root=resolve(directory),path=join(root,'jobs.json');await mkdir(root,{recursive:true,mode:0o700});
 let records=[];try{records=JSON.parse(await readFile(path,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
 const validVisual=v=>v&&typeof v.family==='string'&&/^[a-z][a-z-]{1,39}$/.test(v.family)&&validVisualAxes(v.axes);
 const publicRecord=r=>{const {visualIdentity,visualProfile,visualRevision,...safe}=r;return safe};
 const validId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
 const states=['queued','running','completed','failed','cancelled','interrupted','trashed'];
 // Only these records reserve a project slot. Failed attempts never contain
 // published or restorable projects; retain their metadata without permanently
 // consuming the capacity intended for saved websites.
 const retainsProject=r=>!['failed','cancelled','interrupted'].includes(r.status);
 const totalLimit=maxJobs+1000;
 const diagnostics=()=>{const statuses=Object.fromEntries(states.map(s=>[s,0]));for(const r of records)statuses[r.status]++;const reserved=records.filter(retainsProject).length;return {total:records.length,reserved,maxJobs,available:Math.max(0,maxJobs-reserved),totalLimit,statuses}};

 const metadata=(name,language)=>{if(typeof name!=='string'||!name.trim()||name.trim().length>120||/[\u0000-\u001f]/u.test(name)||!['en','sq','fr'].includes(language))throw TypeError('Invalid project details');return {name:name.trim(),language}};
 if(!Array.isArray(records)||records.length>totalLimit||new Set(records.map(r=>r.id)).size!==records.length||records.some(r=>!validId(r.id)||typeof r.owner!=='string'||!r.owner||!states.includes(r.status)||!Number.isSafeInteger(r.revision)||r.revision<0))throw Error('Invalid registry');
 let chain=Promise.resolve();
 async function persist(next){const temp=join(root,randomUUID()+'.tmp');let h;try{h=await open(temp,'wx',0o600);await h.writeFile(JSON.stringify(next));await h.sync();await h.close();h=null;await rename(temp,path);records=next}finally{if(h)await h.close();await rm(temp,{force:true})}}
 function mutate(fn){const task=chain.then(async()=>{const next=structuredClone(records),result=fn(next);await persist(next);return structuredClone(result)});chain=task.catch(()=>{});return task}
 if(records.some(r=>r.status==='running'))await mutate(next=>{for(const r of next)if(r.status==='running'){r.status='interrupted';r.revision++;r.updatedAt=clock()}});
 const universalAxes=a=>validVisualAxes(a)&&originalHeroes.includes(a[0])&&originalCards.includes(a[2])&&originalNavs.includes(a[3]);
 const comparable=(rows,r)=>rows.filter(p=>p.id!==r.id&&p.owner===r.owner&&p.status==='completed'&&p.visualIdentity?.family===r.visualIdentity?.family&&validVisualProfile(p.visualProfile));
 const rankVisual=(profile,peers)=>{const scores=peers.map(p=>compareVisualProfiles(profile,p.visualProfile));return [scores.filter(s=>s?.similar).length,Math.max(0,...scores.map(s=>s?.score??0)),scores.reduce((n,s)=>n+(s?.score??0),0)]};
 const better=(a,b)=>a.some((n,i)=>n<b[i]&&a.slice(0,i).every((v,j)=>v===b[j]));
 const reserved=(rows,r,axes)=>rows.some(p=>p.id!==r.id&&p.owner===r.owner&&['running','completed','trashed'].includes(p.status)&&p.visualIdentity?.family===r.visualIdentity?.family&&p.visualIdentity.axes?.join('|')===axes.join('|'));
 const allowed={queued:['running','cancelled'],running:['completed','failed','interrupted'],completed:[],failed:[],cancelled:[],interrupted:[],trashed:[]};
 return Object.freeze({
 diagnostics,
 create(owner,details){const projectDetails=details===undefined?{}:metadata(details.name,details.language);if(typeof owner!=='string'||!owner||owner.length>200)throw TypeError('Invalid owner');return mutate(next=>{if(next.length>=totalLimit)throw Error('Attempt history capacity exceeded');if(next.filter(retainsProject).length>=maxJobs)throw Error('Registry capacity exceeded');const r={id:randomUUID(),owner,status:'queued',revision:0,updatedAt:clock(),artifactId:null,...projectDetails};next.push(r);return r})},
 // Recovery jobs are never publicly usable until every snapshot has been written
 // and independently read back. A prior completed copy is returned on retry.
 reserveRecovery(owner,details,sourceId,backupId){
  const info=metadata(details.name,details.language);
  if(typeof owner!=='string'||!owner||owner.length>200||!validId(sourceId)||!validId(backupId))throw TypeError('Invalid recovery identity');
  return mutate(next=>{
   const source=next.find(r=>r.id===sourceId&&r.owner===owner&&['completed','trashed'].includes(r.status));if(!source)throw Error('Not found');
   const prior=next.find(r=>r.owner===owner&&r.recoveredFrom?.projectId===sourceId&&r.recoveredFrom?.backupId===backupId&&['completed','trashed','queued','running'].includes(r.status));
   if(prior){if(prior.status!=='completed')throw Error('Recovery unavailable');return {replayed:true,job:publicRecord(prior)}}
   if(next.length>=totalLimit)throw Error('Attempt history capacity exceeded');if(next.filter(retainsProject).length>=maxJobs)throw Error('Registry capacity exceeded');
   const job={id:randomUUID(),owner,status:'running',revision:0,updatedAt:clock(),artifactId:null,...info,recoveredFrom:{projectId:sourceId,backupId}};
   next.push(job);return {replayed:false,job}
  })
 },
 // Only failed/interrupted recovery allocations are eligible; a completed copy is never cleaned.
 async abandonedRecoveries(){await chain;return records.filter(x=>x.recoveredFrom&&['interrupted','failed'].includes(x.status)&&!x.recoveryCleaned).map(x=>({owner:x.owner,id:x.id}))},
 markRecoveryCleaned(owner,id){return mutate(next=>{const r=next.find(x=>x.owner===owner&&x.id===id&&x.recoveredFrom&&['interrupted','failed'].includes(x.status));if(!r)throw Error('Not found');r.recoveryCleaned=true;return true})},
 // Atomic reservation: concurrent requests for the same owner see running
 // reservations as well as completed projects. Failed jobs do not reserve.
 selectVisual(owner,id,family,base){return mutate(next=>{
  const r=next.find(x=>x.id===id&&x.owner===owner);
  if(!r||r.status!=='running'||r.visualIdentity||family!==diversityFamily(base.id))throw Error('Invalid visual reservation');
  const peers=next.filter(x=>x.id!==id&&x.owner===owner&&['running','completed','trashed'].includes(x.status)&&validVisual(x.visualIdentity)&&x.visualIdentity.family===family);
  const history=peers.map(x=>x.visualIdentity.axes);
  for(const p of peers){
   if(!validVisualProfile(p.visualProfile))continue;
   const a=p.visualProfile.home.axes,inner=p.visualProfile.inner.map(q=>q.axes[2]),cards=['lines','tiles','editorial',...originalCards].sort((x,y)=>inner.filter(v=>v===y).length-inner.filter(v=>v===x).length).find(v=>inner.includes(v));
   const observed=[a[0],a[1],a[2]==='none'?(cards??a[2]):a[2],a[3],a[5]],current=[...p.visualIdentity.axes];
   for(let i=0;i<observed.length;i++){const candidate=current.map((v,j)=>j===i?observed[i]:v);if(validVisualAxes(candidate))current[i]=observed[i]}
   if(!history.some(h=>h.join('|')===current.join('|')))history.push(current)
  }
  const axes=chooseDiverseAxes(base,{seed:r.id,history});
  if(!validVisualAxes(axes))throw Error('Invalid visual reservation');
  r.visualIdentity={family,axes};return axes
 })},
 // Owner-local actual source-profile review. No persisted content or
 // external calls; bounded alternatives already represent valid axes.
 async suggestVisualRefinements(owner,id,baseline,alternatives){await chain;
  const r=records.find(p=>p.id===id&&p.owner===owner&&p.status==='running');
  if(!r||!validVisual(r.visualIdentity)||!universalAxes(r.visualIdentity.axes)||!validVisualProfile(baseline)||!Array.isArray(alternatives)||alternatives.length>2400)return [];
  const peers=comparable(records,r),initial=rankVisual(baseline,peers);if(!initial[0])return [];
  const candidates=[];
  for(const a of alternatives){if(!universalAxes(a?.axes)||!validVisualProfile(a?.profile)||reserved(records,r,a.axes))continue;const score=rankVisual(a.profile,peers);if(better(score,initial))candidates.push({axes:a.axes,score})}
  candidates.sort((a,b)=>a.score[0]-b.score[0]||a.score[1]-b.score[1]||a.score[2]-b.score[2]||a.axes.join('|').localeCompare(b.axes.join('|')));
  return candidates.slice(0,3).map(a=>a.axes);
 },
 confirmVisualRefinement(owner,id,originalAxes,baseline,newAxes,actual){return mutate(next=>{
  const r=next.find(p=>p.id===id&&p.owner===owner&&p.status==='running');
  if(!r||!validVisual(r.visualIdentity)||!universalAxes(r.visualIdentity.axes)||!universalAxes(originalAxes)||r.visualIdentity.axes.join('|')!==originalAxes.join('|')||!universalAxes(newAxes)||!validVisualProfile(baseline)||!validVisualProfile(actual)||reserved(next,r,newAxes))return false;
  const peers=comparable(next,r),before=rankVisual(baseline,peers),after=rankVisual(actual,peers);if(!before[0]||!better(after,before))return false;
  r.visualIdentity={family:r.visualIdentity.family,axes:newAxes};return true;
 })},
 transition(owner,id,revision,status,artifactId=null,visualIdentity=null,visualProfile=null){return mutate(next=>{const r=next.find(x=>x.id===id&&x.owner===owner);if(!r)throw Error('Not found');if(r.revision!==revision)throw Error('Revision conflict');if(!allowed[r.status].includes(status))throw Error('Invalid transition');if(status==='completed'?!validId(artifactId):artifactId!==null)throw Error('Invalid artifact');if(status==='completed'&&validVisual(visualIdentity))r.visualIdentity=visualIdentity;else delete r.visualIdentity;if(status==='completed'&&validVisualProfile(visualProfile)){r.visualProfile=visualProfile;r.visualRevision=0}else{delete r.visualProfile;delete r.visualRevision}Object.assign(r,{status,artifactId,revision:r.revision+1,updatedAt:clock()});return publicRecord(r)})},
 // The source profiles are private, bounded and contain no project text or names.
 async legacyVisualProjects(owner,id,limit=4){await chain;return records.filter(r=>r.owner===owner&&r.status==='completed'&&r.id!==id&&!validVisualProfile(r.visualProfile)).sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,Math.min(4,limit)).map(r=>r.id)},
 rememberVisualProfiles(owner,entries){return mutate(next=>{
  for(const entry of entries.slice(0,5)){
   const r=next.find(x=>x.owner===owner&&x.id===entry.id&&x.status==='completed');
   if(!r||!Number.isSafeInteger(entry.revision)||entry.revision<0||!validVisualProfile(entry.profile))continue;
   if(!Number.isSafeInteger(r.visualRevision)||entry.revision>=r.visualRevision){r.visualProfile=entry.profile;r.visualRevision=entry.revision}
  }
  return true
 })},
 async compareVisual(owner,id,profile){await chain;const r=records.find(x=>x.owner===owner&&x.id===id&&x.status==='completed');if(!r)throw Error('Not found');
  const peers=records.filter(x=>x.owner===owner&&x.id!==id&&x.status==='completed'),indexed=peers.filter(x=>validVisualProfile(x.visualProfile));
  return similarityReport(profile,indexed.map(x=>x.visualProfile),peers.length-indexed.length)
 },
 manage(owner,id,input){return mutate(next=>{
  const r=next.find(x=>x.owner===owner&&x.id===id);if(!r)throw Error('Not found');
  if(!input||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision!==r.revision)throw Error('Revision conflict');
  if(input.action==='save'&&r.status==='completed'){Object.assign(r,metadata(input.name,input.language))}
  else if(input.action==='trash'&&r.status==='completed'&&input.approved===true){r.status='trashed';r.trashedAt=clock()}
  else if(input.action==='restore'&&r.status==='trashed'&&input.approved===true){r.status='completed';delete r.trashedAt}
  else throw Error('Invalid project transition');
  r.revision++;r.updatedAt=clock();return publicRecord(r)
 })},
 async isCompleted(id){await chain;return records.some(r=>r.id===id&&r.status==='completed')},
 async completedOwner(id){await chain;return records.find(r=>r.id===id&&r.status==='completed')?.owner??null},
 async get(owner,id){await chain;const r=records.find(x=>x.owner===owner&&x.id===id);if(!r)throw Error('Not found');return structuredClone(publicRecord(r))},
 async list(owner){await chain;return structuredClone(records.filter(r=>r.owner===owner).map(publicRecord))}
 });
}
