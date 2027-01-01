import {originalCards,originalHeroes,originalNavs} from './original-visual-axes.mjs';
import {mkdir,readFile,open,rename,rm,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {validVisualAxes,chooseDiverseAxes,diversityFamily} from './design-diversity.mjs';
import {randomUUID} from 'node:crypto';
import {validVisualProfile,similarityReport,compareVisualProfiles} from './similarity-metric.mjs';
export async function openJobRegistry({directory,maxJobs=1000,clock=Date.now,recoverQueued=false}={}){
 if(typeof directory!=='string'||!directory||!Number.isInteger(maxJobs)||maxJobs<1||maxJobs>10000||typeof clock!=='function')throw TypeError('Invalid registry configuration');
 const root=resolve(directory),path=join(root,'jobs.json');await mkdir(root,{recursive:true,mode:0o700});
 let records=[];try{records=JSON.parse(await readFile(path,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
 const validVisual=v=>v&&typeof v.family==='string'&&/^[a-z][a-z-]{1,39}$/.test(v.family)&&validVisualAxes(v.axes);
 const publicRecord=r=>{const {visualIdentity,visualProfile,visualRevision,stagedGeneration,generationCleaned,...safe}=r;return safe};
 const validId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
 const states=['queued','running','completed','failed','cancelled','interrupted','trashed'];
 // Only these records reserve a project slot. Failed attempts never contain
 // published or restorable projects; retain their metadata without permanently
 // consuming the capacity intended for saved websites.
 const retainsProject=r=>!['failed','cancelled','interrupted'].includes(r.status);
 const totalLimit=maxJobs+1000;

 const metadata=(name,language)=>{if(typeof name!=='string'||!name.trim()||name.trim().length>120||/[\u0000-\u001f]/u.test(name)||!['en','sq','fr'].includes(language))throw TypeError('Invalid project details');return {name:name.trim(),language}};
 if(!Array.isArray(records)||records.length>totalLimit||new Set(records.map(r=>r.id)).size!==records.length||records.some(r=>!validId(r.id)||typeof r.owner!=='string'||!r.owner||!states.includes(r.status)||!Number.isSafeInteger(r.revision)||r.revision<0))throw Error('Invalid registry');
 // The disk snapshot remains authoritative. Replace its indexes only after
 // a successful atomic rename; never expose speculative or failed writes.
 function index(rows){
  const byId=new Map(),byOwner=new Map(),statuses=Object.fromEntries(states.map(s=>[s,0]));
  let reserved=0;
  for(const r of rows){
   byId.set(r.id,r);if(!byOwner.has(r.owner))byOwner.set(r.owner,[]);
   byOwner.get(r.owner).push(r);statuses[r.status]++;if(retainsProject(r))reserved++;
  }
  return {byId,byOwner,reserved,statuses};
 }
 let indexed=index(records);
 const ownerRows=owner=>indexed.byOwner.get(owner)??[];
 const ownerRecord=(owner,id)=>{const r=indexed.byId.get(id);return r?.owner===owner?r:undefined};
 const diagnostics=()=>({total:records.length,reserved:indexed.reserved,maxJobs,available:Math.max(0,maxJobs-indexed.reserved),totalLimit,statuses:{...indexed.statuses}});
 let chain=Promise.resolve();
 async function persist(next){const temp=join(root,randomUUID()+'.tmp');let h;try{h=await open(temp,'wx',0o600);await h.writeFile(JSON.stringify(next));await h.sync();await h.close();h=null;const nextIndex=index(next);await rename(temp,path);records=next;indexed=nextIndex}finally{if(h)await h.close();await rm(temp,{force:true})}}
 function mutate(fn){const task=chain.then(async()=>{const next=structuredClone(records),result=fn(next);await persist(next);return structuredClone(result)});chain=task.catch(()=>{});return task}
 // The runtime owns the persistent disk exclusively at startup. No request
 // queue survives process death, so durable queued allocations are not replayed.
 const interrupted=r=>r.status==='running'||recoverQueued&&r.status==='queued';
 const recoveredCount=records.filter(interrupted).length;
 if(recoveredCount)await mutate(next=>{for(const r of next)if(interrupted(r)){r.status='interrupted';r.revision++;r.updatedAt=clock()}});
 let registryTemps=0;
 if(recoverQueued)for(const f of await readdir(root,{withFileTypes:true})){
  if(f.isFile()&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.tmp$/.test(f.name)){await rm(join(root,f.name),{force:true});registryTemps++}
 }
 const universalAxes=a=>validVisualAxes(a)&&originalHeroes.includes(a[0])&&originalCards.includes(a[2])&&originalNavs.includes(a[3]);
 const comparable=(rows,r)=>rows.filter(p=>p.id!==r.id&&p.owner===r.owner&&p.status==='completed'&&p.visualIdentity?.family===r.visualIdentity?.family&&validVisualProfile(p.visualProfile));
 const rankVisual=(profile,peers)=>{const scores=peers.map(p=>compareVisualProfiles(profile,p.visualProfile));return [scores.filter(s=>s?.similar).length,Math.max(0,...scores.map(s=>s?.score??0)),scores.reduce((n,s)=>n+(s?.score??0),0)]};
 const better=(a,b)=>a.some((n,i)=>n<b[i]&&a.slice(0,i).every((v,j)=>v===b[j]));
 const reserved=(rows,r,axes)=>rows.some(p=>p.id!==r.id&&p.owner===r.owner&&['running','completed','trashed'].includes(p.status)&&p.visualIdentity?.family===r.visualIdentity?.family&&p.visualIdentity.axes?.join('|')===axes.join('|'));
 const allowed={queued:['running','cancelled'],running:['completed','failed','interrupted'],completed:[],failed:[],cancelled:[],interrupted:[],trashed:[]};
 return Object.freeze({
 diagnostics,
 startupRecovery:()=>({interrupted:recoveredCount,registryTemps}),
 async committedProjects(){await chain;return records.filter(r=>['completed','trashed'].includes(r.status)).map(({owner,id})=>({owner,id}))},
 create(owner,details,{stagedGeneration=false}={}){const projectDetails=details===undefined?{}:metadata(details.name,details.language);if(typeof owner!=='string'||!owner||owner.length>200)throw TypeError('Invalid owner');return mutate(next=>{if(next.length>=totalLimit)throw Error('Attempt history capacity exceeded');if(indexed.reserved>=maxJobs)throw Error('Registry capacity exceeded');const r={id:randomUUID(),owner,status:'queued',revision:0,updatedAt:clock(),artifactId:null,...projectDetails,...(stagedGeneration?{stagedGeneration:true}:{})};next.push(r);return publicRecord(r)})},
 // Recovery jobs are never publicly usable until every snapshot has been written
 // and independently read back. A prior completed copy is returned on retry.
 reserveRecovery(owner,details,sourceId,backupId){
  const info=metadata(details.name,details.language);
  if(typeof owner!=='string'||!owner||owner.length>200||!validId(sourceId)||!validId(backupId))throw TypeError('Invalid recovery identity');
  return mutate(next=>{
   const source=next.find(r=>r.id===sourceId&&r.owner===owner&&['completed','trashed'].includes(r.status));if(!source)throw Error('Not found');
   const prior=next.find(r=>r.owner===owner&&r.recoveredFrom?.projectId===sourceId&&r.recoveredFrom?.backupId===backupId&&['completed','trashed','queued','running'].includes(r.status));
   if(prior){if(prior.status!=='completed')throw Error('Recovery unavailable');return {replayed:true,job:publicRecord(prior)}}
   if(next.length>=totalLimit)throw Error('Attempt history capacity exceeded');if(indexed.reserved>=maxJobs)throw Error('Registry capacity exceeded');
   const job={id:randomUUID(),owner,status:'running',revision:0,updatedAt:clock(),artifactId:null,...info,recoveredFrom:{projectId:sourceId,backupId}};
   next.push(job);return {replayed:false,job}
  })
 },
 // The allocated job UUID is also the new generation artifact UUID.
 // Legacy artifacts have random identifiers and are deliberately untouched.
 async abandonedGenerations(){await chain;return records.filter(r=>r.stagedGeneration===true&&['interrupted','failed','cancelled'].includes(r.status)&&r.artifactId===null&&!r.generationCleaned&&!records.some(x=>x.owner===r.owner&&x.artifactId===r.id)).map(({owner,id})=>({owner,id}))},
 markGenerationCleaned(owner,id){return mutate(next=>{const r=next.find(x=>x.owner===owner&&x.id===id&&x.stagedGeneration===true&&['interrupted','failed','cancelled'].includes(x.status)&&x.artifactId===null);if(!r||next.some(x=>x.owner===owner&&x.artifactId===id))throw Error('Not found');r.generationCleaned=true;return true})},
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
  const r=ownerRecord(owner,id);
  if(!r||r.status!=='running'||!validVisual(r.visualIdentity)||!universalAxes(r.visualIdentity.axes)||!validVisualProfile(baseline)||!Array.isArray(alternatives)||alternatives.length>2400)return [];
  const peers=comparable(ownerRows(owner),r),initial=rankVisual(baseline,peers);if(!initial[0])return [];
  const candidates=[];
  for(const a of alternatives){if(!universalAxes(a?.axes)||!validVisualProfile(a?.profile)||reserved(ownerRows(owner),r,a.axes))continue;const score=rankVisual(a.profile,peers);if(better(score,initial))candidates.push({axes:a.axes,score})}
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
 async legacyVisualProjects(owner,id,limit=4){await chain;return ownerRows(owner).filter(r=>r.status==='completed'&&r.id!==id&&(!validVisualProfile(r.visualProfile)||r.visualProfile.version!==2)).sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,Math.min(4,limit)).map(r=>r.id)},
 rememberVisualProfiles(owner,entries){return mutate(next=>{
  for(const entry of entries.slice(0,5)){
   const r=next.find(x=>x.owner===owner&&x.id===entry.id&&x.status==='completed');
   if(!r||!Number.isSafeInteger(entry.revision)||entry.revision<0||!validVisualProfile(entry.profile))continue;
   if(!Number.isSafeInteger(r.visualRevision)||entry.revision>=r.visualRevision){r.visualProfile=entry.profile;r.visualRevision=entry.revision}
  }
  return true
 })},
 async compareVisual(owner,id,profile){await chain;const r=ownerRecord(owner,id);if(!r||r.status!=='completed')throw Error('Not found');
  const peers=ownerRows(owner).filter(x=>x.id!==id&&x.status==='completed'),indexed=peers.filter(x=>validVisualProfile(x.visualProfile));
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
 async isCompleted(id){await chain;return indexed.byId.get(id)?.status==='completed'},
 async completedOwner(id){await chain;const r=indexed.byId.get(id);return r?.status==='completed'?r.owner:null},
 async get(owner,id){await chain;const r=ownerRecord(owner,id);if(!r)throw Error('Not found');return structuredClone(publicRecord(r))},
 async list(owner){await chain;return structuredClone(ownerRows(owner).map(publicRecord))}
 });
}
