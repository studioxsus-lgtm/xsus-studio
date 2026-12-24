// Owner-only aggregate traffic. Never store an IP, user agent, cookie, referrer,
// URL query, visitor identifier or event log. Only UTC day, approved page and count.
import {mkdir,readFile,open,rename,rm,readdir,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
const DAY=86400000,KEEP=30,MAX_PROJECT_BYTES=131072,MAX_PAGES=100,MAX_COUNT=Number.MAX_SAFE_INTEGER;
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const pathOk=p=>typeof p==='string'&&p.length<=220&&/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(p);
const dateKey=ms=>new Date(ms).toISOString().slice(0,10);
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&dateKey(Date.parse(d+'T00:00:00Z'))===d;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const hash=value=>createHash('sha256').update(value).digest('hex');
const empty=id=>({version:1,projectId:id,firstDay:null,days:[]});
function check(data,id){
 if(!data||data.version!==1||data.projectId!==id||!(data.firstDay===null||validDay(data.firstDay))||!Array.isArray(data.days)||data.days.length>KEEP||new Set(data.days.map(d=>d.date)).size!==data.days.length)throw Error('Invalid traffic storage');
 for(const day of data.days){if(!validDay(day.date)||day.date<data.firstDay||!count(day.total)||!count(day.other)||!day.pages||Array.isArray(day.pages)||typeof day.pages!=='object'||Object.keys(day.pages).length>MAX_PAGES||Object.entries(day.pages).some(([p,n])=>!pathOk(p)||!count(n)||n===0)||Object.values(day.pages).reduce((a,n)=>a+n,day.other)!==day.total)throw Error('Invalid traffic storage')}
 if(data.days.length&&!data.firstDay)throw Error('Invalid traffic storage');
 return data;
}
const encode=data=>JSON.stringify({data,sha256:hash(JSON.stringify(data))});
export function createWebsiteTraffic({directory,clock=Date.now,maxBytes=40000000}={}){
 if(typeof directory!=='string'||!directory||typeof clock!=='function'||!Number.isSafeInteger(maxBytes)||maxBytes<1000)throw TypeError('Invalid traffic configuration');
 let chain=Promise.resolve(),used=null,pending=0;const sizes=new Map(),incomplete=new Set();
 const serial=fn=>{pending++;const task=chain.then(fn).finally(()=>{pending--});chain=task.catch(()=>{});return task};
 const file=id=>{if(!uuid(id))throw TypeError('Invalid project ID');return join(directory,id+'.json')};
 async function init(){if(used!==null)return;await mkdir(directory,{recursive:true,mode:0o700});let total=0;for(const e of await readdir(directory,{withFileTypes:true})){if(!e.isFile()||!/(?:\.json|\.tmp)$/.test(e.name))continue;const size=(await stat(join(directory,e.name))).size;sizes.set(e.name,size);total+=size}used=total}
 async function read(id){let raw;try{const p=file(id);if((await stat(p)).size>MAX_PROJECT_BYTES)throw Error('Invalid traffic storage');raw=await readFile(p,'utf8')}catch(e){if(e.code==='ENOENT')return empty(id);throw e}
  if(Buffer.byteLength(raw)>MAX_PROJECT_BYTES)throw Error('Invalid traffic storage');const envelope=JSON.parse(raw);if(!envelope?.data||hash(JSON.stringify(envelope.data))!==envelope.sha256)throw Error('Invalid traffic storage');return check(envelope.data,id)
 }
 async function write(id,raw){
  await init();const name=id+'.json',old=sizes.get(name)??0,size=Buffer.byteLength(raw);if(size>MAX_PROJECT_BYTES||used-old+size>maxBytes&&size>old)throw Error('Traffic quota exceeded');
  const target=file(id),temp=target+'.'+randomUUID()+'.tmp';let handle;try{handle=await open(temp,'wx',0o600);await handle.writeFile(raw,'utf8');await handle.sync();await handle.close();handle=null;await rename(temp,target);sizes.set(name,size);used=used-old+size}finally{await handle?.close().catch(()=>{});await rm(temp,{force:true})}
 }
 function window(data,today){const earliest=dateKey(Date.parse(today+'T00:00:00Z')-(KEEP-1)*DAY);return data.days.filter(d=>d.date>=earliest&&d.date<=today)}
 return Object.freeze({
  record(id,path){file(id);if(!pathOk(path))throw TypeError('Invalid traffic page');return serial(async()=>{
   try{const today=dateKey(clock()),data=await read(id);data.days=window(data,today);if(!data.firstDay||today<data.firstDay)data.firstDay=today;
    let day=data.days.find(d=>d.date===today);if(!day){day={date:today,total:0,other:0,pages:{}};data.days.push(day)}
    if(day.total>=MAX_COUNT)throw Error('Traffic count limit');
    day.total++;if(Object.hasOwn(day.pages,path)||Object.keys(day.pages).length<MAX_PAGES)day.pages[path]=(day.pages[path]??0)+1;else day.other++;
    let raw=encode(data);
    // Keep exact total counts even if path attribution reaches the bounded disk budget.
    if(Buffer.byteLength(raw)>MAX_PROJECT_BYTES&&Object.hasOwn(day.pages,path)){day.other+=day.pages[path];delete day.pages[path];raw=encode(data)}
    await write(id,raw);
   }catch(e){incomplete.add(id);throw e}
  })},
  get(id){file(id);return serial(async()=>{const today=dateKey(clock()),data=await read(id);return {today,firstDay:data.firstDay,days:window(data,today),complete:!incomplete.has(id)}})},
  flush(){return chain},pending(){return pending}
 });
}
export function summarizeWebsiteTraffic(traffic,records,days){
 if(![7,30].includes(days)||!validDay(traffic.today))throw TypeError('Invalid statistics period');
 const end=Date.parse(traffic.today+'T00:00:00Z'),start=end-(days-1)*DAY,daily=[],totals=new Map();let views=0,unattributed=0;
 const requests={contacts:0,reservations:0,orders:0};
 for(let i=0;i<days;i++){
  const date=dateKey(start+i*DAY),entry=traffic.days.find(d=>d.date===date);
  const known=traffic.firstDay!==null&&date>=traffic.firstDay;
  const item={date,views:known?(entry?.total??0):null,contacts:0,reservations:0,orders:0};
  if(entry){views+=entry.total;unattributed+=entry.other;for(const [path,n] of Object.entries(entry.pages))totals.set(path,(totals.get(path)??0)+n)}
  for(const key of Object.keys(requests)){const n=(records[key]??[]).filter(r=>typeof r.createdAt==='string'&&r.createdAt.startsWith(date+'T')).length;item[key]=n;requests[key]+=n}
  daily.push(item)
 }
 const topPages=[...totals].sort(([a,x],[b,y])=>y-x||a.localeCompare(b)).slice(0,10).map(([path,views])=>({path,views}));
 return {days:daily,views,unattributed,topPages,requests};
}
