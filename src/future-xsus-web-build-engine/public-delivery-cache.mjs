import {createHash} from 'node:crypto';

// V20.6: cache compressed representations of exact, freshly rendered PUBLIC
// HTML only. The caller must still resolve active owner/domain/release and
// render every response. No authorization decision is cached. No HTTP cache
// policy is changed; never reuse HTML with a form or a visitor request token.
export function createPublicDeliveryCache({maxBytes=4000000,maxEntries=32,maxPending=4,encode}={}){
 if(typeof encode!=='function'||!Number.isSafeInteger(maxBytes)||maxBytes<0||maxBytes>8000000||!Number.isSafeInteger(maxEntries)||maxEntries<1||maxEntries>64||!Number.isSafeInteger(maxPending)||maxPending<1||maxPending>8)throw TypeError('Invalid delivery cache configuration');
 const entries=new Map(),pending=new Map();let bytes=0,hits=0,misses=0,coalesced=0,bypassed=0;
 const drop=key=>{const before=entries.get(key);if(before){bytes-=before.length;entries.delete(key)}};
 const eligible=(plain,scope,codec)=>maxBytes>0&&Buffer.isBuffer(plain)&&plain.length>=1024&&plain.length<=2000000&&typeof scope==='string'&&scope.length<=512&&scope.length>0&&['br','gzip'].includes(codec)&&!/<form\b|\bname\s*=\s*["']?requestId\b/i.test(plain.toString('utf8'));
 function cacheKey(plain,scope,codec){return createHash('sha256').update(JSON.stringify([scope,codec])).update('\0').update(plain).digest('hex')}
 async function compress(plain,scope,codec){
  if(!eligible(plain,scope,codec)){bypassed++;return encode(plain,codec)}
  const key=cacheKey(plain,scope,codec),hit=entries.get(key);
  if(hit){hits++;entries.delete(key);entries.set(key,hit);return Buffer.from(hit)}
  const inFlight=pending.get(key);if(inFlight){coalesced++;return Buffer.from(await inFlight)}
  misses++;
  // Bound simultaneous retained inputs as well as cached output bytes.
  if(pending.size>=maxPending){bypassed++;return encode(plain,codec)}
  const task=(async()=>{
   const body=await encode(plain,codec);if(!Buffer.isBuffer(body))throw Error('Invalid compressed body');
   if(body.length<=maxBytes){
    while(entries.size>=maxEntries||bytes+body.length>maxBytes)drop(entries.keys().next().value);
    const saved=Buffer.from(body);entries.set(key,saved);bytes+=saved.length;
   }
   return body;
  })();
  pending.set(key,task);
  try{return Buffer.from(await task)}finally{pending.delete(key)}
 }
 // Aggregate counters contain no paths, source, identifiers or visitor data.
 return Object.freeze({compress,diagnostics:()=>({entries:entries.size,bytes,pending:pending.size,hits,misses,coalesced,bypassed})});
}
