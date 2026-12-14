export function createRelationalPreviewPortClient(port,{timeout=20000}={}){
 if(!port||typeof port.postMessage!=="function"||typeof port.addEventListener!=="function")throw new TypeError("Dedicated message port required");
 if(!Number.isFinite(timeout)||timeout<1||timeout>60000)throw new TypeError("Invalid timeout");
 let pending=null,closed=false,sequence=0;
 function receive(event){
  const m=event.data;
  if(!pending||m?.protocol!=="xsus-relational-v1"||m.id!==pending.id)return;
  const p=pending;pending=null;clearTimeout(p.timer);
  if(m.ok!==true){p.reject(Object.assign(new Error("Relational request failed"),{code:m.error==="revision_conflict"?"revision_conflict":"request_failed"}));return;}
  const s=m.snapshot;
  if(!s||!Number.isSafeInteger(s.revision)||s.revision<0||!s.records||typeof s.records!=="object"||Array.isArray(s.records)||(p.expected!==undefined&&s.revision!==p.expected)){p.reject(new Error("Invalid snapshot"));return;}
  p.resolve(s);
 }
 port.addEventListener("message",receive);port.start?.();
 function request(operation,command){
  if(closed||pending)return Promise.reject(new Error("Relational channel unavailable"));
  return new Promise((resolve,reject)=>{
   const id=String(++sequence);
   const timer=setTimeout(()=>{pending=null;reject(new Error("Relational request timed out"));},timeout);
   pending={id,timer,resolve,reject,expected:command===undefined?undefined:command.expectedRevision+1};
   try{port.postMessage({protocol:"xsus-relational-v1",id,operation,...(command===undefined?{}:{command})});}
   catch(error){clearTimeout(timer);pending=null;reject(error);}
  });
 }
 return Object.freeze({load:()=>request("snapshot.read"),transact:command=>{
  if(!command||!Number.isSafeInteger(command.expectedRevision)||command.expectedRevision<0||!["insert","update","delete"].includes(command.operation))return Promise.reject(new TypeError("Invalid transaction"));
  return request("transaction.commit",command);
 },close(){if(closed)return;closed=true;port.removeEventListener("message",receive);if(pending){clearTimeout(pending.timer);pending.reject(new Error("Relational channel closed"));pending=null;}port.close();}});
}
