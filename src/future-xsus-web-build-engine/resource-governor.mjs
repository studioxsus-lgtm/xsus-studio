import {readFile,statfs} from 'node:fs/promises';
import {join} from 'node:path';
const MiB=1024*1024;
export const RESOURCE_LIMITS=Object.freeze({memoryBudgetBytes:512*MiB,cpuBudgetCores:0.5,diskWarningBytes:128*MiB,diskReserveBytes:64*MiB,maxRequests:16,maxWork:2,sampleMs:5000,staleMs:30000,heartbeatMs:300000});
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const positive=n=>valid(n)&&n>0;
const safeInteger=n=>Number.isSafeInteger(n)&&n>0;
const ratio=(used,limit)=>valid(used)&&positive(limit)?used/limit:null;
const minimum=(fallback,actual)=>positive(actual)?Math.min(fallback,actual):fallback;
const defaultRead=async path=>{try{return (await readFile(path,'utf8')).trim()}catch{return null}};
const number=text=>typeof text==='string'&&/^\d+$/.test(text)&&Number.isSafeInteger(Number(text))?Number(text):null;
// Read the container's own cgroup. In a namespaced container its path is '/'.
// Never use aggregate host counters or os.totalmem as the service budget.
export function createResourceSampler({directory,read=defaultRead,filesystem=statfs,memory=()=>process.memoryUsage().rss,constrainedMemory=()=>process.constrainedMemory?.(),cpu=()=>{const v=process.cpuUsage();return v.user+v.system},monotonic=()=>performance.now(),memoryBudgetBytes=RESOURCE_LIMITS.memoryBudgetBytes,cpuBudgetCores=RESOURCE_LIMITS.cpuBudgetCores}={}){
 if(typeof directory!=='string'||!directory||!safeInteger(memoryBudgetBytes)||!positive(cpuBudgetCores))throw TypeError('Invalid resource sampler');
 let prior=null;
 async function ownGroup(){
  const membership=await read('/proc/self/cgroup');
  const path=typeof membership==='string'?membership.split('\n').find(x=>x.startsWith('0::'))?.slice(3):null;
  if(!path||!path.startsWith('/')||path.split('/').includes('..'))return null;
  return join('/sys/fs/cgroup',path);
 }
 return async()=>{
  const group=await ownGroup().catch(()=>null);
  const [limitText,currentText,cpuMaxText,cpuStatText,disk]=await Promise.all([
   group?read(join(group,'memory.max')).catch(()=>null):null,group?read(join(group,'memory.current')).catch(()=>null):null,
   group?read(join(group,'cpu.max')).catch(()=>null):null,group?read(join(group,'cpu.stat')).catch(()=>null):null,
   filesystem(directory,{bigint:true}).catch(()=>null)]);
  const limit=number(limitText),current=number(currentText),rss=memory(),constraint=constrainedMemory();
  const memoryLimit=minimum(minimum(memoryBudgetBytes,constraint),limit);
  const groupMemory=positive(limit)&&valid(current)&&limit<=memoryBudgetBytes;
  // RSS fallback is a lower bound, but still uses the configured service cap.
  const memoryUsed=groupMemory?Math.max(current,valid(rss)?rss:0):valid(rss)?rss:null;
  const cpuParts=typeof cpuMaxText==='string'?cpuMaxText.trim().split(/\s+/).map(number):[],quota=positive(cpuParts[0])&&positive(cpuParts[1])?cpuParts[0]/cpuParts[1]:null;
  const used=typeof cpuStatText==='string'?number(/^usage_usec\s+(\d+)$/m.exec(cpuStatText)?.[1]):null;
  const groupCpu=positive(quota)&&quota<=cpuBudgetCores&&valid(used);
  const cpuLimit=minimum(cpuBudgetCores,quota),cpuUsed=groupCpu?used:cpu(),cpuSource=groupCpu?'cgroup-v2':'process';
  const now=monotonic();let cpuRatio=null;
  if(prior&&prior.source===cpuSource&&prior.group===group&&prior.limit===cpuLimit&&now>prior.at&&valid(cpuUsed)&&cpuUsed>=prior.used)cpuRatio=(cpuUsed-prior.used)/((now-prior.at)*1000*cpuLimit);
  prior=valid(cpuUsed)&&valid(now)?{source:cpuSource,group,limit:cpuLimit,used:cpuUsed,at:now}:null;
  let diskFreeBytes=null,diskCapacityBytes=null;
  if(disk&&typeof disk.bavail==='bigint'&&typeof disk.bsize==='bigint'&&disk.bavail>=0n&&disk.bsize>0n){const free=disk.bavail*disk.bsize;const size=typeof disk.blocks==='bigint'?disk.blocks*disk.bsize:null;if(free<=BigInt(Number.MAX_SAFE_INTEGER))diskFreeBytes=Number(free);if(size!==null&&size>0n&&size<=BigInt(Number.MAX_SAFE_INTEGER))diskCapacityBytes=Number(size)}
  return {memoryUsedBytes:memoryUsed,memoryLimitBytes:memoryLimit,memorySource:groupMemory?'cgroup-v2':'process-rss',cpuRatio:valid(cpuRatio)?cpuRatio:null,cpuLimitCores:cpuLimit,cpuSource,diskFreeBytes,diskCapacityBytes};
 };
}
export function createResourceGovernor({sample,clock=Date.now,liveMemory=()=>process.memoryUsage.rss(),onSnapshot=()=>{},limits=RESOURCE_LIMITS}={}){
 if(typeof sample!=='function'||typeof clock!=='function'||typeof liveMemory!=='function'||typeof onSnapshot!=='function'||!['maxRequests','maxWork','sampleMs','staleMs','heartbeatMs','diskWarningBytes','diskReserveBytes'].every(k=>safeInteger(limits[k]))||limits.diskWarningBytes<=limits.diskReserveBytes||limits.maxWork>limits.maxRequests)throw TypeError('Invalid resource governor');
 let latest=null,lastAt=null,state='unknown',reasons=['awaiting_sample'],cpuHigh=0,clearCount=0,activeRequests=0,activeWork=0,peakRequests=0,peakWork=0,deniedRequests=0,deniedWork=0,deferredMaintenance=0,samples=0,sampleFailures=0,lastLog=null,refreshing=null,timer=null,stopped=false;
 const effective=()=>lastAt===null||clock()<lastAt||clock()-lastAt>limits.staleMs?'unknown':state;
 const snapshot=()=>({version:1,state:effective(),reasons:effective()==='unknown'&&state!=='unknown'?['measurement_stale']:reasons.slice(),sampleAt:lastAt,samples,sampleFailures,measurements:latest?{...latest}:null,activeRequests,activeWork,peakRequests,peakWork,deniedRequests,deniedWork,deferredMaintenance,limits:{maxRequests:limits.maxRequests,maxWork:limits.maxWork,diskReserveBytes:limits.diskReserveBytes}});
 function report(force=false){const now=clock();if(force||lastLog===null||now-lastLog>=limits.heartbeatMs){lastLog=now;try{onSnapshot(snapshot())}catch{}}}
 function apply(value){
  const priorState=state,at=clock();samples++;
  // Normalize only known numeric/source fields; unknown values are never healthy.
  latest={memoryUsedBytes:valid(value?.memoryUsedBytes)?value.memoryUsedBytes:null,memoryLimitBytes:positive(value?.memoryLimitBytes)?value.memoryLimitBytes:null,memorySource:['cgroup-v2','process-rss'].includes(value?.memorySource)?value.memorySource:'unknown',cpuRatio:valid(value?.cpuRatio)?value.cpuRatio:null,cpuLimitCores:positive(value?.cpuLimitCores)?value.cpuLimitCores:null,cpuSource:['cgroup-v2','process'].includes(value?.cpuSource)?value.cpuSource:'unknown',diskFreeBytes:valid(value?.diskFreeBytes)?value.diskFreeBytes:null,diskCapacityBytes:positive(value?.diskCapacityBytes)?value.diskCapacityBytes:null};
  lastAt=at;const m=ratio(latest.memoryUsedBytes,latest.memoryLimitBytes),c=latest.cpuRatio,d=latest.diskFreeBytes;
  cpuHigh=c!==null&&c>=0.95?cpuHigh+1:0;
  const critical=[],warn=[];
  if(m===null||d===null){state='unknown';reasons=['memory_or_disk_unavailable'];clearCount=0;report(priorState!==state);return}
  if(m>=0.85)critical.push('memory');else if(m>=0.70)warn.push('memory');
  if(d<=limits.diskReserveBytes)critical.push('disk');else if(d<=limits.diskWarningBytes)warn.push('disk');
  if(cpuHigh>=2)critical.push('cpu');else if(c!==null&&c>=0.85)warn.push('cpu');
  if(critical.length){state='critical';reasons=critical;clearCount=0}
  else if(warn.length){if(state!=='critical'){state='constrained';reasons=warn}clearCount=0}
  else if(c===null){if(state==='normal'||state==='unknown'){state='constrained';reasons=['cpu_warming_up']}clearCount=0}
  else{clearCount++;if(state==='normal'||state==='unknown'||clearCount>=2){state='normal';reasons=[]}else if(state==='critical'){// Retain protection for two samples, then release.
   reasons=['recovering'];
  }}
  report(priorState!==state);
 }
 function refresh(){if(stopped)return Promise.resolve(false);if(refreshing)return refreshing;refreshing=Promise.resolve().then(sample).then(v=>{apply(v);return true},()=>{sampleFailures++;const changed=state!=='unknown';state='unknown';reasons=['measurement_unavailable'];lastAt=null;clearCount=0;cpuHigh=0;report(changed);return false}).finally(()=>{refreshing=null});return refreshing}
 function rejectRequest(){deniedRequests++;throw Error('Service capacity exceeded')}
 function rejectWork(reason='Service capacity exceeded'){deniedWork++;throw Error(reason)}
 function currentMemoryRatio(){
  const sampled=latest&&ratio(latest.memoryUsedBytes,latest.memoryLimitBytes);let live=null;try{live=ratio(liveMemory(),latest?.memoryLimitBytes??RESOURCE_LIMITS.memoryBudgetBytes)}catch{}
  return sampled===null?live:live===null?sampled:Math.max(sampled,live);
 }
 function acquireRequest(){
  // Public reads, existing operations and unpublish are not refused only for disk or CPU pressure.
  // At near-exhausted memory even ordinary work is unsafe; liveness remains outside this gate.
  const m=currentMemoryRatio();
  if(activeRequests>=limits.maxRequests||m!==null&&m>=0.94)rejectRequest();
  activeRequests++;peakRequests=Math.max(peakRequests,activeRequests);let released=false;return ()=>{if(!released){released=true;activeRequests--}};
 }
 function acquireWork({readOnly=false,waitForSlot=false}={}){const mode=effective(),m=currentMemoryRatio();if(mode==='unknown'||m!==null&&m>=0.85)rejectWork();
  // Allow one bounded backup download during disk-only pressure so the owner
  // can save a recovery copy elsewhere. Do not waive CPU or memory pressure.
  const diskOnly=mode==='critical'&&reasons.length===1&&reasons[0]==='disk'&&readOnly===true;
  if(mode==='critical'&&!diskOnly){if(latest?.diskFreeBytes!==null&&latest.diskFreeBytes<=limits.diskReserveBytes)rejectWork('Insufficient disk space');rejectWork()}
  const budget=mode!=='normal'||m!==null&&m>=0.70?1:limits.maxWork;if(activeWork>=budget){if(waitForSlot)return null;rejectWork()}activeWork++;peakWork=Math.max(peakWork,activeWork);let released=false;return ()=>{if(!released){released=true;activeWork--}};
 }
 async function maintenance(work){if(effective()!=='normal'||currentMemoryRatio()>=0.70||activeWork!==0){deferredMaintenance++;return false}let release;try{release=acquireWork()}catch{deferredMaintenance++;return false}try{await work();return true}finally{release()}}
 return Object.freeze({refresh,acquireRequest,acquireWork,maintenance,snapshot,start(){if(stopped)throw Error('Resource governor stopped');if(!timer){timer=setInterval(()=>{void refresh()},limits.sampleMs);timer.unref?.()}},async stop(){stopped=true;if(timer)clearInterval(timer);timer=null;await refreshing}});
}
