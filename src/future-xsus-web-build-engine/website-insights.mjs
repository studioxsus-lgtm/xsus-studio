// V10.9: privacy-preserving aggregate counters, separate from legacy total views.
// No individual event log, visitor/session IDs, IPs, cookies, referrers, user agents, or form values.
import {mkdir,readFile,open,rename,rm,readdir,stat,statfs} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
const DAY=86400000,KEEP=30,MAX_PROJECT_BYTES=32768,MAX_DAILY_COUNT=1000000000;
export const INSIGHT_ACTIONS=Object.freeze(['contacts','reservations','orders','collections']);
export const INSIGHT_SOURCES=Object.freeze(['platform','connectedDomain']);
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const dateKey=ms=>new Date(ms).toISOString().slice(0,10),validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&dateKey(Date.parse(d+'T00:00:00Z'))===d;
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX_DAILY_COUNT,hash=s=>createHash('sha256').update(s).digest('hex');
const emptyCounts=names=>Object.fromEntries(names.map(k=>[k,0])),newDay=date=>({date,views:0,hours:Array(24).fill(0),sources:emptyCounts(INSIGHT_SOURCES),actions:emptyCounts(INSIGHT_ACTIONS)}),empty=projectId=>({version:1,projectId,firstDay:null,knownRecordingFailure:false,days:[]});
function checkState(s,id){
 if(!keys(s,['version','projectId','firstDay','knownRecordingFailure','days'])||s.version!==1||s.projectId!==id||!(s.firstDay===null||validDay(s.firstDay))||typeof s.knownRecordingFailure!=='boolean'||!Array.isArray(s.days)||s.days.length>KEEP||s.days.length&&!s.firstDay||new Set(s.days.map(x=>x.date)).size!==s.days.length)throw Error('Invalid insight storage');
 for(const d of s.days){if(!keys(d,['date','views','hours','sources','actions'])||!validDay(d.date)||d.date<s.firstDay||!count(d.views)||!Array.isArray(d.hours)||d.hours.length!==24||!d.hours.every(count)||d.hours.reduce((n,v)=>n+v,0)!==d.views||!keys(d.sources,INSIGHT_SOURCES)||!INSIGHT_SOURCES.every(k=>count(d.sources[k]))||Object.values(d.sources).reduce((n,v)=>n+v,0)!==d.views||!keys(d.actions,INSIGHT_ACTIONS)||!INSIGHT_ACTIONS.every(k=>count(d.actions[k])))throw Error('Invalid insight storage')}
 return s
}
const encode=s=>JSON.stringify({data:s,sha256:hash(JSON.stringify(s))});
function retained(s,today){const earliest=dateKey(Date.parse(today+'T00:00:00Z')-(KEEP-1)*DAY);return s.days.filter(d=>d.date>=earliest&&d.date<=today)}
export function createWebsiteInsights({directory,clock=Date.now,maxBytes=20000000,diskFreeBytes=async path=>{const s=await statfs(path,{bigint:true});return s.bavail*s.bsize}}={}){
 if(typeof directory!=='string'||!directory||typeof clock!=='function'||typeof diskFreeBytes!=='function'||!Number.isSafeInteger(maxBytes)||maxBytes<1000||maxBytes>20000000)throw TypeError('Invalid insight configuration');
 const root=resolve(directory);let tail=Promise.resolve(),pending=0,used=null;const sizes=new Map(),failures=new Set();
 const serial=fn=>{pending++;const task=tail.then(fn).finally(()=>{pending--});tail=task.catch(()=>{});return task};
 const path=id=>{if(!uuid(id))throw TypeError('Invalid project ID');return join(root,id+'.json')};
 async function init(){if(used!==null)return;await mkdir(root,{recursive:true,mode:0o700});let total=0;for(const f of await readdir(root,{withFileTypes:true})){if(!f.isFile()||!/(?:\.json|\.tmp)$/.test(f.name))continue;const size=(await stat(join(root,f.name))).size;sizes.set(f.name,size);total+=size}used=total}
 async function read(id){let raw;try{const p=path(id);if((await stat(p)).size>MAX_PROJECT_BYTES)throw Error('Invalid insight storage');raw=await readFile(p,'utf8')}catch(e){if(e.code==='ENOENT')return empty(id);throw e}
  if(Buffer.byteLength(raw)>MAX_PROJECT_BYTES)throw Error('Invalid insight storage');let envelope;try{envelope=JSON.parse(raw)}catch{throw Error('Invalid insight storage')}
  if(!envelope?.data||hash(JSON.stringify(envelope.data))!==envelope.sha256)throw Error('Invalid insight storage');return checkState(envelope.data,id)
 }
 async function write(id,s){
  checkState(s,id);await init();const name=id+'.json',old=sizes.get(name)??0,raw=encode(s),size=Buffer.byteLength(raw);
  if(size>MAX_PROJECT_BYTES||used-old+size>maxBytes&&size>old)throw Error('Insight quota exceeded');
  const free=await diskFreeBytes(root);if(typeof free!=='bigint'||free<0n)throw Error('Disk availability unknown');if(free<64n*1024n*1024n+BigInt(size))throw Error('Insufficient disk space');
  const target=path(id),tmp=target+'.'+randomUUID()+'.tmp';let h;
  try{h=await open(tmp,'wx',0o600);await h.writeFile(raw,'utf8');await h.sync();await h.close();h=null;await rename(tmp,target);sizes.set(name,size);used=used-old+size}finally{await h?.close();await rm(tmp,{force:true})}
 }
 function record(id,kind,value){path(id);return serial(async()=>{
  try{
   const now=clock(),today=dateKey(now),s=await read(id);s.days=retained(s,today);if(!s.firstDay||today<s.firstDay)s.firstDay=today;
   let d=s.days.find(x=>x.date===today);if(!d){d=newDay(today);s.days.push(d)}
   if(kind==='view'){if(d.views>=MAX_DAILY_COUNT)throw Error('Insight count limit');d.views++;d.hours[new Date(now).getUTCHours()]++;d.sources[value]++}
   else {if(d.actions[value]>=MAX_DAILY_COUNT)throw Error('Insight count limit');d.actions[value]++}
   if(failures.has(id))s.knownRecordingFailure=true;await write(id,s);
  }catch(e){failures.add(id);throw e}
 })}
 return Object.freeze({
  recordView(id,source){if(!INSIGHT_SOURCES.includes(source))throw TypeError('Invalid insight source');return record(id,'view',source)},
  recordAction(id,action){if(!INSIGHT_ACTIONS.includes(action))throw TypeError('Invalid insight action');return record(id,'action',action)},
  get(id){path(id);return serial(async()=>{const today=dateKey(clock()),s=await read(id);return {today,firstDay:s.firstDay,days:retained(s,today),knownRecordingFailure:s.knownRecordingFailure||failures.has(id)}})},
  flush(){return tail},pending(){return pending},
  cleanupTemporary(){return serial(async()=>{await init();let removed=0;for(const f of await readdir(root,{withFileTypes:true})){if(!f.isFile()||! /^[a-f0-9-]{36}\.json\.[a-f0-9-]{36}\.tmp$/.test(f.name))continue;const p=join(root,f.name);try{const st=await stat(p);if(clock()-st.mtimeMs>=DAY){await rm(p,{force:true});used-=sizes.get(f.name)??0;sizes.delete(f.name);removed++}}catch(e){if(e.code!=='ENOENT')throw e}}return {removed}})}
 })
}
function summarizePeriod(data,days,offset=0){
 const end=Date.parse(data.today+'T00:00:00Z')-offset*DAY,start=end-(days-1)*DAY,byDate=new Map(data.days.map(d=>[d.date,d]));
 const hours=Array(24).fill(0),sources=emptyCounts(INSIGHT_SOURCES),actions=emptyCounts(INSIGHT_ACTIONS),daily=[];let views=0,observedDays=0;
 for(let i=0;i<days;i++){
  const date=dateKey(start+i*DAY),d=byDate.get(date);
  if(!d){daily.push({date,views:null,acceptedActions:null});continue}
  observedDays++;views+=d.views;for(let j=0;j<24;j++)hours[j]+=d.hours[j];for(const k of INSIGHT_SOURCES)sources[k]+=d.sources[k];for(const k of INSIGHT_ACTIONS)actions[k]+=d.actions[k];
  daily.push({date,views:d.views,acceptedActions:Object.values(d.actions).reduce((n,v)=>n+v,0)});
 }
 const acceptedActions=Object.values(actions).reduce((n,v)=>n+v,0),peak=views?Math.max(...hours):0;
 return {views,sources,actions,acceptedActions,actionsPer100Views:views?Math.round(acceptedActions/views*1000)/10:null,hourly:hours,peakHour:peak?hours.indexOf(peak):null,observedDays,daily}
}
export function summarizeWebsiteInsights(data){
 if(!data||!validDay(data.today)||!(data.firstDay===null||validDay(data.firstDay))||!Array.isArray(data.days)||typeof data.knownRecordingFailure!=='boolean')throw TypeError('Invalid insights data');
 const seven=summarizePeriod(data,7),thirty=summarizePeriod(data,30),previous=summarizePeriod(data,7,7);
 // A percent comparison is withheld until both seven-day windows have at least one observation each day;
 // even then it is only a comparison of recorded requests, not a population trend.
 const comparable=seven.observedDays===7&&previous.observedDays===7&&previous.views>0&&!data.knownRecordingFailure;
 return {version:1,available:true,metric:'aggregate-completed-public-html-and-new-accepted-submissions',timeZone:'UTC',firstDay:data.firstDay,knownRecordingFailure:data.knownRecordingFailure,retentionDays:30,periods:{7:seven,30:thirty},comparison:{currentViews:seven.views,previousViews:previous.views,currentObservedDays:seven.observedDays,previousObservedDays:previous.observedDays,changePercent:comparable?Math.round((seven.views-previous.views)/previous.views*1000)/10:null}};
}
