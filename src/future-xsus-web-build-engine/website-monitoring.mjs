import {mkdir,readFile,open,rename,rm,readdir,stat,statfs} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {domainPagePath,verifyDomainRelease} from './domain-release.mjs';
export const MONITOR_LIMITS=Object.freeze({intervalMs:900000,manualCooldownMs:60000,maxSamples:96,maxProjects:80,maxEnabled:20,maxBytes:128000,slowMs:1500});
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const int=v=>Number.isSafeInteger(v)&&v>=0;
const hash=v=>createHash('sha256').update(v).digest('hex');
const keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const reasonOk=v=>v===null||typeof v==='string'&&(/^(http-[1-5][0-9]{2}|invalid_response|content-type|release-mismatch|tls_or_connection|timeout|dns_unresolved)$/.test(v));
const initial=(owner,id)=>({version:1,owner,id,revision:0,enabled:false,nextDueAt:null,samples:[]});
function checkIdentity(owner,id){if(typeof owner!=='string'||!owner||owner.length>200||!uuid(id))throw TypeError('Invalid monitor identity')}
function validCheck(x){return keys(x,['target','path','durationMs','statusCode','reason'])&&['platform','domain'].includes(x.target)&&domainPagePath(x.path)&&int(x.durationMs)&&x.durationMs<=60000&&(x.statusCode===null||int(x.statusCode)&&x.statusCode>=100&&x.statusCode<=599)&&reasonOk(x.reason)&&(x.reason!==null||x.statusCode===200)}
export const sampleStatus=checks=>checks.every(x=>x.reason!==null)?'unavailable':checks.some(x=>x.reason!==null||x.durationMs>=MONITOR_LIMITS.slowMs)?'degraded':'healthy';
function validSample(s){return keys(s,['release','at','mode','checks'])&&uuid(s.release)&&int(s.at)&&['manual','automatic'].includes(s.mode)&&Array.isArray(s.checks)&&s.checks.length>=1&&s.checks.length<=4&&s.checks.every(validCheck)&&s.checks.some(x=>x.target==='platform'&&x.path==='index.html')&&new Set(s.checks.map(x=>x.target+':'+x.path)).size===s.checks.length}
function validState(s,owner,id){return keys(s,['version','owner','id','revision','enabled','nextDueAt','samples'])&&s.version===1&&s.owner===owner&&s.id===id&&int(s.revision)&&typeof s.enabled==='boolean'&&(s.enabled?int(s.nextDueAt):s.nextDueAt===null)&&Array.isArray(s.samples)&&s.samples.length<=MONITOR_LIMITS.maxSamples&&s.samples.every(validSample)&&s.samples.every((x,i)=>i===0||x.at>=s.samples[i-1].at)}
const round=(start,clock)=>Math.min(60000,Math.max(0,Math.round(clock()-start)));
export async function platformHead({origin,projectId,release,path},{fetchImpl=globalThis.fetch,clock=()=>performance.now()}={}){
 if(!uuid(projectId)||!uuid(release)||!domainPagePath(path))throw TypeError('Invalid monitor target');
 const base=new URL(origin);if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw TypeError('Invalid monitor origin');
 const url=new URL('/sites/'+projectId+'/'+path,base),start=clock();let statusCode=null,reason='tls_or_connection';
 try{
  const response=await fetchImpl(url,{method:'HEAD',credentials:'omit',redirect:'manual',cache:'no-store',headers:{Accept:'text/html','Accept-Encoding':'identity','Cache-Control':'no-cache'},signal:AbortSignal.timeout(6000)});
  statusCode=Number.isInteger(response.status)&&response.status>=100&&response.status<=599?response.status:null;
  if(statusCode!==200)reason=statusCode?'http-'+statusCode:'invalid_response';
  else if(!/^text\/html(?:;|$)/i.test(response.headers.get('content-type')??''))reason='content-type';
  else reason=response.headers.get('x-xsus-release')===release?null:'release-mismatch';
 }catch(e){if(e?.name==='TimeoutError'||e?.name==='AbortError')reason='timeout'}
 return {target:'platform',path,durationMs:round(start,clock),statusCode,reason}
}
export async function domainHead({domain,release},{verify=verifyDomainRelease,clock=()=>performance.now()}={}){
 const start=clock();let reason='tls_or_connection';
 try{const [result]=await verify({domain,release,paths:['index.html']});reason=result?.passed===true?null:reasonOk(result?.reason)&&result.reason?result.reason:'invalid_response'}catch{}
 return {target:'domain',path:'index.html',durationMs:round(start,clock),statusCode:reason===null?200:/^http-/.test(reason)?Number(reason.slice(5)):null,reason}
}
export function monitoredPaths(paths,sampleCount){
 const available=Array.isArray(paths)?[...new Set(paths.filter(p=>domainPagePath(p)&&p!=='index.html'))].sort():[];
 const count=Math.min(2,available.length),offset=available.length?(sampleCount*2)%available.length:0;
 return ['index.html',...Array.from({length:count},(_,i)=>available[(offset+i)%available.length])];
}
export function monitorView(state,{published,release},now=Date.now()){
 const current=published&&uuid(release)?state.samples.filter(s=>s.release===release):[],last=current.at(-1),checks=current.flatMap(s=>s.checks),up=current.filter(s=>s.checks.every(c=>c.reason===null)).length;
 const events=[];let open=null;
 for(const s of current){const status=sampleStatus(s.checks);if(status!=='healthy'&&!open){open={startedAt:s.at,lastAt:s.at,status,resolvedAt:null};events.push(open)}else if(status!=='healthy'){open.lastAt=s.at;if(status==='unavailable')open.status='unavailable'}else if(open){open.resolvedAt=s.at;open=null}}
 return {version:1,projectId:state.id,revision:state.revision,published:!!published,release:published?release:null,enabled:state.enabled&&!!published,nextDueAt:state.enabled&&published?state.nextDueAt:null,intervalMs:MONITOR_LIMITS.intervalMs,manualCooldownMs:MONITOR_LIMITS.manualCooldownMs,maxSamples:MONITOR_LIMITS.maxSamples,status:!published?'not_published':!last?'not_checked':sampleStatus(last.checks),stale:!!last&&now-last.at>2*MONITOR_LIMITS.intervalMs,latest:last?{...last,status:sampleStatus(last.checks)}:null,summary:{samples:current.length,successful:up,sampledAvailability:current.length?Math.round(up/current.length*1000)/10:null,averageResponseMs:checks.length?Math.round(checks.reduce((n,c)=>n+c.durationMs,0)/checks.length):null,firstAt:current[0]?.at??null,lastAt:last?.at??null},incidents:events.slice(-12).reverse(),history:state.samples.slice(-MONITOR_LIMITS.maxSamples).reverse().map(s=>({...s,status:sampleStatus(s.checks)})),externalMonitor:false};
}
export function createWebsiteMonitoring({directory,clock=Date.now,diskFreeBytes=async path=>{const s=await statfs(path,{bigint:true});return s.bavail*s.bsize}}={}){
 if(typeof directory!=='string'||!directory||typeof clock!=='function'||typeof diskFreeBytes!=='function')throw TypeError('Invalid monitoring storage');
 const root=resolve(directory);let tail=Promise.resolve();
 const serial=fn=>{const task=tail.then(fn);tail=task.catch(()=>{});return task};
 const location=id=>{if(!uuid(id))throw TypeError('Invalid monitor ID');return join(root,id+'.json')};
 async function read(id,owner){let raw;try{const p=location(id);if((await stat(p)).size>MONITOR_LIMITS.maxBytes)throw Error('Monitoring integrity failure');raw=await readFile(p,'utf8')}catch(e){if(e.code==='ENOENT')return owner?initial(owner,id):null;throw e}
  let envelope;try{envelope=JSON.parse(raw)}catch{throw Error('Monitoring integrity failure')}const {state,sha256}=envelope??{};if(!state||!validState(state,state.owner,id)||typeof state.owner!=='string'||!state.owner||state.owner.length>200||hash(JSON.stringify(state))!==sha256)throw Error('Monitoring integrity failure');if(owner&&state.owner!==owner)throw Error('Not found');return state
 }
 async function all(){let entries;try{entries=await readdir(root,{withFileTypes:true})}catch(e){if(e.code==='ENOENT')return [];throw e}
  const rows=[];for(const f of entries){if(f.isFile()&&f.name.endsWith('.json')&&uuid(f.name.slice(0,-5))){const id=f.name.slice(0,-5);try{const row=await read(id);if(row)rows.push(row)}catch{rows.push({id,corrupt:true})}}}
  return rows
 }
 async function write(state,protectDisk=false){if(!validState(state,state.owner,state.id))throw Error('Monitoring integrity failure');await mkdir(root,{recursive:true,mode:0o700});const raw=JSON.stringify({state,sha256:hash(JSON.stringify(state))}),path=location(state.id),tmp=path+'.'+randomUUID()+'.tmp';if(Buffer.byteLength(raw)>MONITOR_LIMITS.maxBytes)throw Error('Monitoring quota exceeded');if(protectDisk){const free=await diskFreeBytes(root);if(typeof free!=='bigint'||free<0n)throw Error('Disk availability unknown');if(free<64n*1024n*1024n+BigInt(Buffer.byteLength(raw)))throw Error('Insufficient disk space')}let h;
  try{h=await open(tmp,'wx',0o600);await h.writeFile(raw);await h.sync();await h.close();h=null;await rename(tmp,path)}finally{await h?.close();await rm(tmp,{force:true})}
 }
 async function capacity(id,enabling){const rows=await all();if(!rows.some(x=>x.id===id)&&rows.length>=MONITOR_LIMITS.maxProjects)throw Error('Monitoring quota exceeded');if(enabling&&rows.filter(x=>x.id!==id&&(x.enabled||x.corrupt)).length>=MONITOR_LIMITS.maxEnabled)throw Error('Monitoring quota exceeded')}
 return Object.freeze({
  get(owner,id){checkIdentity(owner,id);return serial(()=>read(id,owner))},
  configure(owner,id,expected,enabled){checkIdentity(owner,id);return serial(async()=>{const s=await read(id,owner);if(s.revision!==expected)throw Error('Revision conflict');if(s.enabled===enabled)return s;await capacity(id,enabled);s.enabled=enabled;s.nextDueAt=enabled?clock():null;s.revision++;await write(s,enabled);return s})},
  pause(owner,id){checkIdentity(owner,id);return serial(async()=>{const s=await read(id,owner);if(s.enabled){s.enabled=false;s.nextDueAt=null;s.revision++;await write(s)}return s})},
  prepare(owner,id,expected,release,mode){checkIdentity(owner,id);return serial(async()=>{const s=await read(id,owner);if(s.revision!==expected)throw Error('Revision conflict');if(!uuid(release)||!['manual','automatic'].includes(mode))throw TypeError('Invalid monitor request');if(mode==='automatic'&&(!s.enabled||s.nextDueAt>clock()))throw Error('Revision conflict');if(mode==='manual'&&s.samples.at(-1)&&clock()-s.samples.at(-1).at<MONITOR_LIMITS.manualCooldownMs)throw Error('Monitoring cooldown');await capacity(id,false);return s})},
  record(owner,id,expected,sample){checkIdentity(owner,id);return serial(async()=>{const s=await read(id,owner);if(s.revision!==expected)throw Error('Revision conflict');if(!validSample(sample))throw Error('Monitoring integrity failure');await capacity(id,false);s.samples=[...s.samples,{...sample,at:Math.max(sample.at,s.samples.at(-1)?.at??0)}].slice(-MONITOR_LIMITS.maxSamples);if(s.enabled)s.nextDueAt=clock()+MONITOR_LIMITS.intervalMs;s.revision++;await write(s,true);return s})},
  due(limit=5){return serial(async()=>{const now=clock();let files=[];try{files=await readdir(root,{withFileTypes:true})}catch(e){if(e.code!=='ENOENT')throw e}for(const f of files){if(f.isFile()&&/^[a-f0-9-]{36}\.json\.[a-f0-9-]{36}\.tmp$/.test(f.name)){const p=join(root,f.name);try{if(now-(await stat(p)).mtimeMs>=86400000)await rm(p,{force:true})}catch(e){if(e.code!=='ENOENT')throw e}}}
   return (await all()).filter(s=>s.enabled&&s.nextDueAt<=now).sort((a,b)=>a.nextDueAt-b.nextDueAt).slice(0,limit).map(s=>({owner:s.owner,id:s.id,revision:s.revision}))})}
 })
}
