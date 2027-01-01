import {mkdir,readFile,rename,rm,open,readdir,stat,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {gzip,gunzip} from 'node:zlib';
import {promisify} from 'node:util';
import {buildArchive} from './build.mjs';
const compress=promisify(gzip),decompress=promisify(gunzip);
const hash=b=>createHash('sha256').update(b).digest('hex');
// Decimal bytes; the physical accounting and tenant/global gates below are unchanged.
export const ARTIFACT_LIMITS=Object.freeze({maxBytes:20000000,maxTotalBytes:100000000,maxOwnerBytes:60000000});
export function createArtifactStorage({directory,verifyIdentity,maxBytes=ARTIFACT_LIMITS.maxBytes,maxTotalBytes=ARTIFACT_LIMITS.maxTotalBytes,maxOwnerBytes=ARTIFACT_LIMITS.maxOwnerBytes}={}){
 if(typeof directory!=='string'||!directory||typeof verifyIdentity!=='function'||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>25000000)throw TypeError('Invalid storage configuration');
 if(!Number.isSafeInteger(maxTotalBytes)||!Number.isSafeInteger(maxOwnerBytes)||maxOwnerBytes<1||maxTotalBytes<maxOwnerBytes)throw TypeError('Invalid quota');
 const root=resolve(directory);
 let chain=Promise.resolve();
 function serialized(fn){const task=chain.then(fn);chain=task.catch(()=>{});return task}
 async function usage(o){let total=0,owned=0;for(const dir of await readdir(root,{withFileTypes:true})){if(!dir.isDirectory()||!/^[a-f0-9]{64}$/.test(dir.name))continue;const files=(await readdir(join(root,dir.name),{withFileTypes:true})).filter(file=>file.isFile());
 // Bounded parallel metadata reads; count every physical file on every save,
 // including unfinished files. Never trust a stale cached quota.
 for(let i=0;i<files.length;i+=16){const sizes=await Promise.all(files.slice(i,i+16).map(file=>stat(join(root,dir.name,file.name)).then(s=>s.size)));for(const size of sizes){total+=size;if(dir.name===o)owned+=size}}}return {total,owned}}
 async function owner(token){const i=await verifyIdentity(token);if(!i||typeof i.id!=='string'||!i.id||i.id.length>200)throw Error('Unauthorized');return hash(i.id)}
 function locate(o,id){if(typeof id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))throw TypeError('Invalid artifact id');return join(root,o,id+'.json')}
 // The original ZIP and its SHA-256 are the contract, not the physical representation.
 // Legacy JSON remains readable. Compressed records are bounded on expansion.
 async function decode(o,id,raw){
  if(raw.length>Math.ceil(maxBytes*4/3)+1024)throw Error('Invalid artifact');
  const r=JSON.parse(raw);
  if(!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>maxBytes||typeof r.data!=='string'||r.id!==id||r.publicationAuthorized!==false||r.tenantSeal!==undefined&&r.tenantSeal!==hash(JSON.stringify([o,id,r.sha256]))||r.encoding!==undefined&&(r.encoding!=='gzip-v1'||r.tenantSeal===undefined))throw Error('Artifact integrity failure');
  let archive=Buffer.from(r.data,'base64');
  if(r.encoding==='gzip-v1'){try{archive=await decompress(archive,{maxOutputLength:r.bytes})}catch{throw Error('Artifact integrity failure')}}
  if(archive.length!==r.bytes||hash(archive)!==r.sha256)throw Error('Artifact integrity failure');
  return {r,archive,sha256:r.sha256,bytes:r.bytes,publicationAuthorized:false};
 }
 async function readArchive(o,id){let raw;try{raw=await readFile(locate(o,id))}catch(e){if(e.code==='ENOENT')throw Error('Not found');throw e}const {r,...result}=await decode(o,id,raw);return result}
 async function compactRecord(o,id,record,archive,original){
  const packed=await compress(archive,{level:6});
  const encoded=JSON.stringify({...record,encoding:'gzip-v1',data:packed.toString('base64'),tenantSeal:hash(JSON.stringify([o,id,record.sha256]))});
  if(Buffer.byteLength(encoded)>=Buffer.byteLength(original))return null;
  const verified=await decode(o,id,Buffer.from(encoded));if(!verified.archive.equals(archive))throw Error('Artifact integrity failure');
  return encoded;
 }
 async function writeRecord(target,encoded){
  const temp=target+'.tmp';let handle,created=false;
  try{handle=await open(temp,'wx',0o600);created=true;await handle.writeFile(encoded);await handle.sync();await handle.close();handle=null;await rename(temp,target)}
  finally{if(handle)await handle.close();if(created)await rm(temp,{force:true})}
 }
 async function ownerUsage(o){let owned=0,files=0;let entries;try{entries=await readdir(join(root,o),{withFileTypes:true})}catch(e){if(e.code==='ENOENT')return {usedBytes:0,limitBytes:maxOwnerBytes,fileCount:0};throw e}
  for(let i=0;i<entries.length;i+=16){const sizes=await Promise.all(entries.slice(i,i+16).filter(f=>f.isFile()).map(f=>stat(join(root,o,f.name)).then(x=>x.size)));for(const size of sizes){owned+=size;files++}}
  return {usedBytes:owned,limitBytes:maxOwnerBytes,fileCount:files};
 }
 return Object.freeze({
 async cleanupTemporary({olderThanMs=86400000,now=Date.now()}={}){
 if(!Number.isSafeInteger(olderThanMs)||olderThanMs<3600000||!Number.isSafeInteger(now)||now<0)throw TypeError('Invalid cleanup configuration');
 return serialized(async()=>{let removed=0,bytes=0;let dirs;try{dirs=await readdir(root,{withFileTypes:true})}catch(e){if(e.code==='ENOENT')return {removed,bytes};throw e}
 for(const dir of dirs){if(!dir.isDirectory()||!/^[a-f0-9]{64}$/.test(dir.name))continue;
 for(const file of await readdir(join(root,dir.name),{withFileTypes:true})){if(!file.isFile()||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}[.]json[.]tmp$/.test(file.name))continue;
 const p=join(root,dir.name,file.name),s=await lstat(p);if(!s.isFile()||now-s.mtimeMs<olderThanMs)continue;await rm(p);removed++;bytes+=s.size}}
 return {removed,bytes}})},

 async save(token,project,{recoveryId}={}){const o=await owner(token);return serialized(async()=>{const built=buildArchive(project),archive=built.archive;if(!Buffer.isBuffer(archive)||archive.length>maxBytes)throw Error('Artifact too large');const id=recoveryId??randomUUID(),target=locate(o,id);if(recoveryId!==undefined){try{await lstat(target);throw Error('Revision conflict')}catch(e){if(e.code!=='ENOENT')throw e}}await mkdir(join(root,o),{recursive:true,mode:0o700});const digest=hash(archive),record={id,sha256:digest,bytes:archive.length,data:archive.toString('base64'),publicationAuthorized:false,tenantSeal:hash(JSON.stringify([o,id,digest]))};const raw=JSON.stringify(record),encoded=await compactRecord(o,id,record,archive,raw)??raw,size=Buffer.byteLength(encoded),used=await usage(o);if(size>maxTotalBytes-used.total||size>maxOwnerBytes-used.owned)throw Error('Quota exceeded');await writeRecord(target,encoded);return {id,sha256:record.sha256,bytes:record.bytes,publicationAuthorized:false}})},
 async storageUsage(token){const o=await owner(token);return serialized(()=>ownerUsage(o))},
 // Explicit bounded lossless optimization of existing committed artifacts.
 // Caller selects only registry-backed projects, including recoverable trash.
 async optimize(token,ids,{diskFreeBytes}={}){
  if(!Array.isArray(ids)||ids.length>16||new Set(ids).size!==ids.length||typeof diskFreeBytes!=='function')throw TypeError('Invalid optimization request');
  const o=await owner(token);return serialized(async()=>{
   const before=await ownerUsage(o);let scanned=0,optimized=0,savedBytes=0,skipped=0,failed=0;
   for(const id of ids){
    const target=locate(o,id);scanned++;
    try{
     const info=await lstat(target);if(!info.isFile()||info.size>Math.ceil(maxBytes*4/3)+1024){failed++;continue}
     const raw=await readFile(target),{r,archive}=await decode(o,id,raw);
     if(r.encoding==='gzip-v1'){skipped++;continue}
     const encoded=await compactRecord(o,id,r,archive,raw);if(!encoded){skipped++;continue}
     const size=Buffer.byteLength(encoded),available=await diskFreeBytes();
     if(typeof available!=='bigint'||available<BigInt(size+16000000)){skipped++;continue}
     await writeRecord(target,encoded);optimized++;savedBytes+=raw.length-size;
    }catch{failed++}
   }
   const after=await ownerUsage(o);
   return {...after,beforeBytes:before.usedBytes,scanned,optimized,savedBytes,skipped,failed};
  })
 },
 async read(token,id){const o=await owner(token);return readArchive(o,id)},
 async readForOwner(ownerId,id){if(typeof ownerId!=='string'||!ownerId||ownerId.length>200)throw Error('Unauthorized');return readArchive(hash(ownerId),id)},
 async discardRecovery(ownerId,id){if(typeof ownerId!=='string'||!ownerId||ownerId.length>200)throw Error('Unauthorized');return serialized(async()=>{await rm(locate(hash(ownerId),id),{force:true});await rm(locate(hash(ownerId),id)+'.tmp',{force:true})})},
 async remove(token,id){const o=await owner(token);return serialized(async()=>{try{await rm(locate(o,id));return true}catch(e){if(e.code==='ENOENT')return false;throw e}})}
 });
}
