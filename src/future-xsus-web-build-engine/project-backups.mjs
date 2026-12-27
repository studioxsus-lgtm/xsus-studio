import {mkdir,readFile,open,rename,rm,readdir,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {gzip,gunzip} from 'node:zlib';
import {promisify} from 'node:util';
const zip=promisify(gzip),unzip=promisify(gunzip),DAY=86400000;
export const BACKUP_FORMAT='xsus-project-backup-v1';
export const BACKUP_SECTIONS=Object.freeze(['project','original','history','operations','collections','media','roles','publication','domainBindings']);
export const BACKUP_LIMITS=Object.freeze({manual:3,automatic:2,maxArchiveBytes:16*1024*1024,maxRawBytes:48*1024*1024,maxTotalBytes:80*1024*1024,minFreeBytes:64*1024*1024});
const hash=v=>createHash('sha256').update(v).digest('hex'),uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v),sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),integer=v=>Number.isSafeInteger(v)&&v>=0;
const kinds=['manual','automatic'],keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const safeError=e=>['Backup quota exceeded','Backup too large','Insufficient disk space','Disk availability unknown','Backup busy','Project unavailable','Revision conflict'].includes(e?.message)?e.message:'Backup failed';
const initial=(owner,projectId)=>({version:1,owner,projectId,revision:0,automatic:{enabled:false,nextDueAt:null,lastAttempt:null,lastError:null},entries:[]});
function checkOwner(owner,id){if(typeof owner!=='string'||!owner||owner.length>200||!uuid(id))throw TypeError('Invalid backup identity')}
function checkSummary(x){return x&&integer(x.sourceRevision)&&integer(x.projectRevision)&&integer(x.operationsRevision)&&integer(x.collectionRevision)&&integer(x.mediaRevision)&&integer(x.versions)&&integer(x.files)&&integer(x.records)&&integer(x.mediaItems)&&typeof x.published==='boolean'}
function validEntry(e){return e&&uuid(e.id)&&kinds.includes(e.kind)&&integer(e.createdAt)&&integer(e.verifiedAt)&&e.verifiedAt>=e.createdAt&&integer(e.bytes)&&e.bytes>0&&e.bytes<=BACKUP_LIMITS.maxArchiveBytes&&integer(e.rawBytes)&&e.rawBytes>0&&e.rawBytes<=BACKUP_LIMITS.maxRawBytes&&sha(e.sha256)&&integer(e.sections)&&e.sections===BACKUP_SECTIONS.length&&checkSummary(e.summary)}
function manifestFor({owner,id,backupId,createdAt,kind,sections,summary}){
 if(!keys(sections,BACKUP_SECTIONS)||!checkSummary(summary))throw Error('Invalid backup snapshot');
 const entries=BACKUP_SECTIONS.map(name=>{const json=JSON.stringify(sections[name]);if(json===undefined)throw Error('Invalid backup snapshot');return {name,bytes:Buffer.byteLength(json),sha256:hash(json)}});
 return {format:BACKUP_FORMAT,version:1,projectId:id,ownerHash:hash(owner),backupId,createdAt,kind,summary,sections:entries,publicationAuthorized:false}
}
export async function encodeProjectBackup({owner,id,backupId=randomUUID(),createdAt=Date.now(),kind,sections,summary},limits=BACKUP_LIMITS){
 checkOwner(owner,id);if(!uuid(backupId)||!integer(createdAt)||!kinds.includes(kind))throw TypeError('Invalid backup snapshot');
 const manifest=manifestFor({owner,id,backupId,createdAt,kind,sections,summary}),raw=JSON.stringify({manifest,manifestSha256:hash(JSON.stringify(manifest)),sections}),rawBytes=Buffer.byteLength(raw);
 if(rawBytes>limits.maxRawBytes)throw Error('Backup too large');const archive=await zip(raw,{level:6});if(archive.length>limits.maxArchiveBytes)throw Error('Backup too large');
 const entry={id:backupId,kind,createdAt,verifiedAt:createdAt,bytes:archive.length,rawBytes,sha256:hash(archive),sections:manifest.sections.length,summary};
 return {archive,entry}
}
export async function verifyProjectBackup(archive,{owner,id,entry},limits=BACKUP_LIMITS){
 checkOwner(owner,id);if(!validEntry(entry)||!Buffer.isBuffer(archive)||archive.length!==entry.bytes||archive.length>limits.maxArchiveBytes||hash(archive)!==entry.sha256)throw Error('Backup integrity failure');
 let raw,envelope;try{raw=await unzip(archive,{maxOutputLength:limits.maxRawBytes});if(raw.length!==entry.rawBytes)throw Error();envelope=JSON.parse(raw.toString('utf8'))}catch{throw Error('Backup integrity failure')}
 if(!keys(envelope,['manifest','manifestSha256','sections'])||hash(JSON.stringify(envelope.manifest))!==envelope.manifestSha256)throw Error('Backup integrity failure');
 const expected=manifestFor({owner,id,backupId:entry.id,createdAt:entry.createdAt,kind:entry.kind,sections:envelope.sections,summary:entry.summary});
 if(JSON.stringify(expected)!==JSON.stringify(envelope.manifest))throw Error('Backup integrity failure');
 const s=envelope.sections;
 if(s.project?.id!==id||s.project?.owner!==owner||s.project?.revision!==entry.summary.projectRevision||s.history?.revision!==entry.summary.sourceRevision||s.operations?.revision!==entry.summary.operationsRevision||s.collections?.revision!==entry.summary.collectionRevision||s.media?.revision!==entry.summary.mediaRevision||typeof s.original?.data!=='string')throw Error('Backup integrity failure');
 const original=Buffer.from(s.original.data,'base64');if(original.length!==s.original.bytes||hash(original)!==s.original.sha256)throw Error('Backup integrity failure');
 const versions=s.history?.versions,operations=s.operations,collections=s.collections,actual=entry.summary;
 if(!Array.isArray(versions)||versions.length!==actual.versions||versions.some(v=>!v||!integer(v.revision)||!sha(v.sha256)||hash(JSON.stringify(v.files))!==v.sha256)||actual.sourceRevision>0&&versions.at(-1)?.revision!==actual.sourceRevision||actual.sourceRevision>0&&Object.keys(versions.at(-1).files).length!==actual.files||actual.sourceRevision===0&&s.original.fileCount!==actual.files||!Array.isArray(s.media?.items)||s.media.items.length!==actual.mediaItems||!['contacts','reservations','catalog','orders'].every(k=>Array.isArray(operations?.[k]))||!Array.isArray(collections?.collections)||collections.collections.some(c=>!Array.isArray(c.records))||['contacts','reservations','catalog','orders'].reduce((n,k)=>n+operations[k].length,0)+collections.collections.reduce((n,c)=>n+c.records.length,0)!==actual.records||actual.published!==(s.publication?.published===true))throw Error('Backup integrity failure');
 return {manifest:expected,sections:s}
}
export function createProjectBackups({directory,diskFreeBytes,clock=Date.now,limits=BACKUP_LIMITS}={}){
 if(typeof directory!=='string'||!directory||typeof diskFreeBytes!=='function'||typeof clock!=='function'||!['manual','automatic','maxArchiveBytes','maxRawBytes','maxTotalBytes','minFreeBytes'].every(k=>Number.isSafeInteger(limits[k])&&limits[k]>0&&limits[k]<=BACKUP_LIMITS[k]))throw TypeError('Invalid backup storage');
 const root=resolve(directory);let tail=Promise.resolve();
 function serial(fn){const run=tail.then(fn);tail=run.catch(()=>{});return run}
 function folder(owner,id){checkOwner(owner,id);return join(root,hash(owner),id)}
 const indexPath=(owner,id)=>join(folder(owner,id),'index.json'),archivePath=(owner,id,bid)=>{if(!uuid(bid))throw TypeError('Invalid backup ID');return join(folder(owner,id),bid+'.json.gz')};
 async function readIndex(owner,id){let raw;try{raw=await readFile(indexPath(owner,id),'utf8')}catch(e){if(e.code==='ENOENT')return initial(owner,id);throw e}
  if(Buffer.byteLength(raw)>120000)throw Error('Invalid backup index');const {data,sha256}=JSON.parse(raw);
  if(!data||data.version!==1||data.owner!==owner||data.projectId!==id||!integer(data.revision)||hash(JSON.stringify(data))!==sha256||!Array.isArray(data.entries)||data.entries.length>BACKUP_LIMITS.manual+BACKUP_LIMITS.automatic||data.entries.some(e=>!validEntry(e))||new Set(data.entries.map(e=>e.id)).size!==data.entries.length||!data.automatic||typeof data.automatic.enabled!=='boolean'||!(data.automatic.nextDueAt===null||integer(data.automatic.nextDueAt))||!(data.automatic.lastAttempt===null||integer(data.automatic.lastAttempt))||!(data.automatic.lastError===null||typeof data.automatic.lastError==='string'&&data.automatic.lastError.length<=100))throw Error('Invalid backup index');return data
 }
 async function writeAtomic(path,bytes){const temp=path+'.'+randomUUID()+'.tmp';let h;await mkdir(resolve(path,'..'),{recursive:true,mode:0o700});try{h=await open(temp,'wx',0o600);await h.writeFile(bytes);await h.sync();await h.close();h=null;await rename(temp,path)}finally{await h?.close();await rm(temp,{force:true})}}
 async function writeIndex(data){await writeAtomic(indexPath(data.owner,data.projectId),JSON.stringify({data,sha256:hash(JSON.stringify(data))}))}
 async function directories(path){try{return await readdir(path,{withFileTypes:true})}catch(e){if(e.code==='ENOENT')return [];throw e}}
 async function walkProjects(){const list=[];for(const o of await directories(root)){if(!o.isDirectory()||!sha(o.name))continue;for(const p of await directories(join(root,o.name)))if(p.isDirectory()&&uuid(p.name))list.push({path:join(root,o.name,p.name),ownerHash:o.name,id:p.name})}return list}
 async function usage(){let total=0;for(const project of await walkProjects())for(const f of await directories(project.path))if(f.isFile())total+=(await stat(join(project.path,f.name))).size;return total}
 const publicIndex=d=>({version:1,projectId:d.projectId,revision:d.revision,automatic:{...d.automatic},limits:{manual:limits.manual,automatic:limits.automatic,maxArchiveBytes:limits.maxArchiveBytes},backups:d.entries.toSorted((a,b)=>b.createdAt-a.createdAt||a.id.localeCompare(b.id))});
 function exactEntry(d,backupId,digest){if(!uuid(backupId)||!sha(digest))throw TypeError('Invalid backup ID');const e=d.entries.find(x=>x.id===backupId);if(!e)throw Error('Not found');if(e.sha256!==digest)throw Error('Revision conflict');return e}
 async function verifiedArchive(owner,id,e){const path=archivePath(owner,id,e.id);let archive;try{const size=(await stat(path)).size;if(size!==e.bytes||size>limits.maxArchiveBytes)throw Error('Backup integrity failure');archive=await readFile(path)}catch(err){if(err.code==='ENOENT')throw Error('Backup integrity failure');throw err}await verifyProjectBackup(archive,{owner,id,entry:e},limits);return archive}
 return Object.freeze({
  list(owner,id){return serial(async()=>publicIndex(await readIndex(owner,id)))},
  create(owner,id,{expectedRevision,kind,sections,summary}){
   return serial(async()=>{const d=await readIndex(owner,id);if(d.revision!==expectedRevision)throw Error('Revision conflict');if(!kinds.includes(kind)||kind==='automatic'&&!d.automatic.enabled)throw TypeError('Invalid backup kind');
    const old=d.entries.filter(x=>x.kind===kind).sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id));
    if(kind==='manual'&&old.length>=limits.manual)throw Error('Backup limit reached');
    const retire=kind==='automatic'&&old.length>=limits.automatic?old[0]:null,{archive,entry}=await encodeProjectBackup({owner,id,kind,createdAt:clock(),sections,summary},limits);
    const free=await diskFreeBytes();if(typeof free!=='bigint'||free<0n)throw Error('Disk availability unknown');if(free<BigInt(limits.minFreeBytes+archive.length+120000))throw Error('Insufficient disk space');if(await usage()+archive.length+120000>limits.maxTotalBytes)throw Error('Backup quota exceeded');
    const path=archivePath(owner,id,entry.id);await writeAtomic(path,archive);let committed=false;
    try{await verifiedArchive(owner,id,entry);const next={...d,revision:d.revision+1,entries:[...d.entries.filter(x=>x.id!==retire?.id),entry],automatic:kind==='automatic'?{...d.automatic,lastAttempt:clock(),lastError:null,nextDueAt:clock()+DAY}:d.automatic};await writeIndex(next);committed=true;if(retire)await rm(archivePath(owner,id,retire.id),{force:true}).catch(()=>{});return publicIndex(next)}
    finally{if(!committed){try{const observed=await readIndex(owner,id);if(!observed.entries.some(x=>x.id===entry.id))await rm(path,{force:true})}catch{}}}
   })
  },
  recoverySnapshot(owner,id,expectedRevision,backupId,digest){return serial(async()=>{const d=await readIndex(owner,id);if(d.revision!==expectedRevision)throw Error('Revision conflict');const e=exactEntry(d,backupId,digest),archive=await verifiedArchive(owner,id,e);return {entry:structuredClone(e),...await verifyProjectBackup(archive,{owner,id,entry:e},limits)}})},
  verify(owner,id,backupId,digest){return serial(async()=>{const d=await readIndex(owner,id),e=exactEntry(d,backupId,digest);await verifiedArchive(owner,id,e);e.verifiedAt=Math.max(clock(),e.createdAt);d.revision++;await writeIndex(d);return publicIndex(d)})},
  download(owner,id,backupId){return serial(async()=>{const d=await readIndex(owner,id),e=d.entries.find(x=>x.id===backupId);if(!e)throw Error('Not found');return {archive:await verifiedArchive(owner,id,e),sha256:e.sha256}})},
  remove(owner,id,expectedRevision,backupId,digest){return serial(async()=>{const d=await readIndex(owner,id);if(d.revision!==expectedRevision)throw Error('Revision conflict');const e=exactEntry(d,backupId,digest);d.entries=d.entries.filter(x=>x.id!==e.id);d.revision++;await writeIndex(d);await rm(archivePath(owner,id,e.id),{force:true}).catch(()=>{});return publicIndex(d)})},
  automatic(owner,id,expectedRevision,enabled){return serial(async()=>{const d=await readIndex(owner,id);if(d.revision!==expectedRevision)throw Error('Revision conflict');if(typeof enabled!=='boolean')throw TypeError('Invalid backup setting');d.automatic={...d.automatic,enabled,nextDueAt:enabled?clock():null,lastError:null};d.revision++;await writeIndex(d);return publicIndex(d)})},
  due(limit=3){return serial(async()=>{const eligible=[];for(const p of await walkProjects()){try{const envelope=JSON.parse(await readFile(join(p.path,'index.json'),'utf8')),owner=envelope.data?.owner;checkOwner(owner,p.id);if(hash(owner)!==p.ownerHash)continue;const d=await readIndex(owner,p.id);if(d.automatic.enabled&&d.automatic.nextDueAt<=clock())eligible.push({owner,id:p.id,revision:d.revision,nextDueAt:d.automatic.nextDueAt})}catch{}}return eligible.sort((a,b)=>a.nextDueAt-b.nextDueAt).slice(0,limit)})},
  cleanupTemporary(){return serial(async()=>{let removed=0;for(const p of await walkProjects()){
   let known=null;try{const envelope=JSON.parse(await readFile(join(p.path,'index.json'),'utf8')),owner=envelope.data?.owner;checkOwner(owner,p.id);if(hash(owner)===p.ownerHash)known=new Set((await readIndex(owner,p.id)).entries.map(e=>e.id+'.json.gz'))}catch{}
   for(const f of await directories(p.path)){if(!f.isFile())continue;const temp=/^(?:index\.json|[a-f0-9-]{36}\.json\.gz)\.[a-f0-9-]{36}\.tmp$/.test(f.name),orphan=known&&/^[a-f0-9-]{36}\.json\.gz$/.test(f.name)&&!known.has(f.name);if(!temp&&!orphan)continue;const path=join(p.path,f.name),st=await stat(path);if(clock()-st.mtimeMs>=DAY){await rm(path,{force:true});removed++}}
  }return {removed}})},
  automaticFailure(owner,id,expectedRevision,error){return serial(async()=>{const d=await readIndex(owner,id);if(d.revision!==expectedRevision||!d.automatic.enabled)return;d.automatic={...d.automatic,lastAttempt:clock(),lastError:safeError(error),nextDueAt:clock()+(error?.message==='Backup busy'?3600000:DAY)};d.revision++;await writeIndex(d)})}
 })
}
