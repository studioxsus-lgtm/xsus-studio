// Pure scheduling primitives. All times are integer epoch milliseconds.
export function availableResources(resources,bookings,request){
const validId=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
const positive=v=>Number.isSafeInteger(v)&&v>0;
const interval=(start,end)=>Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start<end;

 if(!Array.isArray(resources)||!Array.isArray(bookings)||!request||!interval(request.start,request.end)||!positive(request.party))throw new TypeError("Invalid scheduling request");
 const ids=new Set();
 for(const r of resources){
  if(!r||!validId(r.id)||ids.has(r.id)||!positive(r.capacity))throw new TypeError("Invalid resource");
  ids.add(r.id);
 }
 for(const b of bookings){
  if(!b||!ids.has(b.resourceId)||!interval(b.start,b.end))throw new TypeError("Invalid booking");
 }
 return resources.filter(r=>r.capacity>=request.party&&!bookings.some(b=>b.resourceId===r.id&&b.start<request.end&&request.start<b.end)).map(r=>r.id);
}
