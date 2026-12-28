// A bounded, process-local admission queue for authenticated generation and edits.
// A lease spans the actual work (including work still settling after an HTTP timeout).
// No prompt, token, project ID or owner identifier appears in diagnostics.
export function createGenerationScheduler({maxActive=2,maxQueued=0,maxOwnerQueued=2,waitMs=12000,pollMs=100,acquireResource=()=>()=>{},onSnapshot=()=>{}}={}){
 for(const [n,min,max] of [[maxActive,1,100],[maxQueued,0,20],[maxOwnerQueued,1,20],[waitMs,1,30000],[pollMs,1,1000]])if(!Number.isSafeInteger(n)||n<min||n>max)throw TypeError('Invalid generation scheduler');
 if(typeof acquireResource!=='function'||typeof onSnapshot!=='function')throw TypeError('Invalid generation scheduler');
 let active=0,peakActive=0,peakQueued=0,admitted=0,queued=0,rejected=0,expired=0,cancelled=0,completed=0,stopped=false,poll=null,lastOwner=null;
 const waiting=[],owners=new Map();
 const snapshot=()=>({version:1,active,waiting:waiting.length,peakActive,peakQueued,admitted,queued,rejected,expired,cancelled,completed,maxActive,maxQueued,maxOwnerQueued,waitMs,stopped});
 const report=event=>{try{onSnapshot({event,...snapshot()})}catch{}};
 function clear(entry){clearTimeout(entry.timer);entry.signal?.removeEventListener('abort',entry.abort)}
 function remove(entry,error,event){const i=waiting.indexOf(entry);if(i<0)return;waiting.splice(i,1);clear(entry);entry.reject(error);report(event)}
 function grant(owner,releaseResource){
  active++;owners.set(owner,(owners.get(owner)??0)+1);lastOwner=owner;admitted++;peakActive=Math.max(peakActive,active);report('admitted');
  let done=false;return ()=>{if(done)return;done=true;active--;completed++;const count=owners.get(owner)-1;if(count)owners.set(owner,count);else owners.delete(owner);releaseResource();report('released');drain()};
 }
 function choose(){
  // Rotate away from the last admitted owner, retaining FIFO within each
  // owner and oldest waiting request among all other owners.
  return waiting.find(e=>e.owner!==lastOwner)??waiting[0];
 }
 function drain(){
  if(poll){clearTimeout(poll);poll=null}
  while(!stopped&&waiting.length&&active<maxActive){
   const entry=choose();let resource;
   try{resource=acquireResource()}catch(e){rejected++;remove(entry,e,'resource_rejected');continue}
   if(!resource)break;
   waiting.splice(waiting.indexOf(entry),1);clear(entry);entry.resolve(grant(entry.owner,resource));
  }
  if(!stopped&&waiting.length&&active<maxActive)poll=setTimeout(drain,pollMs);
  // Only retain the last owner while useful to break contention ties.
  if(!waiting.length&&!active)lastOwner=null;
 }
 async function acquire(owner,{signal}={}){
  if(typeof owner!=='string'||!owner||owner.length>200)throw TypeError('Invalid generation owner');
  if(stopped)throw Error('Service capacity exceeded');
  if(signal?.aborted)throw Error('Generation cancelled');
  if(waiting.length===0&&active<maxActive){
   let resource;try{resource=acquireResource()}catch(e){rejected++;report('resource_rejected');throw e}
   if(resource)return grant(owner,resource);
  }
  if(waiting.length>=maxQueued||waiting.filter(e=>e.owner===owner).length>=maxOwnerQueued){rejected++;report('queue_full');throw Error('Generation capacity exceeded')}
  return new Promise((resolve,reject)=>{
   const entry={owner,signal,resolve,reject};
   entry.timer=setTimeout(()=>{expired++;remove(entry,Error('Generation queue timeout'),'queue_timeout');drain()},waitMs);
   entry.abort=()=>{cancelled++;remove(entry,Error('Generation cancelled'),'queue_cancelled');drain()};
   waiting.push(entry);signal?.addEventListener('abort',entry.abort,{once:true});queued++;peakQueued=Math.max(peakQueued,waiting.length);report('queued');drain();
  });
 }
 return Object.freeze({acquire,snapshot,stop(){stopped=true;if(poll)clearTimeout(poll);poll=null;for(const entry of [...waiting]){cancelled++;remove(entry,Error('Service capacity exceeded'),'queue_stopped')}lastOwner=null;}});
}
